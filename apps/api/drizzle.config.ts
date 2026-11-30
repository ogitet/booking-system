import { existsSync } from 'node:fs'
import { defineConfig } from 'drizzle-kit'

// ローカルではルートの .env から DATABASE_URL を読み込む（本番などで .env がない場合は環境変数を使う）
const envFile = '../../.env'
if (existsSync(envFile)) process.loadEnvFile(envFile)

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema.ts',
  // 生成したマイグレーション（SQL ファイル）の置き場所
  out: './drizzle',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
})
