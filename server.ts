import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { Readable } from 'stream';
import { fileURLToPath } from 'url';
import {
  extractInstagramMedia,
  isAllowedInstagramCdnUrl,
  sanitizeDownloadFilename,
} from './src/server/instagramExtractor.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));

  // Allow cross-origin API calls from GitHub Pages or Render frontends
  app.use('/api', (req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    const origin = req.headers.origin;
    if (origin) {
      try {
        const parsedOrigin = new URL(origin);
        const host = parsedOrigin.hostname.toLowerCase();
        const isAllowedOrigin =
          host.endsWith('.github.io') ||
          host.endsWith('.onrender.com') ||
          host === 'localhost' ||
          host === '127.0.0.1';
        if (isAllowedOrigin) {
          res.setHeader('Access-Control-Allow-Origin', origin);
          res.setHeader('Vary', 'Origin');
          res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
        }
      } catch {
        // Ignore invalid origin header
      }
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'InstaKosh', developer: 'Awasthi Pradeep' });
  });

  app.get('/googleaac11868e59f7192.html', (_req, res) => {
    res.type('text/html; charset=utf-8').send('google-site-verification: googleaac11868e59f7192.html');
  });

  app.post('/api/instagram/extract', async (req, res) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
    const result = await extractInstagramMedia(rawUrl);
    if (!result.ok) {
      const status =
        result.errorCode === 'INVALID_URL' || result.errorCode === 'UNSUPPORTED_HOST' ? 400 : 422;
      res.status(status).json(result);
      return;
    }
    res.json(result);
  });

  app.get('/api/instagram/proxy-download', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const rawFilename = typeof req.query.filename === 'string' ? req.query.filename : 'instakosh_media';
    const isInline = req.query.inline === '1';

    const check = isAllowedInstagramCdnUrl(rawUrl);
    if (!check.valid || !check.parsed) {
      res.status(400).json({ error: 'Only verified Instagram CDN media URLs are permitted.' });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);

    try {
      const upstreamHeaders: Record<string, string> = {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Referer: 'https://www.instagram.com/',
      };
      if (isInline && typeof req.headers.range === 'string') {
        upstreamHeaders.Range = req.headers.range;
      }

      let currentTarget = check.parsed;
      let upstream: Response | null = null;
      for (let hop = 0; hop < 3; hop++) {
        const resHop = await fetch(currentTarget.toString(), {
          headers: upstreamHeaders,
          redirect: 'manual',
          signal: controller.signal,
        });
        const location = resHop.headers.get('location');
        if (location && resHop.status >= 300 && resHop.status < 400) {
          const nextUrl = new URL(location, currentTarget).toString();
          const nextCheck = isAllowedInstagramCdnUrl(nextUrl);
          if (!nextCheck.valid || !nextCheck.parsed) {
            res.status(400).json({ error: 'Redirected media URL is not an allowed Instagram CDN host.' });
            return;
          }
          currentTarget = nextCheck.parsed;
          continue;
        }
        upstream = resHop;
        break;
      }

      if (!upstream || (!upstream.ok && upstream.status !== 206) || !upstream.body) {
        res.status(502).json({ error: 'Upstream Instagram CDN declined the download request.' });
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
      if (!contentType.startsWith('video/') && !contentType.startsWith('image/')) {
        res.status(415).json({ error: 'Unsupported media content type.' });
        return;
      }

      const fallbackExt = contentType.startsWith('video/') ? 'mp4' : 'jpg';
      const safeName = sanitizeDownloadFilename(rawFilename, fallbackExt);

      res.status(upstream.status === 206 ? 206 : 200);
      res.setHeader('Content-Type', contentType);
      res.setHeader(
        'Content-Disposition',
        isInline ? `inline; filename="${safeName}"` : `attachment; filename="${safeName}"`
      );
      res.setHeader('Cache-Control', 'no-store');

      const acceptRanges = upstream.headers.get('accept-ranges');
      if (acceptRanges) res.setHeader('Accept-Ranges', acceptRanges);
      const contentRange = upstream.headers.get('content-range');
      if (contentRange) res.setHeader('Content-Range', contentRange);
      const contentLength = upstream.headers.get('content-length');
      if (contentLength) res.setHeader('Content-Length', contentLength);

      const nodeStream = Readable.fromWeb(
        upstream.body as unknown as import('stream/web').ReadableStream
      );
      nodeStream.on('error', () => {
        if (!res.headersSent) {
          res.status(502).end();
        } else {
          res.end();
        }
      });
      nodeStream.pipe(res);
    } catch {
      if (!res.headersSent) {
        res.status(502).json({ error: 'Failed to stream media from Instagram CDN.' });
      }
    } finally {
      clearTimeout(timer);
    }
  });

  // Safe JSON error handler
  app.use(
    (
      err: Error,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      if (err instanceof SyntaxError) {
        res.status(400).json({ error: 'Invalid JSON request payload' });
        return;
      }
      res.status(500).json({ error: 'Internal server error' });
    }
  );

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtmlPath = path.join(distDir, 'index.html');
    const rawVerification = (process.env.GOOGLE_SITE_VERIFICATION || '').trim();
    const safeVerification = /^[A-Za-z0-9_-]{10,128}$/.test(rawVerification)
      ? rawVerification
      : '';
    const rawAppUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
    let safeAppUrl = '';
    if (rawAppUrl) {
      try {
        const parsedAppUrl = new URL(rawAppUrl);
        if (parsedAppUrl.protocol === 'https:' || parsedAppUrl.protocol === 'http:') {
          safeAppUrl = parsedAppUrl.origin;
        }
      } catch {
        // Ignore invalid APP_URL
      }
    }

    let cachedIndexHtml: string | null = null;
    if (fs.existsSync(indexHtmlPath)) {
      let html = fs.readFileSync(indexHtmlPath, 'utf-8');
      if (safeAppUrl) {
        html = html.replaceAll('https://instagram-story-download.onrender.com', safeAppUrl);
      }
      if (safeVerification) {
        html = html.replace(
          '</head>',
          `    <meta name="google-site-verification" content="${safeVerification}" />\n  </head>`
        );
      }
      cachedIndexHtml = html;
    }

    app.use(
      express.static(distDir, {
        index: false,
        setHeaders(res, filePath) {
          if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          } else if (path.basename(filePath) === 'sw.js') {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      if (cachedIndexHtml) {
        res.type('html').send(cachedIndexHtml);
      } else if (fs.existsSync(indexHtmlPath)) {
        res.sendFile(indexHtmlPath);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`InstaKosh server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
