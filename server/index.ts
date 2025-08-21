import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import { Pool } from 'pg';

const app = express();
app.use(cors());
app.use(bodyParser.json());

// ปรับค่าเชื่อมต่อให้ตรงนี้ได้เลยจ้าา
const pool = new Pool({
  host: 'localhost',
  port: 5432,
  user: 'postgres',
  password: '12345678',
  database: 'postgres'
});

async function ensureTable() {
  const createSql = `
    CREATE TABLE IF NOT EXISTS items (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      timestamp TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `;
  await pool.query(createSql);
  console.log('Ensured table items exists');
}

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e) });
  }
});

// GET all
app.get('/api/items', async (_req, res) => {
  try {
    const r = await pool.query('SELECT id, name, to_char(timestamp, \'YYYY-MM-DD"T"HH24:MI:SSZ\') as timestamp FROM items ORDER BY id');
    res.json(r.rows);
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

// POST create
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

// PUT update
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

// DELETE
app.delete('/api/items/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    await pool.query('DELETE FROM items WHERE id = $1', [id]);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

app.post('/api/init', async (_req, res) => {
  try {
    await ensureTable();
    res.json({ ok: true });
  } catch (e) {
    console.error('init failed', e);
    res.status(500).json({ ok: false, error: String(e) });
  }
});

const PORT = 4201;
ensureTable()
  .then(() => {
    app.listen(PORT, () => console.log(`Backend started on http://localhost:${PORT}`));
  })
  .catch(err => {
    console.error('Failed to ensure table', err);
    process.exit(1);
  });
