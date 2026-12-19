import { start, sameOrigin, allowWrite, ownerId, jpeg } from './_lib/security.js';
import type { WishItem } from '../types.js';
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

type StoredWish = Omit<WishItem, "canDelete"> & { ownerHash?: string };

async function readWishesFromKV(): Promise<StoredWish[]> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/storage/kv/namespaces/${KV_NAMESPACE_ID}/values/${WISHES_KV_KEY}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: { Authorization: `Bearer ${KV_API_TOKEN}` },
  });
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`KV read error: ${res.statusText}`);
  const parsed = await res.json();
  if (!Array.isArray(parsed)) throw new Error('Invalid wish data');
  return parsed;
}

async function writeWishesToKV(wishes: StoredWish[]): Promise<void> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/storage/kv/namespaces/${KV_NAMESPACE_ID}/values/${WISHES_KV_KEY}`;
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${KV_API_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(wishes),
  });
  if (!res.ok) throw new Error(`KV write error: ${res.statusText}`);
}

function toPublic(w: StoredWish, owner: string | undefined): WishItem {
  const {id, text, author, color, createdAt, position, imageUrl, imageCaption} = w;
  return {id, text, author, color, createdAt, position, imageUrl, imageCaption,
          canDelete: !!owner && w.ownerHash === owner};
}

function parseWish(w: any, ownerHash: string): StoredWish | null {
  if (!w || typeof w.id !== 'string' || !/^wish-[0-9]{13}$/.test(w.id) ||
      typeof w.text !== 'string' || w.text.length > 140 ||
      typeof w.author !== 'string' || !w.author.trim() || w.author.length > 16 ||
      typeof w.color !== 'string' || !/^#[a-f0-9]{6}$/i.test(w.color) ||
      typeof w.createdAt !== 'string' || !/^\d{4}\.\d\d\.\d\d$/.test(w.createdAt) ||
      !Array.isArray(w.position) || w.position.length !== 3 ||
      !w.position.every((n: unknown) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 12) ||
      (w.imageCaption !== undefined && (typeof w.imageCaption !== 'string' || w.imageCaption.length > 28)) ||
      (!w.text.trim() && !w.imageUrl)) return null;
  const {id, text, author, color, createdAt, position, imageCaption} = w;
  return {id, text, author, color, createdAt, position, imageCaption, ownerHash};
}

export default async function handler(req: any, res: any) {
  if (!start(req, res, ['GET','POST','DELETE'])) return;
  if (!isKvConfigured) return res.status(503).json({success:false, message:'Local storage only'});
  if (req.method !== 'GET') {
    if (!sameOrigin(req)) return res.status(403).json({error:'Forbidden'});
    if (!allowWrite(req)) return res.status(429).json({error:'Please retry later'});
  }
  try {
    const owner = ownerId(req, res);
    if (req.method === 'GET') {
      const wishes = await readWishesFromKV();
      return res.status(200).json({success:true, wishes:wishes.map(w => toPublic(w, owner))});
    }
    if (!owner) return res.status(403).json({error:'Forbidden'});
    if (req.method === 'DELETE') {
      const id = req.query?.id;
      if (typeof id !== 'string' || !/^wish-[0-9]{13}$/.test(id)) return res.status(400).json({error:'Invalid id'});
      const wishes = await readWishesFromKV();
      const index = wishes.findIndex(w => w.id === id && w.ownerHash === owner);
      if (index < 0) return res.status(403).json({error:'Forbidden'});
      wishes.splice(index, 1);
      await writeWishesToKV(wishes);
      return res.status(200).json({success:true});
    }

    const input = req.body?.wish;
    const wish = parseWish(input, owner);
    if (!wish) return res.status(400).json({error:'Invalid wish'});
    const photo = jpeg(input.imageUrl);
    if (input.imageUrl !== undefined && !photo) return res.status(400).json({error:'JPEG required'});
    const current = await readWishesFromKV();
    // Never evict an existing wish to make space for someone else's submission.
    if (current.length >= 100 || current.some(w => w.id === wish.id)) {
      return res.status(409).json({error:'Unable to add wish'});
    }
    if (photo && s3Client) {
      const key = 'wishes/' + nanoid(10) + '.jpg';
      await s3Client.send(new PutObjectCommand({
        Bucket: BUCKET_NAME, Key:key, Body:photo, ContentType:'image/jpeg',
      }));
      wish.imageUrl = R2_PUBLIC_URL + '/' + key;
    } else if (photo) {
      wish.imageUrl = input.imageUrl;
    }
    current.push(wish);
    if (Buffer.byteLength(JSON.stringify(current)) > 20 * 1024 * 1024) {
      return res.status(413).json({error:'Storage limit'});
    }
    await writeWishesToKV(current);
    return res.status(200).json({success:true, wish:toPublic(wish, owner)});
  } catch {
    return res.status(500).json({success:false, error:'Wish storage unavailable'});
  }
}
