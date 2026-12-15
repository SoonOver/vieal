import { Graphics, Texture, type Container } from 'pixi.js';
/** Draw a pixel mask (string rows) onto a canvas texture. '.' = transparent. */
export function textureFromMask(rows: string[], palette: Record<string, string>): Texture {
  const h = rows.length;
  const w = Math.max(...rows.map(r => r.length));
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      ctx.fillStyle = palette[ch] ?? '#f00';
      ctx.fillRect(x, y, 1, 1);
    }
  });
  const tex = Texture.from(canvas);
  tex.source.scaleMode = 'nearest';
  return tex;
}
export interface SpriteSet {
  goblinWalk: Texture[]; goblinHit: Texture;
  ramWalk: Texture[];
  climberWalk: Texture[]; climberClimb: Texture[];
  archerIdle: Texture[]; archerShoot: Texture;
  king: Texture[]; kingDead: Texture;
  arrowTex: Texture;
  brickTex: Texture[][]; // [variant][damageLevel 0..2]
  rubbleTex: Texture;
  debrisTex: Texture;
  merlonTex: Texture;
  torchTex: Texture;
  glowTex: Texture;
  oilTex: Texture;
  ballistaTex: Texture;
  spikeTex: Texture;
  gateTex: Texture[];   // [damageLevel 0..2]
  gateBroken: Texture;
  groundTop: Texture;
  groundFill: Texture;
}
const css = (hex: number): string => '#' + hex.toString(16).padStart(6, '0');
function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  const tex = Texture.from(canvas);
  tex.source.scaleMode = 'nearest';
  return tex;
}
function hash2(col: number, row: number): number {
  return ((col * 73856093) ^ (row * 19349663)) >>> 0;
}
export function brickVariant(col: number, row: number): number {
  return hash2(col, row) % 3;
}

/**
 * Ashlar stone block, 16×8, with a one-pixel mortar joint on the top and left
 * so a stack of them reads as coursed masonry instead of a tile sheet.
 */
function makeBrickTexture(variant: number, damage: number): Texture {
  return canvasTexture(16, 8, ctx => {
    // mortar joint
    ctx.fillStyle = '#262234'; ctx.fillRect(0, 0, 16, 1); ctx.fillRect(0, 0, 1, 8);
    // block face
    ctx.fillStyle = '#78839a'; ctx.fillRect(1, 1, 15, 5);
    ctx.fillStyle = '#a8b2c4'; ctx.fillRect(1, 1, 15, 1);
    ctx.fillStyle = '#59647a'; ctx.fillRect(1, 5, 15, 1);
    // base shadow
    ctx.fillStyle = '#333949'; ctx.fillRect(1, 6, 15, 1);
    ctx.fillStyle = '#232030'; ctx.fillRect(1, 7, 15, 1);
    if (variant === 1) {
      ctx.fillStyle = '#4a5163'; ctx.fillRect(4, 2, 3, 1); ctx.fillRect(11, 4, 2, 1);
      ctx.fillStyle = '#8d95a6'; ctx.fillRect(13, 2, 1, 1);
    }
    if (variant === 2) {
      ctx.fillStyle = '#2f4a34'; ctx.fillRect(1, 5, 4, 2); ctx.fillRect(12, 5, 3, 2);
      ctx.fillStyle = '#4a6b46'; ctx.fillRect(2, 5, 2, 1); ctx.fillRect(13, 5, 1, 1);
    }
    if (damage >= 1) {
      ctx.fillStyle = '#232030';
      ctx.fillRect(8, 1, 1, 2); ctx.fillRect(7, 3, 1, 2); ctx.fillRect(8, 5, 1, 1);
      ctx.fillStyle = '#7b8499'; ctx.fillRect(9, 1, 1, 1);
    }
    if (damage >= 2) {
      ctx.fillStyle = '#232030';
      ctx.fillRect(8, 1, 1, 5); ctx.fillRect(7, 2, 1, 1); ctx.fillRect(6, 4, 2, 1);
      ctx.fillRect(9, 3, 2, 1); ctx.fillRect(4, 6, 3, 2); ctx.fillRect(12, 6, 2, 2);
      ctx.fillStyle = '#3a4152'; ctx.fillRect(10, 1, 3, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.20)'; ctx.fillRect(1, 1, 15, 6);
    }
  });
}

