import { MigrationInterface, QueryRunner } from 'typeorm';
export class SharedTerminals1797460156629 implements MigrationInterface {
  async up(r: QueryRunner) {
    await r.query(`CREATE TABLE pos_terminals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name varchar NOT NULL, digest varchar UNIQUE NOT NULL,
 "expiresAt" timestamptz NOT NULL, seats jsonb NOT NULL DEFAULT '{}',session jsonb)`);
  }
  async down(r: QueryRunner) {
    await r.query('DROP TABLE pos_terminals');
  }
}
