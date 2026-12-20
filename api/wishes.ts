import { start, sameOrigin, allowWrite, ownerId, jpeg } from './_lib/security.js';
import { ready, readIndex, insert, withdraw, present, show, type Entry } from './_lib/wishStore.js';

function parseWish(w: any, ownerHash: string): Entry | null {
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
  return {id, text, author, color, createdAt, position, imageCaption, ownerHash, receivedAt:Date.now()};
}

export default async function handler(req: any, res: any) {
  if (!start(req,res,['GET','POST','DELETE'])) return;
  if (!ready()) return res.status(503).json({success:false,message:'Local storage only'});
  if (req.method !== 'GET') {
    if (!sameOrigin(req)) return res.status(403).json({error:'Forbidden'});
    if (!allowWrite(req)) return res.status(429).json({error:'Please retry later'});
  }
  try {
    const known = /^[a-f0-9]{64}$/.test(req.cookies?.['__Host-tree-owner'] || '');
    const owner = ownerId(req,res);
    if (req.method === 'GET') {
      const mine = known && owner ? (await readIndex()).wishes.filter(w=>w.ownerHash===owner) : [];
      return await show(mine,false,req,res);
    }
    if (!known || !owner) return res.status(403).json({error:'Cookie required'});
    if (req.method === 'DELETE') {
      const id = req.query?.id;
      if (typeof id!=='string' || !/^wish-[0-9]{13}$/.test(id)) return res.status(400).json({error:'Invalid id'});
      const code = await withdraw(id,owner);
      return res.status(code).json({success:code===200});
    }
    // Older tabs did not tell the visitor who would receive a new wish.
    if (req.body?.privateInbox!==true) return res.status(400).json({error:'Refresh required'});
    const input=req.body?.wish;
    const wish=parseWish(input,owner);
    if (!wish) return res.status(400).json({error:'Invalid wish'});
    const photo=jpeg(input.imageUrl);
    if (input.imageUrl!==undefined && !photo) return res.status(400).json({error:'JPEG required'});
    const code=await insert(wish,photo);
    if (code!==200) return res.status(code).json({success:false});
    return res.status(200).json({success:true,wish:present(wish,false)});
  } catch {
    return res.status(503).json({success:false,error:'Wish storage unavailable'});
  }
}
