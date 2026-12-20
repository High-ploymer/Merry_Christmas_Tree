import { get, put, del, BlobPreconditionFailedError } from '@vercel/blob';
import { randomUUID } from 'node:crypto';
import type { WishItem } from '../../types.js';

const path = 'wishes/v1/index.json';
export type Entry = Omit<WishItem, 'canDelete' | 'imageUrl'> & {
  ownerHash: string;
  photo?: string;
  receivedAt: number;
};

export function ready() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN && /^[a-f0-9]{64}$/.test(process.env.WISH_INBOX_HASH || ''));
}

export async function readIndex(): Promise<{ wishes: Entry[], etag?: string }> {
  const data = await get(path, {access:'private', useCache:false});
  if (!data) return {wishes:[]};
  if (data.statusCode !== 200 || !data.blob.etag) throw new Error('Index unavailable');
  const wishes = await new Response(data.stream).json();
  if (!Array.isArray(wishes)) throw new Error('Invalid index');
  return {wishes, etag:data.blob.etag};
}

// Reapply changes to the latest snapshot if another guest writes at the same time.
async function update(change: (items: Entry[]) => number | Promise<number>): Promise<number> {
  for (let i=0; i<4; i++) {
    const {wishes,etag} = await readIndex();
    const code = await change(wishes);
    if (code !== 200) return code;
    try {
      await put(path, JSON.stringify(wishes), {
        access:'private', addRandomSuffix:false, contentType:'application/json',
        allowOverwrite:!!etag, ...(etag ? {ifMatch:etag} : {}),
      });
      return 200;
    } catch (err) {
      if (etag && !(err instanceof BlobPreconditionFailedError)) throw err;
      if (!etag && !(await readIndex()).etag) throw err;
    }
  }
  return 503;
}

export async function insert(wish: Entry, photo: Buffer | null) {
  const code = await update(async items => {
    const previous = items.find(w=>w.id===wish.id);
    if (previous) return previous.ownerHash === wish.ownerHash && previous.receivedAt === wish.receivedAt ? 201 : 409;
    if (items.length >= 100) return 507;
    if (photo && !wish.photo) {
      const key = 'wishes/v1/images/' + randomUUID() + '.jpg';
      await put(key, photo, {access:'private', contentType:'image/jpeg', addRandomSuffix:false});
      wish.photo = key;
    }
    items.push(wish);
    return 200;
  });
  if (code !== 200 && code !== 201 && wish.photo) await del(wish.photo);
  return code === 201 ? 200 : code;
}

export async function withdraw(id: string, owner: string) {
  let photo: string | undefined;
  const code = await update(items => {
    const idx = items.findIndex(w=>w.id===id && w.ownerHash===owner);
    if (idx < 0) return 404;
    photo = items[idx].photo;
    items.splice(idx,1);
    return 200;
  });
  if (code===200 && photo) await del(photo);
  return code;
}

// Only send fields intended for this viewer. Never send storage paths, hashes or tokens.
export function present(w: Entry, inbox: boolean) {
  const {id,text,author,color,createdAt,position,imageCaption} = w;
  return {id,text,author,color,createdAt,position,imageCaption,canDelete:!inbox,
    ...(inbox ? {receivedAt:w.receivedAt} : {}),
    ...(w.photo ? {imageUrl:(inbox ? '/api/inbox' : '/api/wishes')+'?photo='+id} : {})};
}

export async function show(items: Entry[], inbox: boolean, req: any, res: any) {
  if (req.query?.photo === undefined) {
    return res.status(200).json({success:true,wishes:items.map(w=>present(w,inbox))});
  }
  const found = items.find(w=>w.id===req.query.photo);
  if (!found?.photo) return res.status(404).json({error:'Not found'});
  const data = await get(found.photo,{access:'private',useCache:false});
  if (data?.statusCode!==200) return res.status(404).json({error:'Not found'});
  res.setHeader('Content-Type','image/jpeg');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  res.setHeader('Content-Security-Policy',"default-src 'none'; sandbox");
  res.status(200).send(Buffer.from(await new Response(data.stream).arrayBuffer()));
}
