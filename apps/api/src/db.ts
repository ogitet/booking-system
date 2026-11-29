import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  throw new Error('DATABASE_URL が設定されていません。.env.example をコピーして .env を作成してください')
}

// Pool は DB への接続を使い回す仕組み。リクエストのたびに接続し直すより速い
const pool = new pg.Pool({ connectionString: databaseUrl })

export const db = drizzle({ client: pool })
