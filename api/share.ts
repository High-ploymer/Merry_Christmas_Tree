import { start, validShare } from './_lib/security.js';
const KV_NAMESPACE_ID = process.env.CLOUDFLARE_KV_NAMESPACE_ID || '';
const KV_API_TOKEN = process.env.CLOUDFLARE_KV_API_TOKEN || '';
const CLOUDFLARE_ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID || '';

// Helper function to retrieve data from Cloudflare KV
async function getFromKV(shareId: string): Promise<{ images: string[]; createdAt: number } | null> {
  try {
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/storage/kv/namespaces/${KV_NAMESPACE_ID}/values/${shareId}`,
      {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${KV_API_TOKEN}`,
        },
      }
    );

    if (!response.ok) {
      if (response.status === 404) {
        return null;
      }
      throw new Error(`Failed to retrieve from KV: ${response.statusText}`);
    }

    return await response.json();
  } catch {
    throw new Error('Storage unavailable');
  }
}

export default async function handler(req: any, res: any) {
  if (!start(req, res, ['GET'])) return;
  const id = req.query?.id;
  if (!validShare(id)) return res.status(400).json({error:'Invalid share ID'});
  if (!(KV_NAMESPACE_ID && KV_API_TOKEN && CLOUDFLARE_ACCOUNT_ID)) {
    return res.status(503).json({error:'Share unavailable'});
  }
  try {
    const shareData = await getFromKV(id);
    if (!shareData || !Array.isArray(shareData.images)) {
      return res.status(404).json({ error:'Share not found or expired' });
    }
    return res.status(200).json({success:true, images:shareData.images, createdAt:shareData.createdAt});
  } catch {
    return res.status(500).json({error:'Failed to retrieve share'});
  }
}
