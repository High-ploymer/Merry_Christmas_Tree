import { start, uploadAllowed, validShare } from './_lib/security.js';
const KV_NAMESPACE_ID = process.env.CLOUDFLARE_KV_NAMESPACE_ID || '';
const KV_API_TOKEN = process.env.CLOUDFLARE_KV_API_TOKEN || '';
const CLOUDFLARE_ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID || '';

// Helper function to store data in Cloudflare KV
async function storeInKV(shareId: string, imageUrls: string[]): Promise<void> {
  const data = {
    images: imageUrls,
    createdAt: Date.now(),
  };

  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/storage/kv/namespaces/${KV_NAMESPACE_ID}/values/${shareId}?expiration_ttl=2592000`,
    {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${KV_API_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    }
  );

  if (!response.ok) {
    throw new Error(`Failed to store in KV: ${response.statusText}`);
  }
}

export default async function handler(req: any, res: any) {
  if (!start(req, res, ['POST'])) return;
  if (!uploadAllowed(req)) return res.status(403).json({ error: 'Forbidden' });
  const root = process.env.R2_PUBLIC_URL?.replace(/\/+$/, '');
  if (!(KV_NAMESPACE_ID && KV_API_TOKEN && CLOUDFLARE_ACCOUNT_ID && root?.startsWith('https://'))) {
    return res.status(503).json({error:'Upload unavailable'});
  }
  const { shareId, imageUrls } = req.body || {};
  if (!validShare(shareId) || !Array.isArray(imageUrls) || !imageUrls.length ||
      imageUrls.length > 22 || !imageUrls.every((url, i) => url === root + '/' + shareId + '/' + i + '.jpg')) {
    return res.status(400).json({error:'Invalid upload data'});
  }
  try {
    await storeInKV(shareId, imageUrls);
    return res.status(200).json({
      success:true, shareId, shareLink:'https://merrychristmas.love/?share=' + shareId,
      imageCount:imageUrls.length,
    });
  } catch {
    return res.status(500).json({error:'Failed to complete upload'});
  }
}
