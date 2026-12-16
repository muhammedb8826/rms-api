const { Client } = require('pg');

const c = new Client({
  host: 'localhost',
  port: 5432,
  user: 'postgres',
  password: 'mame',
  database: 'restaurant',
});

c.connect()
  .then(() => c.query('SELECT name, "imageUrl" FROM menu_items ORDER BY name'))
  .then((r) => {
    console.log(JSON.stringify(r.rows, null, 2));
    return c.end();
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
