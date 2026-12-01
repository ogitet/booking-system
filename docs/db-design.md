# DB設計

## 進め方

1. テーブルの洗い出し ← 済み
2. 各テーブルのカラムと型 ← 済み
3. テーブル同士の関係（リレーション） ← 済み
4. 制約とインデックス（排他制約を含む） ← 済み
5. ER図にまとめる（Mermaid） ← 済み

## ER図

`created_at` と `updated_at` はすべてのテーブルにあるため省略している。user は Better Auth が作るテーブルのうち、主なカラムと追加する role だけを書いている。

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
        text role "customer または staff（追加）"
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

`business_hours` と `closures` は、どのテーブルとも線でつながらない（空き枠の計算で読み込まれるだけ）。

## テーブル一覧

### Better Auth が作るテーブル

| テーブル | 保存するもの |
|---|---|
| user | ログインするユーザー（お客様とスタッフの両方）。お客様かスタッフかを表す欄（role）を追加する |
| session | ログイン中のセッション |
| account | パスワードなどのログイン情報 |
| verification | パスワード再設定などのトークン |

### 自分で作るテーブル

| テーブル | 保存するもの | 参照するテーブル（外部キー） |
|---|---|---|
| customers | お客様の名前と電話番号。会員と、電話・来店のお客様の両方 | user（会員の場合だけ。電話・来店のお客様は空） |
| staffs | スタッフのプロフィール（名前など） | user |
| staff_holidays | スタッフ個別の休み（1行に「どのスタッフが、いつ休みか」を1件） | staffs |
| menus | メニュー（カット、カラー、カット＋カラーなど）。所要時間と料金 | なし |
| reservations | 予約（お客様、メニュー、スタッフ、日時） | customers、menus、staffs |
| business_hours | 曜日ごとの営業時間と定休日 | なし |
| closures | 年末年始などの臨時休業日 | なし |

`business_hours` と `closures` は、どのテーブルからも参照されない。空き枠を計算するときに読み込まれるだけである。

## カラム

- `id` は、すべてのテーブルで自動の連番（integer の identity）にする。Better Auth のテーブルは除く
- `created_at` と `updated_at` は、すべてのテーブルに入れる（timestamptz、必須）。以下の表では省略する

### user（Better Auth が作る。追加するカラムだけを書く）

| カラム | 型 | 必須か | 説明 |
|---|---|---|---|
| role | text | 必須 | `customer`（お客様）または `staff`（スタッフ） |

### customers

| カラム | 型 | 必須か | 説明 |
|---|---|---|---|
| id | integer | 必須 | 主キー |
| name | text | 必須 | 名前 |
| tel | text | 必須 | 電話番号 |
| user_id | text | 任意 | user の id。会員の場合だけ入る。電話・来店のお客様は空 |

### staffs

| カラム | 型 | 必須か | 説明 |
|---|---|---|---|
| id | integer | 必須 | 主キー |
| name | text | 必須 | 名前 |
| user_id | text | 必須 | user の id |
| is_active | boolean | 必須 | 在籍中か。「削除」すると false になる（論理削除） |

### staff_holidays

| カラム | 型 | 必須か | 説明 |
|---|---|---|---|
| id | integer | 必須 | 主キー |
| staff_id | integer | 必須 | staffs の id |
| date | date | 必須 | 休みの日。MVPでは1日単位 |

### menus

| カラム | 型 | 必須か | 説明 |
|---|---|---|---|
| id | integer | 必須 | 主キー |
| name | text | 必須 | メニュー名 |
| duration_minutes | integer | 必須 | 所要時間（分）。30分単位 |
| price | integer | 必須 | 料金（円） |
| is_active | boolean | 必須 | 提供中か。「削除」すると false になる（論理削除） |

### reservations

| カラム | 型 | 必須か | 説明 |
|---|---|---|---|
| id | integer | 必須 | 主キー |
| customer_id | integer | 必須 | customers の id |
| menu_id | integer | 必須 | menus の id |
| staff_id | integer | 必須 | staffs の id |
| started_at | timestamptz | 必須 | 開始日時 |
| ended_at | timestamptz | 必須 | 終了日時。予約した時点のメニューの所要時間から計算して保存する |
| price | integer | 必須 | 料金（円）。予約した時点のメニューの料金をコピーして保存する |
| canceled_at | timestamptz | 任意 | キャンセルされた日時。空ならキャンセルされていない |

### business_hours

| カラム | 型 | 必須か | 説明 |
|---|---|---|---|
| id | integer | 必須 | 主キー |
| day_of_week | integer | 必須 | 曜日（0=日曜〜6=土曜） |
| is_open | boolean | 必須 | 営業日か。false なら定休日 |
| started_at | time | 任意 | 開店時刻。定休日は空 |
| ended_at | time | 任意 | 閉店時刻。定休日は空 |

