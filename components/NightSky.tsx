import React, { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export interface SkyCue { x: number; light: number }
export interface SceneEvents {
  quiet: boolean;
  fireworks: boolean;
  burst: number;
  gift: boolean;
  flying: boolean;
  reduced: boolean;
}

const noPick = () => null;
const skyVertex = `
  varying vec2 vUv;
  void main(){
    vUv = uv;
    gl_Position = vec4(position.xy, 0.99999, 1.);
  }
`;
const skyFragment = `
  varying vec2 vUv;
  void main(){
    float h = smoothstep(.13, 1., vUv.y);
    float mist = exp(-12. * pow(abs(vUv.y - .49 - .36 * vUv.x), 2.));
    vec3 midnight = mix(vec3(.001, .002, .004), vec3(.005, .012, .043), h);
    vec3 sky = midnight + vec3(.002,.004,.009) * mist;
    gl_FragColor = vec4(sky * smoothstep(.305, .54, vUv.y), 1.);
  }
`;

// Rotate the sky with the view, without parallax or distance fog on tiny lights.
const starsVertex = `
  uniform float time, pixelRatio;
  attribute vec3 seeds;
  varying vec3 light;
  varying float magnitude;
  void main(){
    vec3 dir = mat3(viewMatrix) * position;
    vec4 clip = projectionMatrix * vec4(dir, 1.);
    gl_Position = vec4(clip.xy, .99998 * clip.w, clip.w);
    float twinkle = .5 + .5 * sin(seeds.y + time * seeds.z);
    magnitude = seeds.x;
    float horizon = smoothstep(-.42, .17, position.y);
    light = color * (.37 + 1.07 * magnitude) * (.36 + .64 * twinkle) * horizon;
    gl_PointSize = (2.55 + 4.2 * magnitude + 4. * step(.94, magnitude)) * pixelRatio;
  }
`;
const starsFragment = `
  varying vec3 light;
  varying float magnitude;
  void main(){
    vec2 p = abs(2. * gl_PointCoord - 1.);
    float r = dot(p,p);
    float glint = step(.94,magnitude);
    float core = exp(-r * (7. + glint * 15.));
    float rays = pow(max(0., 1. - min(p.x,p.y)*7.), 3.) * max(0., 1. - length(p));
    gl_FragColor = vec4(light * (core + .095 * exp(-3.*r) + .56 * glint * rays), 0.);
  }
`;

function starfield() {
  const count = 4200;
  const positions = new Float32Array(3*count), seeds = new Float32Array(3*count);
  const colors = new Float32Array(3*count);
  const palette = [0xc9e1ff, 0xffebc8, 0x9abbff, 0xf7fbff].map(c => new THREE.Color(c));
  for (let i=0; i<count; i++) {
    const azimuth = Math.random() * Math.PI * 2;
    const y = Math.random()*1.48-.48;
    const r = Math.sqrt(1-y*y);
    positions.set([r*Math.sin(azimuth), y, r*Math.cos(azimuth)], i*3);
    seeds.set([Math.random()**3, Math.random()*6.28, 1+Math.random()*1.95], i*3);
    palette[i%4].toArray(colors,i*3);
  }
  return {positions, seeds, colors};
}

// A slim, tapered wake, a white core and tiny separated embers, in CSS pixels.
// The quad only covers the streak itself. Its far depth keeps branches in front.
const meteorVertex = `
  uniform vec2 screen, head, along;
  uniform float lengthPx, scale;
  varying vec2 offset;
  void main(){
    vec2 across = vec2(-along.y, along.x);
    offset = vec2(mix(-lengthPx, 17.*scale, uv.x), (uv.y-.5)*34.*scale);
    vec2 p = head + along * offset.x + across * offset.y;
    gl_Position = vec4((p / screen * 2. - 1.) * vec2(1., -1.), .99995, 1.);
  }
`;
const meteorFragment = `
  uniform float lengthPx, visibility, scale;
  varying vec2 offset;
  void main(){
    vec2 p = offset / scale;
    float f = clamp(1. + offset.x / lengthPx, 0., 1.);
    float tail = f*f * (1.-smoothstep(0., 1.8, p.x));
    float distance2 = dot(p,p);
    float hot = exp(-.39*distance2);
    float halo = exp(-.038*distance2) + .21*exp(-.012*distance2);
    float line = exp(-p.y*p.y / (.25 + .75*f));
    float haze = exp(-.079*p.y*p.y);
    float sparkle = pow(.5+.5*sin(p.x*.63 + sin(p.x*.17)*3.6), 18.);
    float fleck = sparkle * exp(-3.*pow(abs(p.y - 2.8*sin(p.x*.35)), 2.));
    vec3 ice = mix(vec3(.16,.32,.87), vec3(.63,.91,1.), f);
    vec3 glow = ice * (line*1.7 + haze*.29 + fleck*.78) * tail;
    glow += vec3(2.5,2.5,2.3)*hot + vec3(.33,.61,1.) * halo;
    gl_FragColor = vec4(visibility * glow, 0.);
  }
`;

function streak() {
  return {
    mesh: React.createRef<THREE.Mesh>(),
    uniforms: {
      screen:{value:new THREE.Vector2()}, head:{value:new THREE.Vector2()}, along:{value:new THREE.Vector2()},
      lengthPx:{value:0}, visibility:{value:0}, scale:{value:1},
    }
  };
}

export function NightSky({active, cue, events}: {
  active:boolean; cue:SkyCue; events:SceneEvents;
}) {
  const stars = useMemo(starfield,[]);
  const uniforms = useMemo(()=>({time:{value:0},pixelRatio:{value:1}}),[]);
  const trails = useMemo(()=>[streak(),streak()],[]);
  const run = useMemo(()=>({
    wait:3.2, age:-1, flashes:1, side:1, duration:1.45, slope:.6,
    burst:events.burst, cooldown:0, start:.13,
  }),[]);

  useFrame(({size,gl},delta)=>{
    const dt = Math.min(.09, delta);
    if (!events.reduced) uniforms.time.value += dt;
    uniforms.pixelRatio.value = gl.getPixelRatio();
    if (events.burst !== run.burst) {
      run.burst = events.burst;
      run.cooldown = 6;
    }
    run.cooldown -= dt;
    cue.light = 0;
    for (const trail of trails) if (trail.mesh.current) trail.mesh.current.visible=false;
    if (!active || events.quiet || events.gift || events.reduced || events.fireworks || run.cooldown>0) {
      if (run.age>=0) { run.age=-1; run.wait=6+Math.random()*6; }
      return;
    }
    if (run.age<0) {
      run.wait-=dt;
      if (run.wait>0) return;
      run.age=0;
    }
    run.age+=dt;
    const {width:w,height:h} = size;
    const portrait=w<h;
    const length = Math.min(w*.34,h*.57);
    const x0 = w*.5 + run.side*(w*(portrait?.08:.10));
    const y0 = Math.max(h<500?54:portrait?84:104, h*run.start);
    const dy = Math.min(length*run.slope, h*.29);
    const span = Math.hypot(length,dy);
    for (let i=0;i<run.flashes;i++) {
      const p = (run.age-i*.38)/(run.duration*(i?.91:1));
      if (p<=0 || p>=1) continue;
      const {mesh,uniforms:u} = trails[i];
      if (mesh.current) mesh.current.visible=true;
      const travel = (.97*p + .03*p*p)*(i?.78:1);
      u.screen.value.set(w,h);
      u.along.value.set(run.side*length,dy).normalize();
      const x = x0 + run.side * length * travel;
      u.head.value.set(x, y0 + dy*travel + i*span*.14);
      u.scale.value = (i?.73:1)*THREE.MathUtils.clamp(w/650,.92,1.36);
      u.lengthPx.value = span*Math.min(p,.44)*(i?.76:1);
      u.visibility.value = THREE.MathUtils.smoothstep(p,0,.12)*(1-THREE.MathUtils.smoothstep(p,.64,1))*(i?.67:1);
      if (!i) {
        cue.x=x/w*2-1;
        cue.light=u.visibility.value;
      }
    }
    if (run.age>run.duration+.4) {
      run.age=-1;
      run.wait=9+Math.random()*12;
      run.side=Math.random()<.5?1:-1;
      run.flashes=Math.random()<.24?2:1;
      run.duration=1.18+Math.random()*.42;
      run.slope=.42+Math.random()*.42;
      run.start=.12+Math.random()*.14;
    }
  });

  return <>
    <mesh frustumCulled={false} renderOrder={-30} raycast={noPick}>
      <planeGeometry args={[2,2]}/>
      <shaderMaterial vertexShader={skyVertex} fragmentShader={skyFragment} depthWrite={false}/>
    </mesh>
    <points frustumCulled={false} renderOrder={-20} raycast={noPick}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[stars.positions,3]}/>
        <bufferAttribute attach="attributes-seeds" args={[stars.seeds,3]}/>
        <bufferAttribute attach="attributes-color" args={[stars.colors,3]}/>
      </bufferGeometry>
      <shaderMaterial uniforms={uniforms} vertexColors vertexShader={starsVertex} fragmentShader={starsFragment}
        depthWrite={false} transparent premultipliedAlpha blending={THREE.AdditiveBlending}/>
    </points>
    {trails.map(({mesh,uniforms},i)=>
      <mesh key={i} ref={mesh} frustumCulled={false} raycast={noPick} renderOrder={-10}>
        <planeGeometry/>
        <shaderMaterial uniforms={uniforms} vertexShader={meteorVertex} fragmentShader={meteorFragment}
          depthWrite={false} transparent premultipliedAlpha blending={THREE.AdditiveBlending} side={THREE.DoubleSide} forceSinglePass/>
      </mesh>
    )}
  </>;
}
