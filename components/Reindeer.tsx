import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { makeCarriedBook, makeStudy } from './fawnStudy';
import type { FawnStory } from './fawnStory';
import { rigDeer } from './fawnRig';
import { FawnLife, FawnPair } from './fawnLife';
import type { SceneEvents, SkyCue } from './NightSky';
import { soundEngine } from '../utils/soundEngine';
import * as THREE from 'three';

const {sin,cos,PI}=Math;
const {lerp,clamp,smoothstep,damp}=THREE.MathUtils;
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


// Observe the same pointer as OrbitControls. Never capture it or block a drag/pinch.
function useFawnTouch(pair:FawnPair,enabled:boolean,reduced:boolean) {
  const press=useRef<{id:number;x:number;y:number;start:number;deer:FawnLife}|null>(null);
  useEffect(()=>{
    const reset=()=>{
      if(press.current)press.current.deer.petting=false;
      press.current=null;
    };
    if(!enabled){reset();return;}
    const moved=(event:PointerEvent)=>{
      const p=press.current;
      return p && (event.pointerId!==p.id || Math.hypot(event.clientX-p.x,event.clientY-p.y)>8);
    };
    const move=(event:PointerEvent)=>{if(moved(event))reset();};
    const release=(event:PointerEvent)=>{
      const p=press.current;
      if(p && !moved(event) && !p.deer.petting && performance.now()-p.start<490){
        if(pair.tap(p.deer,performance.now(),p.x,p.y,reduced))soundEngine.playFawnBell();
      }
      reset();
    };
    window.addEventListener('pointerdown',reset,true);
    window.addEventListener('pointermove',move,true);
    window.addEventListener('pointerup',release,true);
    window.addEventListener('pointercancel',reset,true);
    window.addEventListener('blur',reset);
    return ()=>{
      reset();
      window.removeEventListener('pointerdown',reset,true);
      window.removeEventListener('pointermove',move,true);
      window.removeEventListener('pointerup',release,true);
      window.removeEventListener('pointercancel',reset,true);
      window.removeEventListener('blur',reset);
    };
  },[enabled,pair,reduced]);
  useFrame(()=>{
    const p=press.current;
    if(p && !p.deer.petting && !pair.meeting && performance.now()-p.start>=490){
      p.deer.petting=true;
      p.deer.notice();
    }
  });
  return (e:ThreeEvent<PointerEvent>,deer:FawnLife)=>{
    if(!enabled || pair.meeting || !e.isPrimary || e.button!==0)return;
    e.stopPropagation();
    press.current={id:e.pointerId,x:e.clientX,y:e.clientY,start:performance.now(),deer};
  };
}

