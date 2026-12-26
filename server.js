'use strict';

/**
 * Local preview server — mirrors what Vercel does, so `/api/enroll` and
 * `/api/notify` behave exactly like production before you deploy.
 *
 *   npm install
 *   cp .env.example .env      (then either set EMAIL_DRY_RUN=true, or fill in
 *                              RESEND_API_KEY / SMTP_USER + SMTP_PASS)
 *   npm run dev
 *
 * Static files come from the repo root; /api/* hits the same handlers Vercel
 * runs. No build step, no framework.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 8000);
const HOST = process.env.HOST || '0.0.0.0';

// ── Tiny .env loader (no dotenv dependency) ──────────────────────────────
(function loadEnv() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  fs.readFileSync(envPath, 'utf8')
    .split('\n')
    .forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) return;
      const eq = trimmed.indexOf('=');
      if (eq === -1) return;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (key && process.env[key] === undefined) process.env[key] = value;
    });
  console.log('[env] loaded .env');
})();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2'
};

const API = {
  '/api/enroll': require('./api/enroll'),
  '/api/pool': require('./api/pool'),
  '/api/quick-inquiry': require('./api/quick-inquiry'),
  '/go/discord': require('./api/go-discord'),
  '/go/class': require('./api/go-class')
};

/** Minimal req/res shims matching the Vercel signature the handlers expect. */
function runApi(handler, req, res, body) {
  req.body = body;
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (payload) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(payload));
  };

  Promise.resolve(handler(req, res)).catch((error) => {
    console.error('[api] unhandled error', error);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ ok: false, error: 'Server error' }));
    }
  });
}

function readBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) req.destroy(); // 1 MB ceiling
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (error) {
        resolve({});
      }
    });
  });
}

function serveStatic(req, res) {
  let pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (pathname.endsWith('/')) pathname += 'index.html';

  if (
    pathname === '/server.js' ||
    pathname === '/lib/email.js' ||
    pathname === '/lib/templates.js' ||
    pathname === '/package.json' ||
    pathname.startsWith('/scripts/') ||
    pathname.startsWith('/tests/') ||
    pathname.startsWith('/security/')
  ) {
    res.statusCode = 404;
    res.end('Not found');
    return;
  }

  const filePath = path.join(ROOT, pathname);
  // Never serve outside the repo.
  if (!filePath.startsWith(ROOT)) {
    res.statusCode = 403;
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      // Clean URLs: /fees → /fees.html, like Vercel's cleanUrls.
      const htmlPath = filePath + '.html';
      if (fs.existsSync(htmlPath)) {
        fs.readFile(htmlPath, (err2, html) => {
          if (err2) {
            res.statusCode = 500;
            res.end('Server error');
            return;
          }
          res.setHeader('Content-Type', MIME['.html']);
          res.end(html);
        });
        return;
      }
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(
        '<!doctype html><meta charset="utf-8"><title>Not found</title>' +
          '<body style="font-family:system-ui;padding:48px;text-align:center">' +
          '<h1 style="font-size:22px">404 — not found</h1>' +
          '<p><a href="/">Back to the program</a></p></body>'
      );
      return;
    }
    res.setHeader('Content-Type', MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;

  if (API[pathname]) {
    const body = req.method === 'POST' ? await readBody(req) : {};
    runApi(API[pathname], req, res, body);
    return;
  }

  if (pathname.startsWith('/api/')) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ ok: false, error: 'No such endpoint' }));
    return;
  }

  serveStatic(req, res);
});

server.listen(PORT, HOST, () => {
  console.log(`\n  CSDA · Bookreative Edition`);
  console.log(`  → http://localhost:${PORT}\n`);
  if (process.env.EMAIL_DRY_RUN === 'true') {
    console.log('  EMAIL_DRY_RUN=true — enrollments log to this terminal, no mail is sent.\n');
  }
});
