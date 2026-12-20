import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { WishItem } from '../types';
import './inbox.css';

type Message = WishItem & { receivedAt: number };
const date = new Intl.DateTimeFormat('zh-CN', {
  year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit',
});

export default function Inbox() {
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [busy, setBusy] = useState(true);
  const [notice, setNotice] = useState('');
  const request = useRef(0);
  const load = useCallback(async (action:'read'|'login'|'logout'='read', password?:string) => {
    const seq=++request.current;
    setBusy(true);
    setNotice('');
    if (action==='logout') setMessages(null);
    try {
      if (action!=='read') {
        const result=await fetch('/api/inbox',action==='login' ? {
          method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({password}),
        } : {method:'DELETE'});
        if (seq!==request.current) return;
        if (result.status===429) return setNotice('操作太频繁，请稍后再试。');
        if (result.status===401) return setNotice('口令不正确，请重新复制。');
        if (!result.ok) throw new Error();
        if (action==='logout') return setNotice('已安全退出。');
      }
      const result=await fetch('/api/inbox',{cache:'no-store'});
      if (seq!==request.current) return;
      if (result.status===401) {
        setMessages(null);
        if (action==='login') setNotice('请允许此网站使用 Cookie 后重新登录。');
        return;
      }
      if (!result.ok) throw new Error();
      const data=await result.json();
      if (!Array.isArray(data.wishes)) throw new Error();
      if (seq===request.current) setMessages(data.wishes.sort((a:Message,b:Message)=>b.receivedAt-a.receivedAt));
    } catch {
      if (seq===request.current) setNotice(action==='logout'?'未确认退出，请联网重试。':'暂时无法连接信箱，请稍后重试。');
    } finally {
      if (seq===request.current) setBusy(false);
    }
  },[]);
  useEffect(()=>{
    document.title='许愿信箱 · 圣诞记忆之树';
    const resume=()=>{ if (!document.hidden) load(); };
    const hide=()=>{ ++request.current; setMessages(null); setBusy(true); };
    const restore=(e:PageTransitionEvent)=>{if(e.persisted) resume();};
    load();
    document.addEventListener('visibilitychange',resume);
    window.addEventListener('pagehide',hide);
    window.addEventListener('pageshow',restore);
    return ()=>{
      ++request.current;
      document.removeEventListener('visibilitychange',resume);
      window.removeEventListener('pagehide',hide);
      window.removeEventListener('pageshow',restore);
    };
  },[load]);
  return <main className={'inbox '+(messages?'':'inbox-login')}>
    <div className="mail-wrap">
      <header><a href="/">‹　圣诞记忆之树</a>
        {messages && <button onClick={()=>load('logout')}>退出登录</button>}</header>
      <section className="mail-heading">
        <svg width="94" height="82" viewBox="0 0 94 82" fill="none" aria-hidden="true">
          <g stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round">
            <path d="M14 34 47 12 80 34v39H14z" fill="#143b30"/>
            <path d="M23 41V22h48v19L47 57Z" fill="#f5e5be"/>
            <path d="m14 34 33 23 33-23M14 73l25-21m41 21L55 52"/>
          </g>
          <path d="m47 26 2.6 8L57 37l-7.4 2.7L47 48l-2.6-8.3L37 37l7.4-3Z" fill="#a56037"/>
          <path d="M9 15l1.6 5L16 22l-5.4 1.6L9 29l-2-5.4L2 22l5-2ZM77 2l2 7 7 2-7 2-2 7-2-7-7-2 7-2Z" fill="currentColor"/>
        </svg>
        <h1>许愿信箱</h1>
        <p>{messages ? '共 '+messages.length+' 颗许愿星 · 最新的在前' : '站主专用 · 查看大家寄来的心愿'}</p>
      </section>
      {notice && <p role="status">{notice}</p>}
      {messages===null ? <form onSubmit={e=>{
        e.preventDefault();
        const field=e.currentTarget.elements.namedItem('password') as HTMLInputElement;
        const password=field.value.trim();
        field.value='';
        load('login',password);
      }}>
        <label htmlFor="password">站主口令</label>
        <input required type="password" name="password" id="password" autoComplete="off" placeholder="粘贴站主口令" maxLength={80} />
        <button disabled={busy}>{busy?'正在连接…':'打开信箱'}</button>
        <p>登录有效期为 12 小时，请在自己的设备上查看。</p>
      </form> : <>
        <button className="mail-refresh" disabled={busy} onClick={()=>load()}>{busy?'正在收取…':'刷新信箱'}</button>
        {!messages.length && <p className="mail-empty">还没有收到愿望。第一颗许愿星会出现在这里。</p>}
        {messages.map(w=><article key={w.id}>
          <div><strong><span style={{color:w.color}}>✦</span>　{w.author}</strong><time>{date.format(w.receivedAt)}</time></div>
          {w.text && <p>{w.text}</p>}
          {w.imageUrl && <figure><img loading="lazy" src={w.imageUrl} alt="随愿望寄来的照片" />
            {w.imageCaption && <figcaption>{w.imageCaption}</figcaption>}</figure>}
        </article>)}
      </>}
    </div>
  </main>;
}
