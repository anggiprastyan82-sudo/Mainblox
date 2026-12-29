import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '512kb' }));

// Baseline security headers (avoid X-Frame-Options so AI Studio iframe preview works)
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Simple in-memory sliding-window rate limiter per IP
type Bucket = { count: number; resetAt: number };
function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, Bucket>();
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const existing = buckets.get(ip);
    if (!existing || now > existing.resetAt) {
      buckets.set(ip, { count: 1, resetAt: now + windowMs });
      if (buckets.size > 5000) {
        for (const [key, val] of buckets.entries()) {
          if (now > val.resetAt) buckets.delete(key);
        }
      }
      return next();
    }
    if (existing.count >= maxRequests) {
      return res.status(429).json({
        error: 'Terlalu banyak permintaan. Coba lagi dalam beberapa saat.',
        code: 'RATE_LIMITED',
      });
    }
    existing.count += 1;
    next();
  };
}

const robloxLookupLimiter = createRateLimiter(25, 60_000);
const guestTokenLimiter = createRateLimiter(20, 60_000);

// Validation schemas
const robloxLookupSchema = z.object({
  username: z.string().trim().min(1).max(40),
});

const guestHashSchema = z.object({
  orderId: z.string().trim().min(4).max(40).regex(/^[a-zA-Z0-9_-]+$/),
  accessCode: z.string().trim().min(6).max(40),
});

const gamepassSchema = z.object({
  url: z.string().trim().min(10).max(500),
});

function formatAccessCode(hex: string): string {
  const clean = hex.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  return `${clean.slice(0, 4)}-${clean.slice(4, 8)}-${clean.slice(8, 12)}`;
}

function normalizeAccessCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function hashGuestToken(orderId: string, accessCode: string): string {
  const normalizedId = orderId.trim().toUpperCase();
  const normalizedCode = normalizeAccessCode(accessCode);
  return crypto.createHash('sha256').update(`${normalizedId}:${normalizedCode}`).digest('hex');
}

function fetchWithTimeout(url: string, options: RequestInit, timeoutMs = 8000): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'MAINBLOX API' });
});

// Server-side Roblox username lookup using official public Roblox endpoints
app.post('/api/roblox/lookup', robloxLookupLimiter, async (req: Request, res: Response) => {
  const parsed = robloxLookupSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      verified: false,
      code: 'INVALID_INPUT',
      error: 'Masukkan username Roblox yang valid.',
    });
  }

  const rawUsername = parsed.data.username.replace(/^@+/, '').trim();
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(rawUsername)) {
    return res.status(400).json({
      verified: false,
      code: 'INVALID_USERNAME',
      error: 'Format username Roblox harus 3–20 karakter (huruf, angka, atau underscore tanpa @).',
    });
  }

  try {
    const userResp = await fetchWithTimeout(
      'https://users.roblox.com/v1/usernames/users',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'User-Agent': 'MAINBLOX-Topup-Platform/1.0',
        },
        body: JSON.stringify({
          usernames: [rawUsername],
          excludeBannedUsers: false,
        }),
      },
      9000,
    );

    if (userResp.status === 429) {
      return res.status(429).json({
        verified: false,
        code: 'ROBLOX_RATE_LIMIT',
        error: 'Server Roblox sedang membatasi permintaan. Silakan coba lagi sebentar lagi.',
      });
    }

    if (!userResp.ok) {
      return res.status(502).json({
        verified: false,
        code: 'ROBLOX_API_ERROR',
        error: 'Layanan verifikasi Roblox sedang tidak tersedia. Coba beberapa saat lagi.',
      });
    }

    const userJson = (await userResp.json()) as {
      data?: Array<{
        requestedUsername: string;
        hasVerifiedBadge: boolean;
        id: number;
        name: string;
        displayName: string;
      }>;
    };

    const match = userJson.data?.[0];
    if (!match || !match.id) {
      return res.status(404).json({
        verified: false,
        code: 'NOT_FOUND',
        error: `Akun Roblox "${rawUsername}" tidak ditemukan. Pastikan ejaan sudah benar tanpa @.`,
      });
    }

    let avatarUrl = '';
    try {
      const thumbResp = await fetchWithTimeout(
        `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${encodeURIComponent(String(match.id))}&size=150x150&format=Png&isCircular=false`,
        {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            'User-Agent': 'MAINBLOX-Topup-Platform/1.0',
          },
        },
        6000,
      );
      if (thumbResp.ok) {
        const thumbJson = (await thumbResp.json()) as {
          data?: Array<{ imageUrl?: string; state?: string }>;
        };
        const imageUrl = thumbJson.data?.[0]?.imageUrl || '';
        if (imageUrl.startsWith('https://')) {
          avatarUrl = imageUrl;
        }
      }
    } catch {
      // Avatar fetch failure does not invalidate a confirmed Roblox user record
    }

    return res.json({
      verified: true,
      userId: String(match.id),
      username: match.name,
      displayName: match.displayName || match.name,
      hasVerifiedBadge: Boolean(match.hasVerifiedBadge),
      avatarUrl,
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return res.status(isAbort ? 504 : 503).json({
      verified: false,
      code: isAbort ? 'TIMEOUT' : 'NETWORK_ERROR',
      error: isAbort
        ? 'Koneksi ke Roblox timeout. Silakan coba verifikasi ulang.'
        : 'Gagal menghubungi server Roblox. Periksa koneksi dan coba lagi.',
    });
  }
});

// Generate unique order ID + cryptographically random guest access code + SHA-256 hash
app.post('/api/guest-token', guestTokenLimiter, (_req: Request, res: Response) => {
  const orderSuffix = crypto.randomBytes(4).toString('hex').toUpperCase();
  const orderId = `MBX-${orderSuffix}`;
  const rawHex = crypto.randomBytes(6).toString('hex').toUpperCase();
  const accessCode = formatAccessCode(rawHex);
  const tokenHash = hashGuestToken(orderId, accessCode);

  res.json({
    orderId,
    accessCode,
    tokenHash,
  });
});

// Compute deterministic SHA-256 hash for guest order tracking lookup
app.post('/api/guest-token/hash', guestTokenLimiter, (req: Request, res: Response) => {
  const parsed = guestHashSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Format Order ID atau Kode Akses tidak valid.',
    });
  }

  const tokenHash = hashGuestToken(parsed.data.orderId, parsed.data.accessCode);
  res.json({
    orderId: parsed.data.orderId.trim().toUpperCase(),
    tokenHash,
  });
});

// Strict Gamepass URL validator
app.post('/api/validate-gamepass', (req: Request, res: Response) => {
  const parsed = gamepassSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ valid: false, error: 'URL Gamepass tidak valid.' });
  }
  try {
    const u = new URL(parsed.data.url);
    const hostAllowed = u.hostname === 'www.roblox.com' || u.hostname === 'roblox.com' || u.hostname === 'web.roblox.com';
    const pathMatch = u.pathname.match(/^\/game-pass\/(\d+)(?:\/.*)?$/i);
    if (u.protocol !== 'https:' || !hostAllowed || !pathMatch) {
      return res.status(400).json({
        valid: false,
        error: 'Gunakan link Roblox Gamepass resmi, contoh: https://www.roblox.com/game-pass/123456789/Nama',
      });
    }
    return res.json({ valid: true, gamepassId: pathMatch[1], normalizedUrl: u.toString() });
  } catch {
    return res.status(400).json({ valid: false, error: 'Format URL Gamepass tidak valid.' });
  }
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MAINBLOX server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MAINBLOX server:', err);
  process.exit(1);
});
