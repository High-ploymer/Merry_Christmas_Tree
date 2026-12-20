import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import * as THREE from 'three';

const {sin,cos,PI}=Math;
const tau=PI*2;
const smooth=(t:number)=>THREE.MathUtils.smoothstep(t,0,1);
const noPick=()=>null;

// Both deer share one request. Their download must not keep the full-screen loader open.
const deerLoader = new GLTFLoader(new THREE.LoadingManager());

class DeerBoundary extends React.Component<{children: React.ReactNode}, {failed: boolean}> {
  state = {failed: false};
  static getDerivedStateFromError() {
    return {failed: true};
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function collar(left:boolean){
  const base=new THREE.Group();
  base.position.set(.067,.173,0);
  base.rotation.z=-.32;
  const yarn=new THREE.MeshStandardMaterial({color:left?'#d7132f':'#00937a',roughness:.82});
  const edge=new THREE.MeshStandardMaterial({color:'#f9cc77',roughness:.42,metalness:.16});
  const brass=new THREE.MeshStandardMaterial({color:'#ffca46',roughness:.24,metalness:.62,emissive:'#c46a10',emissiveIntensity:.38});
  const dark=new THREE.MeshBasicMaterial({color:'#412213'});
  function ring(parent:THREE.Group,r:number,thickness:number,y:number,mat:THREE.Material){
    const obj=new THREE.Mesh(new THREE.TorusGeometry(r,thickness,8,28),mat);
    obj.rotation.x=PI/2;
    obj.position.y=y;
    parent.add(obj);
  }
  ring(base,.144,.049,.022,yarn);
  ring(base,.153,.046,-.022,yarn);
  ring(base,.182,.008,.046,edge);
  ring(base,.188,.007,-.044,edge);
  const ends=new THREE.Group();
  ends.position.set(-.121,-.012,0);
  base.add(ends);
  // Two folded wool panels with a woven border and tapered tassels.
  function knit(panel:number){
    const sign=panel===0?1:-1;
    const side=left?sign:-sign;
    const len=panel===0?.329:.255;
    const wool=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,side:THREE.DoubleSide});
    const vertices:number[]=[],colors:number[]=[],indices:number[]=[];
    for(let i=0;i<=32;i++) {
      const t=i/32;
      for(let j=0;j<=12;j++) {
        const across=(j-6)/6;
        const fringe=i===32&&j%2===0?.023:0;
        const x=-len*t+.023*across*t;
        const y=-.16*t-.017*sin(PI*t*1.8)-.13*t*t+.062*across-fringe;
        const z=side*(.135+.122*sin(t*1.8)-.036*across+.01*cos(across*PI));
        vertices.push(x,y,z);
        const c=(i===25||i===28||i===29?edge.color:yarn.color).clone().multiplyScalar(.91+.08*cos(j*PI));
        colors.push(c.r,c.g,c.b);
        const n=i*13+j;
        if(i&&j)indices.push(n-14,n-1,n,n-14,n,n-13);
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    ends.add(new THREE.Mesh(geo,wool));
  }
  knit(0);knit(1);
  const bell=new THREE.Group();
  bell.position.set(.177,-.045,0);
  base.add(bell);
  const drop=new THREE.Mesh(new THREE.SphereGeometry(.057,18,12),brass);
  drop.position.y=-.066;
  bell.add(drop);
  ring(bell,.056,.006,-.068,brass);
  ring(bell,.052,.004,-.089,dark);
  return {base,ends,bell};
}

function rigDeer(template:THREE.Group,left:boolean){
  const animal=clone(template);
  const bone=(name:string)=>animal.getObjectByName(name)!;
  const neck=bone('neck'),head=bone('head'),tail=bone('tail');
  const scarf=collar(left);
  neck.add(scarf.base);
  const skin=bone('sika') as THREE.SkinnedMesh;
  skin.frustumCulled=false;
  const fur=(skin.material as THREE.MeshStandardMaterial).clone();
  fur.envMapIntensity=1.16;
  fur.color.setRGB(left?1.29:1.08,left?1.18:.99,left?1.12:.98);
  skin.material=fur;
  const eyes=[bone('eyeL'),bone('eyeR')];
  const ears=[bone('earL'),bone('earR')];
  const legs=['hindR','frontR','hindL','frontL'].map((name,i)=>{
    const top=bone(name),bend=bone(name+'Bend'),foot=bone(name+'Foot');
    const a=bend.position, b=foot.position;
    return {top,bend,foot,offset:i*.25,sign:name.startsWith('front')?1:-1,
      restX:a.x+b.x,restY:a.y+b.y,upper:Math.hypot(a.x,a.y),lower:Math.hypot(b.x,b.y),
      angleA:Math.atan2(a.x,-a.y),angleB:Math.atan2(b.x,-b.y)};
  });
  animal.traverse(obj=>{obj.raycast=noPick;});
  function pose(t:number,phase:number,stride:number,motion:number,look:number,turn:number,attention:number) {
    const breath=.003*sin(t*2.8);
    const bob=.011*motion*sin(tau*2*phase)+breath;
    animal.position.y=bob;
    const sway=sin(phase*tau*2-.62);
    neck.rotation.set(.026*sin(phase*tau)*motion,turn*.31,-.070+.108*look+.033*motion*sway,'YXZ');
    const tilt=(left?1:-1)*attention*(.22+.062*sin(t*2.8));
    head.rotation.set(tilt+.037*sin(t*1.7),turn*.69,.018+.119*look+.05*attention+.024*sin(2*t)-.032*motion*sway,'YZX');
    const blink=(t+4.9)%(left?3.74:4.25);
    const open=1-.966*Math.pow(Math.max(0,sin(PI*Math.min(1,blink/.205))),2);
    for(const eye of eyes)eye.scale.y=open;
    tail.rotation.x=.15*sin(t*3.1)+.44*Math.pow(Math.max(0,sin(t*2.3)),9);
    tail.rotation.z=-.2*motion-.25*attention;
    scarf.ends.rotation.z=-.075+motion*.09*sin(phase*tau*2-.6)+.08*sin(t*3.2);
    scarf.bell.rotation.z=.32+.57*sin(t*8)*attention*(1-attention)+.21*motion*sin(phase*tau*2-.8)-.14*look+.055*sin(t*4);
    scarf.bell.rotation.x=.2*sin(tau*phase)*motion;
    ears.forEach((ear,i)=>{
      const sign=i===0?1:-1;
      ear.rotation.x=sign*(.012-.162*attention+.062*sin(t*1.55+i));
      ear.rotation.y=sign*(.063-.1*attention+.36*Math.pow(Math.max(0,cos(t*2.92+i*.63)),18));
    });
    for (const leg of legs){
      const {top,bend,foot,offset,sign,upper,lower}=leg;
      const f=(phase+offset)%1;
      const u=Math.max(0,(f-.63)/.37);
      const lift=sin(u*PI)**2;
      const step=stride*(1-attention)*(f<.63?.315-f:smooth(u)*.63-.315);
      const dx=leg.restX+step+.048*sign*(offset<.5?1:-1)*(1-motion);
      const dy=leg.restY+.093*lift*motion-bob;
      const len=THREE.MathUtils.clamp(Math.hypot(dx,dy),Math.abs(upper-lower)+.001,upper+lower-.0001);
      const angle=Math.atan2(dx,-dy);
      const thigh=angle+sign*Math.acos(THREE.MathUtils.clamp((len*len+upper*upper-lower*lower)/(2*len*upper),-1,1));
      const shin=angle-sign*Math.acos(THREE.MathUtils.clamp((len*len+lower*lower-upper*upper)/(2*len*lower),-1,1));
      top.rotation.z=thigh-leg.angleA;
      bend.rotation.z=shin-leg.angleB-top.rotation.z;
      foot.rotation.z=leg.angleB-shin-.48*lift*motion;
    }
  }
  return {animal,pose,dispose(){
    const mats=new Set<THREE.Material>();
    scarf.base.traverse(obj=>{if(obj instanceof THREE.Mesh){obj.geometry.dispose();mats.add(obj.material);}});
    mats.forEach(m=>m.dispose());
    skin.skeleton.dispose();fur.dispose();
  }};
}

function Fawn({side,active,scene}:{side:-1|1;active:boolean;scene:THREE.Group}) {
  const rig=useMemo(()=>rigDeer(scene,side===-1),[scene,side]);
  const anchor=useRef<THREE.Group>(null);
  const body=useRef<THREE.Group>(null);
  const progress=useRef(side===-1?.45:1.89);
  const attention=useRef(0),remaining=useRef(0),amount=useRef(0);
  const ground=useMemo(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=128;
    const c=canvas.getContext('2d')!;
    const grad=c.createRadialGradient(64,64,0,64,64,64);
    grad.addColorStop(0,'#100e1060');grad.addColorStop(.19,'#34251948');
    grad.addColorStop(.4,'#f1d6a013');grad.addColorStop(.65,'#8aa49b07');grad.addColorStop(.96,'#aecac100');
    c.fillStyle=grad;c.fillRect(0,0,128,128);
    // A little contact shading under each hoof, fading to the floor lighting.
    for(const u of [44,78])for(const v of [54,74]){
      const pad=c.createRadialGradient(u,v,0,u,v,9);
      pad.addColorStop(0,'#100b08ad');pad.addColorStop(1,'#100b0800');
      c.fillStyle=pad;c.fillRect(u-9,v-9,18,18);
    }
    const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
    return tex;
  },[]);
  const shade=useRef<THREE.Sprite>(null);
  const contrast=useMemo(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=96;
    const c=canvas.getContext('2d')!;
    const grad=c.createRadialGradient(48,48,0,48,48,48);
    grad.addColorStop(0,'#0e0813d0');grad.addColorStop(.46,'#0e0911a8');
    grad.addColorStop(.83,'#0e09111d');grad.addColorStop(1,'#0e091100');
    c.fillStyle=grad;c.fillRect(0,0,96,96);
    const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
    return tex;
  },[]);
  useEffect(()=>()=>{rig.dispose();ground.dispose();contrast.dispose();},[rig,ground,contrast]);

