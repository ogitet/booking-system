-- Custom SQL migration file, put your code below! --
-- ダブルブッキングの防止：同じスタッフの、キャンセルされていない予約どうしの時間が重なる行は保存できない
-- Drizzle のテーブル定義では排他制約を書けないため、手で書いている（docs/db-design.md の「排他制約」を参照）

-- 「=」と「範囲の重なり（&&）」を同じ制約の中で使うための拡張機能
CREATE EXTENSION IF NOT EXISTS btree_gist;
--> statement-breakpoint
ALTER TABLE "reservations"
  ADD CONSTRAINT "reservations_no_overlap"
  EXCLUDE USING gist (
    "staff_id" WITH =,
    tstzrange("started_at", "ended_at", '[)') WITH &&
  ) WHERE ("canceled_at" IS NULL);
