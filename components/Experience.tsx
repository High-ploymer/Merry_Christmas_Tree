import React, { useRef, useEffect, useLayoutEffect } from 'react';
import { OrbitControls, ContactShadows } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette, Noise } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';
import { useFrame, useThree } from '@react-three/fiber';
import { TreeLighting } from './TreeLighting';
import { Foliage } from './Foliage';
import { Ornaments } from './Ornaments';
import { Polaroids } from './Polaroids';
import { Reindeer } from './Reindeer';
import { TreeStar } from './TreeStar';
import { NightSky, SceneEvents } from './NightSky';
import { WinterTheater } from './WinterTheater';
import { useWishCamera } from './useWishCamera';
import { WishingStars } from './WishingStars';
import { PhotoItem, TreeMode, WishItem } from '../types';

interface ExperienceProps {
  onReady: () => void;
  mode: TreeMode;
  handPosition: { x: number; y: number; detected: boolean };
  photos: PhotoItem[];
  wishes: WishItem[];
  featured?: WishItem;
  flying: boolean;
  quiet: boolean;
  fireworks: boolean;
  burst: number;
  gift: boolean;
  twoHandsDetected: boolean;
  onClosestPhotoChange?: (index: number | null) => void;
  onPhotoClick?: (index: number) => void;
  onSelectWish?: (wish: WishItem) => void;
  zoomLevel?: number;
  onZoomSync?: (distance: number) => void;
  autoRotate?: boolean;
  musicPulse?: number;
}

