import 'dotenv/config';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { IS_DEMO_MODE, PORT, ROOT_DIR } from './server/config.ts';
import { ensureDailyBackupSafe } from './server/database.ts';
import { registerAdminRoutes } from './server/routes/adminRoutes.ts';
import { registerAuthAndUserRoutes } from './server/routes/authAndUsersRoutes.ts';
import { registerFeatureRoutes } from './server/routes/featureRoutes.ts';
import { registerWorkspaceAndProcessRoutes } from './server/routes/workspaceAndProcessRoutes.ts';

async function createServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  const httpServer = http.createServer(app);

  const jsonDefault = express.json({ limit: '10mb' });
  const jsonUploads = express.json({ limit: '25mb' });

  app.use((req, res, next) => {
    if (req.path.startsWith('/api/files/') || req.path.startsWith('/api/ai/')) {
      return jsonUploads(req, res, next);
    }
    return jsonDefault(req, res, next);
  });

  registerAuthAndUserRoutes(app);
  registerWorkspaceAndProcessRoutes(app);
  registerAdminRoutes(app);
  registerFeatureRoutes(app);

  const isProd =
    process.env.NODE_ENV === 'production' &&
    fs.existsSync(path.resolve(ROOT_DIR, 'dist', 'index.html'));

  if (isProd) {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (
            filePath.endsWith(`${path.sep}sw.js`) ||
            filePath.endsWith(`${path.sep}registerSW.js`)
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (filePath.endsWith('.webmanifest')) {
            res.setHeader(
              'Content-Type',
              'application/manifest+json; charset=utf-8'
            );
          }
        },
      })
    );
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Rota de API não encontrada.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  ensureDailyBackupSafe();
  const backupTimer = setInterval(ensureDailyBackupSafe, 6 * 60 * 60 * 1000);
  backupTimer.unref?.();

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(
      `EXPORT_FLOW Server (SQLite) ativo em http://0.0.0.0:${PORT} (${isProd ? 'production' : 'development'}${IS_DEMO_MODE ? ', DEMO_MODE' : ''})`
    );
  });
}

void createServer();
