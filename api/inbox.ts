import { createHash, createHmac, timingSafeEqual, randomBytes } from 'node:crypto';
import { start, sameOrigin, allowWrite } from './_lib/security.js';
import { ready, readIndex, show } from './_lib/wishStore.js';

const cookie = '__Host-tree-inbox';
const ttl = 12 * 3600;
function sign(payload: string) {
  return createHmac('sha256',process.env.WISH_INBOX_HASH!).update('inbox-v1.'+payload).digest('hex');
}
function authenticated(value: unknown) {
  if (typeof value!=='string' || !/^\d{13}\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(value)) return false;
  const [expiry,nonce,mac]=value.split('.');
  return Number(expiry)>Date.now() && timingSafeEqual(Buffer.from(mac),Buffer.from(sign(expiry+'.'+nonce)));
}

export default async function handler(req:any,res:any) {
  if (!start(req,res,['GET','POST','DELETE'])) return;
  if (!ready()) return res.status(503).json({success:false});
  if (req.method!=='GET' && !sameOrigin(req)) return res.status(403).json({success:false});
  const setCookie=(value:string,age:number)=>res.setHeader('Set-Cookie',
    cookie+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+age);
  if (req.method==='DELETE') {
    setCookie('',0);
    return res.status(200).json({success:true});
  }
  if (req.method==='POST') {
    if (!allowWrite(req)) return res.status(429).json({success:false});
    const key=req.body?.password;
    if (typeof key!=='string' || key.length!==32 ||
        !timingSafeEqual(createHash('sha256').update(key).digest(),Buffer.from(process.env.WISH_INBOX_HASH!,'hex'))) {
      return res.status(401).json({success:false});
    }
    const payload=(Date.now()+ttl*1000)+'.'+randomBytes(16).toString('hex');
    setCookie(payload+'.'+sign(payload),ttl);
    return res.status(200).json({success:true});
  }
  if (!authenticated(req.cookies?.[cookie])) return res.status(401).json({success:false});
  try {
    const {wishes}=await readIndex();
    return await show(wishes.reverse(),true,req,res);
  } catch {
    return res.status(503).json({success:false});
  }
}
