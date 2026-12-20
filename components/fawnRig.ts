import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import * as THREE from 'three';

const {sin,cos,PI}=Math;
const tau=PI*2;
const smooth=(t:number)=>THREE.MathUtils.smoothstep(t,0,1);
const noPick=()=>null;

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

export function rigDeer(template:THREE.Group,left:boolean){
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
  // 只在持续闭眼时沿脸颊画一道弧线，避免被压扁的眼球仍反光。
  const eyelash=new THREE.MeshBasicMaterial({color:'#301514'});
  const lids=eyes.map((eye,i)=>{
    const sign=i===0?1:-1;
    const curve=new THREE.CatmullRomCurve3([
      new THREE.Vector3(.246,0,.225*sign),
      new THREE.Vector3(.278,.016,.203*sign),
      new THREE.Vector3(.306,.021,.166*sign),
      new THREE.Vector3(.327,.014,.133*sign),
      new THREE.Vector3(.345,0,.097*sign),
    ]);
    const lid=new THREE.Mesh(new THREE.TubeGeometry(curve,12,.009,6,false),eyelash);
    lid.position.y=eye.position.y;
    head.add(lid);
    return {lid,eye,base:eye.position.clone()};
  });
  const ears=[bone('earL'),bone('earR')];
  const legs=['hindR','frontR','hindL','frontL'].map((name,i)=>{
    const top=bone(name),bend=bone(name+'Bend'),foot=bone(name+'Foot');
    const a=bend.position, b=foot.position;
    return {top,bend,foot,offset:i*.25,sign:name.startsWith('front')?1:-1,
      restX:a.x+b.x,restY:a.y+b.y,upper:Math.hypot(a.x,a.y),lower:Math.hypot(b.x,b.y),
      angleA:Math.atan2(a.x,-a.y),angleB:Math.atan2(b.x,-b.y)};
  });

  const chest=bone('ribcage');
  const winter=winterBreath(animal);
  animal.traverse(obj=>{obj.raycast=noPick;});

  function pose(t:number,phase:number,stride:number,motion:number,look:number,turn:number,
                attention:number,expression:Expression) {
    const {sniff,doze,shake,jump,pet,sky,snow,nuzzle,lean,rub:stroke}=expression;
    const loose=1-nuzzle;
    const side=left?1:-1;
    const wiggle=shake*sin(t*21);
    const nod=sin(t*3.1);
    const rub=pet*sin(t*4.6);

    // 先蹲、腾空、缓冲。仅把蹲伏和呼吸位移从腿长中扣除，跳起时蹄子跟着躯干离地。
    const crouch=pulse(jump,0,.145,.235);
    const landing=pulse(jump,.69,.77,1);
    const flight=THREE.MathUtils.clamp((jump-.235)/.455,0,1);
    const arc=4*flight*(1-flight);
    const tuck=sin(PI*flight);
    const gather=crouch+landing;
    const leap=arc+gather;
    const tip=.085*sin(tau*flight);
    const bob=(.011*motion*sin(tau*2*phase)+.003*sin(t*2.8)-.019*doze-.042*sniff
      -.105*crouch-.079*landing)*loose;
    animal.position.y=bob+.315*arc;
    animal.rotation.z=tip;

    // 跟踪雪花，鼻尖接住，短暂蓄气，然后打个喷嚏。动作由同一条时间轴控制。
    const follow=pulse(snow,0,.215,.57);
    const inhale=pulse(snow,.59,.706,.755);
    const sneeze=pulse(snow,.71,.769,.91);
    const recover=pulse(snow,.775,.885,1);
    const up=sky+.79*follow+.63*inhale+.22*recover;
    const duck=sniff*(1+.053*sin(t*5.7));
    const sway=motion*sin(phase*tau*2-.62);
    const neckPitch=-.07+.108*look+.033*sway+.245*up-.91*duck-doze*(.19+.057*nod)
      +.087*pet+.028*rub+.102*arc-.079*gather-.385*sneeze;
    const headPitch=.018+.119*look+.05*attention+.024*sin(2*t)-.032*sway+.326*up-.278*duck
      -doze*(.185+.08*nod)+.082*pet-.064*rub+.055*arc-.046*gather-.26*sneeze;
    const tilt=side*attention*(.22+.062*sin(t*2.8))+.037*sin(t*1.7)+.23*wiggle
      +.122*rub+.14*side*doze+.12*follow*sin(snow*19);
    const gaze=(turn+.225*wiggle+.066*duck*sin(t*3)+.079*rub)*loose;
    // 碰鼻时收住随机摆动，左右两只的鼻尖各距根节点约 1.079。
    // 红围巾低头钻到对方脸旁，绿围巾稍抬头，再回蹭一下。
    const tuckIn=side*(.335*lean+.058*stroke);
    neck.rotation.set(.026*sin(phase*tau)*motion*loose,gaze*.31,
      neckPitch*loose-.18*nuzzle-tuckIn,'YXZ');
    head.rotation.set(tilt*loose-.08*lean+.044*stroke,gaze*.69+.225*lean,
      headPitch*loose+.16*nuzzle+.38*tuckIn-.027*lean-.05*stroke,'YZX');

    const blink=(t+4.9)%(left?3.74:4.25);
    const rest=Math.max(doze,pet,nuzzle,pulse(snow,.677,.748,.84));
    const close=Math.max(sin(PI*Math.min(1,blink/.205))**2,rest,shake*.78,.58*landing);
    const shut=smooth((rest-.72)/.24);
    for(const {lid,eye,base} of lids){
      eye.scale.y=1-.966*close;
      eye.position.x=base.x-.045*shut;
      lid.visible=shut>.1;
      if(lid.visible)lid.scale.y=(doze>.7?-1:1)*shut;
    }
    tail.rotation.x=.15*nod+.44*Math.pow(Math.max(0,sin(t*2.3)),9)+.48*sin(t*11)*(leap+pet);
    tail.rotation.z=-.2*motion-.25*attention-.39*arc+.24*doze;
    scarf.ends.rotation.z=-.075+motion*.09*sin(phase*tau*2-.6)+.08*sin(t*3.2)
      -.37*arc+.15*gather-.19*wiggle+.73*duck+.22*sneeze;
    scarf.bell.rotation.z=.32+.57*sin(t*8)*attention*(1-attention)+.21*motion*sin(phase*tau*2-.8)
      -.14*look+.055*sin(t*4)+.65*duck-.23*up+.33*sneeze+.39*leap*sin(jump*16);
    scarf.bell.rotation.x=.2*sin(tau*phase)*motion+.47*wiggle+.25*rub;
    ears.forEach((ear,i)=>{
      const sign=i===0?1:-1;
      ear.rotation.x=sign*(.012-.162*attention+.062*sin(t*1.55+i)+.36*doze+.19*pet+.23*leap+.31*sneeze+.17*lean);
      ear.rotation.y=sign*(.063-.1*attention+.36*Math.pow(Math.max(0,cos(t*2.92+i*.63)),18)
        -.24*up+.32*arc+.31*shake*sin(t*21-i));
    });
    for (const leg of legs){
      const {top,bend,foot,offset,sign,upper,lower}=leg;
      const f=(phase+offset)%1;
      const u=Math.max(0,(f-.63)/.37);
      const lift=sin(u*PI)**2;
      const step=stride*(1-attention)*(f<.63?.315-f:smooth(u)*.63-.315);
      const dx=leg.restX+step+.048*sign*(offset<.5?1:-1)*(1-motion)-.09*sign*tuck;
      const dy=leg.restY+.093*lift*motion-bob+tuck*(sign>0?.164:.115);
      const len=THREE.MathUtils.clamp(Math.hypot(dx,dy),Math.abs(upper-lower)+.001,upper+lower-.0001);
      const angle=Math.atan2(dx,-dy);
      const thigh=angle+sign*Math.acos(THREE.MathUtils.clamp((len*len+upper*upper-lower*lower)/(2*len*upper),-1,1));
      const shin=angle-sign*Math.acos(THREE.MathUtils.clamp((len*len+lower*lower-upper*upper)/(2*len*lower),-1,1));
      top.rotation.z=thigh-leg.angleA;
      bend.rotation.z=shin-leg.angleB-top.rotation.z;
      foot.rotation.z=leg.angleB-shin-.48*lift*motion-.68*tuck;
    }
    winter.update(snow,head,neck,chest);
  }
  return {animal,pose,dispose(){
    winter.dispose();
    lids.forEach(({lid})=>lid.geometry.dispose());
    eyelash.dispose();
    const mats=new Set<THREE.Material>();
    scarf.base.traverse(obj=>{if(obj instanceof THREE.Mesh){obj.geometry.dispose();mats.add(obj.material);}});
    mats.forEach(m=>m.dispose());
    skin.skeleton.dispose();fur.dispose();
  }};
}

