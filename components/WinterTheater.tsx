import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TreeMode } from '../types';

interface WinterTheaterProps {
  mode: TreeMode;
  musicPulse?: number;
}

const auroraVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const auroraFragmentShader = `
  uniform float uTime;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    // Curtain waves
    float wave1 = sin(vUv.x * 9.0 + uTime * 0.35) * 0.5 + 0.5;
    float wave2 = sin(vUv.x * 17.0 - uTime * 0.25 + 1.5) * 0.5 + 0.5;
    float n = noise(vec2(vUv.x * 12.0 + uTime * 0.12, vUv.y * 3.5 - uTime * 0.08));

    // Vertical fade for soft aurora curtain
    float verticalMask = smoothstep(0.02, 0.38, vUv.y) * smoothstep(0.98, 0.42, vUv.y);
    // Horizontal fade at cylinder seam/edges
    float edgeMask = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);

    float intensity = pow(n * 0.7 + wave1 * 0.2 + wave2 * 0.15, 2.2) * verticalMask * edgeMask;

    vec3 emerald = vec3(0.05, 0.72, 0.46);
    vec3 teal = vec3(0.08, 0.55, 0.75);
    vec3 champagne = vec3(0.92, 0.76, 0.35);

    vec3 col = mix(emerald, teal, wave1);
    col = mix(col, champagne, smoothstep(0.45, 0.85, vUv.y) * 0.45);

    gl_FragColor = vec4(col, intensity * 0.38);
  }
`;

const ribbonVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ribbonFragmentShader = `
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    // Flowing golden light pulse along the spiral ribbon
    float flow1 = fract(vUv.x * 4.0 - uTime * 0.45);
    float pulse1 = smoothstep(0.0, 0.25, flow1) * smoothstep(0.7, 0.25, flow1);

    float flow2 = fract(vUv.x * 7.0 + uTime * 0.25);
    float pulse2 = smoothstep(0.0, 0.2, flow2) * smoothstep(0.55, 0.2, flow2);

    vec3 baseGold = vec3(0.83, 0.65, 0.18);
    vec3 brightGold = vec3(1.6, 1.38, 0.75); // triggers bloom

    vec3 color = mix(baseGold, brightGold, clamp(pulse1 * 0.85 + pulse2 * 0.45, 0.0, 1.0));
    float edgeGlow = 1.0 - abs(vUv.y - 0.5) * 1.4;

    gl_FragColor = vec4(color, uOpacity * clamp(edgeGlow, 0.35, 1.0));
  }
`;

