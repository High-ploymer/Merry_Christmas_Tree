import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// The same silhouette defines both the bevel and its hand-painted face.
const vertices = Array.from({length:10},(_,i)=>{
  const a = i*Math.PI/5, r = i%2 ? .225 : .43;
  return new THREE.Vector2(Math.sin(a)*r, Math.cos(a)*r);
});
const heart = new THREE.Path();
heart.moveTo(0,.086);
heart.bezierCurveTo(-.087,.21,-.256,.067,0,-.119);
heart.bezierCurveTo(.256,.067,.087,.21,0,.086);

function jewelBody() {
  const star = new THREE.Shape(vertices);
  star.closePath();
  star.holes.push(heart);
  return new THREE.ExtrudeGeometry(star,{
    depth:.034,bevelEnabled:true,bevelSize:.009,bevelThickness:.012,bevelSegments:2,curveSegments:16
  });
}

function paintFace(color:string) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const c=canvas.getContext('2d')!;
  c.translate(256,256);
  c.scale(320,-320);
  const gradient=c.createLinearGradient(-.22,.4,.22,-.36);
  gradient.addColorStop(0,'#fff4d0');
  gradient.addColorStop(.27,color);
  gradient.addColorStop(.76,color);
  gradient.addColorStop(1,'#ffe7b0');
  c.lineJoin='round';
  c.lineCap='round';
  function path(points:THREE.Vector2[]) {
    c.moveTo(points[0].x,points[0].y);
    points.slice(1).forEach(p=>c.lineTo(p.x,p.y));
    c.closePath();
  }
  c.beginPath();
  path(vertices);
  path(heart.getPoints(24));
  c.fillStyle=gradient;
  c.fill('evenodd');
  c.save();
  c.clip('evenodd');
  vertices.forEach((p,i)=>{
    const q=vertices[(i+1)%10];
    c.beginPath(); c.moveTo(0,0); c.lineTo(p.x,p.y); c.lineTo(q.x,q.y);
    c.fillStyle=i%2?'rgba(66,29,8,.24)':'rgba(255,255,255,.24)';
    c.fill();
  });
  c.restore();
  c.beginPath();
  path(vertices); path(heart.getPoints(24));
  c.strokeStyle='#fffaeb';c.lineWidth=.029;c.stroke();
  c.beginPath();path(vertices.map(p=>p.clone().multiplyScalar(.88)));
  c.strokeStyle='#75431b99';c.lineWidth=.009;c.stroke();
  // Tied gold ribbon and thread
  const bow=new Path2D('M 0 .55 C -.25 .78 -.25 .43 0 .55 C .25 .78 .25 .43 0 .55 M 0 .55 L -.083 .44 M 0 .55 L .083 .44 M 0 .56 L 0 .766 M 0 .55 L 0 .42');
  c.strokeStyle='#9b5621';c.lineWidth=.035;c.stroke(bow);
  c.strokeStyle='#ffdfa1';c.lineWidth=.022;c.stroke(bow);
  c.strokeStyle='#fffaf0';c.lineWidth=.008;c.stroke(bow);
  c.fillStyle='#fff9d0';c.beginPath();c.arc(0,.55,.036,0,Math.PI*2);c.fill();
  const tex=new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;
  return tex;
}

function paintAura() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const c=canvas.getContext('2d')!;
  const glow=c.createRadialGradient(128,128,0,128,128,128);
  glow.addColorStop(0,'#061912f7'); glow.addColorStop(.39,'#03140ff0');
  glow.addColorStop(.56,'#09170de0');glow.addColorStop(.63,'#ecc87180');glow.addColorStop(1,'#ffd89300');
  c.fillStyle=glow;c.fillRect(0,0,256,256);
  c.strokeStyle='#ffe8aa';c.lineWidth=2;
  c.beginPath();c.arc(128,128,81,0,2*Math.PI);c.stroke();
  for (const [x,y,r] of [[43,74,14],[218,148,10],[177,57,6],[60,181,6]]) {
    c.fillStyle='#fff8cb';c.beginPath();
    c.moveTo(x,y-r);c.lineTo(x+2,y-2);c.lineTo(x+r*.7,y);c.lineTo(x+2,y+2);
    c.lineTo(x,y+r);c.lineTo(x-2,y+2);c.lineTo(x-r*.7,y);c.lineTo(x-2,y-2);c.fill();
  }
  const tex=new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;
  return tex;
}

export function useJewels(colors:string) {
  const assets=useMemo(()=>({
    body:jewelBody(),aura:paintAura(),
    faces:new Map(colors.split(',').filter(Boolean).map(color=>[color,paintFace(color)]))
  }),[colors]);
  useEffect(()=>()=>{assets.body.dispose();assets.aura.dispose();assets.faces.forEach(t=>t.dispose());},[assets]);
  return assets;
}

type Assets=ReturnType<typeof useJewels>;
export function WishJewel({assets,color,index,spotlight,chosen}:{
  assets:Assets;color:string;index:number;spotlight:boolean;chosen:boolean;
}) {
  const halo=useRef<THREE.Mesh<THREE.PlaneGeometry,THREE.MeshBasicMaterial>>(null);
  useFrame(({clock})=>{
    if (!halo.current) return;
    const pulse=Math.sin(clock.elapsedTime*2.2+index);
    halo.current.material.opacity=.87+pulse*.12;
    halo.current.scale.setScalar(1+pulse*.042);
    halo.current.rotation.z=clock.elapsedTime*.24+index;
  });
  const material={transparent:true,depthWrite:false,depthTest:!spotlight,toneMapped:false};
  return <group renderOrder={chosen?34:24}>
    <mesh ref={halo} renderOrder={1} position={[0,0,-.025]}>
      <planeGeometry args={[1.6,1.6]}/>
      <meshBasicMaterial {...material} map={assets.aura}/>
    </mesh>
    <mesh geometry={assets.body} renderOrder={2}>
      <meshBasicMaterial {...material} color="#f5d995"/>
    </mesh>
    <mesh position={[0,0,.05]} renderOrder={3}>
      <planeGeometry args={[1.6,1.6]}/>
      <meshBasicMaterial {...material} map={assets.faces.get(color)}/>
    </mesh>
  </group>;
}

export function WishShade({flying}:{flying:boolean}) {
  const uniforms=useMemo(()=>({strength:{value:0}}),[]);
  useFrame((_,dt)=>{
    uniforms.strength.value=THREE.MathUtils.damp(uniforms.strength.value,flying ? .50 : .81,6,dt);
  });
  return <mesh renderOrder={10} frustumCulled={false} raycast={()=>null}>
    <planeGeometry args={[2,2]}/>
    <shaderMaterial transparent depthTest={false} depthWrite={false} uniforms={uniforms}
      vertexShader="void main(){gl_Position=vec4(position.xy,0.,1.);}"
      fragmentShader="uniform float strength;void main(){gl_FragColor=vec4(.001,.009,.007,strength);}"/>
  </mesh>;
}
