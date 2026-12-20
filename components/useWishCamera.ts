import { useMemo } from 'react';
import * as THREE from 'three';
import { WishItem } from '../types';

// Move around the tree by the shortest arc. Retain the user's original orbit and zoom.
export function useWishCamera() {
  return useMemo(() => {
    const origin = new THREE.Spherical();
    const orbit = new THREE.Spherical();
    const offset = new THREE.Vector3();
    let active = false;
    let returning = false;
    let lookY = 0;
    let wasFlight = false;
    return (controls: any, wish: WishItem | undefined, flying: boolean,
            delta: number, height: number, homeY: number) => {
      if (!active && !wish) return false;
      const camera = controls.object as THREE.PerspectiveCamera;
      const target = controls.target;
      if (!active) {
        origin.setFromVector3(offset.copy(camera.position).sub(target));
        lookY = homeY;
        orbit.copy(origin);
        active = true;
      }
      const [x,y,z] = wish?.position || [0,0,0];
      const radius = Math.hypot(x,z);
      const distance = THREE.MathUtils.clamp(height*camera.zoom/64, 7.2, 14);
      const focusHeight = 2*distance*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))/camera.zoom;
      const goalY = wish ? y-5-focusHeight*(flying ? .09 : .11) : homeY;
      if (!wish && !returning && wasFlight) origin.theta=orbit.theta;
      const goalTheta = wish ? Math.atan2(x,z) : origin.theta;
      const goalPhi = wish ? Math.PI/2 : origin.phi;
      const goalRadius = wish ? radius+distance : origin.radius;
      const blend = 1-Math.exp(-Math.min(delta,.2)*(wish ? 5.8 : 6));
      const arc = goalTheta-orbit.theta;
      orbit.theta += Math.atan2(Math.sin(arc),Math.cos(arc))*blend;
      orbit.phi += (goalPhi-orbit.phi)*blend;
      orbit.radius += (goalRadius-orbit.radius)*blend;
      lookY += (goalY-lookY)*blend;
      if (wish) {
        wasFlight = flying;
        returning = false;
      } else {
        returning=true;
        if (Math.abs(orbit.radius-goalRadius)<.04 && Math.abs(lookY-homeY)<.02 &&
            Math.abs(orbit.phi-goalPhi)<.004 && Math.cos(orbit.theta-origin.theta)>.99999) {
          orbit.copy(origin);
          lookY=homeY;
          active=false;
        }
      }
      target.set(0,lookY,0);
      camera.position.setFromSpherical(orbit).add(target);
      camera.lookAt(target);
      return true;
    };
  },[]);
}
