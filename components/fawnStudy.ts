import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const { sin, cos, PI } = Math;

// Small stationary parts share one draw call, including their different finishes.
function model() {
  const parts: THREE.BufferGeometry[] = [];
  function add(shape: THREE.BufferGeometry, tint: number, x: number, y: number, z: number, tilt=0) {
    const geo=shape.index?shape.toNonIndexed():shape;
    const color=new THREE.Color(tint);
    const rgb=new Float32Array(geo.getAttribute('position').count*3);
    for(let i=0;i<rgb.length;i+=3)color.toArray(rgb,i);
    geo.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    geo.rotateX(tilt).translate(x,y,z);
    parts.push(geo);
    return geo;
  }
  function box(w:number,h:number,d:number,tint:number,x:number,y:number,z:number,tilt=0,r=0){
    return add(r?new RoundedBoxGeometry(w,h,d,1,r):new THREE.BoxGeometry(w,h,d),tint,x,y,z,tilt);
  }
  function finish(){
    const geometry=mergeGeometries(parts);
    parts.forEach(p=>p.dispose());
    return new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({
      vertexColors:true, roughness:.62, metalness:.09, envMapIntensity:1.28
    }));
  }
  return {add,box,finish};
}

// A low walnut writing table with an inlaid edge and splayed feet.
function table(m:ReturnType<typeof model>){
  m.box(1.14,.10,.65,0x9f4725,0,.34,0,0,.047);
  m.box(1.146,.018,.654,0xf1ba59,0,.342,0,0,.008);
  m.box(1.11,.025,.63,0xd78341,0,.39,0,0,.012);
  for(const sign of [-1,1])for(const z of [-.205,.205]){
    const leg=new THREE.CylinderGeometry(.057,.036,.32,8).rotateZ(.16*sign);
    m.add(leg,0x8e4227,.396*sign,.175,z);
    m.add(new THREE.CylinderGeometry(.044,.046,.04,8),0xe7ae54,.420*sign,.020,z);
  }
}

