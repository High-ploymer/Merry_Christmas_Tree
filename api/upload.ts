import { start, uploadAllowed, jpeg } from './_lib/security.js';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { nanoid } from 'nanoid';

// Cloudflare R2 configuration
const s3Client = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.CLOUDFLARE_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.CLOUDFLARE_R2_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY || '',
  },
});

const BUCKET_NAME = 'christmas-tree-photos';
const KV_NAMESPACE_ID = process.env.CLOUDFLARE_KV_NAMESPACE_ID || '';
const KV_API_TOKEN = process.env.CLOUDFLARE_KV_API_TOKEN || '';
const CLOUDFLARE_ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID || '';
const R2_PUBLIC_URL = process.env.R2_PUBLIC_URL || ''; // R2 bucket public URL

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
  if (!(KV_NAMESPACE_ID && KV_API_TOKEN && CLOUDFLARE_ACCOUNT_ID && R2_PUBLIC_URL &&
      process.env.CLOUDFLARE_R2_ACCESS_KEY_ID && process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY)) {
    return res.status(503).json({ error: 'Upload unavailable' });
  }
  try {
    const { images } = req.body || {};
    if (!Array.isArray(images) || !images.length || images.length > 22) {
      return res.status(400).json({ error: 'Invalid image count' });
    }
    const buffers = images.map(jpeg);
    if (buffers.some(b => !b)) return res.status(400).json({ error: 'JPEG required' });

    // Generate unique share ID
    const shareId = nanoid(8);
    const imageUrls: string[] = [];

    // Upload all images to R2
    for (let i = 0; i < images.length; i++) {
      const imageBuffer = buffers[i]!;

      // Generate unique filename
      const filename = `${shareId}/${i}.jpg`;

      // Upload to R2
      const command = new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: filename,
        Body: imageBuffer,
        ContentType: 'image/jpeg',
      });

      await s3Client.send(command);

      // Construct public URL
      // R2 public URL already points to the bucket root
      const imageUrl = `${R2_PUBLIC_URL}/${filename}`;
      imageUrls.push(imageUrl);
    }

    // Store share data in KV with 30-day expiration
    await storeInKV(shareId, imageUrls);

    // Return share link
    const shareLink = `https://merrychristmas.love/?share=${shareId}`;

    return res.status(200).json({
      success: true,
      shareId,
      shareLink,
      imageCount: imageUrls.length,
    });
  } catch {
    return res.status(500).json({ error: 'Failed to upload images' });
  }
}
