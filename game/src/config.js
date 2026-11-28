// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  width: 64,
  height: 78,
  slideHeight: 40,
  xMin: 120,
  xMax: 560,
  startX: 230,
  runSpeed: 300, // how fast the turkey can shuffle left/right
  jumpVelocity: -950,
  gravity: 2800,
  slideTime: 0.45,
  invulnerable: 1.5,
  coyote: 0.09,
  jumpBuffer: 0.12,
};

/** World scroll speed in px/s at the start, and how it grows with distance. */
export const SPEED = { base: 380, perMetre: 0.45, max: 740 };
/** Pixels of scroll per metre of distance. */
export const PX_PER_METRE = 50;
/** Distance (m) at which the turkey reaches the forest and escapes. */
export const ESCAPE_DISTANCE = 1400;

export const LIVES = 3;

/** The farmer's chase meter: 0 = far behind, 100 = caught. */
export const FARMER = {
  start: 30,
  creepPerSecond: 0.55, // slow, relentless pressure
  onHit: 24,
  onNearMiss: -3,
  onCorn: -2,
  onHide: -14,
  hideFreeze: 2.0,
  spottedAt: 70, // above this the farmer is on screen and the alarm shows
};

export const SCORE = {
  corn: 10,
  nearMiss: 5,
  stageBonus: 100,
};

/** Obstacle spawn pacing. Interval shrinks as the run goes on. */
export const SPAWN = {
  intervalStart: 1.3,
  intervalEnd: 0.95,
  intervalPerMetre: 0.00045,
  minGapPx: 260,
};

/**
 * The three stages of the escape: farmyard, barn, kitchen. Each names the
 * obstacle kinds it may spawn and the palette the renderer uses.
 */
export const STAGES = [
  { name: 'FARMYARD', from: 0, to: 400, kinds: ['fence', 'bale', 'pumpkin', 'fox', 'mud'] },
  { name: 'BARN', from: 400, to: 900, kinds: ['crate', 'barrel', 'fork', 'lantern', 'haystack'] },
  { name: 'KITCHEN', from: 900, to: 1400, kinds: ['oven', 'knife', 'pots', 'table', 'haystack'] },
];

export const PALETTE = {
  skyTop: '#f7c873',
  skyMid: '#f2a65e',
  skyLow: '#e98a4b',
  sun: '#fff3c4',
  cloud: '#fff8e6',
  hillFar: '#c98a4b',
  hillNear: '#a86a35',
  ground: '#8a5a2b',
  groundTop: '#b5773a',
  grass: '#7fae4c',
  barnRed: '#b3402e',
  barnDark: '#7e2a1e',
  kitchenWall: '#f3e2c2',
  kitchenTile: '#c96f3f',
  oven: '#3a3a42',
  ovenFire: '#ff9a2a',
  turkeyBody: '#8a5230',
  turkeyDark: '#6b3d22',
  tail: ['#c96a2e', '#e8a33c', '#d2691e', '#b3402e', '#e8c33c'],
  head: '#f2e3c9',
  wattle: '#e5534b',
  beak: '#f2a93b',
  farmerShirt: '#4a7ec2',
  farmerPants: '#5a4632',
  farmerSkin: '#f2c9a0',
  farmerHat: '#e8c33c',
  corn: '#f2c94c',
  cornHusk: '#7fae4c',
  knifeBlade: '#d7dde6',
  knifeHandle: '#5a4632',
  text: '#fff8e6',
  textDark: '#3a2410',
  panel: 'rgba(58, 36, 16, 0.82)',
  danger: '#e5382a',
  gold: '#f2c94c',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-run.best';
