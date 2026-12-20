import React, { useMemo, useRef, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { TreeMode, WishItem } from '../types';

import { WishJewel, WishShade, useJewels } from './WishJewel';
import { WishSignatures } from './WishSignatures';
import { WishFlight } from './WishFlight';

interface WishingStarsProps {
  featured?: WishItem;
  flying: boolean;
  mode: TreeMode;
  wishes: WishItem[];
  onSelectWish?: (wish: WishItem) => void;
}

function createMiniWishCaptionTexture(label: string, accentColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 110;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#fcfaf4';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle colored top accent line matching the wishing star color
  ctx.fillStyle = accentColor;
  ctx.globalAlpha = 0.45;
  ctx.fillRect(24, 4, canvas.width - 48, 2);
  ctx.globalAlpha = 1;

  const text = label.trim() || '✨ Christmas Wish';
  const truncated = text.length > 13 ? `${text.slice(0, 12)}…` : text;
  ctx.fillStyle = '#2a231d';
  ctx.font = '600 28px "Ma Shan Zheng", "ZCOOL XiaoWei", "Noto Serif SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(truncated, canvas.width / 2, 60);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const SingleWishStar: React.FC<{
  wish: WishItem;
  index: number;
  mode: TreeMode;
  starGeometry: THREE.ExtrudeGeometry;
  assets: ReturnType<typeof useJewels>;
  featured?: WishItem;
  flying: boolean;
  onSelect?: (wish: WishItem) => void;
}> = ({ wish, index, mode, starGeometry, assets, featured, flying, onSelect }) => {
  const personal = !wish.id.startsWith('seed-');
  const chosen = featured?.id===wish.id;
  const arriving = flying && chosen;
  const groupRef = useRef<THREE.Group>(null);
  const starMeshRef = useRef<THREE.Mesh>(null);
  const charmGroupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const [photoTex, setPhotoTex] = useState<THREE.Texture | null>(null);
  const [imgAspect, setImgAspect] = useState(1);

  // Load optional wish image texture
  useEffect(() => {
    if (!wish.imageUrl) {
      setPhotoTex(null);
      return;
    }
    let active = true;
    const loader = new THREE.TextureLoader();
    const texture=loader.load(
      wish.imageUrl,
      (tex) => {
        if (!active) return;
        tex.colorSpace = THREE.SRGBColorSpace;
        if (tex.image?.width && tex.image?.height) {
          setImgAspect(tex.image.width / tex.image.height);
        }
        setPhotoTex(tex);
      },
      undefined,
      () => {
        if (active) setPhotoTex(null);
      }
    );
    return () => {
      active = false;
      texture.dispose();
    };
  }, [wish.imageUrl]);

  const charmCaptionTex = useMemo(() => {
    if (!wish.imageUrl) return null;
    const captionLabel = wish.imageCaption?.trim() || wish.text?.trim() || wish.author;
    return createMiniWishCaptionTexture(captionLabel, wish.color);
  }, [wish.imageUrl, wish.imageCaption, wish.text, wish.author, wish.color]);

  useEffect(() => {
    return () => {
      charmCaptionTex?.dispose();
    };
  }, [charmCaptionTex]);

  // Existing wishes settle with the tree. New ones use the separate flight path.
  const currentPos = useRef(new THREE.Vector3(0, -1, 14));
  const targetFormedPos = useMemo(() => new THREE.Vector3(...wish.position), [wish.position]);
  const chaosPos = useMemo(() => {
    const angle = index * 1.9 + 0.4;
    return new THREE.Vector3(
      Math.cos(angle) * 6.5,
      4.5 + (index % 5) * 1.4,
      11 + Math.sin(angle) * 3
    );
  }, [index]);


  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;
    const isFormed = mode === TreeMode.FORMED;
    const dest = isFormed ? targetFormedPos : chaosPos;

    if (arriving) currentPos.current.copy(dest);
    else currentPos.current.lerp(dest, Math.min(1, delta * (chosen ? 6 : 2.4)));
    if (!arriving) groupRef.current.position.copy(currentPos.current);
    if (!arriving) groupRef.current.position.y += Math.sin(t * 2.4 + index * 1.3) * 0.08;

    if (personal) {
      groupRef.current.quaternion.copy(state.camera.quaternion);
      groupRef.current.rotateZ(Math.sin(t*1.65+index)*.068);
    }
    // Retain the original rotating guardian star.
    if (starMeshRef.current) {
      starMeshRef.current.rotation.y = t * 1.15 + index;
      starMeshRef.current.rotation.z = Math.sin(t * 1.5 + index) * 0.12;
    }

    if (charmGroupRef.current) {
      charmGroupRef.current.rotation.z = Math.sin(t * 2.2 + index * 1.7) * .045;
    }

    const targetScale = chosen ? (state.size.height<=545 ? 1.52 : 1.27) :
      hovered ? 1.32 : 1.0 + Math.sin(t * 3 + index) * 0.06;
    const s = THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, Math.min(1, delta * 8));
    groupRef.current.scale.setScalar(s);
  });

  const front = chosen ? {transparent:true,depthTest:false,depthWrite:false} : {};
  const innerMax = 0.56;
  const photoW = imgAspect >= 1 ? innerMax : innerMax * imgAspect;
  const photoH = imgAspect >= 1 ? innerMax / imgAspect : innerMax;

  const summaryText = wish.text?.trim() || wish.imageCaption?.trim() || '圣诞图文心愿';

  return (
    <>
    <group
      ref={groupRef}
      position={[0, -1, 14]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect?.(wish);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      {personal ? <WishJewel assets={assets} color={wish.color} index={index}
          spotlight={!!featured} chosen={chosen}/> : <>
      <mesh ref={starMeshRef} geometry={starGeometry}>
        <meshStandardMaterial
          color={wish.color}
          emissive={wish.color}
          emissiveIntensity={hovered ? 3.2 : 2.1}
          metalness={0.85}
          roughness={0.12}
          toneMapped={false}
        />
      </mesh>

      {/* Radiant Core Halo */}
      <mesh>
        <sphereGeometry args={[0.17, 12, 12]} />
        <meshBasicMaterial color="#FFFDF0" transparent opacity={0.45} />
      </mesh>

      </>}
      {/* Optional Hanging Mini Polaroid Charm beneath the Wishing Star! */}
      {wish.imageUrl && (
        <group ref={charmGroupRef} renderOrder={chosen?31:0} position={[0,-.10,0]}>
          {/* Golden Thread connecting Star to Mini Polaroid */}
          <mesh position={[0, -0.32, 0]}>
            <cylinderGeometry args={[0.006, 0.006, 0.42]} />
            <meshStandardMaterial {...front} color={wish.color} emissive={wish.color} emissiveIntensity={0.8} />
          </mesh>

          {/* Mini Polaroid Charm Frame */}
          <group position={[0, -.94, 0]} renderOrder={chosen?33:0}>
            {/* Colored Star-Glow Rim */}
            <mesh position={[0, 0, -0.01]}>
              <boxGeometry args={[0.73, 0.9, 0.01]} />
              <meshBasicMaterial
                {...front} color={wish.color}
                transparent
                opacity={hovered ? 0.85 : 0.45}
              />
            </mesh>

            {/* Cream Polaroid Backing */}
            <mesh>
              <boxGeometry args={[0.68, 0.85, 0.018]} />
              <meshBasicMaterial {...front} color="#eadfc9" />
            </mesh>

            {/* Dark Matte */}
            <mesh renderOrder={1} position={[0, 0.09, 0.011]}>
              <planeGeometry args={[0.58, 0.58]} />
              <meshBasicMaterial {...front} color="#161616" />
            </mesh>

            {/* Uploaded Photo Texture */}
            <mesh renderOrder={2} position={[0, 0.09, 0.014]}>
              <planeGeometry args={[photoW, photoH]} />
              {photoTex ? (
                <meshBasicMaterial {...front} map={photoTex} />
              ) : (
                <meshStandardMaterial color="#2a2a2a" />
              )}
            </mesh>

            {/* Mini Caption Strip */}
            {charmCaptionTex && (
              <mesh renderOrder={2} position={[0, -0.3, 0.013]}>
                <planeGeometry args={[0.62, 0.18]} />
                <meshBasicMaterial {...front} map={charmCaptionTex} color="#ebe1cd" />
              </mesh>
            )}
          </group>
        </group>
      )}

      {!featured && hovered && (
        <Html position={[0, personal ? .96 : .56, 0]} center distanceFactor={14} zIndexRange={[18,12]} style={{ pointerEvents: 'none' }}>
          <div className="px-3 py-1.5 rounded-full bg-black/85 border border-[#D4AF37]/80 text-[#FFF8DC] text-xs font-serif whitespace-nowrap shadow-[0_0_20px_rgba(212,175,55,0.5)] flex items-center gap-1.5">
            <span>{wish.imageUrl ? '📸' : '✨'}</span>
            <span>
              {wish.author}：{summaryText.length > 14 ? `${summaryText.slice(0, 14)}…` : summaryText}
            </span>
          </div>
        </Html>
      )}
    </group>
    {arriving && <WishFlight star={groupRef} destination={targetFormedPos}/>}
    </>
  );
};

export const WishingStars: React.FC<WishingStarsProps> = ({ mode, wishes, onSelectWish, featured, flying }) => {
  const assets=useJewels(Array.from(new Set(wishes.map(w=>w.color))).sort().join(','));
  const starGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    const outer = 0.28;
    const inner = 0.12;
    for (let i = 0; i < 10; i++) {
      const angle = (i * Math.PI) / 5 - Math.PI / 2;
      const r = i % 2 === 0 ? outer : inner;
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();

    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
  }, []);

  if (!wishes || wishes.length === 0) return null;

  return (
    <group>
      {featured && !flying && <WishSignatures wishes={wishes} chosen={featured}/>}
      {featured && <WishShade flying={flying}/>}
      {wishes.map((wish, idx) => (
        <SingleWishStar
          key={wish.id}
          wish={wish}
          index={idx}
          mode={mode}
          starGeometry={starGeometry}
          assets={assets} featured={featured} flying={flying}
          onSelect={onSelectWish}
        />
      ))}
    </group>
  );
};
