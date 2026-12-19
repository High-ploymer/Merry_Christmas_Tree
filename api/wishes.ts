import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { nanoid } from 'nanoid';

const CLOUDFLARE_ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID || '';
const KV_NAMESPACE_ID = process.env.CLOUDFLARE_KV_NAMESPACE_ID || '';
const KV_API_TOKEN = process.env.CLOUDFLARE_KV_API_TOKEN || '';
const R2_ACCESS_KEY_ID = process.env.CLOUDFLARE_R2_ACCESS_KEY_ID || '';
const R2_SECRET_ACCESS_KEY = process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY || '';
const R2_PUBLIC_URL = process.env.R2_PUBLIC_URL || '';
const BUCKET_NAME = 'christmas-tree-photos';
const WISHES_KV_KEY = 'global_christmas_wishes_v1';

const isKvConfigured = Boolean(CLOUDFLARE_ACCOUNT_ID && KV_NAMESPACE_ID && KV_API_TOKEN);
const isR2Configured = Boolean(CLOUDFLARE_ACCOUNT_ID && R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY && R2_PUBLIC_URL);

const s3Client = isR2Configured
  ? new S3Client({
      region: 'auto',
      endpoint: `https://${CLOUDFLARE_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: R2_ACCESS_KEY_ID,
        secretAccessKey: R2_SECRET_ACCESS_KEY,
      },
    })
  : null;

async function readWishesFromKV(): Promise<any[]> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/storage/kv/namespaces/${KV_NAMESPACE_ID}/values/${WISHES_KV_KEY}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: { Authorization: `Bearer ${KV_API_TOKEN}` },
  });
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`KV read error: ${res.statusText}`);
  const parsed = await res.json();
  return Array.isArray(parsed) ? parsed : [];
}

async function writeWishesToKV(wishes: any[]): Promise<void> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/storage/kv/namespaces/${KV_NAMESPACE_ID}/values/${WISHES_KV_KEY}`;
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${KV_API_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(wishes.slice(-100)), // Keep latest 100 wishes
  });
  if (!res.ok) throw new Error(`KV write error: ${res.statusText}`);
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (!isKvConfigured) {
    return res.status(503).json({
      success: false,
      message: 'Cloudflare KV not configured; using client IndexedDB storage.',
    });
  }

  try {
    if (req.method === 'GET') {
      const wishes = await readWishesFromKV();
      return res.status(200).json({ success: true, wishes });
    }

    if (req.method === 'POST') {
      const { wish } = req.body || {};
      if (!wish) {
        return res.status(400).json({ success: false, error: 'Missing wish payload' });
      }

      const storedWish = { ...wish };

      // If wish carries a base64 DataURL image and R2 is configured, upload to R2 for lightweight URL
      if (
        typeof storedWish.imageUrl === 'string' &&
        storedWish.imageUrl.startsWith('data:image/') &&
        s3Client
      ) {
        const base64Data = storedWish.imageUrl.replace(/^data:image\/\w+;base64,/, '');
        const buffer = Buffer.from(base64Data, 'base64');
        const key = `wishes/${nanoid(10)}.jpg`;

        await s3Client.send(
          new PutObjectCommand({
            Bucket: BUCKET_NAME,
            Key: key,
            Body: buffer,
            ContentType: 'image/jpeg',
          })
        );
        storedWish.imageUrl = `${R2_PUBLIC_URL}/${key}`;
      }

      const current = await readWishesFromKV();
      current.push(storedWish);
      await writeWishesToKV(current);

      return res.status(200).json({ success: true, wish: storedWish });
    }

    if (req.method === 'DELETE') {
      const id = req.query?.id;
      if (!id) return res.status(400).json({ success: false, error: 'Missing id' });

      const current = await readWishesFromKV();
      const filtered = current.filter((w: any) => w.id !== id);
      await writeWishesToKV(filtered);
      return res.status(200).json({ success: true });
    }

    return res.status(405).json({ success: false, error: 'Method not allowed' });
  } catch (err: any) {
    console.error('Wishes API error:', err);
    return res.status(500).json({ success: false, error: err?.message || 'Server error' });
  }
}
