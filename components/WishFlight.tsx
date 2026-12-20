import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const count=64;
function flightPath(out: THREE.Vector3, from: THREE.Vector3, to: THREE.Vector3, right: THREE.Vector3, u:number) {
  const lift=Math.sin(u*Math.PI);
  return out.lerpVectors(from,to,u).addScaledVector(right,lift*1.2).addScaledVector(THREE.Object3D.DEFAULT_UP,lift*1.65);
}

// Coordinates are local to the tree, whose origin sits five units below world zero.
export function WishFlight({star,destination}:{star: React.RefObject<THREE.Group|null>; destination:THREE.Vector3}) {
  const wave=useRef<THREE.Mesh<THREE.RingGeometry,THREE.MeshBasicMaterial>>(null);
  const dust=useRef<THREE.BufferAttribute>(null);
  const dustMat=useRef<THREE.PointsMaterial>(null);
  const start=useRef<number | null>(null);
  const vectors=useMemo(()=>({from:new THREE.Vector3(),p:new THREE.Vector3(),right:new THREE.Vector3()}),[]);
  const positions=useMemo(()=>new Float32Array(count*3),[]);
  useFrame(({camera,clock,size})=>{
    if(!star.current || !wave.current || !dust.current)return;
    start.current ??= clock.elapsedTime;
    const t=clock.elapsedTime-start.current;
    const {from,p,right}=vectors;
    from.set(0,0,-7).applyQuaternion(camera.quaternion).add(camera.position);
    from.y+=5;
    // Limit the horizontal sweep on narrow phones.
    const halfWidth = 7/camera.projectionMatrix.elements[0];
    right.set(1,0,0).applyQuaternion(camera.quaternion).multiplyScalar(Math.min(1,halfWidth*.42));
    const u=THREE.MathUtils.smoothstep(t,.45,1.96);
    flightPath(star.current.position,from,destination,right,u);
    const elapsed=Math.max(0,t-1.96);
    wave.current.position.copy(destination);
    wave.current.quaternion.copy(camera.quaternion);
    wave.current.scale.setScalar(.45+elapsed*1.55);
    wave.current.material.opacity=elapsed>0 ? Math.max(0,1-elapsed*1.18):0;
    for(let i=0;i<count;i++){
      const k=(i+.5)/count;
      const a=i*2.39996+t*1.6;
      if (t<1.96) {
        const past=THREE.MathUtils.smoothstep(t-k*.5,.45,1.96);
        flightPath(p,from,destination,right,past);
        p.addScaledVector(right,Math.sin(a)*(.04+.16*k));
        p.y+=Math.cos(a)*.15;
      } else {
        const radius=(.6+k*.9)*Math.sqrt(elapsed*1.7);
        p.set(Math.cos(a)*radius,Math.sin(a)*radius-elapsed*.24,0).applyQuaternion(camera.quaternion).add(destination);
      }
      dust.current.setXYZ(i,p.x,p.y,p.z);
    }
    dust.current.needsUpdate=true;
    if(dustMat.current) dustMat.current.opacity=Math.min(1,t*3)*Math.max(0,1-elapsed*1.2);
  });
  return <group renderOrder={32}>
    <points frustumCulled={false}>
      <bufferGeometry><bufferAttribute ref={dust} attach="attributes-position" args={[positions,3]}/></bufferGeometry>
      <pointsMaterial ref={dustMat} color="#ffdf86" size={.093} transparent depthWrite={false} depthTest={false} blending={THREE.AdditiveBlending}/>
    </points>
    <mesh ref={wave}>
      <ringGeometry args={[.974,1,80]}/>
      <meshBasicMaterial color="#fff2a5" transparent depthTest={false} depthWrite={false}/>
    </mesh>
  </group>;
}
