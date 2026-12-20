import React, { useMemo, useRef, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PhotoItem, TreeMode } from '../types';

interface PolaroidsProps {
  mode: TreeMode;
  photos: PhotoItem[];
  twoHandsDetected: boolean;
  onClosestPhotoChange?: (index: number | null) => void;
  onPhotoClick?: (index: number) => void;
}

interface PhotoRenderData {
  index: number;
  photo: PhotoItem;
  chaosPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  speed: number;
}

/**
 * Generates a crisp high-DPI CanvasTexture for the Polaroid caption strip,
 * supporting full Chinese characters, date stamp, and warm Polaroid paper grain.
 */
function createCaptionTexture(caption: string, date?: string, hasError = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 152;
  const ctx = canvas.getContext('2d')!;

  // Warm cream Polaroid paper background
  ctx.fillStyle = '#fcfaf4';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle top divider shadow under photo slot
  const topGrad = ctx.createLinearGradient(0, 0, 0, 12);
  topGrad.addColorStop(0, 'rgba(0,0,0,0.06)');
  topGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, canvas.width, 12);

  // Main caption text (supports Chinese & Emoji cleanly!)
  const displayText = hasError ? '照片加载失败' : (caption?.trim() || '未命名的美好瞬间');
  const fontSize = displayText.length > 14 ? 30 : displayText.length > 10 ? 34 : 38;

  ctx.fillStyle = hasError ? '#8B0000' : '#2c251e';
  ctx.font = `600 ${fontSize}px "Tree Captions", "ZCOOL XiaoWei", "Noto Serif SC", "PingFang SC", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Truncate gracefully on 3D mini card if extremely long (full text shows in modal)
  const truncated = displayText.length > 17 ? `${displayText.slice(0, 16)}…` : displayText;
  ctx.fillText(truncated, canvas.width / 2, date ? 64 : 78);

  // Subtle gold date stamp at bottom
  if (date && !hasError) {
    ctx.fillStyle = '#9b7b24';
    ctx.font = '500 20px "Crimson Text", "Noto Serif SC", serif';
    ctx.fillText(`— ${date} —`, canvas.width / 2, 118);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

const PolaroidItem: React.FC<{
  data: PhotoRenderData;
  mode: TreeMode;
  isHighlighted: boolean;
  onClick?: (index: number) => void;
}> = ({ data, mode, isHighlighted, onClick }) => {
  const groupRef = useRef<THREE.Group>(null);
  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  const [error, setError] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [imageAspect, setImageAspect] = useState(1);
  const [fontReady, setFontReady] = useState(false);

  useEffect(() => {
    let active = true;
    if (typeof document !== 'undefined' && (document as any).fonts?.ready) {
      document.fonts.load('600 34px "Tree Captions"', data.photo.caption).then(() => {
        if (active) setFontReady(true);
      }).catch(() => {});
    }
    return () => {
      active = false;
    };
  }, []);

  const textureUrl = data.photo.treeUrl || data.photo.thumbUrl || data.photo.url;

  useEffect(() => {
    let isMounted = true;
    const loader = new THREE.TextureLoader();

    const loadImg = (url: string, allowFallback: boolean) => {
      loader.load(
        url,
        (loadedTex) => {
          if (!isMounted) return;
          loadedTex.colorSpace = THREE.SRGBColorSpace;
          const aspect = loadedTex.image.width / loadedTex.image.height;
          setImageAspect(aspect || 1);
          setTexture(loadedTex);
          setError(false);
        },
        undefined,
        () => {
          if (!isMounted) return;
          if (allowFallback && url !== data.photo.url) {
            const next = url === data.photo.treeUrl && data.photo.thumbUrl ? data.photo.thumbUrl : data.photo.url;
            loadImg(next, next !== data.photo.url);
          } else {
            setError(true);
          }
        }
      );
    };

    loadImg(textureUrl, true);
    return () => {
      isMounted = false;
    };
  }, [textureUrl, data.photo.thumbUrl, data.photo.url]);

  // Re-generate 3D Chinese caption texture dynamically whenever caption/date changes or webfont finishes loading
  const captionTexture = useMemo(
    () => createCaptionTexture(data.photo.caption, data.photo.date, error),
    [data.photo.caption, data.photo.date, error, fontReady]
  );

  useEffect(() => {
    return () => {
      captionTexture.dispose();
    };
  }, [captionTexture]);

  const swayOffset = useMemo(() => Math.random() * 100, []);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state, delta) => {
    if (!groupRef.current) return;

    const isFormed = mode === TreeMode.FORMED;
    const time = state.clock.elapsedTime;

    const targetPos = isFormed ? data.targetPos : data.chaosPos;
    const step = Math.min(1, delta * data.speed);
    groupRef.current.position.lerp(targetPos, step);

    // Smooth hover / highlight scale
    const targetScale = hovered || isHighlighted ? 1.18 : 1.0;
    const s = THREE.MathUtils.lerp(groupRef.current.scale.x, targetScale, delta * 8);
    groupRef.current.scale.setScalar(s);

    if (isFormed) {
      dummy.position.copy(groupRef.current.position);
      dummy.lookAt(0, groupRef.current.position.y, 0);
      dummy.rotateY(Math.PI);

      groupRef.current.quaternion.slerp(dummy.quaternion, step);

      const swayAngle = Math.sin(time * 2.0 + swayOffset) * 0.08;
      const tiltAngle = Math.cos(time * 1.5 + swayOffset) * 0.05;

      const currentRot = new THREE.Euler().setFromQuaternion(groupRef.current.quaternion);
      groupRef.current.rotation.z = currentRot.z + swayAngle * 0.05;
      groupRef.current.rotation.x = currentRot.x + tiltAngle * 0.05;
    } else {
      // Chaos nebula mode: face active camera dynamically so all floating photos are readable!
      const worldCamPos = state.camera.position.clone();
      // Convert camera world pos to parent's local space (parent group is shifted y = -5)
      worldCamPos.y += 5;

      dummy.position.copy(groupRef.current.position);
      dummy.lookAt(worldCamPos);

      groupRef.current.quaternion.slerp(dummy.quaternion, Math.min(1, delta * 3.5));

      const wobbleX = Math.sin(time * 1.4 + swayOffset) * 0.025;
      const wobbleZ = Math.cos(time * 1.1 + swayOffset) * 0.025;
      const currentRot = new THREE.Euler().setFromQuaternion(groupRef.current.quaternion);
      groupRef.current.rotation.x = currentRot.x + wobbleX;
      groupRef.current.rotation.z = currentRot.z + wobbleZ;
    }
  });

  // Fit photo gracefully inside the 1.02 x 1.02 inner window
  const innerMax = 1.02;
  const photoW = imageAspect >= 1 ? innerMax : innerMax * imageAspect;
  const photoH = imageAspect >= 1 ? innerMax / imageAspect : innerMax;

  return (
    <group ref={groupRef}>
      {/* Golden Hanging Thread */}
      <mesh position={[0, 1.18, -0.04]}>
        <cylinderGeometry args={[0.005, 0.005, 1.2]} />
        <meshStandardMaterial color="#D4AF37" metalness={1} roughness={0.2} transparent opacity={0.65} />
      </mesh>

      {/* Frame Group */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          onClick?.(data.index);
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
        {/* Subtle Gold Rim Glow when hovered or highlighted */}
        {(hovered || isHighlighted) && (
          <mesh position={[0, 0, -0.015]}>
            <boxGeometry args={[1.28, 1.58, 0.01]} />
            <meshBasicMaterial color="#FFD700" transparent opacity={0.65} />
          </mesh>
        )}

        {/* Warm Cream Polaroid Paper Backing */}
        <mesh position={[0, 0, 0]} castShadow>
          <boxGeometry args={[1.22, 1.52, 0.024]} />
          <meshStandardMaterial color="#fcfaf4" roughness={0.82} metalness={0.02} />
        </mesh>

        {/* Dark Charcoal Inner Photo Matte */}
        <mesh position={[0, 0.16, 0.014]}>
          <planeGeometry args={[1.04, 1.04]} />
          <meshBasicMaterial color="#181818" />
        </mesh>

        {/* Photo Surface */}
        <mesh position={[0, 0.16, 0.018]}>
          <planeGeometry args={[photoW, photoH]} />
          {texture && !error ? (
            <meshBasicMaterial map={texture} />
          ) : (
            <meshStandardMaterial color={error ? '#4a1212' : '#2a2a2a'} />
          )}
        </mesh>

        {/* Luxury Gold Wax Seal / Clip at Top */}
        <mesh position={[0, 0.73, 0.024]}>
          <boxGeometry args={[0.16, 0.055, 0.035]} />
          <meshStandardMaterial
            color="#D4AF37"
            emissive="#D4AF37"
            emissiveIntensity={hovered ? 0.6 : 0.15}
            metalness={0.95}
            roughness={0.18}
          />
        </mesh>

        {/* Chinese Caption & Date Strip (CanvasTexture) */}
        <mesh position={[0, -0.53, 0.016]}>
          <planeGeometry args={[1.12, 0.33]} />
          <meshBasicMaterial map={captionTexture} />
        </mesh>
      </group>
    </group>
  );
};

export const Polaroids: React.FC<PolaroidsProps> = ({
  mode,
  photos,
  twoHandsDetected,
  onClosestPhotoChange,
  onPhotoClick,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const [closestIdx, setClosestIdx] = useState<number | null>(null);
  const lastReportedRef = useRef<number | null>(null);

  const photoData = useMemo(() => {
    if (!photos || photos.length === 0) return [];

    const data: PhotoRenderData[] = [];
    const height = 9.2;
    const maxRadius = 5.0;
    const count = photos.length;

    for (let i = 0; i < count; i++) {
      // 1. Formed Position: Golden Angle Spiral on cone
      const yNorm = 0.18 + (i / count) * 0.64;
      const y = yNorm * height;
      const r = maxRadius * (1 - yNorm) + 0.82;
      const theta = i * 2.39996;

      const targetPos = new THREE.Vector3(r * Math.cos(theta), y, r * Math.sin(theta));

      // 2. Chaos Nebula Position: Panoramic floating gallery ring around tree & camera
      const ringIndex = i % 2;
      const angle = (i / count) * Math.PI * 2;
      const radius = ringIndex === 0 ? 7.5 : 11.2;
      const heightOffset = ((i % 5) - 2) * 1.65;

      const chaosPos = new THREE.Vector3(
        Math.cos(angle) * radius,
        5.5 + heightOffset,
        Math.sin(angle) * radius + 3.5
      );

      data.push({
        index: i,
        photo: photos[i],
        chaosPos,
        targetPos,
        speed: 1.1 + (i % 5) * 0.25,
      });
    }
    return data;
  }, [photos]);

  // Track closest photo to camera (used both for two-hand preview & pinch gesture!)
  useFrame((state) => {
    if (!groupRef.current || photoData.length === 0) return;

    const cameraPos = state.camera.position;
    let minDistance = Infinity;
    let nearest = 0;
    const worldPos = new THREE.Vector3();

    groupRef.current.children.forEach((child, i) => {
      if (i < photoData.length) {
        child.getWorldPosition(worldPos);
        const dist = worldPos.distanceTo(cameraPos);
        if (dist < minDistance) {
          minDistance = dist;
          nearest = i;
        }
      }
    });

    if (twoHandsDetected) {
      if (closestIdx !== nearest) setClosestIdx(nearest);
      if (lastReportedRef.current !== nearest) {
        lastReportedRef.current = nearest;
        onClosestPhotoChange?.(nearest);
      }
    } else {
      if (closestIdx !== null) setClosestIdx(null);
      if (lastReportedRef.current !== null) {
        lastReportedRef.current = null;
        onClosestPhotoChange?.(null);
      }
    }
  });

  return (
    <group ref={groupRef}>
      {photoData.map((data) => (
        <PolaroidItem
          key={data.photo.id ?? data.index}
          data={data}
          mode={mode}
          isHighlighted={closestIdx === data.index}
          onClick={onPhotoClick}
        />
      ))}
    </group>
  );
};
