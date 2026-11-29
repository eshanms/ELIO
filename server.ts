import express from 'express';
import fs from 'fs';
import path from 'path';
import { createAIProvider } from './src/server/ai/provider.ts';
import { createApp } from './src/server/app.ts';
import { loadConfig } from './src/server/config.ts';
import { initializeDatabase } from './src/server/db.ts';

async function startServer(): Promise<void> {
  const config = loadConfig();
  const database = await initializeDatabase(config.dbPath);
  const aiProvider = createAIProvider(
    config.aiProvider,
    config.hasGeminiKey,
    config.geminiApiKey,
    config.geminiModel,
    config.geminiFallbackModels
  );
  const aiStatus = aiProvider.getStatus();

  const app = createApp(config, database, aiProvider);

  if (config.nodeEnv !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexPath = path.join(distDir, 'index.html');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        if (fs.existsSync(indexPath)) {
          res.sendFile(indexPath);
        } else {
          res.status(404).send('Frontend build not found. Run npm run build.');
        }
      });
    }
  }

  const server = app.listen(config.port, '0.0.0.0', () => {
    const modelLabel = aiStatus.model ? `, model=${aiStatus.model}` : '';
    console.info(
      `[ELIO] Server listening on http://0.0.0.0:${config.port} (env=${config.nodeEnv}, db=${database.status}, ai=${aiStatus.provider}:${aiStatus.mode}${modelLabel})`
    );
    if (aiStatus.statusMessage) {
      console.info(`[ELIO AI] ${aiStatus.statusMessage}`);
    }
  });

  const shutdown = () => {
    console.info('[ELIO] Shutting down gracefully...');
    server.close(() => {
      database.close();
      process.exit(0);
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('[ELIO] Fatal startup error:', err);
  process.exit(1);
});