// jump 和 snow 为归一化播放进度，其他参数为姿势混合权重。
export interface Expression {
  sniff:number;
  doze:number;
  shake:number;
  jump:number;
  pet:number;
  sky:number;
  snow:number;
  nuzzle:number;
  lean:number;
  rub:number;
}

function pulse(value:number,start:number,peak:number,end:number){
  return smooth((value-start)/(peak-start))*smooth((end-value)/(end-peak));
}

function winterSprite(snowflake:boolean){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=96;
  const c=canvas.getContext('2d')!;
  c.translate(48,48);
  if(snowflake){
    c.strokeStyle='#f4fcff';
    c.lineWidth=4.8;
    c.lineCap='round';
    c.shadowColor='#93dcff';
    c.shadowBlur=7;
    for(let i=0;i<6;i++){
      c.beginPath();
      c.moveTo(0,0);c.lineTo(0,36);
      c.moveTo(-10,28);c.lineTo(0,18);c.lineTo(10,28);
      c.stroke();
      c.rotate(PI/3);
    }
  }else{
    // 三个相交的柔边雾团，共用一次绘制。
    for(const [x,y,r] of [[-14,4,32],[9,-9,36],[19,13,25]]){
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,'#eaf8ffe8');g.addColorStop(.45,'#dff5ff8a');g.addColorStop(1,'#d0ecff00');
      c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
    }
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
  if(snowflake)sprite.material.color.setScalar(1.9);
  sprite.visible=false;
  return sprite;
}

