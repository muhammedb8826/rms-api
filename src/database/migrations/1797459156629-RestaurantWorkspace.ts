import { MigrationInterface, QueryRunner } from 'typeorm';

export class RestaurantWorkspace1797459156629 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(
      `ALTER TABLE restaurant_settings ADD COLUMN preferences jsonb NOT NULL DEFAULT '{}'`,
    );
    await q.query(`CREATE TABLE restaurant_records (
      id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), module varchar(60) NOT NULL,
      fields jsonb NOT NULL, revision integer NOT NULL DEFAULT 1,
      "updatedAt" timestamptz NOT NULL DEFAULT now())`);
    await q.query(
      'CREATE INDEX restaurant_records_module ON restaurant_records(module,"updatedAt")',
    );
  }
  async down(q: QueryRunner) {
    await q.query('DROP TABLE restaurant_records');
    await q.query('ALTER TABLE restaurant_settings DROP COLUMN preferences');
  }
}
