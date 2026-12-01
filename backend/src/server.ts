import express from 'express';
import cors from 'cors';
import 'dotenv/config';

const app = express();
const port = Number(process.env.PORT || 3001);
app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'DevLens API', version: '0.1.0' });
});
app.listen(port, '127.0.0.1', () => {
  console.log(`DevLens API running at http://localhost:${port}`);
});
