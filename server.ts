import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

interface PackBundle {
  CENTRAL: { version: string; schemes: unknown[] };
  WB: { version: string; schemes: unknown[] };
  AS: { version: string; schemes: unknown[] };
}

function loadSamplePacks(): PackBundle {
  const packPath = path.resolve(__dirname, 'src', 'packs', 'sample_packs.json');
  const raw = fs.readFileSync(packPath, 'utf-8');
  return JSON.parse(raw) as PackBundle;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'yojana-sathi' });
  });

  // Pack API: GET /api/packs/:state/version and /api/packs/:state/latest
  app.get('/api/packs/:state/version', (req: Request, res: Response) => {
    const stateKey = String(req.params.state || '').toUpperCase();
    if (stateKey !== 'CENTRAL' && stateKey !== 'WB' && stateKey !== 'AS') {
      res.status(404).json({ error: 'Unknown pack state' });
      return;
    }
    const packs = loadSamplePacks();
    res.json({ state: stateKey, version: packs[stateKey].version });
  });

  app.get('/api/packs/:state/latest', (req: Request, res: Response) => {
    const stateKey = String(req.params.state || '').toUpperCase();
    if (stateKey !== 'CENTRAL' && stateKey !== 'WB' && stateKey !== 'AS') {
      res.status(404).json({ error: 'Unknown pack state' });
      return;
    }
    const packs = loadSamplePacks();
    res.json(packs[stateKey]);
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Yojana Sathi server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
