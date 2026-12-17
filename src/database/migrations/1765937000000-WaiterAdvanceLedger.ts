import { MigrationInterface, QueryRunner } from 'typeorm';

export class WaiterAdvanceLedger1765937000000 implements MigrationInterface {
  name = 'WaiterAdvanceLedger1765937000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "waiter_float_sessions"
        ADD COLUMN IF NOT EXISTS "settledToHouse" numeric(12,2) NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "customerCollected" numeric(12,2) NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "customerRemitted" numeric(12,2) NOT NULL DEFAULT 0
    `);

    await queryRunner.query(`
      UPDATE "waiter_float_sessions"
      SET "settledToHouse" = COALESCE("salesPaidToHouse", 0)
      WHERE "salesPaidToHouse" IS NOT NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "waiter_float_sessions"
        DROP COLUMN IF EXISTS "salesPaidToHouse"
    `);

    await queryRunner.query(`
      ALTER TABLE "orders"
        ADD COLUMN IF NOT EXISTS "advanceSettledAt" TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS "advanceSettlementAmount" numeric(10,2)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "orders"
        DROP COLUMN IF EXISTS "advanceSettlementAmount",
        DROP COLUMN IF EXISTS "advanceSettledAt"
    `);

    await queryRunner.query(`
      ALTER TABLE "waiter_float_sessions"
        ADD COLUMN IF NOT EXISTS "salesPaidToHouse" numeric(12,2) NOT NULL DEFAULT 0
    `);

    await queryRunner.query(`
      UPDATE "waiter_float_sessions"
      SET "salesPaidToHouse" = COALESCE("settledToHouse", 0)
    `);

    await queryRunner.query(`
      ALTER TABLE "waiter_float_sessions"
        DROP COLUMN IF EXISTS "customerRemitted",
        DROP COLUMN IF EXISTS "customerCollected",
        DROP COLUMN IF EXISTS "settledToHouse"
    `);
  }
}