export const Experience: React.FC<ExperienceProps> = ({
  mode,
  onReady,
  handPosition,
  photos,
  wishes,
  featured,
  flying, quiet, fireworks, burst, gift,
  twoHandsDetected,
  onClosestPhotoChange,
  onPhotoClick,
  onSelectWish,
  zoomLevel = 28,
  onZoomSync,
  autoRotate = true,
  musicPulse = 0,
}) => {
  const { camera, size } = useThree();
  const cue = useRef({x:0,light:0}).current;
  const [reduced,setReduced] = React.useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(()=>{
    const media=window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync=()=>setReduced(media.matches);
    media.addEventListener?.('change',sync);
    return ()=>media.removeEventListener?.('change',sync);
  },[]);
  const events: SceneEvents = {quiet, fireworks, burst, gift, flying, reduced};
  const compact = size.width < 960 || size.height <= 500;
  // The formed tree extends from -5 to +9. Center it between the title and dock.
  const targetY = compact ? 1.4 : 4;
  useLayoutEffect(() => {
    if (!size.width || !size.height) return;
    // At the default distance the visible height is 2 * 28 * tan(45° / 2).
    // Adjust the projection on rotation without resetting the user's pinch distance.
    const span = 2 * 28 * Math.tan(Math.PI / 8);
    const freeHeight = Math.max(0.42, 1 - (size.height <= 500 ? 130 : 168) / size.height);
    camera.zoom = compact ? Math.min(1, span * size.width / size.height / 12.2, span * freeHeight / 16.2) : 1;
    camera.updateProjectionMatrix();
  }, [camera, compact, size.width, size.height]);

  const reported = useRef(false);
  useFrame(() => {
    if (!reported.current) {
      reported.current = true;
      requestAnimationFrame(onReady);
    }
  });

  const updateFocus = useWishCamera();
  const controlsRef = useRef<any>(null);
  const desiredZoomRef = useRef<number | null>(zoomLevel);
  const lastPropZoomRef = useRef<number>(zoomLevel);

  // Trigger smooth camera zoom only when zoomLevel prop is changed via +/- buttons
  useEffect(() => {
    if (Math.abs(zoomLevel - lastPropZoomRef.current) > 0.1) {
      desiredZoomRef.current = zoomLevel;
      lastPropZoomRef.current = zoomLevel;
    }
  }, [zoomLevel]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    if (updateFocus(controls,featured,flying,delta,size.height,targetY)) return;

    let currentDistance = controls.getDistance();

    // Smoothly apply button-requested zoom without fighting mouse wheel zoom
    if (desiredZoomRef.current !== null) {
      currentDistance =
        currentDistance + (desiredZoomRef.current - currentDistance) * Math.min(1, delta * 6);
      if (Math.abs(currentDistance - desiredZoomRef.current) < 0.08) {
        currentDistance = desiredZoomRef.current;
        desiredZoomRef.current = null;
      }

      if (!handPosition.detected) {
        const polar = controls.getPolarAngle();
        const azimuth = controls.getAzimuthalAngle();
        controls.object.position.set(
          currentDistance * Math.sin(polar) * Math.sin(azimuth),
          targetY + currentDistance * Math.cos(polar),
          currentDistance * Math.sin(polar) * Math.cos(azimuth)
        );
        controls.target.set(0, targetY, 0);
      }
    }

    if (handPosition.detected) {
      const targetAzimuth = (handPosition.x - 0.5) * Math.PI * 3;
      const adjustedY = (handPosition.y - 0.2) * 2.0;
      const clampedY = Math.max(0, Math.min(1, adjustedY));

      const minPolar = Math.PI / 4;
      const maxPolar = Math.PI / 1.8;
      const targetPolar = minPolar + clampedY * (maxPolar - minPolar);

      const currentAzimuth = controls.getAzimuthalAngle();
      const currentPolar = controls.getPolarAngle();

      let azimuthDiff = targetAzimuth - currentAzimuth;
      if (azimuthDiff > Math.PI) azimuthDiff -= Math.PI * 2;
      if (azimuthDiff < -Math.PI) azimuthDiff += Math.PI * 2;

      const lerpSpeed = 7.5;
      const newAzimuth = currentAzimuth + azimuthDiff * Math.min(1, delta * lerpSpeed);
      const newPolar = currentPolar + (targetPolar - currentPolar) * Math.min(1, delta * lerpSpeed);

      const radius = currentDistance;
      const x = radius * Math.sin(newPolar) * Math.sin(newAzimuth);
      const y = targetY + radius * Math.cos(newPolar);
      const z = radius * Math.sin(newPolar) * Math.cos(newAzimuth);

      controls.object.position.set(x, y, z);
      controls.target.set(0, targetY, 0);
    }

    controls.update();
  });

  return (
    <>
      <OrbitControls
        ref={controlsRef}
        target={[0, targetY, 0]}
        enabled={!featured}
        enablePan={false}
        minPolarAngle={Math.PI / 4.4}
        maxPolarAngle={Math.PI / 1.78}
        minDistance={8}
        maxDistance={50}
        enableDamping
        dampingFactor={0.055}
        autoRotate={autoRotate && !handPosition.detected && !twoHandsDetected}
        autoRotateSpeed={mode === TreeMode.FORMED ? 0.45 : 0.25}
        onEnd={() => {
          if (controlsRef.current && onZoomSync) {
            const d = Math.round(controlsRef.current.getDistance());
            lastPropZoomRef.current = d;
            onZoomSync(d);
          }
        }}
      />

      <NightSky active={mode===TreeMode.FORMED && !featured} events={events} cue={cue}/>
      {/* Atmospheric Fog for Depth */}
      <fog attach="fog" args={['#020a06', 36, 98]} />

      {/* Luxury Lighting with Gentle Music Pulse (100% local HDR, zero external CDN dependency) */}
      <TreeLighting />

      <ambientLight intensity={0.24 + musicPulse * 0.05} color="#064e2c" />
      <spotLight
        position={[10, 22, 12]}
        angle={0.26}
        penumbra={1}
        intensity={2.2 + musicPulse * 0.35}
        color="#fff4cc"
        castShadow
      />
      <pointLight position={[-10, 6, -10]} intensity={1.15 + musicPulse * 0.25} color="#D4AF37" />
      <pointLight position={[0, -3, 6]} intensity={0.55} color="#ffd996" />

      <group position={[0, -5, 0]}>
        <WinterTheater mode={mode} musicPulse={musicPulse} />
        <Foliage mode={mode} count={12500} />
        <Ornaments mode={mode} count={620} />
        <Polaroids
          mode={mode}
          photos={photos}
          twoHandsDetected={twoHandsDetected}
          onClosestPhotoChange={onClosestPhotoChange}
          onPhotoClick={onPhotoClick}
        />
        <WishingStars mode={mode} wishes={wishes} featured={featured} flying={flying} onSelectWish={onSelectWish} />
        <TreeStar mode={mode} />
        <Reindeer events={events} cue={cue} active={mode===TreeMode.FORMED && !featured} />

        <ContactShadows
          opacity={0.68}
          scale={30}
          blur={2.2}
          far={5}
          color="#000000"
        />
      </group>

      <EffectComposer enableNormalPass={false}>
        <Bloom
          luminanceThreshold={0.78}
          mipmapBlur
          intensity={1.45}
          radius={0.62}
        />
        <Vignette eskil={false} offset={0.1} darkness={0.68} />
        <Noise opacity={0.018} blendFunction={BlendFunction.OVERLAY} />
      </EffectComposer>
    </>
  );
};
