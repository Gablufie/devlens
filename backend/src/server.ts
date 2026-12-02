import { fileURLToPath } from 'node:url';
import { initEvaluation } from './evaluation.js';
import { initRag } from './rag.js';
import { aiRouter } from './ai.js';
import express from 'express';
import { authRouter, initAuth } from './auth.js';
import cors from 'cors';
import 'dotenv/config';
import { developerRouter } from './github.js';
import { repositoryRouter } from './repositories.js';
import { pool } from './db.js';

import { portfolioRouter, initPortfolios } from './portfolios.js';
const app = express();
const port = Number(process.env.PORT || 3001);
app.disable('x-powered-by');
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }));
app.use(express.json({limit:'256kb'}));

app.use('/api', async (_req, res, next) => {
  try { await initialize(); next(); }
  catch { res.status(503).json({message:'Database initialization failed'}); }
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'DevLens API', version: '1.0.0-rc.1' });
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

app.use('/api/ai', aiRouter);
app.use('/api/auth', authRouter);
app.use('/api/developers', developerRouter);
app.use('/api/repositories', repositoryRouter);

app.use('/api/portfolios', portfolioRouter);
app.use('/api', (_req, res) => { res.status(404).json({ message: 'API route not found' }); });
if (process.env.NODE_ENV === 'production' && !process.env.VERCEL) {
  const frontend = fileURLToPath(new URL('../../frontend/dist/', import.meta.url));
  app.use(express.static(frontend));
  app.get('/{*path}', (_req, res) => { res.sendFile('index.html', { root: frontend }); });
}
let initialization: Promise<void> | undefined;
function initialize() {
  return initialization ??= (async () => {
    await initAuth();
    await initPortfolios();
    await initRag();
    await initEvaluation();
    await pool.query(`CREATE TABLE IF NOT EXISTS ai_usage_limits (
      bucket TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at TIMESTAMPTZ NOT NULL
    )`);
  })().catch(error => { initialization = undefined; throw error; });
}

if (!process.env.VERCEL) {
await initialize();
app.listen(port, process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`DevLens API running at http://localhost:${port}`);
});

}
export default app;
