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
  - メモ：ローカルの DB ドライバーは pg（node-postgres）。Neon でも pg を使う予定
  - コマンド：`pnpm dev`（API と画面）、`pnpm db:up` / `db:down`、`pnpm typecheck`、`pnpm --filter @booking/api db:generate` / `db:migrate`
- [x] ⑤ 認証
  - Better Auth（auth-schema.ts は getAuthTables() に合わせて手書き）、requireAuth（401/403）、/api/me/customer、createStaff ＋ シード（`pnpm --filter @booking/api db:seed-staff`）、会員登録・ログイン・パスワード再設定の画面、RequireRole、管理画面（/admin）
  - パスワード再設定のメールは、開発中はターミナルに表示（lib/mail.ts）。本番用は Resend に接続（実送信は未検証）
  - 入力ルールの共有：apps/api/src/schemas/ に置き、exports の `./schemas/*` で画面から読み込む（このフォルダでは DB などサーバー専用のコードを import しない）
  - ⑧ テストで自動テストにする候補：getSafeRedirect（オープンリダイレクト対策。"/\evil.example" などのすり抜けを含む）、requireAuth の 401/403、createStaff の補償処理、排他制約
  - 注意：ネットから取得して実行する CLI（pnpm dlx ...）は Claude からは実行できないので、ユーザーに頼む。テストで curl のヘッダーを渡すときは zsh の配列を使う。自分で起動したプロセスはポート番号で特定して止める。ログイン直後に画面を移るときは、useSession の refetch を await してから移る
- [x] ⑥ 管理画面：メニュー・営業時間 → API の一覧は [docs/api-design.md](docs/api-design.md)
  - 6-1 済み：メニュー管理の API（/api/admin/menus。/api/admin の入り口で requireAuth('staff')）、お客様向けの /api/menus（提供中だけ）
  - 6-2 済み：メニュー管理の画面（/admin/menus。useQuery と invalidateQueries、追加・編集はダイアログ）。API の失敗は readErrorMessage、通信の失敗は lib/api.ts の fetch で日本語のエラーにする。オフラインでも一時停止せずにすぐ失敗させる（QueryClient の networkMode: 'always'。Q40）。キャッシュがあるときに読み込み直しに失敗したら、一覧は残して注意を出す（Q41）
  - 6-3 済み：営業時間の API（/api/admin/business-hours。GET で7件、PUT で upsert）、臨時休業の API（/api/admin/closures。DB のエラーは lib/db-error.ts で見分ける）、画面（/admin/business-hours。営業時間は useState に1回だけコピーして編集する。日付は input type="date"）
  - 6-4 済み：スタッフ管理・休みの API、スタッフ一覧と招待の画面（/admin/staffs）、スタッフ詳細での名前の編集・退職と復帰・休みの一覧と追加・削除（/admin/staffs/:id）
  - 6-5 済み：管理画面の共通ナビ（スマホでは折り返し、スタッフ詳細でもスタッフ管理を選択表示）。/admin は予約一覧へ移る
- [x] ⑦ 予約機能：空き枠計算・予約登録
  - Web予約の空き枠計算と GET /api/availability（7日分、指名あり・なし）、お客様向けスタッフ一覧 GET /api/staffs は済み
  - お客様の予約確定 POST /api/reservations は済み（Q53〜55）。Q56はURLで選択を保持。メニュー・スタッフ選択と週別の空き表示は済み。日時選択・認証後の確認・完了・予約履歴・取消・店舗の日別一覧と電話予約も実装済み
- [x] ⑧ テスト（pnpm test。ローカルDBで検証）
- [x] ⑨ デプロイ（Vercel。ビルド成功・ヘルスチェック確認済み。予約とメールの本番動作確認は docs/deployment.md の手順6を参照）
- [x] ⑩ README・ポートフォリオ用の仕上げ（公開URL、画面例、設計とテストへのリンク）
