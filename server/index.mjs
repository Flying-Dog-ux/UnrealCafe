import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import compression from 'compression';
import { SECTIONS, SITE } from './content.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const PUBLIC = path.join(ROOT, 'public');

const isDev = process.argv.includes('--dev') || process.env.NODE_ENV === 'development';
const PORT = Number(process.env.PORT || 5173);
const HOST = process.env.HOST || '127.0.0.1';

const app = express();
app.disable('x-powered-by');
app.use(compression());
app.use(express.json({ limit: '32kb' }));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

/* ── API ─────────────────────────────────────────────────────────────── */

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'unreal-cafe',
    mode: isDev ? 'development' : 'production',
    uptime: Math.round(process.uptime()),
    time: new Date().toISOString(),
  });
});

/** Room data for the four cups / four routes. */
app.get('/api/sections', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ site: SITE, sections: SECTIONS });
});

app.get('/api/sections/:slug', (req, res) => {
  const section = SECTIONS.find((s) => s.slug === req.params.slug);
  if (!section) {
    res.status(404).json({ error: 'room_not_found', message: '这间房间还没有被冲煮出来。' });
    return;
  }
  res.json({ section });
});

/** A tiny, honest health probe for the model asset. */
app.get('/api/scene', async (req, res) => {
  const fs = await import('node:fs/promises');
  const modelPath = path.join(PUBLIC, 'models', 'cafe.glb');
  try {
    const stat = await fs.stat(modelPath);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      model: '/models/cafe.glb',
      bytes: stat.size,
      modified: stat.mtime.toISOString(),
      camera: 'blender-camera-01',
      cupCount: 4,
    });
  } catch {
    res.status(503).json({ error: 'model_missing', message: '咖啡机还在预热，场景模型尚未生成。' });
  }
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'not_found', message: '这里只有咖啡渍。' });
});

/* ── Frontend ────────────────────────────────────────────────────────── */

if (isDev) {
  const { createServer } = await import('vite');
  const vite = await createServer({
    root: ROOT,
    server: { middlewareMode: true, host: HOST, port: PORT },
    appType: 'spa',
  });
  app.use(vite.middlewares);
} else {
  app.use(
    express.static(DIST, {
      index: false,
      maxAge: '1h',
      setHeaders(res, filePath) {
        if (filePath.endsWith('index.html')) res.setHeader('Cache-Control', 'no-cache');
        if (/\.(glb|woff2|png|jpe?g|webp|svg)$/.test(filePath)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    }),
  );
  // SPA fallback: every non-API GET renders the shell. Only real-looking
  // static assets skip it, so a friend id containing a dot can still route.
  const ASSET_PATH = /\.(?:js|mjs|css|map|json|glb|gltf|hdr|png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf|mp4|webm|mp3|wav|ogg|txt|xml)$/i;
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (ASSET_PATH.test(req.path)) return next();
    res.sendFile(path.join(DIST, 'index.html'));
  });
}

/* ── Errors ──────────────────────────────────────────────────────────── */

app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    res.status(404).json({ error: 'not_found' });
    return;
  }
  res.status(404).type('text/plain; charset=utf-8').send('404 · 这杯咖啡不存在');
});

app.use((err, req, res, next) => {
  console.error('[server]', err);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: 'internal_error' });
});

const server = app.listen(PORT, HOST, () => {
  console.log(`\n  ☕  UNREAL CAFE · ${isDev ? 'development' : 'production'}`);
  console.log(`      http://${HOST}:${PORT}\n`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1500).unref();
  });
}