function Fawn({side,active,scene,life,touch,story}:{
  side:-1|1;active:boolean;scene:THREE.Group;life:FawnLife;story:FawnStory;touch:ReturnType<typeof useFawnTouch>;
}) {
  const rig=useMemo(()=>rigDeer(scene,side===-1),[scene,side]);
  const left=side===-1;
  const study=useMemo(()=>makeStudy(left),[left]);
  const book=useMemo(()=>left?null:makeCarriedBook(),[left]);
  const muzzle=useMemo(()=>rig.animal.getObjectByName('head')!,[rig]);
  const table=useRef<THREE.Group>(null);
  useEffect(()=>()=>{
    study.dispose();
    if(book){book.geometry.dispose();book.material.dispose();}
  },[book,study]);
  const anchor=useRef<THREE.Group>(null);
  const body=useRef<THREE.Group>(null);
  const amount=useRef(0);
  const steps=useRef({x:0,z:0,yaw:0,phase:0,motion:0,ready:false});
  const veil=useRef<THREE.Sprite>(null);
  const contact=useRef<THREE.Sprite>(null);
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
    const roomForDeer=smoothstep(d,24,28);
    if(!active || roomForDeer===0)steps.current.ready=false;
    amount.current=damp(amount.current,active?1:0,active?5:9,dt);
    const visibility=amount.current*roomForDeer;
    anchor.current.visible=visibility>.025;
    if(!anchor.current.visible)return;
    const focal=h*camera.projectionMatrix.elements[5]/2;
    const room=w*.5*d/focal;
    const narrow=1-smoothstep(room,6.4,10.6);
    anchor.current.rotation.y=Math.atan2(camera.position.x,camera.position.z);
    const z=lerp(.45,h<610?4.88:5.58,narrow);
    const pixels=focal/Math.max(5,d-z);
    const scale=clamp(Math.min((w/h>1.08?.254:.149)*h,w*.219)/(2.0*pixels),.65,3.4);
    const edge=w*.5/pixels;
    const safeEdge=compact?edge:Math.min(edge,(w*.5-174)/pixels+.32*scale);
    const outer=Math.min(12.7,safeEdge-scale*(1.12-.035*narrow));
    const inner=Math.min(outer-scale*.72, Math.max(5.3+scale*.99, Math.min(8.35,edge*.4)));

    // The pair meet on a short arc in front of the branches, then walk back to their own clearings.
    const {along,meet,expression,attention}=life;
    const entry=Math.max(0,along-1);
    const activity=story.posture;
    const roaming=lerp(inner,outer,Math.min(along,1))+entry*scale*1.85+life.retreat*.19*scale;
    const deskSide=Math.min(edge-1.2*scale,Math.max(outer-.04*scale,Math.min(edge*.705,edge-165/pixels)));
    const distance=lerp(roaming,deskSide,activity);
    const arc=smoothstep(meet,0,.66);
    // Bring the writing tables in front of the lowest branches in portrait and on tablets.
    const foreground=Math.max(arc,activity);
    const pathDepth=lerp(z+.19*sin(along*PI),6.85,foreground);
    const ratio=(d-pathDepth)/(d-z);
    const sizeOnGround=scale*ratio*(1-.065*arc);
    // Keep the full reading distance while facing each other. Only move
    // shoulder to shoulder once both have turned towards the tree.
    const depth=pathDepth;
    const beside=smoothstep(life.watchTree,.65,1);
    const x=lerp(distance*ratio,1.48*sizeOnGround,meet)-.405*sizeOnGround*beside;
    const clearance=h*.5-101-6.4*pixels;
    const drop=compact && w<h ? clamp(clearance/pixels,0,.64) : 0;
    const lift=compact ? Math.max(0,28-d)*.33 : 0;
    const base=.06-drop+lift;
    const sinPitch=(camera.position.y-targetY)/d;
    const cosPitch=horizontal/d;
    // Hold a common screen-space baseline above the controls even when the camera is tilted.
    const bottom=(compact?(h<=500?74:96):97)+activity*(compact?Math.min(12,scale*pixels*.15):14)*story.deskClearance;
    const row=Math.min((h*.5-bottom)/focal,(targetY+5-base)/(d-z) + (compact?.085:0));
    const floor=targetY+5-(row*(d-depth*cosPitch)-depth*sinPitch)/Math.max(.35,cosPitch-row*sinPitch);
    const y=lerp(base,floor,foreground);
    const viewer=-PI/2+Math.atan2(-side*x,horizontal-depth);
    const home=viewer-side*1.126*life.facing;
    const stance=(left?0:-PI)+side*.30*(1-meet);
    const heading=lerp(home,stance,activity);
    const target=(left?0:-PI)-side*1.19*life.watchTree;
    // Turn out towards each clearing on the short arc, away from each other.
    const yaw=heading+Math.atan2(sin(target-heading),cos(target-heading))*life.inward;
    const gaze=clamp(viewer-yaw,-1.56,1.56);
    const curious=.39-.27*life.focus-.18*expression.sniff;
    const skyTurn=life.follow*.63;
    const natural=clamp(gaze*curious+.083*sin(clock.elapsedTime*1.17)+skyTurn,-1.19,1.19);
    const readTurn=side*(.08+.08*sin(clock.elapsedTime*2.2))*(1-meet*.8)+skyTurn;
    const turn=lerp(lerp(lerp(natural,readTurn,activity),gaze,attention),side*.27*life.watchTree,life.inward*(1-activity));
    body.current.position.set(side*x,y,depth);
    body.current.rotation.y=yaw;
    body.current.scale.setScalar(sizeOnGround*visibility);

    if(table.current){
      const share=left?0:story.share;
      const amount=Math.max(story.desk(left),share);
      table.current.visible=amount>.005;
      if(table.current.visible){
        table.current.scale.setScalar(sizeOnGround*visibility*(.93+.1*share)*amount);
        table.current.position.set(lerp(side*(x-sizeOnGround*1.465),0,share),y,depth+.23*sizeOnGround);
        study.update(story.time,share,story.close);
      }
    }
    // Match the hooves to distance covered, including a few short steps on each turn.
    const step=steps.current;
    const speed=step.ready ? Math.min(1.6,Math.hypot(step.x-x,step.z-depth)/(Math.max(.001,delta)*sizeOnGround)) : 0;
    const deltaYaw=step.yaw-yaw;
    const pivot=step.ready ? Math.min(3,Math.abs(Math.atan2(sin(deltaYaw),cos(deltaYaw)))/Math.max(.001,delta)) : 0;
    step.x=x;step.z=depth;step.yaw=yaw;step.ready=true;
    step.phase+=delta*(speed/.59+.52*pivot);
    step.motion=damp(step.motion,Math.min(1,speed*1.65+.44*pivot),13,delta);
    const stride=step.motion*lerp(.14,.59,smoothstep(speed,0,.42));
    if(shade.current){
      const back=viewer-yaw;
      shade.current.visible=narrow>.01 || arc>.01;
      shade.current.material.opacity=Math.max(narrow,arc);
      shade.current.position.set(.52-.64*cos(back),1.52,.64*sin(back));
    }
    // At the meeting point the tree lights sit directly behind the deer.
    // A feathered shadow behind each silhouette and a low pool under the feet
    // keep their faces and hooves distinct without dimming the whole tree.
    if(veil.current && contact.current){
      const dark=Math.max(.7*activity,smoothstep(meet,.13,.84));
      veil.current.visible=contact.current.visible=dark>.01;
      if(veil.current.visible){
        veil.current.material.opacity=dark;
        contact.current.material.opacity=dark*.95;
        const a=viewer-yaw;
        veil.current.position.set(-.43*cos(a),.88,.43*sin(a));
        contact.current.position.set(-.26*cos(a),.02,.26*sin(a));
      }
    }
    rig.pose(clock.elapsedTime+side,step.phase,stride,step.motion,
      lerp(.47*life.focus,1.13,attention),turn,attention,expression);
    if(book){
      const carry=story.carry;
      book.visible=carry>.005;
      if(book.visible){
        // The ribbon follows the jaw. Gravity keeps the book upright even as
        // the fawn turns to look at a visitor or lifts its head to a meteor.
        muzzle.localToWorld(book.position.set(.42,-.091,0));
        anchor.current.worldToLocal(book.position);
        book.rotation.set(.08,.18,.045+.10*step.motion*sin(2*PI*step.phase));
        book.scale.setScalar(sizeOnGround*visibility*carry);
      }
    }
  });
  const greet=(e:ThreeEvent<MouseEvent>)=>{
    if(active && anchor.current?.visible && e.delta<=7)e.stopPropagation();
  };
  return <group ref={anchor}>
    <group ref={table} visible={false}>
      <primitive object={study.group}/>
      <mesh rotation={[-PI/2,0,0]} raycast={noPick}>
        <planeGeometry args={[1.82,1.32]}/>
        <meshBasicMaterial map={ground} transparent depthWrite={false} toneMapped={false}/>
      </mesh>
    </group>
    {book && <primitive object={book}/>}
    <group ref={body}>
      <primitive object={rig.animal}/>
      <sprite ref={shade} scale={[1.51,1.39,1]} raycast={noPick}>
        <spriteMaterial map={contrast} transparent depthWrite={false} toneMapped={false}/>
      </sprite>
      <sprite ref={veil} scale={[4.08,3.24,1]} raycast={noPick} renderOrder={1}>
        <spriteMaterial map={contrast} transparent depthWrite={false} toneMapped={false}/>
      </sprite>
      <sprite ref={contact} scale={[2.67,.49,1]} raycast={noPick} renderOrder={1}>
        <spriteMaterial map={ground} transparent depthWrite={false} toneMapped={false}/>
      </sprite>
      <mesh position={[.05,.97,0]} visible={false} onClick={greet}
        onPointerDown={e=>{if(active && anchor.current?.visible)touch(e,life);}}>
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

