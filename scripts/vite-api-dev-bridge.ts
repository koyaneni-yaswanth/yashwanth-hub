/**
 * Local development bridge: serves the Vercel functions in `api/` from the Vite
 * dev server, so `npm run dev` behaves like production (same routes, same
 * vercel.json rewrites, same env vars from .env.local). Dev only; never part
 * of the production build.
 *
 * Owner mode: with LOCAL_DEV_AI_OWNER=1 in .env.local, requests from this
 * machine's loopback interface that are not cross-site are treated as the owner
 * (see isLocalDevOwnerRequest in api/_lib/db.ts), so the AI works locally
 * without a cloud sign-in, using server env keys only.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { loadEnv, type Plugin } from 'vite';

interface VercelRewrite {
  source: string;
  destination: string;
}

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function parseBody(raw: string, contentType: string): unknown {
  if (!raw) return undefined;
  if (contentType.includes('application/json')) {
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  }
  if (contentType.includes('application/x-www-form-urlencoded')) {
    return Object.fromEntries(new URLSearchParams(raw));
  }
  return raw;
}

function isOwnerRequest(req: IncomingMessage, ownerModeOn: boolean): boolean {
  if (!ownerModeOn) return false;
  if (!LOOPBACK.has(req.socket.remoteAddress || '')) return false;
  // A page on another site can still make the browser send requests to localhost: refuse those.
  const origin = req.headers.origin;
  if (origin && !LOCAL_ORIGIN.test(origin)) return false;
  const site = req.headers['sec-fetch-site'];
  if (site === 'cross-site') return false;
  return true;
}

export function apiDevBridge(): Plugin {
  return {
    name: 'yashwanth-api-dev-bridge',
    apply: 'serve',
    configureServer(server) {
      const root = server.config.root;
      const env = loadEnv(server.config.mode, root, '');
      for (const [key, value] of Object.entries(env)) {
        if (process.env[key] === undefined) process.env[key] = value;
      }
      const ownerModeOn = env.LOCAL_DEV_AI_OWNER === '1';

      let rewrites: VercelRewrite[] = [];
      try {
        const vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
        rewrites = (vercel.rewrites || []).filter((r: VercelRewrite) => r.source.startsWith('/api/'));
      } catch {
        rewrites = [];
      }

      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
        const url = new URL(req.url || '/', 'http://localhost');
        if (!url.pathname.startsWith('/api/')) return next();

        let pathname = url.pathname;
        const query = new URLSearchParams(url.search);
        const rewrite = rewrites.find((r) => r.source === pathname);
        if (rewrite) {
          const dest = new URL(rewrite.destination, 'http://localhost');
          pathname = dest.pathname;
          dest.searchParams.forEach((value, key) => {
            if (!query.has(key)) query.set(key, value);
          });
        }

        const rel = pathname.replace(/^\/api\//, '').replace(/\/$/, '');
        const segments = rel.split('/');
        const res2 = res as ServerResponse & Record<string, any>;
        const sendJson = (code: number, payload: unknown) => {
          res.statusCode = code;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(payload));
        };
        if (!/^[A-Za-z0-9_\-/]+$/.test(rel) || segments.some((s) => !s || s.startsWith('_') || s === '..')) {
          return sendJson(404, { error: 'Not Found' });
        }
        const file = [path.join(root, 'api', `${rel}.ts`), path.join(root, 'api', rel, 'index.ts')].find((f) =>
          fs.existsSync(f)
        );
        if (!file) return sendJson(404, { error: 'Not Found', route: pathname });

        try {
          const mod = await server.ssrLoadModule(file);
          const handler = mod.default;
          if (typeof handler !== 'function') return sendJson(500, { error: 'Route has no default export' });

          const reqAny = req as IncomingMessage & Record<string, any>;
          const queryObj: Record<string, string | string[]> = {};
          for (const key of new Set(query.keys())) {
            const all = query.getAll(key);
            queryObj[key] = all.length > 1 ? all : all[0];
          }
          reqAny.query = queryObj;
          reqAny.__localDevOwner = isOwnerRequest(req, ownerModeOn);

          const bodyParserOff = mod.config?.api?.bodyParser === false;
          if (!bodyParserOff && req.method !== 'GET' && req.method !== 'HEAD') {
            const raw = await readBody(req);
            reqAny.rawBody = raw;
            reqAny.body = parseBody(raw, String(req.headers['content-type'] || ''));
          }

          res2.status = (code: number) => {
            res.statusCode = code;
            return res2;
          };
          res2.json = (payload: unknown) => {
            if (!res.getHeader('Content-Type')) res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify(payload));
            return res2;
          };
          res2.send = (payload: unknown) => {
            if (payload !== null && typeof payload === 'object' && !Buffer.isBuffer(payload)) return res2.json(payload);
            res.end(payload as any);
            return res2;
          };
          res2.redirect = (codeOrUrl: number | string, maybeUrl?: string) => {
            const code = typeof codeOrUrl === 'number' ? codeOrUrl : 307;
            const location = typeof codeOrUrl === 'string' ? codeOrUrl : maybeUrl || '/';
            res.statusCode = code;
            res.setHeader('Location', location);
            res.end();
            return res2;
          };

          await handler(reqAny, res2);
        } catch (err: any) {
          server.config.logger.error(`[api-dev-bridge] ${pathname}: ${err?.stack || err}`);
          if (!res.headersSent) sendJson(500, { error: 'Local API error', message: String(err?.message || err) });
          else if (!res.writableEnded) res.end();
        }
      });
    },
  };
}
