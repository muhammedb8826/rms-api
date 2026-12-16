const { Client } = require('pg');
require('dotenv').config({ override: false });

async function main() {
  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_NAME || 'restaurant',
  });
  await client.connect();
  console.log('DB', process.env.DB_NAME || 'restaurant');
  const r = await client.query(
    `SELECT table_name FROM information_schema.tables
     WHERE table_schema = 'public' ORDER BY table_name`,
  );
  console.log(r.rows.map((x) => x.table_name));
  await client.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
