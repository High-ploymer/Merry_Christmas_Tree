export enum TreeMode {
  CHAOS = 'CHAOS',
  FORMED = 'FORMED'
}

export interface Coordinates {
  x: number;
  y: number;
  z: number;
}

export interface ParticleData {
  chaosPos: [number, number, number];
  formedPos: [number, number, number];
  speed: number;
  color: string;
}

export interface PhotoItem {
  id: number;
  url: string;
  thumbUrl?: string;
  treeUrl?: string;
  caption: string;
  date?: string;
  backNote?: string;
}

export interface WishItem {
  canDelete?: boolean; // Set by the API for cloud wishes only.
  id: string;
  text: string;
  author: string;
  color: string;
  createdAt: string;
  position: [number, number, number];
  imageUrl?: string;
  imageCaption?: string;
}
