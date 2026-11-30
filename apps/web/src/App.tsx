import { useEffect, useState } from 'react'
import type { InferResponseType } from 'hono/client'
import { api } from './lib/api'

// API の返り値の型を、API のコードから自動で取り出す（手で書かない）
type Health = InferResponseType<typeof api.health.$get>

function App() {
  const [health, setHealth] = useState<Health | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.health
      .$get()
      .then((res) => res.json())
      .then(setHealth)
      .catch(() => setError('API に接続できませんでした'))
  }, [])

  return (
    <main>
      <h1>booking-system</h1>
      {error && <p>{error}</p>}
      {!error && !health && <p>確認中…</p>}
      {health && (
        <p>
          API: {health.status} / DB: {health.db}
        </p>
      )}
    </main>
  )
}

export default App
