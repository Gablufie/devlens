import express from 'express';
import { authRouter, initAuth } from './auth.js';
import cors from 'cors';
import 'dotenv/config';
import { developerRouter } from './github.js';
import { repositoryRouter } from './repositories.js';
import { pool } from './db.js';

const app = express();
const port = Number(process.env.PORT || 3001);
app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'DevLens API', version: '0.6.0' });
});

app.get('/api/db/health', async (_req, res) => {
  try {
    const result = await pool.query('SELECT NOW() AS server_time, current_database() AS database');
    res.json({ status: 'connected', ...result.rows[0] });
  } catch (error) {
    const code = (error as { code?: string }).code;
    console.error('PostgreSQL connection failed:', code || 'Check database configuration');
    res.status(503).json({ status: 'disconnected', message: 'Database connection failed' });
  }
});

app.use('/api/auth', authRouter);
app.use('/api/developers', developerRouter);
app.use('/api/repositories', repositoryRouter);

await initAuth();

app.listen(port, '127.0.0.1', () => {
  console.log(`DevLens API running at http://localhost:${port}`);
});
