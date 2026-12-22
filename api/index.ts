import { app } from '../apps/api/src/app'

// Vercel の Node.js Function からローカルと同じ Hono アプリを呼ぶ。
export default {
  fetch(request: Request) {
    return app.fetch(request)
  },
}
