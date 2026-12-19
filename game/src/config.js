// Emberline — tuning, palette and layout constants shared by the simulation and the painted layers.

export const WIDTH = 1280;
export const HEIGHT = 720;
export const STEP = 1 / 120;
export const SEED = 1;

// World scale: 1 world unit is one metre. At cruise the aircraft advances at KNOTS_TO_MPS * airspeed.
export const KNOTS_TO_MPS = 0.36;
export const RING_RADIUS = 21;
export const RING_FIRST_Z = 240;
export const RING_SPACING = 140;
export const RING_COUNT = 12;
export const DUSK_SECONDS = 86;
export const HULL_MAX = 3;

export const RUNWAY = { x: 0, z0: 1950, z1: 2148, width: 20 };
export const START = { x: 0, y: 2.0, z: 0 };

export const CAMERA = {
  back: 21,
  up: 5.8,
  lookAhead: 26,
  lookUp: 1.0,
  focal: 860,
  maxRollShare: 0.36,
};

export const SPEED = {
  idle: 44,
  full: 154,
  stall: 53,
  rotate: 66,
  lift: 72,
  max: 162,
};

export const KEYS = {
  best: 'emberline.best.v1',
  muted: 'emberline.muted.v1',
};

export const PALETTE = {
  ink: '#0b1220',
  inkSoft: '#131c2e',
  cream: '#fff0d2',
  creamDim: '#e6cfa8',
  gold: '#ffc46b',
  amber: '#ff9a4d',
  coral: '#ff6b52',
  ember: '#e8452e',
  teal: '#79e0d0',
  tealDeep: '#1f5c66',
  rose: '#e98a86',
  haze: '#f2a071',
  night: '#0a1024',
};
