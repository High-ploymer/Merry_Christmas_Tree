import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';

export function start(req: any, res: any, methods: string[]) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!methods.includes(req.method)) {
    res.setHeader('Allow', methods.join(', '));
    res.status(405).json({ error: 'Method not allowed' });
    return false;
  }
  if (req.method === 'POST' && req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    res.status(415).json({ error: 'JSON required' });
    return false;
  }
  return true;
}

// Only same-site browser writes from the actual public origins. Not an identity check.
export function sameOrigin(req: any) {
  const host = req.headers.host;
  const known = ['merrychristmas.love', 'merry-christmas-tree-umber.vercel.app', process.env.VERCEL_URL];
  const site = host && known.includes(host) ? 'https://' + host : null;
  return !!site && req.headers.origin === site &&
    (!req.headers['sec-fetch-site'] || req.headers['sec-fetch-site'] === 'same-origin');
}

// The app never calls the legacy bulk-upload endpoints from the browser.
export function uploadAllowed(req: any): boolean {
  const secret = process.env.TREE_UPLOAD_TOKEN;
  if (!secret || secret.length < 32) return false;
  const expected = Buffer.from('Bearer ' + secret);
  const supplied = Buffer.from(String(req.headers.authorization || ''));
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}

export function ownerId(req: any, res: any): string | undefined {
  const cookie = '__Host-tree-owner';
  let value = req.cookies?.[cookie];
  if (typeof value !== 'string' || !/^[a-f0-9]{64}$/.test(value)) {
    if (req.method === 'DELETE') return;
    value = randomBytes(32).toString('hex');
    res.setHeader('Set-Cookie', cookie + '=' + value + '; Path=/; Max-Age=31536000; Secure; HttpOnly; SameSite=Strict');
  }
  return createHash('sha256').update(value).digest('hex');
}

export const validShare = (id: unknown): id is string => typeof id === 'string' && /^[a-zA-Z0-9_-]{8}$/.test(id);

// The front end transcodes photos to JPEG before upload.
export function jpeg(value: unknown) {
  const prefix = 'data:image/jpeg;base64,';
  if (typeof value !== 'string' || value.length > 2800000 || !value.startsWith(prefix)) return null;
  const data = value.slice(prefix.length);
  const bytes = Buffer.from(data, 'base64');
  if (bytes.length < 12 || bytes.toString('base64') !== data ||
      bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255 ||
      bytes.at(-2) !== 255 || bytes.at(-1) !== 217) return null;
  return bytes;
}

// Best-effort per-instance burst guard; bound memory even when the instance is long lived.
const windows = new Map<string, {until:number; count:number}>();
export function allowWrite(req: any) {
  const key = String(req.headers['x-vercel-forwarded-for'] || req.socket?.remoteAddress || 'local').split(',')[0];
  const now = Date.now();
  let recent = windows.get(key);
  if (!recent || recent.until < now) {
    if (windows.size >= 2048) {
      for (const [k, v] of windows) if (v.until < now) windows.delete(k);
      if (windows.size >= 2048) return false;
    }
    recent = {until:now + 60000, count:0};
    windows.set(key, recent);
  }
  return ++recent.count <= 15;
}
