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

export const FX = {
  shakeGoblin: 2, shakeRam: 4, shakeCore: 8, shakeTime: 0.12,
  damageRise: 24, damageLife: 0.6, maxDamageNumbers: 40,
  maxParticles: 200, maxArrows: 30,
  waveBannerTime: 2.0, loseFreeze: 0.08,
} as const;

export const UI = {
  hudX: 12, hudY: 12, hudW: 500, hudH: 34,
  hudBg: 0x0d0b12, hudBgAlpha: 0.55, hudBorder: 0x1b1626,
  row1Y: 18, row2Y: 30,
  colBahanLabel: 20, colBahanValue: 92,
  colBataLabel: 132, colBataValue: 192,
  colCoreBar: 292, coreBarY: 18, coreBarW: 144, coreBarH: 8,
  colCoreValue: 448, colWave: 20,
  toolbarX: 12, toolbarY: 492, buttonW: 112, buttonH: 44, buttonGap: 8,
  startX: 696, startY: 492, startW: 240, startH: 40,
} as const;

export const PALETTE = {
  bg: 0x0d0b12, ink: 0x1b1626, deep: 0x2a2136, stone: 0x3d2f4a, fog: 0x5a4a63,
  dust: 0x8a7a8f, bone: 0xc8b8ad, light: 0xf2e6d8,
  brickDark: 0x7a3520, brick: 0xa8532f, brickLight: 0xd9764a, brickHi: 0xe8a06a,
  mossD: 0x3f5129, moss: 0x5d7a3f, mossL: 0x8fa864,
  gold: 0xe0b64a, blood: 0xc0392b, sky: 0x3f6f8f,
} as const;
