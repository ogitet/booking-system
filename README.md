# booking-system

美容室向けの予約管理システム（ポートフォリオ用）

## 概要

- **お客様向け画面**: 空き枠を確認して予約・キャンセルできる
- **店舗向け管理画面**: 予約一覧・メニュー・営業時間・スタッフを管理できる

## 技術スタック

| 層 | 技術 |
|---|---|
| フロントエンド | React ＋ TypeScript（Vite）、React Router、TanStack Query、Tailwind CSS ＋ shadcn/ui |
| API | Hono ＋ Zod |
| DB | PostgreSQL（本番は Neon） |
| ORM | Drizzle |
| 認証 | Better Auth（セッション方式） |
| デプロイ | Vercel |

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

## このアプリで見せたいスキル

- 認証・権限（お客様とスタッフで、見られる画面とできる操作を分ける）
- リレーショナルDBの設計
- API設計とバリデーション
- 業務ロジック（空き枠計算、ダブルブッキング防止）
- デプロイと運用

## 設計で重視したこと

### 1. ダブルブッキングを起こさない

予約システムで最も重要な品質と考え、要件の段階から防ぐ仕組みを組み込んでいます。

- 予約を確定するときに、サーバー側でその枠がまだ空いているかを再確認する（確認画面を見ている間に、他の人が同じ枠を予約する場合に備える）
- アプリのチェックをすり抜けた場合に備えて、PostgreSQL の排他制約で「同じスタッフの、時間が重なる予約」を DB が保存しないようにする（2人が同時に確定ボタンを押した場合も防げる）
- 電話や来店で受けた予約も、管理画面から同じシステムに登録する
- 指名なしの予約は、確定と同時にスタッフを自動で割り当てる（担当が未定の予約が重なることを防ぐ）

### 2. MVPの範囲を「予約ができるか」で絞る

機能ごとに「この機能がなくても予約はできるか」で判断し、予約確認メール、スタッフの権限の区別、決済などは後回しにしました。何を作らないかとその理由は [docs/requirements.md](docs/requirements.md) にまとめています。

### 3. お店の運用に合わせたルールにする

| ルール | 理由 |
|---|---|
| キャンセルは前日まで | 当日にシステムからキャンセルされると、スタッフが気付けない可能性がある |
| 予約できるのは30日先まで | 期間が長いほど、スタッフの休みを先まで決めておく必要があるため |
| 予約枠とメニューの所要時間は30分単位 | 単位をそろえることで、空き枠の計算をシンプルにするため |

### 4. お客様の手間を減らす

空き枠はログインせずに確認できます。ログインを求めるのは、予約を確定する直前です。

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

## 検証と公開準備

- `pnpm test` はローカルPostgreSQLにテスト専用スキーマを作り、マイグレーション、認証、同時予約、取消権限などを検証してスキーマを削除します。
- `pnpm typecheck`、`pnpm --filter @booking/web lint`、`pnpm --filter @booking/web build` で型・静的解析・ビルドを確認します。
- MVPのローカル検証まで完了しました。公開作業は [公開手順](docs/deployment.md) を参照してください。
