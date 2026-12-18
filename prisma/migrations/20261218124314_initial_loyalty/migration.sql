BEGIN;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "movement_type" AS ENUM ('STAMP', 'REDEEM');

-- CreateTable
CREATE TABLE "businesses" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "reward_name" TEXT NOT NULL,
    "stamps_required" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "businesses_positive_cost" CHECK ("stamps_required" > 0),
    CONSTRAINT "businesses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "business_id" UUID NOT NULL,
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "card_code" TEXT NOT NULL,
    "stamp_balance" INTEGER NOT NULL DEFAULT 0,
    "reward_cycle" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customers_nonnegative_balance" CHECK ("stamp_balance" >= 0),
    CONSTRAINT "customers_positive_cycle" CHECK ("reward_cycle" >= 1),
    CONSTRAINT "customers_pkey" PRIMARY KEY ("business_id","id")
);

-- CreateTable
CREATE TABLE "movements" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "business_id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "type" "movement_type" NOT NULL,
    "stamp_delta" INTEGER NOT NULL,
    "reward_cycle" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "movements_positive_cycle" CHECK ("reward_cycle" >= 1),
    CONSTRAINT "movements_valid_delta" CHECK (
        ("type" = 'STAMP' AND "stamp_delta" = 1) OR
        ("type" = 'REDEEM' AND "stamp_delta" < 0)
    ),
    CONSTRAINT "movements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "businesses_slug_key" ON "businesses"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "customers_business_id_card_code_key" ON "customers"("business_id", "card_code");

-- CreateIndex
CREATE INDEX "movements_customer_history_idx" ON "movements"("business_id", "customer_id", "created_at", "id");

-- CreateIndex
CREATE INDEX "movements_business_history_idx" ON "movements"("business_id", "created_at", "id");

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "movements" ADD CONSTRAINT "movements_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "movements" ADD CONSTRAINT "movements_business_id_customer_id_fkey" FOREIGN KEY ("business_id", "customer_id") REFERENCES "customers"("business_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Stamps may repeat, but each cycle closes with at most one redemption.
CREATE UNIQUE INDEX "movements_one_redemption_per_cycle"
    ON "movements" ("business_id", "customer_id", "reward_cycle")
    WHERE "type" = 'REDEEM';

CREATE FUNCTION reject_movement_changes() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Movement history is append-only' USING ERRCODE = '23514';
END;
$$;

CREATE TRIGGER movements_append_only
    BEFORE UPDATE OR DELETE OR TRUNCATE ON "movements"
    FOR EACH STATEMENT EXECUTE FUNCTION reject_movement_changes();

COMMIT;