### closures

| カラム | 型 | 必須か | 説明 |
|---|---|---|---|
| id | integer | 必須 | 主キー |
| date | date | 必須 | 臨時休業日 |

## リレーション

| 親 | 子 | 種類 | 子から見て親は必須か | 理由 |
|---|---|---|---|---|
| user | customers | 1対1 | 任意 | 1つのアカウントにお客様は1人。電話・来店のお客様はアカウントを持たない |
| user | staffs | 1対1 | 必須 | 1つのアカウントにスタッフは1人 |
| staffs | staff_holidays | 1対多 | 必須 | 1人のスタッフに休みは複数 |
| customers | reservations | 1対多 | 必須 | 1人のお客様に予約は複数 |
| menus | reservations | 1対多 | 必須 | 1つのメニューに予約は複数 |
| staffs | reservations | 1対多 | 必須 | 1人のスタッフに予約は複数 |

- 1対1は、子の `user_id` にユニーク制約をつけて保証する
- user にはお客様とスタッフの両方のアカウントが入るため、user から見た customers と staffs は「0件か1件」になる
- 件数は親の側から見て決める（子の側から見ると、外部キーはいつも「親は1件」になるため）
- 「何件あるか」と「親が必ずいるか（必須か任意か）」は別の軸として考える

## 判断の理由（ユーザーの回答）

| 論点 | 決定 | 理由 | 選ばなかった案 |
|---|---|---|---|
| スタッフのテーブルに予約日時を持つか | 持たない | スタッフの ID から予約テーブルを参照すれば分かる（同じ情報を2か所に持たない） | — |
| 営業時間と臨時休業 | 別のテーブルにする | 営業時間は「開いている時間」、臨時休業は「閉まっている日」として参照するため。データの形も「毎週のくり返し」と「特定の日付」で違う | — |
| スタッフの休み | 別のテーブル（staff_holidays）にする | 1つの欄には1つの値だけを入れる（第1正規形） | — |
| 会員と電話・来店のお客様 | customers にまとめる | 予約が customers だけを参照すれば済む | 分ける案：customers を見て、いなければ guests を見る、のように毎回2つのテーブルを見に行く必要がある |
| スタッフのログイン | user に統一し、staffs から user につなぐ | user にお客様とスタッフのアカウント情報を集約できる | ログインの仕組みを分ける案：Better Auth を2つ動かすことになる |
| 1回の予約で選べるメニュー | 1つ。組み合わせはセットメニューとして登録する | 実際の美容室でも「カット＋カラー」のようなメニューの一覧になっている | 複数選べる案：MVPとしては複雑になる。将来的に拡張してもよい |
| スタッフの休みの持ち方 | 1行に1人・1日。同じ日に複数のスタッフが休む場合は複数行にする | 1つの欄には1つの値だけを入れる。配列にすると、1人分だけ取り消す操作などがややこしくなる | 配列で持つ案 |
| 休みの単位 | 1日単位 | MVPでは1日単位で十分 | 時刻つき（半休など）：拡張案として残す |
| 予約の終了日時と料金 | 予約した時点の値を reservations に保存する | メニューを後から変更しても、すでに入っている予約は変わらない（お客様との約束を守る）。`updated_at` では変更前の値が残らない | 予約を見るたびにメニューから計算する案 |
| キャンセルの持ち方 | `canceled_at`（日時） | いつキャンセルされたかも分かる | `canceled`（boolean）：いつキャンセルされたかが分からない。`status`：MVPでは複雑になる |
| メニューとスタッフの削除 | `is_active` で非表示にする（論理削除） | 過去の予約が何のメニューで、どのスタッフだったかが残る | 削除を拒否してエラーにする案：そもそもメニューを削除できなくなる |
| 定休日の表し方 | `is_open` を必須にし、開店・閉店の時刻は任意にする | まず `is_open` を見れば営業日かどうかが分かる | — |
| staffs の user_id | 必須 | スタッフは全員ログインする（スタッフの権限は全員同じ） | 任意：ログインしないスタッフがいる場合だが、MVPでは想定しない |
| 営業時間の変更 | 変更したらすぐ反映する | MVPでは十分 | 適用開始日（`effective_from`）を持つ案：「10日後から変わる」に対応できるが、後回し |
| 時間の範囲の書き方 | `'[)'`（終了を含まない） | 連続した予約（10:00〜11:00 と 11:00〜12:00）が、11:00 で重ならない | `'[]'`：11:00 が両方に含まれ、重なっているとみなされる |
| reservations のインデックス | `customer_id` と `started_at` に追加する | 予約履歴と予約一覧の検索が速くなる | — |
| 最初のスタッフの作り方 | シードのスクリプト（`db:seed-staff`）。処理は `createStaff` にまとめ、⑥ のスタッフの追加でも使う。後半（role の変更と staffs の作成）が失敗したら、作ったアカウントを削除する（補償処理） | サーバーを操作できる人しかスタッフを作れないので安全。スタッフの追加でも同じ処理が必要になる | 最初に会員登録した人をスタッフにする案：公開直後に他人が先に登録すると乗っ取られる。SQL で直接作る案：ソルトつきのパスワードのハッシュを手で作れない |
| 会員登録のときの customers の作成 | 2段階に分ける。① Better Auth で会員登録 → ② ログイン済みの状態で `POST /api/me/customer`（電話番号）。customers がまだない会員は正常な状態として扱い、予約確認の画面で電話番号を入力してもらって回復する | 電話番号を普通に POST で送れる。②が失敗しても予約確認の画面で回復できる（Better Auth と自分のコードは別々に DB に書き込むため、1つのトランザクションにできない） | Better Auth のフック：user にも電話番号の列が必要になり、customers と重複する。独自の会員登録 API：後始末などを自前で書く必要があり、手間が増える |