function winterBreath(animal:THREE.Object3D){
  const flake=winterSprite(true),mist=winterSprite(false);
  const forward=new THREE.Vector3(),origin=new THREE.Vector3();
  animal.add(flake,mist);
  function update(snow:number,head:THREE.Object3D,neck:THREE.Object3D,chest:THREE.Object3D){
    const exhale=(snow-.737)/.263;
    flake.visible=snow>0&&snow<.752;
    if(flake.visible || (!mist.visible && exhale>=0 && exhale<1)){
      // 雪花在头骨局部坐标中找到吻端，再换算到身体坐标，避免整棵场景的世界矩阵更新。
      const nose=flake.position.set(.466,-.043,0).applyQuaternion(head.quaternion)
        .add(head.position).applyQuaternion(neck.quaternion).add(neck.position).add(chest.position);
      forward.set(1,0,0).applyQuaternion(head.quaternion).applyQuaternion(neck.quaternion);
      const fall=1-smooth(snow/.55);
      nose.addScaledVector(forward,.026+fall*(.28+.18*sin(snow*24)));
      nose.y+=.049+fall*1.00;
      flake.scale.setScalar(.135+.076*fall);
      flake.material.rotation=snow*4.8;
      flake.material.opacity=smooth(snow/.071)*smooth((.752-snow)/.042);
      if(exhale>=0 && !mist.visible)origin.copy(nose);
    }
    mist.visible=exhale>=0 && exhale<1;
    if(!mist.visible)return;
    const puff=1-(1-exhale)**2;
    mist.position.copy(origin).addScaledVector(forward,.46*puff);
    mist.position.y+=.28*exhale;
    mist.scale.setScalar(.16+.57*puff);
    mist.material.rotation=exhale*.53;
    mist.material.opacity=.64*smooth(exhale/.12)*(1-smooth(exhale));
  }
  return {update,dispose(){
    for(const sprite of [flake,mist]){
      sprite.material.map?.dispose();
      sprite.material.dispose();
    }
  }};
}