export function Reindeer({active,events,cue}:{active:boolean;events:SceneEvents;cue:SkyCue}) {
  const pair=useMemo(()=>new FawnPair(),[]);
  const [scene,setScene]=useState<THREE.Group | null>(null);
  useEffect(()=>{
    let mounted=true;
    deerLoader.loadAsync('/models/sika.glb').then(
      model=>{ if(mounted) setScene(model.scene); },
      ()=>{ if(mounted) console.warn('小鹿暂时无法加载，继续显示圣诞树。'); }
    );
    return ()=>{ mounted=false; };
  },[]);
  const touch=useFawnTouch(pair,active&&!events.quiet&&!events.gift,events.reduced);
  useFrame(({camera,size},dt)=>{
    if(!scene)return;
    const targetY=size.width<960||size.height<=500?1.4:4;
    const d=Math.hypot(camera.position.x,camera.position.z,camera.position.y-targetY);
    pair.update(Math.min(.08,dt),active && d>24,events,cue);
  });
  if(!scene) return null;
  return (
    <DeerBoundary>
      <Fawn side={-1} life={pair.red} touch={touch} story={pair.story} active={active} scene={scene}/>
      <Fawn side={1} life={pair.green} touch={touch} story={pair.story} active={active} scene={scene}/>
    </DeerBoundary>
  );
}
