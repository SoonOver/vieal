export const TICK = 1 / 60;
export const MAX_STEPS = 5;
export const MAX_FRAME_DT = 0.1;

export const WORLD = {
  width: 960, height: 540, scale: 2,
  floorY: 480, groundBottom: 540,
  gravityY: 1000, terminalV: 1400,
} as const;

export const GRID = {
  w: 16, h: 8, minX: 120, maxX: 760,
  cols: 40, rows: 60,
  coreKeepOutCols: 2,
} as const;

export const BRICK = {
  hp: 100, mass: 1, cap: 350,
  friction: 0.85, restitution: 0.02,
  linDamp: 0.1, angDamp: 0.2,
  rubbleFriction: 0.95, rubbleCap: 150,
} as const;

export const ECONOMY = {
  start: 60, perWave: 12,
  brickCost: 1, archerCost: 15,
  repairCost: 2, repairAmount: 25,
} as const;

export const CORE = { x: 80, y: 480, w: 32, h: 48, hp: 500, hit: 50 } as const;

export const ARCHER = { range: 180, damage: 12, interval: 1.1, arrowSpeed: 380 } as const;

export const ARROW = {
  speed: 500, damage: 10, cooldown: 0.35,
  gravity: 300, radius: 6, life: 2, maxSubstep: 6,
} as const;

export const SETTLE = { maxAngleDeg: 3, maxOffsetPx: 3 } as const;
export const CRUSH = { minSpeed: 120, factor: 0.1, cap: 80, cooldown: 0.25 } as const;
export const DEBRIS = { pool: 120, life: 2 } as const;

export const MONSTERS = {
  goblin: { hp: 60, speed: 40, damage: 34, interval: 0.8, w: 16, h: 16 },
  ram: { hp: 300, speed: 20, damage: 100, interval: 2.0, w: 32, h: 24 },
  climber: { hp: 40, speed: 50, damage: 34, interval: 0.8, w: 16, h: 16 },
} as const;
export type MonsterKind = keyof typeof MONSTERS;

export const SPAWN_X = 900;
export const WAVE_GAP = { goblin: 2.5, ram: 6.0, climber: 4.0 } as const;
export const WAVE_FIRST = { goblin: 0, ram: 8, climber: 12 } as const;

export const WAVES: ReadonlyArray<{ goblin: number; ram: number; climber: number }> = [
  { goblin: 3, ram: 0, climber: 0 },
  { goblin: 5, ram: 1, climber: 0 },
  { goblin: 8, ram: 1, climber: 2 },
  { goblin: 10, ram: 2, climber: 3 },
  { goblin: 14, ram: 3, climber: 4 },
];

/**
 * Workshop (bengkel) numbers. Each tech changes a real mechanic; see
 * docs/tech/tech-tree.md. Costs sum to 170 > the 180 total material a run
 * grants, so a player can buy roughly half the tree.
 */
export const TECH_COST = {
  masonry: 15, quarry: 20, drill: 15, spikes: 18,
  oil: 25, heavy: 20, ballista: 35, mortar: 22,
} as const;

export const TECH = {
  masonryBrickHp: 150,
  quarryBonus: 6,
  drillInterval: 0.85, drillDamage: 15,
  heavyFactor: 0.16, heavyCap: 120,
  mortarPx: 8, mortarDeg: 8,
  /** wave index at which a tier becomes purchasable */
  tierWave: { 1: 0, 2: 1, 3: 2 } as Record<1 | 2 | 3, number>,
} as const;

export const STRUCTURE = {
  archer: { cost: 15 },
  spikes: { cost: 6, uses: 3, damage: 25, cooldown: 0.6 },
  oil: { cost: 25, interval: 5, range: 76, splash: 36, damage: 40, burnDps: 8, burnTime: 3 },
  ballista: { cost: 30, range: 340, damage: 70, interval: 3.2, boltSpeed: 720, pierce: 2 },
} as const;

/** Torches mounted on the courtyard wall behind the build zone. */
export const TORCHES: ReadonlyArray<{ x: number; y: number; scale: number }> = [
  { x: 150, y: 350, scale: 1 }, { x: 330, y: 350, scale: 1 },
  { x: 510, y: 350, scale: 1 }, { x: 690, y: 350, scale: 1 },
];
export const DUST = { count: 46, alpha: 0.16, speed: 4 } as const;

export const FX = {
  shakeGoblin: 2, shakeRam: 4, shakeCore: 8, shakeTime: 0.12,
  damageRise: 24, damageLife: 0.6, maxDamageNumbers: 40,
  maxParticles: 200, maxArrows: 30,
  waveBannerTime: 2.0, loseFreeze: 0.08,
  torchFlicker: 0.18,
} as const;

export const UI = {
  hudX: 12, hudY: 12, hudW: 500, hudH: 34,
  hudBg: 0x0d0b12, hudBgAlpha: 0.55, hudBorder: 0x1b1626,
  row1Y: 18, row2Y: 30,
  colBahanLabel: 20, colBahanValue: 92,
  colBataLabel: 132, colBataValue: 192,
  colCoreBar: 292, coreBarY: 18, coreBarW: 144, coreBarH: 8,
  colCoreValue: 448, colWave: 20,
  toolbarX: 12, toolbarY: 492, buttonW: 104, buttonH: 44, buttonGap: 6,
  startX: 696, startY: 492, startW: 240, startH: 40,
  shopX: 520, shopY: 12, shopW: 104, shopH: 34,
  pauseX: 632, pauseW: 88,
  langX: 728, langW: 80,
  workshop: {
    x: 68, y: 54, w: 824, h: 432,
    cardW: 188, cardH: 150, gap: 10, cardY: 118, rowGap: 8,
    closeX: 700, closeY: 452, closeW: 176, closeH: 34,
  },
} as const;

/** Castle-at-night palette: slate stone, torchlight, banner red. */
export const PALETTE = {
  bg: 0x11101b, ink: 0x1c1a28, deep: 0x2a2738, stone: 0x3f4354, fog: 0x5a6072,
  dust: 0x8d93a4, bone: 0xc9cbce, light: 0xf3ece0,
  brickDark: 0x3a4152, brick: 0x5a6274, brickLight: 0x7b8499, brickHi: 0xa2abbd,
  mossD: 0x2f4a34, moss: 0x4a6b46, mossL: 0x7a9a6a,
  gold: 0xe0b64a, blood: 0xc0392b, sky: 0x2a2a48,
  torch: 0xffb347, torchGlow: 0xff7a2f, steel: 0x9aa3b2, wood: 0x6b4a2f,
  banner: 0x8c2f39, ember: 0xffd08a,
} as const;