/** Crenellated parapet cap, drawn over the topmost brick of every column. */
function makeMerlonTexture(): Texture {
  return canvasTexture(16, 7, ctx => {
    // walkway floor
    ctx.fillStyle = '#3a4152'; ctx.fillRect(0, 4, 16, 3);
    ctx.fillStyle = '#6b7387'; ctx.fillRect(0, 4, 16, 1);
    // two merlons with a gap between them
    const crenel = (x: number) => {
      ctx.fillStyle = '#5a6274'; ctx.fillRect(x, 0, 5, 5);
      ctx.fillStyle = '#8d95a6'; ctx.fillRect(x, 0, 5, 1);
      ctx.fillRect(x, 0, 1, 5);
      ctx.fillStyle = '#333949'; ctx.fillRect(x + 4, 1, 1, 4);
    };
    crenel(0); crenel(11);
    ctx.fillStyle = '#262234'; ctx.fillRect(5, 0, 1, 5); ctx.fillRect(10, 0, 1, 5);
  });
}

function makeTorchTexture(): Texture {
  return canvasTexture(8, 14, ctx => {
    ctx.fillStyle = '#3a3026'; ctx.fillRect(3, 7, 2, 7);
    ctx.fillStyle = '#6b4a2f'; ctx.fillRect(3, 7, 1, 7);
    ctx.fillStyle = '#ff7a2f'; ctx.fillRect(2, 2, 4, 6);
    ctx.fillRect(3, 1, 2, 7);
    ctx.fillStyle = '#ffb347'; ctx.fillRect(3, 2, 2, 5);
    ctx.fillStyle = '#ffd08a'; ctx.fillRect(3, 3, 1, 3);
  });
}