## 制約

### 排他制約（ダブルブッキングの防止）

同じスタッフの、キャンセルされていない予約どうしの時間が重なる行は保存できない。

```sql
-- 「=」と「範囲の重なり」を同じ制約の中で使うための拡張機能
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE reservations
  ADD CONSTRAINT reservations_no_overlap
  EXCLUDE USING gist (
    staff_id WITH =,
    tstzrange(started_at, ended_at, '[)') WITH &&
  ) WHERE (canceled_at IS NULL);
```

- `'[)'` は「開始は含み、終了は含まない」範囲。10:00〜11:00 と 11:00〜12:00 は 11:00 で重ならないので、連続した予約を入れられる
- Drizzle のテーブル定義では書けないため、マイグレーションに SQL を手で追加する

### チェック制約

| テーブル | 条件 |
|---|---|
| reservations | `ended_at` は `started_at` より後 |
| business_hours | `is_open` が true なら、`started_at` と `ended_at` は必須で、`ended_at` は `started_at` より後 |
| business_hours | `day_of_week` は 0〜6 |
| menus | `duration_minutes` は 0 より大きく、30 の倍数（業務ルール：所要時間は30分単位） |
| menus | `price` は 0 以上 |

### ユニーク制約（重複の禁止）

| テーブル | カラム | 理由 |
|---|---|---|
| customers | `user_id` | user とは1対1（空の行は何件あってもよい） |
| staffs | `user_id` | user とは1対1 |
| staff_holidays | （`staff_id`、`date`） | 同じスタッフの同じ日の休みを2回登録しない |
| business_hours | `day_of_week` | 1つの曜日に1行 |
| closures | `date` | 同じ日の臨時休業を2回登録しない |

## インデックス

| テーブル | カラム | 使う画面 |
|---|---|---|
| reservations | （`staff_id`、時間の範囲）※排他制約で自動的に作られる | 予約の日時選択、店舗の予約登録（空き枠の計算） |
| reservations | `customer_id` | マイページの予約履歴 |
| reservations | `started_at` | 店舗の予約一覧 |

- PostgreSQL は、外部キーにインデックスを自動では作らない（MySQL は自動で作る）
- ユニーク制約をつけたカラムには、インデックスが自動で作られる
- 排他制約のインデックスは `staff_id` が先頭なので、スタッフを指定しない検索（予約一覧）には効きにくい。また、キャンセルされていない予約しか含まない

## 実装

- テーブルの定義：[apps/api/src/schema.ts](../apps/api/src/schema.ts)
- マイグレーション：[apps/api/drizzle/](../apps/api/drizzle/)（`0001_reservations_no_overlap.sql` は排他制約を手で書いたもの）
- customers と staffs の `user_id` から user への外部キーは、⑤ 認証で Better Auth のテーブルを作ってから追加する
- DB の構造は `pnpm --filter @booking/api db:generate` でマイグレーションを作り、`db:migrate` で適用して変える。`drizzle-kit push` は使わない（手で書いた排他制約が消される恐れがあるため）

## 後の工程での注意点

- user の role で「お客様かスタッフか」を判断し、お客様がスタッフ用の画面や API を使えないようにする（⑤ 認証）
- 予約一覧やメニューの選択肢では、`is_active` が false のメニューとスタッフを表示しない（⑥ 管理画面、⑦ 予約機能）
- 空き枠の検索では、排他制約と同じ書き方（`tstzrange(started_at, ended_at, '[)') && ...` と `canceled_at IS NULL`）で条件を書く。別の書き方をするとインデックスが使われない（⑦ 予約機能）
- 排他制約に違反したときの PostgreSQL のエラーを受け取り、お客様に「この枠は埋まりました」と表示する（⑦ 予約機能）
