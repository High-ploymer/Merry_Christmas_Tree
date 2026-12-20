import React, { useEffect, useRef, useState } from 'react';
import type { WishItem } from '../types';
import './wish-nav.css';

type Props = {
  wishes: WishItem[];
  selected?: WishItem;
  onCreate: () => void;
  onChoose: (id: string) => void;
  onRead: () => void;
  onClose: () => void;
};

function Jewel() {
  return <svg aria-hidden="true" width="54" height="55" viewBox="0 0 56 56" fill="none">
    <path d="M28 7 35 21 51 23 39 34 42 50 28 42 14 50 17 34 5 23 21 21Z" fill="#dcb265" stroke="#fff4cc" strokeWidth="1.7" strokeLinejoin="round"/>
    <path d="M28 37C24 34 19 31 19 27A5 5 0 0 1 28 24 5 5 0 0 1 37 27C37 31 32 34 28 37Z" fill="#17332d" stroke="#fff4cc" strokeWidth="1.4"/>
    <path d="M6 9v9m-4-4.5h8M44 6v8m-4-4h8" stroke="#ffdf9b" strokeLinecap="round"/>
  </svg>
}

export function WishNavigator({wishes,selected,onCreate,onChoose,onRead,onClose}: Props) {
  const dialog=useRef<HTMLDialogElement>(null);
  const start=useRef<[number,number] | null>(null);
  const [empty,setEmpty]=useState(false);
  const index=selected?wishes.indexOf(selected):-1;
  const step=(d:number)=>{
    if (selected && wishes.length>1) onChoose(wishes[(index+d+wishes.length)%wishes.length].id);
  };
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  const finding = !!selected;
  useEffect(()=>{
    dialog.current?.querySelector<HTMLElement>('h2, .finder-heading span')?.focus({preventScroll:true});
  },[finding]);
  return <dialog className={'wish-nav '+(selected?'wish-finder':'wish-menu')} ref={dialog}
    aria-label={selected?'我的愿望':'许愿星'} onCancel={e=>{e.preventDefault();onClose()}}
    onClick={e=>{if(e.target===dialog.current&&!selected)onClose()}}
    onKeyDown={e=>{
      if(e.key==='ArrowLeft')step(-1);
      if(e.key==='ArrowRight')step(1);
    }}
    onTouchStart={e=>{const t=e.touches[0];start.current=e.touches.length===1?[t.clientX,t.clientY]:null}}
    onTouchEnd={e=>{
      if(!start.current)return;
      const [x,y]=start.current; start.current=null;
      const t=e.changedTouches[0], dx=t.clientX-x;
      if(Math.abs(dx)>46 && Math.abs(dx)>1.5*Math.abs(t.clientY-y)) {
        if(e.cancelable)e.preventDefault();
        step(dx<0?1:-1);
      }
    }}>
    {selected ? <>
      <div className="finder-heading"><span tabIndex={-1}>我的愿望</span>
        <button onClick={onClose} aria-label="退出查找">×</button>
      </div>
      <button className="finder-hit" aria-label="查看这颗许愿星" onClick={onRead}/>
      <section className="finder-panel">
        <div className="finder-line">
          <button aria-label="上一颗愿望" disabled={wishes.length<2} onClick={()=>step(-1)}>‹</button>
          <div aria-live="polite"><small>{index+1} / {wishes.length}　·　{selected.createdAt}</small>
            <strong>{selected.author}</strong>
          </div>
          <button aria-label="下一颗愿望" disabled={wishes.length<2} onClick={()=>step(1)}>›</button>
        </div>
        <button className="wish-primary" onClick={onRead}>{selected.imageUrl?'查看心愿和照片':'查看心愿'}</button>
      </section>
    </> : <section className="wish-options">
      <button className="wish-close" aria-label="关闭许愿菜单" onClick={onClose}>×</button>
      <Jewel/>
      <h2 tabIndex={-1}>{empty&&!wishes.length?'还没有挂上心愿':'圣诞许愿星'}</h2>
      <p>{empty&&!wishes.length?'这个浏览器里还没有你的许愿星。':'带爱心和蝴蝶结的星星，都是你挂上的。'}</p>
      <button className="wish-primary" onClick={onCreate}>挂许愿星</button>
      {(!empty||wishes.length>0)&&<button className="wish-browse" onClick={()=>wishes.length?onChoose(wishes[0].id):setEmpty(true)}>
        查看我的愿望{wishes.length>0&&<span>{wishes.length}</span>}
      </button>}
    </section>}
  </dialog>;
}