function makeGlowTexture(): Texture {
  return canvasTexture(48, 48, ctx => {
    const g = ctx.createRadialGradient(24, 24, 0, 24, 24, 24);
    g.addColorStop(0, 'rgba(255,170,80,0.55)');
    g.addColorStop(0.45, 'rgba(255,120,40,0.20)');
    g.addColorStop(1, 'rgba(255,100,20,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 48, 48);
  });
}

function makeOilTexture(): Texture {
  return canvasTexture(16, 14, ctx => {
    ctx.fillStyle = '#333949'; ctx.fillRect(2, 5, 12, 7);
    ctx.fillStyle = '#232030'; ctx.fillRect(2, 5, 12, 1); ctx.fillRect(13, 6, 1, 6);
    ctx.fillStyle = '#5a6072'; ctx.fillRect(1, 4, 14, 2);
    ctx.fillStyle = '#e0b64a'; ctx.fillRect(3, 4, 10, 1);
    ctx.fillStyle = '#333949'; ctx.fillRect(4, 12, 2, 2); ctx.fillRect(10, 12, 2, 2);
    ctx.fillStyle = '#ff7a2f'; ctx.fillRect(7, 12, 2, 1);
  });
}

function makeBallistaTexture(): Texture {
  return canvasTexture(16, 16, ctx => {
    // timber frame
    ctx.fillStyle = '#6b4a2f'; ctx.fillRect(2, 11, 12, 3);
    ctx.fillStyle = '#4a3320'; ctx.fillRect(2, 13, 12, 1);
    ctx.fillRect(7, 6, 2, 6);
    // bow arms
    ctx.strokeStyle = '#9aa3b2'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(7, 6); ctx.lineTo(1, 3); ctx.moveTo(9, 6); ctx.lineTo(15, 3); ctx.stroke();
    // string
    ctx.strokeStyle = '#c9cbce';
    ctx.beginPath(); ctx.moveTo(1, 3); ctx.lineTo(15, 3); ctx.stroke();
    // loaded bolt
    ctx.fillStyle = '#d8d2c4'; ctx.fillRect(0, 5, 16, 1);
    ctx.fillStyle = '#e0b64a'; ctx.fillRect(15, 4, 1, 3);
  });
}

function makeSpikeTexture(): Texture {
  return canvasTexture(16, 6, ctx => {
    ctx.fillStyle = '#6b4a2f'; ctx.fillRect(0, 4, 16, 2);
    ctx.fillStyle = '#4a3320'; ctx.fillRect(0, 5, 16, 1);
    ctx.fillStyle = '#9aa3b2';
    for (const x of [1, 6, 11]) {
      ctx.beginPath(); ctx.moveTo(x, 5); ctx.lineTo(x + 2, 0); ctx.lineTo(x + 4, 5); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#d8d2c4';
    for (const x of [1, 6, 11]) ctx.fillRect(x + 2, 0, 1, 2);
  });
}

/** The keep gate behind the king. 56×64, drawn as a canvas for control. */
function makeGateTexture(damage: number, broken = false): Texture {
  return canvasTexture(56, 64, ctx => {
    const stone = '#4a5163', stoneL = '#6b7387', stoneD = '#333949', mortar = '#232030';
    ctx.fillStyle = stone; ctx.fillRect(0, 0, 56, 64);
    // coursed masonry
    for (let y = 0; y < 64; y += 8) {
      ctx.fillStyle = mortar; ctx.fillRect(0, y, 56, 1);
      const off = (y / 8) % 2 === 0 ? 8 : 0;
      for (let x = off; x < 56; x += 16) { ctx.fillStyle = mortar; ctx.fillRect(x, y, 1, 8); }
      for (let x = off + 1; x < 56; x += 16) {
        ctx.fillStyle = stoneL; ctx.fillRect(x, y + 1, 14, 1);
        ctx.fillStyle = stoneD; ctx.fillRect(x, y + 6, 15, 1);
      }
    }
    // arch opening
    ctx.fillStyle = '#12111a';
    ctx.fillRect(18, 28, 20, 36);
    ctx.beginPath(); ctx.arc(28, 28, 10, Math.PI, 0); ctx.fill();
    if (!broken) {
      // portcullis
      ctx.fillStyle = '#9aa3b2';
      for (let x = 20; x <= 36; x += 4) ctx.fillRect(x, 20, 1, 44);
      for (const y of [30, 42, 54]) ctx.fillRect(19, y, 18, 1);
      ctx.fillStyle = '#d8d2c4';
      for (let x = 20; x <= 36; x += 4) ctx.fillRect(x, 20, 1, 1);
    } else {
      ctx.fillStyle = '#12111a'; ctx.fillRect(14, 18, 28, 46);
    }
    // banners either side of the arch
    for (const bx of [7, 41]) {
      ctx.fillStyle = '#8c2f39'; ctx.fillRect(bx, 8, 8, 24);
      ctx.fillStyle = '#6e232c'; ctx.fillRect(bx + 6, 8, 2, 24);
      ctx.fillStyle = '#e0b64a'; ctx.fillRect(bx, 8, 8, 2); ctx.fillRect(bx + 3, 14, 2, 8);
    }
    // battlements along the top
    ctx.fillStyle = stoneL;
    for (let x = 0; x < 56; x += 10) ctx.fillRect(x, 0, 6, 4);
    ctx.fillStyle = stoneD;
    for (let x = 0; x < 56; x += 10) ctx.fillRect(x + 5, 0, 1, 4);
    if (damage >= 1) {
      ctx.fillStyle = '#232030';
      ctx.fillRect(14, 34, 1, 8); ctx.fillRect(13, 44, 1, 6);
      ctx.fillRect(38, 12, 1, 10); ctx.fillRect(39, 22, 1, 8);
    }
    if (damage >= 2) {
      ctx.fillStyle = '#232030';
      ctx.fillRect(12, 30, 2, 16); ctx.fillRect(11, 46, 2, 10);
      ctx.fillRect(40, 6, 2, 18); ctx.fillRect(41, 24, 2, 12);
      ctx.fillStyle = '#12111a'; ctx.fillRect(0, 0, 5, 8); ctx.fillRect(50, 40, 6, 6);
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(0, 0, 56, 64);
    }
  });
}

const PAL: Record<string, string> = {
  G: '#5d7a3f', g: '#3f5129', L: '#8fa864', e: '#e0b64a', b: '#c8b8ad',
  S: '#3f4354', s: '#5a6072', r: '#c0392b', D: '#8a7a8f', d: '#3a4152',
  F: '#f3ece0', k: '#1c1a28', h: '#7d9a55', H: '#b8763a', o: '#6b4a2f',
  W: '#3a4152', C: '#e0b64a', R: '#5a6072', y: '#f3ece0',
};
/** Goblin 16x16 facing LEFT (eye at left, ears trailing right). All chars must exist in PAL. */
function goblinMask(leg: number, pose: string): string[] {
  const legs = [
    ['....GG..GG......', '....G....G......'],
    ['.....GGGG.......', '.....G..G.......'],
    ['...GG..GG.......', '...G....G.......'],
    ['.....GGGG.......', '....G....G......'],
  ][leg % 4];
  const arm = pose === 'attack' ? '..bGGGG.........' : '.....GGGG.......';
  return [
    '................',
    '..........G.....',
    '.....GGGGGGG....',
    '....GGGGGGGG...G',
    '...eGGGGGGGGG.G.',
    '...GGbGGGGGGG...',
    '....GGGGGGG.....',
    '.....gGGg.......',
    arm,
    '....GGGGGG......',
    '.....gGGg.......',
    '.....GGGG.......',
    legs[0],
    legs[1],
    '................',
    '................',
  ];
}
// ram final sprite is drawn with canvas for better fidelity (32x24)
function makeRamTexture(leg: number): Texture {
  return canvasTexture(32, 24, ctx => {
    const body = '#3f4354', plate = '#5a6072', dark = '#2a2738';
    ctx.fillStyle = body;
    ctx.fillRect(6, 4, 20, 10);          // torso
    ctx.fillRect(4, 6, 6, 8);            // head low-left
    ctx.fillStyle = plate;
    ctx.fillRect(8, 3, 16, 4);           // back plate
    ctx.fillRect(10, 7, 12, 3);
    ctx.fillStyle = '#c8b8ad';           // horns
    ctx.fillRect(3, 4, 2, 2); ctx.fillRect(4, 2, 2, 2);
    ctx.fillStyle = '#c0392b';           // eyes
    ctx.fillRect(6, 8, 2, 2);
    ctx.fillStyle = '#6b4a2f';           // mallet
    ctx.fillRect(26, 10, 5, 4); ctx.fillStyle = '#5a6072'; ctx.fillRect(28, 14, 2, 4);
    ctx.fillStyle = dark;                // legs by frame
    const o1 = leg % 2 === 0 ? 0 : 2, o2 = leg % 2 === 0 ? 2 : 0;
    ctx.fillRect(8 + o1, 14, 3, 8); ctx.fillRect(14 + o2, 14, 3, 8);
    ctx.fillRect(20 + o1, 14, 3, 8); ctx.fillRect(24 + o2, 14, 3, 6);
    ctx.fillStyle = '#8d93a4'; ctx.fillRect(9, 4, 2, 1);
  });
}
function climberMask(leg: number, _climbing: boolean): string[] {
  const legs = (leg % 2 === 0)
    ? ['..b...hh........', '.b....h.h.......']
    : ['...b..hh........', '..b...h..h......'];
  return [
    '................',
    '......hhh.......',
    '.....hhhhhh.....',
    '....hhhhhhhh....',
    '...hhhhhhhhhh...',
    '...ehhhhhhhh....',
    '....hhhhhh......',
    '.....hhhh.......',
    'b....hh.h.......',
    '.b...hhhh.......',
    '..b..hhh........',
    '.....hhh........',
    legs[0],
    legs[1],
    '................',
    '................',
  ];
}
function archerMasks(): { idle: string[][]; shoot: string[] } {
  const idle0 = [
    '...DDDD...',
    '..DFFFFD..',
    '..DFFeFW..',
    '..DFFFFDW.',
    '...DDDDW..',
    '..DDDD.W..',
    '..DDDD.W..',
    '...DDD....',
    '...DDD....',
    '...DDD....',
    '...DD.DD..',
    '..DDD.DD..',
  ];
  const idle1 = [
    '...DDDD...',
    '..DFFFFD.W',
    '..DFFeF.W.',
    '..DFFFFDW.',
    '...DDDD...',
    '..DDDD....',
    '..DDDD....',
    '...DDD....',
    '...DDD....',
    '...DDD....',
    '...DD.DD..',
    '..DDD.DD..',
  ];
  const shoot = [
    '...DDDD...',
    '..DFFFFD..',
    '..DFFeFWW-',
    '..DFFFFD..',
    '...DDDD...',
    '..DDDD....',
    '..DDDD....',
    '...DDD....',
    '...DDD....',
    '...DDD....',
    '...DD.DD..',
    '..DDD.DD..',
  ];
  return { idle: [idle0, idle1], shoot };
}
function makeKingTexture(dead: boolean): Texture {
  return canvasTexture(32, 48, ctx => {
    const stone = '#3f4354', dark = '#2a2738', robe = dead ? '#4a4050' : '#5a6072';
    const gold = dead ? '#8a7a4a' : '#e0b64a', face = '#c8b8ad', beard = '#f3ece0';
    // throne back
    ctx.fillStyle = stone; ctx.fillRect(4, 6, 24, 40);
    ctx.fillStyle = dark; ctx.fillRect(4, 6, 24, 3);
    // robe (bell)
    ctx.fillStyle = robe;
    ctx.fillRect(11, 22, 10, 20);
    ctx.fillRect(9, 30, 14, 12);
    ctx.fillRect(8, 40, 16, 6);
    // face
    ctx.fillStyle = face; ctx.fillRect(12, 12, 8, 8);
    ctx.fillStyle = '#1c1a28';
    if (dead) { ctx.fillRect(13, 15, 2, 1); ctx.fillRect(17, 15, 2, 1); ctx.fillRect(14, 18, 4, 1); }
    else { ctx.fillRect(13, 15, 1, 2); ctx.fillRect(18, 15, 1, 2); }
    // beard
    ctx.fillStyle = beard; ctx.fillRect(13, 19, 6, 4); ctx.fillRect(14, 23, 4, 2);
    // crown
    ctx.fillStyle = gold;
    ctx.fillRect(11, 6, 10, 4);
    ctx.fillRect(11, 3, 2, 3); ctx.fillRect(15, 2, 2, 4); ctx.fillRect(19, 3, 2, 3);
    ctx.fillStyle = '#c0392b'; ctx.fillRect(15, 7, 2, 2);
    // scepter
    ctx.fillStyle = '#6b4a2f'; ctx.fillRect(22, 24, 2, 16);
    ctx.fillStyle = gold; ctx.fillRect(21, 21, 4, 4);
  });
}
function makeCharacterTextures(): Pick<SpriteSet, 'archerIdle' | 'archerShoot' | 'king' | 'kingDead'> {
  const { idle, shoot } = archerMasks();
  const archerPal = { ...PAL, '-': '#c8b8ad', D: '#5a6072', F: '#c8b8ad' };
  const archerIdle = idle.map(m => textureFromMask(m, archerPal));
  const archerShoot = textureFromMask(shoot, archerPal);
  return {
    archerIdle, archerShoot,
    king: [makeKingTexture(false)],
    kingDead: makeKingTexture(true),
  };
}
export function createSprites(groundTop: Texture, groundFill: Texture): SpriteSet {
  const brickTex: Texture[][] = [];
  for (let v = 0; v < 3; v++) {
    brickTex.push([makeBrickTexture(v, 0), makeBrickTexture(v, 1), makeBrickTexture(v, 2)]);
  }
  const chars = makeCharacterTextures();
  return {
    goblinWalk: [0, 1, 2, 3].map(i => textureFromMask(goblinMask(i, 'walk'), PAL)),
    goblinHit: textureFromMask(goblinMask(0, 'attack'), PAL),
    ramWalk: [0, 1, 2, 3].map(i => makeRamTexture(i)),
    climberWalk: [0, 1].map(i => textureFromMask(climberMask(i, false), PAL)),
    climberClimb: [0, 1].map(i => textureFromMask(climberMask(i, true), PAL)),
    ...chars,
    arrowTex: canvasTexture(8, 2, ctx => {
      ctx.fillStyle = '#c9cbce'; ctx.fillRect(0, 0, 6, 1);
      ctx.fillStyle = '#e0b64a'; ctx.fillRect(6, 0, 2, 2);
      ctx.fillStyle = '#8d93a4'; ctx.fillRect(0, 0, 2, 2);
    }),
    brickTex,
    rubbleTex: canvasTexture(16, 8, ctx => {
      ctx.fillStyle = '#2b2f3d'; ctx.fillRect(0, 0, 16, 8);
      ctx.fillStyle = '#5a6274'; ctx.fillRect(1, 4, 5, 3); ctx.fillRect(8, 3, 6, 4);
      ctx.fillStyle = '#7b8499'; ctx.fillRect(1, 4, 5, 1); ctx.fillRect(8, 3, 6, 1);
      ctx.fillStyle = '#3a4152'; ctx.fillRect(6, 5, 2, 2); ctx.fillRect(13, 6, 2, 2);
      ctx.fillStyle = '#8d93a4'; ctx.fillRect(9, 4, 1, 1);
    }),
    debrisTex: canvasTexture(4, 4, ctx => { ctx.fillStyle = '#7b8499'; ctx.fillRect(0, 0, 4, 4); ctx.fillStyle = '#3a4152'; ctx.fillRect(0, 3, 4, 1); }),
    merlonTex: makeMerlonTexture(),
    torchTex: makeTorchTexture(),
    glowTex: makeGlowTexture(),
    oilTex: makeOilTexture(),
    ballistaTex: makeBallistaTexture(),
    spikeTex: makeSpikeTexture(),
    gateTex: [makeGateTexture(0), makeGateTexture(1), makeGateTexture(2)],
    gateBroken: makeGateTexture(2, true),
    groundTop, groundFill,
  };
}
export { css, PAL as MASK_PALETTE };
export type { Container };
