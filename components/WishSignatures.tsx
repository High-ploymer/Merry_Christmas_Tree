import React, { useMemo } from 'react';
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WishItem } from '../types';

const screenOrigin = (): [number,number] => [0,0];

// One HTML layer for all signatures. Reserve space for the featured star,
// its hanging photo, and the phone controls before placing secondary labels.
export function WishSignatures({wishes,chosen}:{wishes:WishItem[];chosen:WishItem}) {
  const labels = useMemo(()=>[chosen,...wishes.filter(w=>w!==chosen&&!w.id.startsWith('seed-'))]
    .map(w=>({wish:w,point:new THREE.Vector3(),el:React.createRef<HTMLDivElement>(),
      x:0,y:0,width:0,tagY:0,visible:false})),[wishes,chosen]);
  useFrame(({camera,size})=>{
    camera.updateMatrixWorld();
    const {width,height}=size;
    const small=height<=545;
    const banner=small?60:86;
    const foot=small&&width>400?92:194;
    for(const l of labels) {
      const [x,y,z]=l.wish.position;
      l.point.set(x,y-5,z).project(camera);
      l.x=(1+l.point.x)*width/2;
      l.y=(1-l.point.y)*height/2;
      l.visible=false;
    }
    for(const l of labels) {
      const el=l.el.current;
      if(!el) continue;
      const primary=l.wish===chosen;
      const [px,py,pz]=l.wish.position;
      const dist=l.point.set(px,py-5,pz).distanceTo(camera.position);
      const scale=height*camera.projectionMatrix.elements[5]/(2*dist);
      const y=l.y-scale*(primary?(small?1.28:1.06):.85)-10;
      const half=l.width ||= el.offsetWidth/2;
      const selected=labels[0];
      const blocked= !primary && (
        (Math.abs(l.x-selected.x)<half+68 && y>selected.y-122 && y<selected.y+(chosen.imageUrl?165:75)) ||
        labels.some(other=>other!==l && Math.abs(l.x-other.x)<half+28 && Math.abs(y-other.y)<35) ||
        labels.some(other=>other.visible && Math.abs(l.x-other.x)<half+other.width+5 && Math.abs(y-other.tagY)<30));
      l.visible= !blocked && l.x>half+7 && l.x<width-half-7 && y>banner && y<height-foot;
      l.tagY=y;
      el.style.visibility=l.visible?'visible':'hidden';
      if(l.visible)el.style.transform='translate('+Math.round(l.x)+'px,'+Math.round(y)+'px) translate(-50%,-50%)';
    }
  });
  return <Html calculatePosition={screenOrigin} zIndexRange={[19,16]} style={{pointerEvents:'none'}}>
    {labels.map(({wish,el})=><div key={wish.id} ref={el} className="wish-tag">{wish.author}</div>)}
  </Html>;
}
