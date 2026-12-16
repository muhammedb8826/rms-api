const { Client } = require('pg');
require('dotenv').config();

const dbName = process.argv[2] || 'restaurant_migrate_tmp';

async function main() {
  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: 'postgres',
  });
  await client.connect();
  const exists = await client.query(
    'SELECT 1 FROM pg_database WHERE datname = $1',
    [dbName],
  );
  if (exists.rowCount) {
    await client.query(
      `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
      [dbName],
    );
    await client.query(`DROP DATABASE "${dbName}"`);
  }
  await client.query(`CREATE DATABASE "${dbName}"`);
  await client.end();
  console.log(`Created database ${dbName}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
