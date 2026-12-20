import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TreeMode } from '../types';

// The foliage reaches y=12. Keep the lower notch just above the tip.
const TOP_HEIGHT = 12.48;
const formedPos = new THREE.Vector3(0, TOP_HEIGHT, 0);

interface TreeStarProps {
  mode: TreeMode;
}

export const TreeStar: React.FC<TreeStarProps> = ({ mode }) => {
  const starRef = useRef<THREE.Group>(null);
  const lightRef = useRef<THREE.PointLight>(null);

  // Create a 5-pointed star shape
  const starShape = React.useMemo(() => {
    const shape = new THREE.Shape();
    const outerRadius = 0.8;
    const innerRadius = 0.32;
    const points = 5;

    for (let i = 0; i < points * 2; i++) {
      const angle = (i * Math.PI) / points + Math.PI / 2;
      const radius = i % 2 === 0 ? outerRadius : innerRadius;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;

      if (i === 0) {
        shape.moveTo(x, y);
      } else {
        shape.lineTo(x, y);
      }
    }
    shape.closePath();

    return shape;
  }, []);

  const extrudeSettings = {
    depth: 0.15,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 3,
  };

  const chaosPos = React.useMemo(() => new THREE.Vector3(
    Math.random() * 20 - 10,
    15 + Math.random() * 10,
    Math.random() * 20 - 10
  ), []);

  useFrame((state, delta) => {
    if (!starRef.current) return;

    const isFormed = mode === TreeMode.FORMED;
    const time = state.clock.elapsedTime;

    // Position animation
    const targetPos = isFormed ? formedPos : chaosPos;
    starRef.current.position.lerp(targetPos, Math.min(1, delta * (isFormed ? 3.5 : 1.5)));

    // Rotation animation
    if (isFormed) {
      // The tree parent only translates. Copy the camera orientation every frame
      // to keep the top point upright from every orbit angle, even after chaos.
      starRef.current.quaternion.copy(state.camera.quaternion);
      starRef.current.position.y = TOP_HEIGHT + Math.sin(time * 2) * 0.035;
    } else {
      // Spinning in chaos mode
      starRef.current.rotation.x += delta * 2;
      starRef.current.rotation.y += delta * 3;
    }

    // Pulsating light
    if (lightRef.current) {
      const pulse = 2 + Math.sin(time * 3) * 0.5;
      lightRef.current.intensity = pulse;
    }
  });

  return (
    <group ref={starRef} position={[0, TOP_HEIGHT, 0]}>
      {/* Star Mesh */}
      <mesh rotation={[0, 0, 0]}>
        <extrudeGeometry args={[starShape, extrudeSettings]} />
        <meshStandardMaterial
          color="#D4AF37"
          emissive="#FFD700"
          emissiveIntensity={2}
          metalness={0.9}
          roughness={0.1}
          toneMapped={false}
        />
      </mesh>

      {/* Point Light for glow effect */}
      <pointLight
        ref={lightRef}
        color="#FFD700"
        intensity={2}
        distance={5}
        decay={2}
      />
    </group>
  );
};