// Draw the slide deck once into a tiny atlas. Animation changes only the UV offset.
function slides(){
  const canvas=document.createElement('canvas');
  canvas.width=768; canvas.height=128;
  const c=canvas.getContext('2d')!;
  for(let k=0;k<4;k++){
    const bg=c.createLinearGradient(0,0,190,128);
    bg.addColorStop(0,'#163161');bg.addColorStop(1,'#156681');
    c.fillStyle=bg;c.fillRect(0,0,192,128);
    for(let i=0;i<3;i++){
      c.fillStyle=['#ff8368','#ffd57e','#71f4d9'][i];
      c.beginPath();c.arc(11+10*i,10,3,0,PI*2);c.fill();
    }
    c.fillStyle='#ffedba';c.fillRect(13,26,75,8);
    c.fillStyle='#a5d8eb';c.fillRect(13,41,52,4);
    for(let i=0;i<4;i++){
      const h=i<=k?[22,38,32,58][i]:5;
      c.fillStyle=i===3?'#ffcb66':'#62ead3';
      c.fillRect(14+20*i,112-h,14,h);
    }
    c.lineWidth=15;
    c.strokeStyle='#66d9d5';c.beginPath();c.arc(140,59,29,0,2*PI);c.stroke();
    c.strokeStyle='#ffba5c';c.beginPath();c.arc(140,59,29,-PI/2,-PI/2+.7+k*.65);c.stroke();
    c.fillStyle='#d2faf6';c.fillRect(109,106,63,5);
    c.translate(192,0);
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.repeat.x=.25;
  return texture;
}

function laptop(m:ReturnType<typeof model>,root:THREE.Group){
  m.box(.88,.044,.53,0xc6d4e3,0,.432,.011,0,.02);
  m.box(.76,.007,.235,0x182536,0,.455,-.076);
  for(let row=0;row<4;row++)for(let key=0;key<10;key++){
    m.box(.062,.012,.038,0x526681,-.332+key*.074,.46,-.16+row*.054);
  }
  m.box(.28,.005,.134,0x8998aa,0,.455,.152,0,.002);
  // The lid and display turn about the same pin, just above the rear of the keyboard.
  m.add(new THREE.CylinderGeometry(.025,.025,.73,10).rotateZ(PI/2),0x768696,0,.454,-.248);
  const hinge=new THREE.Group(), lid=model();
  hinge.position.set(0,.456,-.248);
  root.add(hinge);
  lid.box(.88,.542,.042,0xc0d1e1,0,.271,-.046,0,.020);
  lid.box(.865,.533,.018,0x11182b,0,.271,-.020,0,.009);
  for(const a of [0,PI/3,-PI/3]){
    lid.add(new THREE.BoxGeometry(.018,.155,.004).rotateZ(a),0x364968,0,.271,-.068);
  }
  const map=slides();
  const screen=new THREE.Mesh(new THREE.PlaneGeometry(.796,.484),
    new THREE.MeshBasicMaterial({map,toneMapped:false}));
  screen.position.set(0,.271,-.009);
  hinge.add(lid.finish(),screen);
  return (time:number,close:number)=>{
    hinge.rotation.x=THREE.MathUtils.lerp(-.22,PI/2,close);
    map.offset.x=.25*Math.min(3,Math.floor(time%4.4/.56));
  };
}

function storyPages(){
  const canvas=document.createElement('canvas');
  canvas.width=320;canvas.height=224;
  const c=canvas.getContext('2d')!;
  const page=c.createLinearGradient(0,0,320,0);
  page.addColorStop(0,'#f6d9a3');page.addColorStop(.35,'#fff6d9');
  page.addColorStop(.5,'#ba854e');page.addColorStop(.65,'#fff6d9');page.addColorStop(1,'#f6d9a3');
  c.fillStyle=page;c.fillRect(0,0,320,224);
  c.fillStyle='#8e5a3b';c.fillRect(71,125,12,38);
  for(let i=0;i<3;i++){
    const y=94-i*31, w=59-i*12;
    c.fillStyle=['#135a4b','#13836a','#0fa27b'][i];
    c.beginPath();c.moveTo(77,y);c.lineTo(77-w,y+53);c.lineTo(77+w,y+53);c.fill();
  }
  c.fillStyle='#ec7333';c.beginPath();c.arc(77,31,10,0,PI*2);c.fill();
  c.fillStyle='#a33c28';c.fillRect(34,174,90,7);c.fillRect(186,36,73,10);
  c.fillStyle='#84502b';
  for(let i=0;i<8;i++)c.fillRect(185,64+17*i,i%4===3?71:108,5);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  return map;
}

function book(m:ReturnType<typeof model>,root:THREE.Group){
  // Tilt the book towards the reader. A red ribbon extends beyond the gilt binding.
  const angle=-.64;
  const x=.092;
  m.box(.60,.26,.08,0x70412e,x,.535,-.128,.33);
  m.box(.90,.65,.056,0x046657,x,.66,.034,angle,.025);
  m.box(.866,.622,.038,0xf5bd63,x,.679,.060,angle,.018);
  m.box(.832,.599,.058,0xffe2a1,x,.708,.099,angle,.022);
  m.box(.062,.118,.012,0xbe192d,x+.236,.374,.336,-.10);
  m.box(.062,.085,.012,0xbe192d,x+.236,.457,.315,-.64);
  // Hot chocolate sits to the side, away from the reading edge.
  const cx=-.452;
  m.add(new THREE.TorusGeometry(.066,.018,6,14),0xffc166,cx-.084,.523,.043);
  m.add(new THREE.CylinderGeometry(.107,.094,.214,18),0xc4142e,cx,.51,.043);
  m.add(new THREE.CylinderGeometry(.11,.11,.018,18),0xffd884,cx,.614,.043);
  m.add(new THREE.CylinderGeometry(.091,.091,.008,18),0x5d2719,cx,.624,.043);
  for(let i=0;i<3;i++){
    m.add(new THREE.SphereGeometry(.037,8,6),0xfff1ca,cx+.037*cos(2.1*i),.636,.043+.038*sin(2.1*i));
  }

  const map=storyPages();
  const spread=new THREE.Mesh(new THREE.PlaneGeometry(.808,.573,16,1),
    new THREE.MeshBasicMaterial({map,toneMapped:false,side:THREE.DoubleSide}));
  spread.position.set(x,.728,.126);
  spread.rotation.x=angle;
  root.add(spread);
  // Curl both sides of the spine. The turning leaf uses the same paper texture.
  const curve=(u:number)=>.029*sin(PI*u);
  const points=spread.geometry.getAttribute('position');
  for(let i=0;i<points.count;i++)points.setZ(i,curve(Math.abs(points.getX(i))/.404));
  const sheet=new THREE.Mesh(new THREE.PlaneGeometry(.404,.572,10,1),spread.material);
  const uv=sheet.geometry.getAttribute('uv'),p=sheet.geometry.getAttribute('position');
  const edge=Float32Array.from({length:uv.count},(_,i)=>uv.getX(i));
  spread.add(sheet);
  return (time:number)=>{
    const t=(time+.95)%4.9;
    sheet.visible=t<1.21;
    if(!sheet.visible)return;
    for(let i=0;i<p.count;i++){
      const u=edge[i];
      const a=PI*THREE.MathUtils.smoothstep(t,.2*u,1+.2*u);
      p.setX(i,u*.404*cos(a));
      p.setZ(i,.004+curve(u)+u*.404*sin(a));
      uv.setX(i,t<.6?.5+.5*u:.5-.5*u);
    }
    p.needsUpdate=uv.needsUpdate=true;
  };
}

// The tip of the bookmark is the pivot held between the fawn's lips.
export function makeCarriedBook(){
  const m=model(), gold=0xffcd67, y=-.315;
  m.box(.064,.086,.015,0xd01c34,0,-.043,0);
  m.box(.39,.482,.062,0xffe2a1,.005,y,0);
  m.box(.048,.51,.088,0x064436,-.191,y,0,0,.012);
  for(const dy of [-.183,.183])m.box(.05,.019,.092,gold,-.191,y+dy,0);

  // Use the same three-tier tree as the illustration in the open book.
  const tree=new THREE.Shape();
  tree.moveTo(0,.117);
  tree.lineTo(.07,.033); tree.lineTo(.038,.033);
  tree.lineTo(.093,-.033); tree.lineTo(.052,-.033);
  tree.lineTo(.119,-.111); tree.lineTo(.018,-.111);
  tree.lineTo(.018,-.145); tree.lineTo(-.018,-.145);
  tree.lineTo(-.018,-.111); tree.lineTo(-.119,-.111);
  tree.lineTo(-.052,-.033); tree.lineTo(-.093,-.033);
  tree.lineTo(-.038,.033); tree.lineTo(-.07,.033);
  tree.closePath();
  for(const side of [-1,1]){
    const x=.022;
    m.box(.39,.51,.014,0x076250,.02,y,.037*side,0,.006);
    for(const k of [-1,1]){
      m.box(.343,.012,.006,gold,x,y+.22*k,.045*side);
      m.box(.012,.43,.006,gold,x+.165*k,y,.045*side);
    }
    const foil=new THREE.ExtrudeGeometry(tree,{depth:.007,bevelEnabled:false});
    m.add(foil,gold,x,y,side===1?.043:-.05);
    m.add(new THREE.BoxGeometry(.04,.04,.007).rotateZ(PI/4),0xffedaa,x,y+.146,.046*side);
  }
  const mesh=m.finish();
  mesh.raycast=()=>null;
  return mesh;
}

export function makeStudy(left:boolean){
  const group=new THREE.Group();
  const parts=model();
  table(parts);
  const advance=left?laptop(parts,group):book(parts,group);
  group.add(parts.finish());
  group.traverse(node=>{node.raycast=()=>null;});
  function update(time:number,share:number,close:number){
    group.rotation.y=left?-.43:.35*(1-share);
    advance(time,close);
  }
  function dispose(){
    const materials=new Set<THREE.MeshStandardMaterial|THREE.MeshBasicMaterial>();
    group.traverse(node=>{
      if(node instanceof THREE.Mesh){
        node.geometry.dispose();materials.add(node.material);
      }
    });
    materials.forEach(material=>{material.map?.dispose();material.dispose();});
  }
  return {group,update,dispose};
}
