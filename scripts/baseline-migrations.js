/**
 * Marks the InitialSchema migration as already applied without running it.
 * Use on databases that were created with TypeORM synchronize (DB_SYNC=true).
 *
 * Usage: node scripts/baseline-migrations.js
 */
const { Client } = require('pg');
require('dotenv').config({ override: false });

const MIGRATION_NAME = 'InitialSchema1797459156627';
const MIGRATION_TIMESTAMP = 1797459156627;

async function main() {
  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_NAME || 'restaurant',
  });

  await client.connect();

  const tables = await client.query(
    `SELECT 1 FROM information_schema.tables
     WHERE table_schema = 'public' AND table_name = 'users'`,
  );
  if (!tables.rowCount) {
    console.log(
      'No existing schema found. Run `npm run migration:run` instead of baseline.',
    );
    await client.end();
    return;
  }

  await client.query(`
    CREATE TABLE IF NOT EXISTS "migrations" (
      "id" SERIAL PRIMARY KEY,
      "timestamp" bigint NOT NULL,
      "name" character varying NOT NULL
    )
  `);

  const existing = await client.query(
    `SELECT 1 FROM "migrations" WHERE "name" = $1 OR "timestamp" = $2`,
    [MIGRATION_NAME, MIGRATION_TIMESTAMP],
  );

  if (existing.rowCount) {
    console.log(`Migration already baselined: ${MIGRATION_NAME}`);
  } else {
    await client.query(
      `INSERT INTO "migrations" ("timestamp", "name") VALUES ($1, $2)`,
      [MIGRATION_TIMESTAMP, MIGRATION_NAME],
    );
    console.log(`Baselined migration: ${MIGRATION_NAME}`);
  }

  await client.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
