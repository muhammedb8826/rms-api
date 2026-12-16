import { MigrationInterface, QueryRunner } from 'typeorm';

export class SettingsPrintTemplates1765932000000
  implements MigrationInterface
{
  name = 'SettingsPrintTemplates1765932000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "restaurant_settings" ADD "address" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "restaurant_settings" ADD "phone" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "restaurant_settings" ADD "email" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "restaurant_settings" ADD "receiptHeader" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "restaurant_settings" ADD "invoiceTitle" character varying NOT NULL DEFAULT 'Tax Invoice'`,
    );
    await queryRunner.query(
      `ALTER TABLE "restaurant_settings" ADD "invoiceNotes" text`,
    );
    await queryRunner.query(
      `ALTER TABLE "restaurant_settings" ADD "kotHeader" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "restaurant_settings" ADD "kotFooter" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "restaurant_settings" ADD "printPaperWidthMm" integer NOT NULL DEFAULT '80'`,
    );
    await queryRunner.query(
      `ALTER TABLE "restaurant_settings" ADD "printShowLogo" boolean NOT NULL DEFAULT true`,
    );
    await queryRunner.query(
      `ALTER TABLE "restaurant_settings" ADD "printShowTaxBreakdown" boolean NOT NULL DEFAULT true`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "restaurant_settings" DROP COLUMN "printShowTaxBreakdown"`,
    );
    await queryRunner.query(
      `ALTER TABLE "restaurant_settings" DROP COLUMN "printShowLogo"`,
    );
    await queryRunner.query(
      `ALTER TABLE "restaurant_settings" DROP COLUMN "printPaperWidthMm"`,
    );
    await queryRunner.query(
      `ALTER TABLE "restaurant_settings" DROP COLUMN "kotFooter"`,
    );
    await queryRunner.query(
      `ALTER TABLE "restaurant_settings" DROP COLUMN "kotHeader"`,
    );
    await queryRunner.query(
      `ALTER TABLE "restaurant_settings" DROP COLUMN "invoiceNotes"`,
    );
    await queryRunner.query(
      `ALTER TABLE "restaurant_settings" DROP COLUMN "invoiceTitle"`,
    );
    await queryRunner.query(
      `ALTER TABLE "restaurant_settings" DROP COLUMN "receiptHeader"`,
    );
    await queryRunner.query(
      `ALTER TABLE "restaurant_settings" DROP COLUMN "email"`,
    );
    await queryRunner.query(
      `ALTER TABLE "restaurant_settings" DROP COLUMN "phone"`,
    );
    await queryRunner.query(
      `ALTER TABLE "restaurant_settings" DROP COLUMN "address"`,
    );
  }
}
