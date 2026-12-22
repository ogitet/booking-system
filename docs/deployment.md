# 公開手順

ここから先は公開作業時に実施する。ローカルでは PostgreSQL 18、Vite のビルド、Vercel 用ハンドラーの直接呼び出し、模擬メール送信を検証済み。

## 1. 公開先と環境変数

Vercel のプロジェクトルートはリポジトリ直下。ビルドと出力先、API と React Router の振り分けは [vercel.json](../vercel.json) に記載。Node.js と pnpm のローカル検証バージョンは [package.json](../package.json) の volta 欄を参照。公開先で選択した Node.js でもテストを実行する。

| 変数 | 設定内容 |
|---|---|
| DATABASE_URL | API用のNeonのプール接続先。SSLを有効にする |
| BETTER_AUTH_URL | 公開するHTTPSのオリジン |
| BETTER_AUTH_SECRET | 環境ごとに生成した32バイト以上のランダムな秘密値 |
| RESEND_API_KEY | サーバー用の送信キー |
| MAIL_FROM | Resendで認証済みのドメインの送信元 |
| VITE_SALON_PHONE | 当日キャンセルの案内に表示する店舗の公開電話番号 |

電話番号はビルド時に必要。未設定時は当日キャンセルの案内文だけが表示される。プレビュー用には別のDBと認証設定を使う。サーバー用の秘密値には VITE_ を付けない。

## 2. DBと初期スタッフ

1. Neonで対象DBとロールを用意し、btree_gist の作成権限を確認する。
2. 信頼できる作業環境で、対象DBの直接接続先を DATABASE_URL に設定する。対象を確認し、既存DBなら復元地点を用意してから `pnpm --filter @booking/api db:migrate` を実行する。ビルド時の自動実行はしない。
3. 初回のみ認証用の環境変数も設定し、`pnpm --filter @booking/api exec tsx src/scripts/seed-staff.ts` で最初のスタッフを登録する。対話入力でパスワードを設定する。
4. 作業環境から本番用の設定を外す。APIにはプール接続先を設定する。

## 3. 公開前のプレビューで確認する項目

- /api/health が JSON で成功し、/booking/menus の再読み込みでも画面が開く。
- スタッフでログインし、営業時間・メニューを登録する。未設定の曜日は休業扱いになる。
- テスト用の受信先で招待とパスワード再設定のリンクを確認する。
- 未ログインで枠を選び、ログイン後の予約確定、履歴、当日連絡先、前日までの取消を確認する。
- 店舗の日別一覧で電話予約、キャンセル、空き枠の復活を確認する。
- 確認後に本番へ公開し、本番側でも営業時間とメニューを設定する。障害時は直前の正常なデプロイに戻し、DBとの互換性を確認する。

[Vercel Functions](https://vercel.com/docs/functions/functions-api-reference)・[Viteのルーティング](https://vercel.com/docs/frameworks/frontend/vite)・[Neonの接続プール](https://neon.com/docs/connect/connection-pooling)・[Resendのメール送信](https://resend.com/docs/api-reference/emails/send-email)
