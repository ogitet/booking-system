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
- [ ] ④ 環境構築 ← 現在ここ
  - 済み：モノレポ（apps/web、apps/api）、pnpm、Docker Desktop に決定。Docker で PostgreSQL 18 を起動。Hono の API のひな形と `GET /api/health`（DB 接続の確認）。React（Vite）のひな形と、Hono の RPC で画面から API を呼ぶところまで（Vite のプロキシで /api を転送）
  - 次：Drizzle のテーブル定義とマイグレーション（db-design.md のテーブルを作る）
  - 未対応：apps/web に Vite のテンプレートの不要なファイル（App.css、assets/、public/icons.svg、README.md）が残っている。削除するかユーザーに確認中
  - メモ：ローカルの DB ドライバーは pg（node-postgres）。本番の Neon でも pg を使うか、Neon 専用のドライバーにするかは ⑨ デプロイで決める
- [ ] ⑤ 認証
- [ ] ⑥ 管理画面：メニュー・営業時間
- [ ] ⑦ 予約機能：空き枠計算・予約登録
- [ ] ⑧ テスト
- [ ] ⑨ デプロイ
- [ ] ⑩ README・ポートフォリオ用の仕上げ