  useFrame(({clock,camera,size},dt)=>{
    if(!anchor.current || !body.current)return;
    const delta=Math.min(dt,.08);
    const w=size.width,h=size.height;
    const compact=w<960||h<=500;
    const targetY=compact?1.4:4;
    const horizontal=Math.hypot(camera.position.x,camera.position.z);
    const d=Math.hypot(horizontal,camera.position.y-targetY);
    // Leave the foreground free for photos and wishes when zooming into the tree.
    const roomForDeer=THREE.MathUtils.smoothstep(d,24,28);
    if(!active || roomForDeer===0)remaining.current=0;
    amount.current=THREE.MathUtils.damp(amount.current,active?1:0,active?5:9,dt);
    const visibility=amount.current*roomForDeer;
    anchor.current.visible=visibility>.025;
    if(!anchor.current.visible)return;
    const focal=h*camera.projectionMatrix.elements[5]/2;
    const room=w*.5*d/focal;
    const narrow=1-THREE.MathUtils.smoothstep(room,6.4,10.6);
    anchor.current.rotation.y=Math.atan2(camera.position.x,camera.position.z);
    const z=THREE.MathUtils.lerp(.45,h<610?4.88:5.58,narrow);
    const pixels=focal/Math.max(5,d-z);
    const scale=THREE.MathUtils.clamp(Math.min((w/h>1.08?.254:.149)*h,w*.219)/(2.0*pixels),.65,3.4);
    const edge=w*.5/pixels;
    const safeEdge=compact?edge:Math.min(edge,(w*.5-174)/pixels+.32*scale);
    const outer=Math.min(12.7,safeEdge-scale*(1.12-.035*narrow));
    const inner=Math.min(outer-scale*.72, Math.max(5.3+scale*.99, Math.min(8.35,edge*.4)));
    const walk=side===-1?4.1:4.55;
    const rest=side===-1?1.6:2.04;
    const half=walk+rest+1.42;
    remaining.current=Math.max(0,remaining.current-delta);
    attention.current=THREE.MathUtils.damp(attention.current,remaining.current>0?1:0,remaining.current>0?7:3.6,delta);
    const interest=attention.current;
    progress.current+=delta*(1-interest);
    const clockSide=progress.current%(half*2);
    const inward=clockSide<half;
    const local=clockSide%half;
    const q=Math.min(1,local/walk);
    const u=smooth(q);
    const turn=smooth((local-walk-rest)/1.42);
    const direction=(inward?-side:side);

    const along=inward?1-u:u;
    const x=THREE.MathUtils.lerp(inner,outer,along);
    const width=outer-inner;
    const steps=Math.max(2,Math.round(width/(.54*scale)));
    const speed=Math.min(1,q*(1-q)*6);
    const pivot=sin(turn*PI);
    const stepPhase=steps*u+2*turn;
    const gaze=.75*sin(smooth((local-walk+.37)/(rest+.55))*PI);
    const toViewer=-PI/2+Math.atan2(-side*x,horizontal-z);
    const yaw=toViewer+direction*1.126*cos(turn*PI);
    const natural=(toViewer-yaw)*(.39+.123*gaze)+.096*sin(clock.elapsedTime*1.17);
    const yawOffset=THREE.MathUtils.lerp(natural,THREE.MathUtils.clamp(toViewer-yaw,-1.56,1.56),interest);
    // Use the space above the phone toolbar to keep the faces clear of sparkling branches.
    const clearance=h*.5-101-6.4*pixels;
    const drop=compact && w<h ? THREE.MathUtils.clamp(clearance/pixels,0,.64) : 0;
    const lift=compact ? Math.max(0,28-d)*.33 : 0;
    body.current.position.set(side*x,.06-drop+lift,z+.19*sin(along*PI));
    body.current.rotation.y=yaw;
    // On narrow screens the head crosses the lights at the bottom of the tree.
    // Place a diffuse shade behind the ears so the antlers keep a readable outline.
    if(shade.current){
      const back=toViewer-yaw;
      shade.current.visible=narrow>.01;
      shade.current.material.opacity=narrow;
      shade.current.position.set(.52-.64*cos(back),1.52,.64*sin(back));
    }
    body.current.scale.setScalar(scale*visibility);
    rig.pose(clock.elapsedTime+side,stepPhase,width/(steps*scale)*speed+.15*pivot,
      Math.max(speed,pivot)*(1-interest),THREE.MathUtils.lerp(gaze,1.13,interest),yawOffset,interest);
  });
  const greet=(e:ThreeEvent<MouseEvent>)=>{
    if(!active||!anchor.current?.visible||e.delta>7)return;
    e.stopPropagation();
    remaining.current=3.6;
  };
  return <group ref={anchor}>
    <group ref={body}>
      <primitive object={rig.animal}/>
      <sprite ref={shade} scale={[1.51,1.39,1]} raycast={noPick}>
        <spriteMaterial map={contrast} transparent depthWrite={false} toneMapped={false}/>
      </sprite>
      <mesh position={[.05,.97,0]} visible={false} onClick={greet}>
        <boxGeometry args={[1.98,2.06,1.04]}/>
        <meshBasicMaterial/>
      </mesh>
      <mesh rotation={[-PI/2,0,0]} raycast={noPick}>
        <planeGeometry args={[2.85,1.5]}/>
        <meshBasicMaterial map={ground} transparent depthWrite={false} toneMapped={false}/>
      </mesh>
    </group>
  </group>;
}

export function Reindeer({active}:{active:boolean}) {
  const [scene,setScene]=useState<THREE.Group | null>(null);
  useEffect(()=>{
    let mounted=true;
    deerLoader.loadAsync('/models/sika.glb').then(
      model=>{ if(mounted) setScene(model.scene); },
      ()=>{ if(mounted) console.warn('小鹿暂时无法加载，继续显示圣诞树。'); }
    );
    return ()=>{ mounted=false; };
  },[]);
  if(!scene) return null;
  return (
    <DeerBoundary>
      <Fawn side={-1} active={active} scene={scene}/>
      <Fawn side={1} active={active} scene={scene}/>
    </DeerBoundary>
  );
}
