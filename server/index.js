const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { Pool, Client } = require('pg');

const DB_USER = process.env.PGUSER || 'postgres';
const DB_PASSWORD = process.env.PGPASSWORD || 'postgres';
const DB_HOST = process.env.PGHOST || 'localhost';
const DB_PORT = process.env.PGPORT ? Number(process.env.PGPORT) : 5432;
const DB_NAME = process.env.PGDATABASE || 'pwa_offline_db';
const APP_PORT = process.env.PORT ? Number(process.env.PORT) : 3000;

const app = express();
app.use(cors());
app.use(bodyParser.json());

async function ensureDatabaseAndTable() {
  const admin = new Client({
    user: DB_USER,
    host: DB_HOST,
    database: 'postgres',
    password: DB_PASSWORD,
    port: DB_PORT,
  });
  await admin.connect();
  const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname=$1', [DB_NAME]);
  if (exists.rowCount === 0) {
    await admin.query(`CREATE DATABASE ${DB_NAME}`);
    console.log(`Created database ${DB_NAME}`);
  }
  await admin.end();

  const pool = new Pool({
    user: DB_USER,
    host: DB_HOST,
    database: DB_NAME,
    password: DB_PASSWORD,
    port: DB_PORT,
  });
  await pool.query(`
    CREATE TABLE IF NOT EXISTS items (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      timestamp TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);
  await pool.end();
  console.log('Ensured items table exists');
}

const pool = new Pool({
  user: DB_USER,
  host: DB_HOST,
  database: DB_NAME,
  password: DB_PASSWORD,
  port: DB_PORT,
});

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e) });
  }
});

app.post('/api/init', async (_req, res) => {
  try {
    await ensureDatabaseAndTable();
    res.json({ ok: true });
  } catch (e) {
    console.error('init error', e);
    res.status(500).json({ ok: false, error: String(e) });
  }
});

app.get('/api/items', async (_req, res) => {
  try {
    const r = await pool.query("SELECT id, name, to_char(timestamp, 'YYYY-MM-DD\"T\"HH24:MI:SSZ') as timestamp FROM items ORDER BY id");
    res.json(r.rows);
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

app.post('/api/items', async (req, res) => {
  try {
    const { name, timestamp } = req.body;
    const r = await pool.query(
      'INSERT INTO items(name, timestamp) VALUES($1, $2) RETURNING id, name, to_char(timestamp, \'YYYY-MM-DD"T"HH24:MI:SSZ\') as timestamp',
      [name, timestamp || new Date()]
    );
    res.status(201).json(r.rows[0]);
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

app.put('/api/items/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { name, timestamp } = req.body;
    await pool.query('UPDATE items SET name = $1, timestamp = $2 WHERE id = $3', [name, timestamp || new Date(), id]);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

app.delete('/api/items/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    await pool.query('DELETE FROM items WHERE id = $1', [id]);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

ensureDatabaseAndTable()
  .then(() => {
    app.listen(APP_PORT, () => console.log(`Backend listening http://localhost:${APP_PORT}`));
  })
  .catch(err => {
    console.error('Failed to start backend', err);
    process.exit(1);
  });
