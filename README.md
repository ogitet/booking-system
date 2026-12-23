# Salon Booking｜美容室の予約管理システム

Web・電話・来店の予約を同じ台帳で管理する、美容室向けのフルスタックアプリです。電話で予約を受けたスタッフが管理画面に登録すると、次にお客様が空き状況を取得したとき、その担当者の予約時間が候補から外れます。

**[公開サイトを開く](https://booking-system-psi-three.vercel.app/)** · [メニューから空き状況を確認する](https://booking-system-psi-three.vercel.app/booking/menus)

メニューと「指名なし」を選ぶと、ログイン前に1週間の空き状況を比較できます。予約の確定には会員登録が必要です。公開版のメール送信は Resend のテスト用ドメインを使っているため、招待・パスワード再設定メールの送信先は開発者の登録アドレスに限られます。

| お客様向け · 空き状況 | 店舗向け · 日別予約一覧 |
|---|---|
| [![指名なしでカットとカラーを予約できる開始時刻を日別に表示](docs/screenshots/availability.png)](docs/screenshots/availability.png) | [![担当者と施術時間を確認し、電話予約の登録やキャンセルができる店舗画面](docs/screenshots/reservations.png)](docs/screenshots/reservations.png) |

画像はローカル環境で架空のデータを使って撮影しました。クリックすると拡大できます。

## できること

| 利用者 | 操作 |
|---|---|
| お客様 | メニュー・担当者・日時を選択。ログイン後に選択内容を確認して予約。マイページから履歴の確認とキャンセル |
| 店舗スタッフ | 日付別に予約と連絡先を確認。電話・来店のお客様は氏名と電話番号で登録。開始前なら当日もキャンセル可能 |
| 店舗スタッフ | メニューの料金・所要時間・提供状態、営業時間・定休日・臨時休業、スタッフの招待・在籍状態・個別の休みを管理 |

## 設計で重視したこと

### 1. Web と電話で同じ枠を取り合ったときも、予約を重複させない

確認画面を開いている間に、店舗が電話予約を受けることがあります。そこで、予約確定時にサーバーで空きを再計算し、同時に書き込みが起きた場合は PostgreSQL の排他制約で重複を防ぎます。

例えば、田中さんに **10:00〜11:00** の予約がある場合、同じ田中さんの **10:30〜11:30** は登録できません。**11:00〜12:00** は登録できます。時間の範囲を開始時刻を含み終了時刻を含まない `[)` として扱い、キャンセル済みの予約を制約の対象から外しています。

[空き枠の判定](apps/api/src/services/availability.ts) · [DBの排他制約](apps/api/drizzle/0001_reservations_no_overlap.sql)

### 2. 指名なしでも、施術の最初から最後まで担当できる人を割り当てる

60分の施術では、前半30分と後半30分に別々のスタッフが空いていても予約できません。スタッフごとに連続して空いている時間を調べ、予約可能な開始時刻だけをまとめて画面に返します。

確定時は当日の合計施術時間が短い人を優先し、同じならスタッフIDの昇順で選びます。最初の候補が他の予約と競合したら次の候補を試します。指名がある場合は、選ばれたスタッフに限定します。

**自動テストの例**　スタッフ2人が空いている同じ時間に3人が同時に予約すると、2件が成立し、残り1件には HTTP 409 を返します。さらに、電話予約が成立しなかった場合にお客様情報だけが残らないことも確認しています。

[営業時間・休み・既存予約の取得](apps/api/src/services/web-schedule.ts) · [担当者の決定と予約登録](apps/api/src/services/book.ts) · [PostgreSQLを使った統合テスト](apps/api/test/booking.test.mjs)

### 3. 予約途中の操作を減らし、店舗の準備時間を確保する

| ルール | 理由 |
|---|---|
| 空き状況の確認はログイン不要 | 希望日時に予約できるか先に確認できる。ログイン後はURLに保持した選択内容を復元する |
| Web予約は30日先まで、開始30分前まで | スタッフの休みを決める負担を抑え、直前の予約に気付いて準備する時間を確保する |
| 予約枠とメニューの所要時間は30分単位 | 営業時間内に施術を終えられる開始時刻を計算しやすくする |
| Webキャンセルは日本時間で前日まで | 当日の変更を店舗が見落とさないよう、当日は電話で受け付ける |

[予約画面](apps/web/src/pages/booking.tsx) · [ログイン後の予約確認](apps/web/src/pages/booking-confirm.tsx) · [取消時の所有者・期限チェック](apps/api/src/services/reservation-list.ts)

### 4. 予約に必要な機能から実装する

会員登録から予約・取消までの流れと、店舗が電話予約を同じ台帳で扱えることを優先しました。予約確認メール、オンライン決済、スタッフごとの権限分けは今後の拡張候補です。

[要件定義とMVPの範囲](docs/requirements.md) · [API一覧と設計判断](docs/api-design.md)

## 技術スタック

| 層 | 技術 |
|---|---|
| フロントエンド | React ＋ TypeScript（Vite）、React Router、TanStack Query、Tailwind CSS ＋ shadcn/ui |
| API | Hono ＋ Zod |
| DB | PostgreSQL（本番は Neon） |
| ORM | Drizzle |
| 認証 | Better Auth（セッション方式） |
| メール | Resend（スタッフ招待・パスワード再設定） |
| デプロイ | Vercel（React と Hono を同一ドメインで公開） |

選定の理由と、比較して選ばなかった技術は [docs/tech-stack.md](docs/tech-stack.md) にまとめています。

## ER図

```mermaid
erDiagram
    user |o--o| customers : "お客様"
    user ||--o| staffs : "スタッフ"
    staffs ||--o{ staff_holidays : "休み"
    customers ||--o{ reservations : "予約"
    menus ||--o{ reservations : "予約"
    staffs ||--o{ reservations : "予約"

    user {
        text id PK
        text name
        text email
        text role "customer または staff"
    }
    customers {
        integer id PK
        text name
        text tel
        text user_id FK,UK "会員の場合だけ"
    }
    staffs {
        integer id PK
        text name
        text user_id FK,UK
        boolean is_active
    }
    staff_holidays {
        integer id PK
        integer staff_id FK
        date date
    }
    menus {
        integer id PK
        text name
        integer duration_minutes "30分単位"
        integer price
        boolean is_active
    }
    reservations {
        integer id PK
        integer customer_id FK
        integer menu_id FK
        integer staff_id FK
        timestamptz started_at
        timestamptz ended_at "予約時点の値"
        integer price "予約時点の値"
        timestamptz canceled_at "空ならキャンセルされていない"
    }
    business_hours {
        integer id PK
        integer day_of_week UK "0=日曜〜6=土曜"
        boolean is_open
        time started_at
        time ended_at
    }
    closures {
        integer id PK
        date date UK
    }
```

- user は認証ライブラリ（Better Auth）が管理するテーブルで、お客様とスタッフの両方のアカウントが入ります
- 電話・来店のお客様は、アカウントを持たない customers として登録します。そのため、予約は常に customers を参照します
- 予約の終了日時と料金は、予約した時点の値を保存します。メニューを後から変更しても、すでに入っている予約は変わりません
- `created_at` と `updated_at` は省略しています。制約とインデックスを含む詳細は [docs/db-design.md](docs/db-design.md) にまとめています

## ローカルでの起動

Node.js と pnpm のバージョンは package.json の volta 欄を参照。Docker Desktop を起動し、初回はルートの .env.example を .env にコピーして、開発用のDBと認証設定を用意します。店舗の公開電話番号は apps/web/.env.local の VITE_SALON_PHONE に設定できます。

```sh
pnpm install --frozen-lockfile
pnpm db:up
pnpm --filter @booking/api db:migrate
pnpm --filter @booking/api db:seed-staff
pnpm dev
```

スタッフ登録は初回のみです。http://localhost:5173 からスタッフでログインし、営業時間とメニューを設定します。お客様の予約は別のブラウザプロファイルで確認できます。

### Neon の開発ブランチを使う場合

Neon CLI でリンクした端末では `pnpm dev` がルートの `.env` にある接続先を使います。開発ブランチを選択してから起動してください。切り替えた場合は開発サーバーを再起動します。スキーマのみで作ったブランチでは、初期スタッフの作成と営業時間・メニューの設定が別途必要です。

ローカルの Docker 用の設定は Git 管理外の `.env.docker` に保存します。`pnpm test` はこのファイルがあれば優先し、接続先がローカルのときだけ DB テストを実行します。シェルで DATABASE_URL を export している場合は先に `unset DATABASE_URL` を実行してください。

## テストとビルド

Docker の PostgreSQL を起動した状態で、リポジトリのルートから実行します。

```sh
pnpm test
pnpm typecheck
pnpm --filter @booking/web lint
pnpm --filter @booking/web build
```

`pnpm test` はテスト専用スキーマにマイグレーションを適用し、認証、予約競合、キャンセル権限、登録失敗時のロールバックを検証してスキーマを削除します。メール送信はモックで確認します。

Neon の準備から Vercel の環境変数、公開後の確認までの流れは [公開手順](docs/deployment.md) にまとめています。