export const WinterTheater: React.FC<WinterTheaterProps> = ({ mode, musicPulse = 0 }) => {
  const auroraMatRef = useRef<THREE.ShaderMaterial>(null);
  const ribbonMatRef = useRef<THREE.ShaderMaterial>(null);
  const ribbonGroupRef = useRef<THREE.Group>(null);
  const starsRef = useRef<THREE.Points>(null);
  const baseGroupRef = useRef<THREE.Group>(null);
  const ribbonOpacityRef = useRef(0.9);

  // 1. Distant twinkling starfield
  const { starPositions, starColors } = useMemo(() => {
    const count = 900;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    const warmWhite = new THREE.Color('#FFF8E7');
    const softGold = new THREE.Color('#F5D77F');
    const iceBlue = new THREE.Color('#CFE8FF');

    for (let i = 0; i < count; i++) {
      const r = 55 + Math.random() * 35;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.58; // Upper hemisphere sky

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) - 4;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const pick = Math.random();
      const c = pick < 0.55 ? warmWhite : pick < 0.82 ? softGold : iceBlue;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    return { starPositions: positions, starColors: colors };
  }, []);

  // 2. Spiral Golden Ribbon Curve around tree
  const { ribbonGeometry, fairyBulbs } = useMemo(() => {
    const points: THREE.Vector3[] = [];
    const turns = 5.5;
    const segments = 220;
    const startY = 0.65;
    const endY = 11.7;
    const maxR = 4.95;

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const y = startY + t * (endY - startY);
      const r = maxR * (1 - t * 0.91) + 0.15;
      const angle = t * turns * Math.PI * 2;
      const waveY = Math.sin(angle * 3) * 0.08;
      points.push(new THREE.Vector3(Math.cos(angle) * r, y + waveY, Math.sin(angle) * r));
    }

    const curve = new THREE.CatmullRomCurve3(points);
    const tubeGeo = new THREE.TubeGeometry(curve, 240, 0.035, 8, false);

    // Sample 72 glowing fairy bulbs along the ribbon
    const bulbs: THREE.Vector3[] = [];
    const bulbCount = 72;
    for (let i = 1; i < bulbCount; i++) {
      bulbs.push(curve.getPointAt(i / bulbCount));
    }

    return { ribbonGeometry: tubeGeo, fairyBulbs: bulbs };
  }, []);

  // 3. Soft radial snow ground texture (no harsh circle border)
  const snowTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createRadialGradient(256, 256, 15, 256, 256, 250);
    grad.addColorStop(0, 'rgba(245, 250, 255, 0.52)');
    grad.addColorStop(0.35, 'rgba(220, 238, 245, 0.34)');
    grad.addColorStop(0.7, 'rgba(16, 56, 42, 0.14)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle snow sparkles on the ground
    for (let i = 0; i < 240; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.random() * 210;
      const x = 256 + Math.cos(angle) * dist;
      const y = 256 + Math.sin(angle) * dist;
      const alpha = (1 - dist / 220) * (0.2 + Math.random() * 0.45);
      ctx.fillStyle = `rgba(255, 250, 230, ${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, 0.8 + Math.random() * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }, []);

  // 4. Decorative luxury gift boxes nestled under the tree
  const underTreeGifts = useMemo(
    () => [
      { pos: [1.9, 0.38, 1.8] as [number, number, number], size: [0.85, 0.72, 0.85] as [number, number, number], rot: 0.35, boxColor: '#7A0B12', ribbonColor: '#D4AF37' },
      { pos: [-2.1, 0.32, 1.5] as [number, number, number], size: [0.75, 0.6, 0.9] as [number, number, number], rot: -0.45, boxColor: '#0A3D28', ribbonColor: '#F5E6BF' },
      { pos: [0.4, 0.27, 2.55] as [number, number, number], size: [0.68, 0.52, 0.68] as [number, number, number], rot: 0.18, boxColor: '#C59B27', ribbonColor: '#8B0000' },
      { pos: [-1.1, 0.42, -2.1] as [number, number, number], size: [0.92, 0.8, 0.82] as [number, number, number], rot: 0.8, boxColor: '#16294A', ribbonColor: '#D4AF37' },
      { pos: [2.35, 0.28, -1.2] as [number, number, number], size: [0.7, 0.54, 0.7] as [number, number, number], rot: -0.7, boxColor: '#8B0000', ribbonColor: '#FFF3C4' },
      { pos: [-2.5, 0.25, -0.5] as [number, number, number], size: [0.62, 0.48, 0.62] as [number, number, number], rot: 0.52, boxColor: '#4A1936', ribbonColor: '#D4AF37' },
    ],
    []
  );

  const auroraUniforms = useMemo(() => ({ uTime: { value: 0 } }), []);
  const ribbonUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOpacity: { value: 0.9 },
    }),
    []
  );

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const isFormed = mode === TreeMode.FORMED;

    if (auroraMatRef.current) {
      auroraMatRef.current.uniforms.uTime.value = t;
    }

    if (starsRef.current) {
      starsRef.current.rotation.y = t * 0.008;
    }

    // Smoothly fade/scale ribbon & under-tree base between FORMED and CHAOS
    const targetOpacity = isFormed ? 0.88 + musicPulse * 0.12 : 0.0;
    ribbonOpacityRef.current = THREE.MathUtils.lerp(ribbonOpacityRef.current, targetOpacity, delta * 2.5);

    if (ribbonMatRef.current) {
      ribbonMatRef.current.uniforms.uTime.value = t;
      ribbonMatRef.current.uniforms.uOpacity.value = ribbonOpacityRef.current;
    }

    if (ribbonGroupRef.current) {
      const targetScale = isFormed ? 1 : 1.35;
      const s = THREE.MathUtils.lerp(ribbonGroupRef.current.scale.x, targetScale, delta * 2);
      ribbonGroupRef.current.scale.setScalar(s);
      ribbonGroupRef.current.visible = ribbonOpacityRef.current > 0.02;
    }

    if (baseGroupRef.current) {
      const targetBaseScale = isFormed ? 1 : 0.01;
      const bs = THREE.MathUtils.lerp(baseGroupRef.current.scale.x, targetBaseScale, delta * 3);
      baseGroupRef.current.scale.setScalar(bs);
      baseGroupRef.current.visible = bs > 0.03;
    }
  });

  return (
    <>
      {/* Distant Twinkling Starfield */}
      <points ref={starsRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={starPositions.length / 3}
            array={starPositions}
            itemSize={3}
          />
          <bufferAttribute
            attach="attributes-color"
            count={starColors.length / 3}
            array={starColors}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          size={0.35}
          vertexColors
          transparent
          opacity={0.85}
          sizeAttenuation
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* Northern Lights / Aurora Curtain in Sky */}
      <mesh position={[0, 18, -32]} rotation={[0.12, 0, 0]}>
        <planeGeometry args={[95, 28, 32, 16]} />
        <shaderMaterial
          ref={auroraMatRef}
          vertexShader={auroraVertexShader}
          fragmentShader={auroraFragmentShader}
          uniforms={auroraUniforms}
          transparent
          depthWrite={false}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Spiral Golden Flowing Light Garland */}
      <group ref={ribbonGroupRef}>
        <mesh geometry={ribbonGeometry}>
          <shaderMaterial
            ref={ribbonMatRef}
            vertexShader={ribbonVertexShader}
            fragmentShader={ribbonFragmentShader}
            uniforms={ribbonUniforms}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>

        {/* Warm pearl bulbs along spiral */}
        {fairyBulbs.map((pos, idx) => (
          <mesh key={idx} position={pos}>
            <sphereGeometry args={[0.055, 8, 8]} />
            <meshBasicMaterial
              color={idx % 3 === 0 ? '#FFE8A3' : idx % 3 === 1 ? '#FFD700' : '#FFFDF5'}
              transparent
              opacity={0.9}
            />
          </mesh>
        ))}
      </group>

      {/* Snowy Ground Cushion & Under-Tree Luxury Gift Cluster */}
      <group ref={baseGroupRef} position={[0, 0, 0]}>
        {/* Soft glowing snow carpet */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
          <planeGeometry args={[17, 17]} />
          <meshStandardMaterial
            map={snowTexture}
            transparent
            roughness={0.85}
            metalness={0.05}
            depthWrite={false}
          />
        </mesh>

        {/* Golden magic ring subtle decal */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
          <ringGeometry args={[4.75, 4.82, 96]} />
          <meshBasicMaterial color="#D4AF37" transparent opacity={0.28} side={THREE.DoubleSide} />
        </mesh>

        {/* Tree trunk subtle core */}
        <mesh position={[0, 0.7, 0]}>
          <cylinderGeometry args={[0.28, 0.42, 1.4, 16]} />
          <meshStandardMaterial color="#2b190e" roughness={0.9} />
        </mesh>

        {/* Gift Boxes under tree */}
        {underTreeGifts.map((gift, i) => (
          <group key={i} position={gift.pos} rotation={[0, gift.rot, 0]}>
            {/* Box body */}
            <mesh castShadow receiveShadow>
              <boxGeometry args={gift.size} />
              <meshStandardMaterial
                color={gift.boxColor}
                roughness={0.35}
                metalness={0.3}
              />
            </mesh>
            {/* Cross Ribbon 1 */}
            <mesh>
              <boxGeometry args={[gift.size[0] + 0.02, gift.size[1] + 0.02, 0.11]} />
              <meshStandardMaterial color={gift.ribbonColor} metalness={0.85} roughness={0.2} />
            </mesh>
            {/* Cross Ribbon 2 */}
            <mesh>
              <boxGeometry args={[0.11, gift.size[1] + 0.02, gift.size[2] + 0.02]} />
              <meshStandardMaterial color={gift.ribbonColor} metalness={0.85} roughness={0.2} />
            </mesh>
            {/* Top Bow Knot */}
            <mesh position={[0, gift.size[1] / 2 + 0.06, 0]}>
              <octahedronGeometry args={[0.11, 0]} />
              <meshStandardMaterial
                color={gift.ribbonColor}
                emissive={gift.ribbonColor}
                emissiveIntensity={0.3}
                metalness={0.9}
                roughness={0.15}
              />
            </mesh>
          </group>
        ))}
      </group>
    </>
  );
};
