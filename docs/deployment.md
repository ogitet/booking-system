# 美容室予約システムを初めて公開する手順

**最初に開くのは Neon です。** この手順では Neon にアカウントを作り、予約を保存する場所を先に用意します。Vercel はその接続先を使ってアプリを公開するので、最後に操作します。

GitHub の [ogitet/booking-system](https://github.com/ogitet/booking-system) にはコードが置いてあります。今のゴールは、Mac の `pnpm dev` と Docker を止めても、スマホから公開 URL を開いて予約できる状態です。

## 全体の順番

| 順番 | どこで操作する？ | 何をする？ | 次に進める目印 |
|---|---|---|---|
| [0. 手元の確認](#step-0) | Mac のターミナル | 手元のコードを確認する | テストとビルドが通る |
| [1. Neon](#step-1) | Neon のサイト | 登録して PostgreSQL を作る | 接続先を2種類コピーできる |
| [2. テーブル作成](#step-2) | Mac のターミナル → Neon | テーブルと最初のスタッフを作る | Neon にテーブルが並ぶ |
| [3. Resend](#step-3) | Resend とドメイン管理会社 | 招待・パスワード再設定メールを準備する | 送信元と送信用キーが決まる |
| [4. Vercel](#step-4) | Vercel のサイト | GitHub からコードを取り込み、設定を入力する | 公開ボタンを押せる |
| [5. 初回公開](#step-5) | Vercel のサイト | 初回公開、URL 確認、認証設定を仕上げる | 公開 URL で DB に接続できる |
| [6. 動作確認](#step-6) | 公開した予約サイト | メニュー・営業時間を設定して予約を試す | 店舗とお客様の両方で同じ予約を確認できる |

**デプロイ直前で止めたい場合は、手順4の最後までです。** 手順1〜3でも外部サービスにデータを作ります。手順5の最初の Deploy で、第三者からアクセスできる状態になる可能性があります。

### アカウントと独自ドメインは必要？

| サービス | 今回必要な登録 | 役割 |
|---|---|---|
| GitHub | 既存のアカウントを使う | Vercel がここからコードを取得する |
| [Neon](https://console.neon.tech/) | 必要。初回は Sign up | 会員、スタッフ、メニュー、予約を保存する |
| [Resend](https://resend.com/signup) | メール機能を使うなら必要 | パスワード再設定とスタッフ招待のメールを届ける |
| [Vercel](https://vercel.com/signup) | 必要。GitHub で登録すると連携しやすい | React の画面と Hono の API を一緒に公開する |

サイトには Vercel が発行する `〇〇.vercel.app` を使えます。**サイト公開だけなら独自ドメインは不要**です。一方、Resend で他の人にもメールを送るには、自分で DNS を設定できるドメインが必要です。自分宛てだけ試す方法は手順3にあります。

<a id="step-0"></a>

## 0. Mac で公開するコードを確認する

これ以降、ターミナルの操作は Mac の zsh で行います。画面上でプロジェクトを開いている場合も、ターミナルの現在地を確認してください。

```sh
cd /Applications/MAMP/htdocs/create/booking-system
git status -sb
```

`main...origin/main` と表示され、変更ファイルや `ahead` がなければ、手元と GitHub にあるコードをそろえた状態です。Docker Desktop を起動し、開発用の設定のまま次を1行ずつ実行します。

```sh
pnpm db:up
pnpm test
pnpm typecheck
pnpm --filter @booking/web build
```

テストの失敗が0件で、型チェックとビルドが成功したら次へ進みます。既にこのリポジトリで開発している人向けの手順です。初めて Mac にコードを入れる場合は [README のローカル起動手順](../README.md#ローカルでの起動) を先に済ませてください。

<a id="step-1"></a>

## 1. Neon で空のデータベースを作る

### 1-1. ブラウザで登録する

1. [Neon Console](https://console.neon.tech/) を開き、初めてなら **Sign up** から登録します。GitHub でログインする場合も、初回は Neon 側の登録を完了します。
2. 初回のプロジェクト作成画面を開きます。既に一覧が出ている場合は **New project** を選びます。
3. 次の例を参考に入力し、**Create project** を押します。

| 項目 | 選ぶ内容 |
|---|---|
| Project name | `booking-system`。Neon 内で見分けるための名前 |
| PostgreSQL version | 選べる場合はローカルと同じ 18 |
| Region | 日本向けなら東京など、後で Vercel の API を動かす地域に近い場所 |
| Neon Auth | 選択肢があれば無効。このプロジェクトは Better Auth を使用 |

作成後は最初からあるブランチ、データベース、所有者ロールを使えます。Neon のブランチは **DB のコピーを分ける単位**です。GitHub の `main` とは別に管理されます。選んだブランチ名とデータベース名を控えてください。[Neon のプロジェクト作成](https://neon.com/docs/manage/projects)

### 1-2. 接続先を2種類確認する

Neon のプロジェクトで **Connect** を開きます。Branch・Database・Role が目的のものか確認し、形式は接続文字列（Connection string）を選びます。接続文字列とは、DB の場所、ユーザー名、パスワードなどをまとめた長い文字列です。

| Connection pooling のスイッチ | 呼び方 | 使う場所 |
|---|---|---|
| OFF | 直接接続。ホスト名に `-pooler` がない | 手順2で Mac からテーブル・スタッフを作る |
| ON | プール接続。ホスト名に `-pooler` がある | 手順4で Vercel の `DATABASE_URL` に入れる |

スイッチで変わるのは表示される接続先です。**同じ DB に2通りの方法で接続します。** まず OFF の接続文字列をコピーします。ON の方は手順4で再び Connect を開いてコピーできます。末尾の SSL 設定も含め、全文を使います。[Neon の接続プール](https://neon.com/docs/connect/connection-pooling)

<a id="step-2"></a>

## 2. Mac から Neon にテーブルと最初のスタッフを作る

空の Neon にはまだ `menus` や `reservations` がありません。ここでリポジトリ内の SQL を順番に適用してテーブルを作ります。これがマイグレーションです。**Docker に登録したスタッフ、メニュー、予約などのデータは自動で移りません。**

以下は新規の空の DB 用です。既にデータがある場合は対象と復元方法を確認してから進めてください。

### 2-1. Mac で専用のターミナルタブを開く

開発用の `.env` はそのまま使えます。新しいタブで次の2行を実行します。2行目の入力待ちになったら、手順1の **OFF** の接続文字列を貼り付け、Enter を押します。入力中の文字は表示されません。

```sh
cd /Applications/MAMP/htdocs/create/booking-system
read -rs 'DATABASE_URL?Neon の直接接続文字列を貼り付けて Enter: '
```

次に以下を実行します。正しい形式なら接続先のホスト名と DB 名だけが表示されます。

```sh
export DATABASE_URL
node -e 'const v = process.env.DATABASE_URL; if (!URL.canParse(v)) process.exit(1); const u = new URL(v); console.log(u.hostname, u.pathname)'
```

**Neon の Connect 画面と一致し、ホスト名に `-pooler` がないことを確認します。** 入力エラー、空欄、localhost、別の DB なら、ここでタブを閉じて手順2-1からやり直してください。以降はこのタブで作業します。

### 2-2. 同じタブでテーブルを作る

```sh
pnpm --filter @booking/api db:migrate
```

これで [既存のマイグレーション](../apps/api/drizzle) が適用されます。予約の重複を防ぐ排他制約も含まれます。新しい SQL を生成する操作や `db:push` は不要です。

**確認する場所は Neon → Tables** です。手順1のブランチと DB を選び、`public` に `customers`、`staffs`、`menus`、`reservations`、`user` などが並ぶことを確認します。エラーが出たら、スタッフ登録に進む前に末尾の表を確認してください。

### 2-3. 同じタブで最初のスタッフを1人作る

スタッフの招待には、ログイン済みのスタッフが必要です。最初の1人だけ Mac から作ります。普段のローカル開発で Better Auth を設定済みの状態で、次を実行してください。

```sh
pnpm --filter @booking/api db:seed-staff
```

1. スタッフ名を入力します。
2. 自分が受信できるスタッフ用メールアドレスを入力します。後でお客様として試すときは別のアドレスを使います。
3. 新しいパスワードを2回入力します。入力中のパスワードは表示されません。
4. 「スタッフを作成しました」と出たら、Neon の `staffs` に1件あることを確認します。

このコマンドは会員アカウントを作成してスタッフ権限を付けます。招待メールの受信や公開 URL の確定を待たずに実行できます。タブに設定した `DATABASE_URL` が開発用ファイルの値より優先されます。

**ここで必ず接続設定を外し、このタブを閉じます。** このタブで `pnpm dev` を実行すると、手元から公開用 DB に接続してしまいます。

```sh
unset DATABASE_URL
```

<a id="step-3"></a>

## 3. Resend でメール送信を準備する

[Resend](https://resend.com/signup) に登録します。メールが必要なのはスタッフ招待とパスワード再設定です。予約確定の通知メールは今回の機能に含まれていません。

### 自分宛てだけで試す場合

独自ドメインの準備は後回しにできます。送信元 `MAIL_FROM` に `onboarding@resend.dev` を使います。**受信できるのは Resend に登録した自分のメールアドレスだけ**です。他の人に使ってもらう前に、次のドメイン認証を済ませてください。[Resend のテスト送信制限](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain)

### 他の人にも送る場合

1. **Resend → Domains → Add Domain** で、自分が管理できる送信用ドメインを追加します。例として、所有するドメインが `example.com` なら `mail.example.com` を使えます。
2. **DNS を管理しているサービス**を開きます。DNS は、ドメインの接続先やメール送信の許可を登録する場所です。ドメイン購入先や Cloudflare など、現在そのドメインの DNS を管理している会社の画面を使います。
3. Resend が表示したレコードの種類・名前・値・優先度を、DNS のレコード追加画面に転記します。SPF や DKIM は送信元を確認する仕組みです。既存の受信用レコードは残します。
4. **Resend → Domains** に戻って認証を実行し、状態が **Verified** になるまで待ちます。送信元を決めます。例は `予約受付 <noreply@mail.example.com>` です。実際には認証済みのドメインに置き換えます。

DNS の反映待ちがあるため、ドメインを持っている場合は手順1と並行して始めても構いません。[Resend のドメイン認証](https://resend.com/docs/dashboard/domains/introduction)

### どちらの場合も送信用キーを作る

**Resend → API Keys → Create API Key** で、名前を `booking-system`、権限を **Sending access** にします。キーは発行時にコピーしてパスワード管理ツールなどに保存します。次に使う場所は Vercel の `RESEND_API_KEY` です。[Resend の API キー管理](https://resend.com/docs/dashboard/api-keys/introduction)

<a id="step-4"></a>

## 4. Vercel に GitHub のコードと設定を渡す

### 4-1. ブラウザで GitHub と連携する

1. [Vercel](https://vercel.com/signup) に GitHub で登録・ログインします。
2. ダッシュボードで **Add New → Project** を開きます。
3. **Import Git Repository** で `ogitet/booking-system` を探し、**Import** を押します。候補に出ない場合は GitHub 連携の設定で、このリポジトリへのアクセスを許可します。
4. 下表の設定を確認します。ここではまだ **Deploy** を押しません。

| 項目 | このプロジェクトで使う値 |
|---|---|
| Project Name | 例として `ogitet-booking-system`。使用できる名前を選ぶ |
| Root Directory | リポジトリ直下の `./`。画面と API の両方を含める |
| Framework Preset | Other |
| Build Command | [vercel.json](../vercel.json) で指定済みの `pnpm --filter @booking/web build` |
| Output Directory | 同じファイルで指定済みの `apps/web/dist` |
| Install Command | 自動検出のまま。リポジトリ直下に pnpm のロックファイルがある |

画面は `apps/web`、API の入口は [api/index.ts](../api/index.ts) にあります。Root Directory に `apps/web` を指定するとルートの設定と API が対象から外れます。[Vercel のプロジェクト作成](https://vercel.com/docs/projects/managing-projects)

### 4-2. Mac でログイン用の秘密値を生成する

新しいターミナルタブで1回実行します。生成した値が Mac のクリップボードに入ります。

```sh
openssl rand -hex 32 | pbcopy
```

次の表の **BETTER_AUTH_SECRET** 欄にすぐ貼り付けてください。別の値をコピーすると消えます。これはログイン状態の保護に使う値です。公開用に一度生成し、今後の更新でも同じ環境では同じ値を使います。

### 4-3. Vercel の Environment Variables に6項目を入力する

環境変数は、アプリに渡す設定です。**Key** に左列の名前、**Value** に右列の値を1件ずつ入力します。環境を選べる場合は **Production** に設定します。

| Key | Value の入手先 |
|---|---|
| `BETTER_AUTH_SECRET` | 手順4-2でコピーした値 |
| `DATABASE_URL` | Neon → Connect → 手順1と同じ DB → **Connection pooling ON** の接続文字列 |
| `BETTER_AUTH_URL` | サイトの公開 URL。初回は下の説明を参照 |
| `RESEND_API_KEY` | 手順3で作った Resend の送信用キー |
| `MAIL_FROM` | 手順3で決めた送信元。自分宛てのテストなら `onboarding@resend.dev` |
| `VITE_SALON_PHONE` | 店舗の公開電話番号。当日キャンセル時にお客様の画面に出る。未設定なら案内文のみ |

**公開 URL がまだ分からない場合**は、初回だけ仮の値として `https://booking.invalid` を入れます。これは実際にアクセスする URL ではありません。手順5で必ず自分に割り当てられた URL に変更して再デプロイします。他の人が使っている可能性があるドメインを推測で指定するのは避けます。既に自分の公開 URL が確定している場合は、その URL を入力します。末尾に `/api` や `/login` は付けません。

電話番号はブラウザに公開されます。API キーや DB 接続先などには `VITE_` を付けません。秘密値は GitHub のコードやチャットに貼らず、Vercel の設定に直接入力します。

---

**ここがデプロイ直前です。** 公開する日時を決めている場合はここで止めます。作成画面を閉じると再入力が必要になる場合があるので、キーの保管先を確認してください。

<a id="step-5"></a>

## 5. Vercel で初回公開し、実際の URL を確認する

1. **Deploy** を押します。GitHub からコードが取得され、依存パッケージのインストールとビルドが始まります。最初の `main` の公開は **Production（本番）** として扱います。
2. **Ready** になったら、プロジェクトの **Settings → Domains** を開きます。本番に割り当てられた固定のドメインを確認します。コミットごとに発行される一時的な URL は使いません。
3. **Settings → Environment Variables** で `BETTER_AUTH_URL` と実際の `https://本番ドメイン` を照合します。同じなら次の操作は不要です。
4. 違う場合は Production の値を修正して保存し、**Deployments → 対象デプロイの「…」→ Redeploy** を実行します。設定の変更は新しいデプロイから有効です。
5. ブラウザで公開 URL の末尾に `/api/health` を付けて開きます。次の結果なら、Vercel の API から Neon まで接続できています。

```json
{"status":"ok","db":"ok"}
```

次に `/booking/menus` を直接開いて再読み込みします。まだメニューが空でも、予約サイトの画面が表示されれば正常です。**Ready はビルドが完了した目印**で、DB 接続やメールの確認は別途必要です。[Vercel の環境変数管理](https://vercel.com/docs/environment-variables/managing-environment-variables)

<a id="step-6"></a>

## 6. 公開した予約サイトを使える状態にする

ここから操作するのは、自分が作った美容室の予約サイトです。

1. **通常のブラウザ**で公開 URL の `/login` を開き、手順2で作ったスタッフでログインします。予約一覧が開くことを確認します。
2. **営業時間・定休日**で営業する曜日をオンにして、開店・閉店時刻を設定し保存します。未設定の曜日は定休日扱いです。
3. **メニュー管理**からカットなどを1件追加し、提供中にします。**スタッフ管理**で担当者の在籍状態と休みを確認します。
4. **別のブラウザかシークレットウィンドウ**でトップを開き、メニュー → 指名なし → 翌日以降の営業日の順に選びます。スタッフと別のアドレスで会員登録し、元の日時に戻って確定できるか確認します。
5. スタッフ側の予約一覧で同じ日を選び、予約が表示されるか確認します。お客様側のマイページで取り消し、空き枠が復活するか確認します。
6. 店舗側から電話予約を1件登録し、日別一覧からキャンセルします。テスト予約は履歴に残るため、検証用の名前と管理できる連絡先を使います。
7. 受信できるアドレスでパスワード再設定のメールを確認します。独自ドメインの認証が済んでいればスタッフ招待も確認します。リンクが公開サイトに戻ることまで確認してください。

**完了の目印**は、Mac の開発サーバーを止めたまま、スマホで予約した内容が店舗側にも表示されることです。

## 2回目以降の更新

- **GitHub → Vercel**。Git 連携後は、通常 `main` への push で本番が自動更新されます。画面だけの変更ならスタッフ登録や DB の初期設定を繰り返す必要はありません。
- **事前確認用の Preview**。本番以外のブランチで確認する場合は、Vercel の Preview 用に別の Neon DB、認証用の秘密値、その Preview の URL を設定します。新しい空の DB を使う場合は手順2をその DB に対して行います。外部公開前に通し確認をしたい場合は、手順5の前に検証用の別プロジェクトで手順1〜6を試せます。
- **DB の構造も変える場合**。対象 DB と復元方法を確認し、古いアプリも動く変更から順に適用します。マイグレーションはビルド時に自動実行されません。
- **障害時**。Vercel の Deployments から直前の正常なデプロイに戻します。Neon のデータやテーブルは別に管理されるため、戻したアプリで読み書きできるか確認します。

[Vercel の Production と Preview](https://vercel.com/docs/deployments/environments)

## 困ったときの確認先

| 症状 | まず開く場所 | 確認すること |
|---|---|---|
| GitHub のリポジトリが候補にない | Vercel の Import 画面 → GitHub 連携 | GitHub のアカウントとリポジトリのアクセス許可 |
| マイグレーションが失敗 | Neon → Connect | 対象 DB、直接接続、SSL 設定。btree_gist の権限エラーなら DB 所有者ロールを確認 |
| ビルドが失敗 | Vercel → Deployments → Build Logs | 最初のエラー、Root Directory、Node.js と pnpm のバージョン、ビルド設定 |
| /api/health で HTML が返る | Vercel → Deployments | ルートの api と vercel.json が含まれているか |
| `db: unreachable` が返る | Vercel → Settings → Environment Variables | Production の DATABASE_URL と Neon の ON の接続先。修正後は Redeploy |
| ログイン後に戻れない | Vercel → Settings → Domains | BETTER_AUTH_URL の https とホスト名。修正後は Redeploy |
| 空きが1件も出ない | 予約サイトの管理画面 | 営業時間、臨時休業、スタッフの休み、所要時間。Web予約は開始30分前まで |
| メールが届かない | Resend → Emails / Domains | 送信履歴、ドメイン認証、テスト送信先の制限。Vercel の MAIL_FROM と送信用キーも確認 |
