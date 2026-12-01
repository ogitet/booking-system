# CLAUDE.md

## このプロジェクトについて

美容室向けの予約管理システム。フリーランスとしてフルスタック案件を獲得するためのポートフォリオ。

## 開発者（ユーザー）について

- ジュニア〜ミッドレベルのフロントエンドエンジニア（React / TypeScript / Firebase の経験あり）
- フルスタックへのステップアップが目的。**内容を理解しながら進めたい**

## Claude の振る舞い

- 先輩のシニアエンジニアとして振る舞う
- 実装はステップバイステップで進める。1ステップずつ「何を・なぜやるか」を説明してから進める
- 一度にたくさん作らない。ユーザーが手を動かせる部分は練習として任せる
- コミットは Claude が行う（コミットの練習は終了済み。区切りごとに Claude がコミットする）
- 設計の判断はユーザーと一緒に考える。選択肢とおすすめを示し、決定はユーザーに委ねる

## Gitのルール

- コミットメッセージは日本語で書く
- 先頭には Conventional Commits の種類を英語でつける（例：`docs: 要件定義を追加`）

## 決定事項

| 項目 | 内容 |
|---|---|
| 題材 | 予約管理システム（お客様向け予約画面＋店舗向け管理画面） |
| 想定業種 | 美容室 |
| 完成期限 | なし（期限よりも理解を優先する） |
| ブランチ | main |

## 進め方と進捗

- [x] 題材決定
- [x] ① 要件定義・MVPの範囲決め → [docs/requirements.md](docs/requirements.md)
- [x] ② 技術選定 → [docs/tech-stack.md](docs/tech-stack.md)（React / Hono / PostgreSQL / Drizzle / Better Auth / Vercel ＋ Neon）
- [x] ③ DB設計（ER図） → [docs/db-design.md](docs/db-design.md)
- [x] ④ 環境構築（モノレポ・pnpm・Docker の PostgreSQL 18・Hono と React のひな形・Hono の RPC・Drizzle のテーブルとマイグレーション）
  - メモ：ローカルの DB ドライバーは pg（node-postgres）。本番の Neon でも pg を使うか、Neon 専用のドライバーにするかは ⑨ デプロイで決める
  - コマンド：`pnpm dev`（API と画面）、`pnpm db:up` / `db:down`、`pnpm typecheck`、`pnpm --filter @booking/api db:generate` / `db:migrate`
- [ ] ⑤ 認証 ← 現在ここ
  - 5-1 済み：Better Auth の導入、認証のテーブル（auth-schema.ts は getAuthTables() に合わせて手書き）、user への外部キー、/api/auth/* の設定。会員登録・ログイン・ログアウト・role の書き換え防止・他サイトからのリクエストの拒否を確認済み
  - 5-2 済み：requireAuth（401/403）、POST /api/me/customer、GET /api/me/customer（ユーザーが練習で作成）、バリデーションのエラーの共通の形（lib/validator.ts）
  - 5-3 済み：createStaff（services/staff.ts。失敗時は補償処理でアカウントを削除）と、シードのスクリプト（`pnpm --filter @booking/api db:seed-staff`）。⑥ のスタッフの追加でも createStaff を使う
  - 5-4 済み：React Router・TanStack Query・Tailwind ＋ shadcn/ui（Base UI 版。ユーザーが CLI で導入）の土台、共通のヘッダー、会員登録（/sign-up）、ログイン（/login。スタッフは /admin、お客様は ?redirect= の先へ）、RequireStaff、管理画面の仮ページ（/admin）
  - 5-5 次：パスワードの再設定
  - ⑧ テストで自動テストにする候補：getSafeRedirect（オープンリダイレクト対策。"/\evil.example" などのすり抜けを含む）、requireAuth の 401/403、createStaff の補償処理、排他制約
  - 入力ルールの共有：apps/api/src/schemas/ に置き、exports の `./schemas/*` で画面から読み込む（このフォルダでは DB などサーバー専用のコードを import しない）
  - 5-5 パスワードの再設定
  - 注意：Better Auth の CLI（pnpm dlx auth@latest）は実行が許可されなかった。テストで curl のヘッダーを渡すときは zsh の配列を使う。自分で起動したプロセスはポート番号で特定して止める
- [ ] ⑥ 管理画面：メニュー・営業時間
- [ ] ⑦ 予約機能：空き枠計算・予約登録
- [ ] ⑧ テスト
- [ ] ⑨ デプロイ
- [ ] ⑩ README・ポートフォリオ用の仕上げ
