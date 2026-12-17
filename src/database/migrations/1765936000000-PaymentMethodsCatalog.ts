import { MigrationInterface, QueryRunner } from 'typeorm';

export class PaymentMethodsCatalog1765936000000 implements MigrationInterface {
  name = 'PaymentMethodsCatalog1765936000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "payment_methods" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "code" character varying(40) NOT NULL,
        "name" character varying(80) NOT NULL,
        "affectsCashDrawer" boolean NOT NULL DEFAULT false,
        "requiresReference" boolean NOT NULL DEFAULT false,
        "isActive" boolean NOT NULL DEFAULT true,
        "sortOrder" integer NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_payment_methods_code" UNIQUE ("code"),
        CONSTRAINT "PK_payment_methods" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      INSERT INTO "payment_methods"
        ("code", "name", "affectsCashDrawer", "requiresReference", "isActive", "sortOrder")
      VALUES
        ('cash', 'Cash', true, false, true, 0),
        ('card', 'Card', false, true, true, 1),
        ('telebirr', 'Telebirr', false, true, true, 2),
        ('mpesa', 'M-PESA', false, true, true, 3)
      ON CONFLICT ("code") DO NOTHING
    `);

    await queryRunner.query(`
      ALTER TABLE "payments"
        ALTER COLUMN "method" TYPE character varying(40)
        USING "method"::text
    `);

    await queryRunner.query(`
      UPDATE "payments"
      SET "method" = 'telebirr'
      WHERE "method" = 'mobile_wallet'
    `);

    await queryRunner.query(`
      DROP TYPE IF EXISTS "payments_method_enum"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "payments_method_enum" AS ENUM (
        'cash', 'card', 'mobile_wallet', 'split'
      )
    `);

    await queryRunner.query(`
      UPDATE "payments"
      SET "method" = 'mobile_wallet'
      WHERE "method" IN ('telebirr', 'mpesa')
    `);

    await queryRunner.query(`
      UPDATE "payments"
      SET "method" = 'cash'
      WHERE "method" NOT IN ('cash', 'card', 'mobile_wallet', 'split')
    `);

    await queryRunner.query(`
      ALTER TABLE "payments"
        ALTER COLUMN "method" TYPE "payments_method_enum"
        USING "method"::"payments_method_enum"
    `);

    await queryRunner.query(`DROP TABLE IF EXISTS "payment_methods"`);
  }
}
