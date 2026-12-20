import React, { useEffect, useState } from 'react';
import { Environment } from '@react-three/drei';
import { EquirectangularReflectionMapping, DataTexture } from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

// Both maps depict the same lighting. Neither can suspend the scene or cover the invitation.
export function TreeLighting() {
  const [map, setMap] = useState<DataTexture | null>(null);
  useEffect(() => {
    let active = true;
    let fullReady = false;
    const loader = new HDRLoader();
    const load = (name: string, full: boolean) => loader.load('/hdri/' + name, texture => {
      if (!active || fullReady) return;
      fullReady = full;
      texture.mapping = EquirectangularReflectionMapping;
      setMap(texture);
    }, undefined, () => console.warn('当前光照贴图未加载，保留备用灯光'));
    const preview = load('st_fagans_preview.hdr', false);
    const original = load('st_fagans_interior_1k.hdr', true);
    return () => {
      active = false;
      preview.dispose();
      original.dispose();
    };
  }, []);
  return map ? <Environment map={map} background={false} blur={0.8} /> : (
    <>
      <hemisphereLight args={['#ffebcb', '#c68f67', 1.55]} />
      <directionalLight position={[4, 9, 6]} intensity={1.3} color="#ffecd2" />
    </>
  );
}
