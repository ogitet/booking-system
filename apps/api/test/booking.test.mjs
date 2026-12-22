import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import pg from 'pg'
import { getAvailableWebStarts } from '../src/services/availability.ts'
import { todayInTokyo } from '../src/schemas/closure.ts'
import { getSafeRedirect } from '../../web/src/lib/redirect.ts'

test('ログイン後に予約内容を復元し、サイト外への移動を拒否する', () => {
  const path = '/booking/confirm?menuId=2&time=12%3A30'
  const redirect = value => getSafeRedirect(new URLSearchParams({ redirect: value }))
  assert.equal(redirect(path), path)
  for (const value of ['//example.com', '/\\example.com', 'https://example.com']) {
    assert.equal(redirect(value), '/')
  }
})

test('30分前ちょうど、隣接する予約、閉店時刻を判定する', () => {
  const at = time => new Date(`2026-12-25T${time}+09:00`)
  const input = {
    opensAt: at('10:00'), closesAt: at('13:00'), durationMinutes: 60, now: at('09:30'),
    reservations: [{ startedAt: at('11:00'), endedAt: at('11:30') }],
  }
  assert.deepEqual(getAvailableWebStarts(input), ['10:00', '11:30', '12:00'].map(at))
  input.now = at('09:30:01')
  assert.deepEqual(getAvailableWebStarts(input), ['11:30', '12:00'].map(at))
  assert.equal(getAvailableWebStarts({ ...input, channel: 'shop' }).length, 3)
})

test('ローカルDBで会員予約・競合・電話予約・キャンセルの権限を検証する', async t => {
  const url = new URL(process.env.DATABASE_URL)
  assert.ok(['localhost', '127.0.0.1'].includes(url.hostname))
  const schema = 'booking_test_' + randomUUID().replaceAll('-', '')
  const client = new pg.Client({ connectionString: url.href })
  await client.connect()
  await client.query('CREATE SCHEMA ' + schema)
  t.after(async () => {
    await client.query('DROP SCHEMA ' + schema + ' CASCADE')
    await client.end()
  })
  await client.query('SET search_path TO ' + schema)
  for (const file of readdirSync('drizzle').filter(name => name.endsWith('.sql')).sort()) {
    const sql = readFileSync('drizzle/' + file, 'utf8').replaceAll('"public".', '')
    await client.query(sql)
  }
  url.searchParams.set('options', '-c search_path=' + schema)
  process.env.DATABASE_URL = url.href
  process.env.BETTER_AUTH_URL = 'http://localhost:5173'
  process.env.BETTER_AUTH_SECRET = randomUUID() + randomUUID()
  const { db } = await import('../src/db.ts')
  t.after(() => db.$client.end())
  const { app } = await import('../src/app.ts')
  const { default: handler } = await import('../../../api/index.ts')
  const health = await handler.fetch(new Request('http://localhost/api/health'))
  assert.equal(health.status, 200)
  const { createStaff } = await import('../src/services/staff.ts')
  const request = (path, cookie = '', body, method = body ? 'POST' : 'GET') =>
    app.request('/api/' + path, {
      method, body: JSON.stringify(body),
      headers: { cookie, origin: process.env.BETTER_AUTH_URL, 'content-type': 'application/json' },
    })
  async function login(name, staff = false) {
    const account = { name, email: name + '@example.com', password: randomUUID() }
    if (staff) await createStaff(account)
    const res = await request('auth/' + (staff ? 'sign-in' : 'sign-up') + '/email', '', account)
    assert.equal(res.status, 200)
    const cookie = res.headers.get('set-cookie').split(';')[0]
    if (!staff) assert.equal((await request('me/customer', cookie, { tel: '0300000000' })).status, 201)
    return cookie
  }

  await client.query("ALTER TABLE staffs ADD CONSTRAINT reject_test CHECK (name <> 'reject')")
  await assert.rejects(createStaff({ name: 'reject', email: 'reject@example.com', password: randomUUID() }))
  assert.equal((await client.query('SELECT id FROM "user"')).rowCount, 0)
  const admin = await login('staff', true)
  await login('second', true)
  const a = await login('alice')
  const b = await login('bob')
  const c = await login('carol')
  await client.query(`
    INSERT INTO menus(name, duration_minutes, price) VALUES ('カット',60,5000);
    INSERT INTO business_hours(day_of_week,is_open,started_at,ended_at)
    SELECT i,true,'09:00','18:00' FROM generate_series(0,6) i;
  `)
  const date = new Date(Date.parse(todayInTokyo()) + 86400000).toISOString().slice(0,10)
  const shop = 'admin/reservations'
  const list = shop + '?date=' + date
  const input = { menuId: 1, date, time: '10:00' }
  assert.equal((await request(list)).status, 401)
  assert.equal((await request(list, a)).status, 403)
  const reserve = cookie => request('reservations', cookie, input)
  const results = await Promise.all([reserve(a), reserve(b), reserve(c)])
  assert.deepEqual(results.map(r => r.status).sort(), [201, 201, 409])
  const rows = await (await request(list, admin)).json()
  assert.equal(new Set(rows.map(row => row.staff)).size, 2)
  const guest = { ...input, name: '来店', tel: '0300000000' }
  assert.equal((await request(shop, admin, guest)).status, 409)
  assert.equal((await client.query('SELECT id FROM customers WHERE user_id IS NULL')).rowCount, 0)
  const owner = results.findIndex(res => res.status === 201)
  const cookies = [a, b, c]
  const history = await (await request('reservations', cookies[owner])).json()
  assert.equal(history.length, 1)
  assert.ok(!('tel' in history[0]))
  const cancel = (path, cookie) => request(path, cookie, undefined, 'PATCH')
  const path = 'reservations/' + history[0].id + '/cancel'
  assert.equal((await cancel(path, cookies[(owner + 1) % 3])).status, 409)
  assert.equal((await cancel(path, cookies[owner])).status, 200)
  assert.equal((await cancel(path, cookies[owner])).status, 409)
  const replacement = await request(shop, admin, guest)
  assert.equal(replacement.status, 201)
  assert.equal((await cancel(shop + '/' + (await replacement.json()).id + '/cancel', admin)).status, 200)
  const sameDay = await client.query(`
    UPDATE reservations SET started_at = now(), ended_at = now() + interval '1 hour'
    WHERE id = (SELECT id FROM reservations WHERE canceled_at IS NULL LIMIT 1)
    RETURNING id, customer_id
  `)
  const row = sameDay.rows[0]
  assert.equal((await cancel('reservations/' + row.id + '/cancel', cookies[row.customer_id - 1])).status, 409)
})

test('本番用メールを外部通信なしで検証し、送信失敗を呼び出し元に伝える', async t => {
  const { sendMail } = await import('../src/lib/mail.ts')
  const original = process.env
  process.env = { ...original, NODE_ENV: 'production', MAIL_FROM: 'salon@example.com', RESEND_API_KEY: randomUUID() }
  t.after(() => { process.env = original })
  const mail = { to: 'customer@example.com', subject: 'ご案内', text: 'テスト' }
  const mock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.resend.com/emails')
    assert.deepEqual(JSON.parse(options.body), { ...mail, from: process.env.MAIL_FROM, to: [mail.to] })
    return new Response('{}')
  })
  await sendMail(mail)
  mock.mock.mockImplementation(async () => new Response(null, { status: 503 }))
  await assert.rejects(sendMail(mail), /503/)
})
