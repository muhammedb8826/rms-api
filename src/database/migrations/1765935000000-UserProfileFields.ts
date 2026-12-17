import { MigrationInterface, QueryRunner } from 'typeorm';

export class UserProfileFields1765935000000 implements MigrationInterface {
  name = 'UserProfileFields1765935000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
        ADD COLUMN IF NOT EXISTS "phone" character varying(40),
        ADD COLUMN IF NOT EXISTS "avatarUrl" character varying(500),
        ADD COLUMN IF NOT EXISTS "address" text,
        ADD COLUMN IF NOT EXISTS "hireDate" date,
        ADD COLUMN IF NOT EXISTS "employmentType" character varying(40),
        ADD COLUMN IF NOT EXISTS "notes" text,
        ADD COLUMN IF NOT EXISTS "assignedTableIds" jsonb
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
        DROP COLUMN IF EXISTS "assignedTableIds",
        DROP COLUMN IF EXISTS "notes",
        DROP COLUMN IF EXISTS "employmentType",
        DROP COLUMN IF EXISTS "hireDate",
        DROP COLUMN IF EXISTS "address",
        DROP COLUMN IF EXISTS "avatarUrl",
        DROP COLUMN IF EXISTS "phone"
    `);
  }
}
