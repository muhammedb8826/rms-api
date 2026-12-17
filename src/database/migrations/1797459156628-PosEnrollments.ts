import { MigrationInterface, QueryRunner } from 'typeorm';

export class PosEnrollments1797459156628 implements MigrationInterface {
  async up(runner: QueryRunner) {
    await runner.query(`
      CREATE TABLE "pos_enrollments" (
        "userId" uuid PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
        "keyHash" varchar NOT NULL,
        "pinHash" varchar NOT NULL,
        "failures" integer NOT NULL DEFAULT 0,
        "expiresAt" timestamptz NOT NULL
      )
    `);
  }

  async down(runner: QueryRunner) {
    await runner.query('DROP TABLE "pos_enrollments"');
  }
}
