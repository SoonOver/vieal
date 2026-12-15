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

function makeBrickTexture(variant: number, damage: number): Texture {
  return canvasTexture(16, 8, ctx => {
    ctx.fillStyle = '#a8532f'; ctx.fillRect(0, 0, 16, 8);
    ctx.fillStyle = '#e8a06a'; ctx.fillRect(0, 0, 16, 1);
    ctx.fillStyle = '#7a3520'; ctx.fillRect(0, 7, 16, 1);
    ctx.fillStyle = '#1b1626'; ctx.fillRect(0, 0, 1, 8);
    if (variant === 1) { ctx.fillStyle = '#7a3520'; ctx.fillRect(10, 3, 3, 1); ctx.fillRect(11, 4, 2, 1); }
    if (variant === 2) {
      ctx.fillStyle = '#d9764a';
      ctx.fillRect(3, 2, 2, 1); ctx.fillRect(9, 5, 2, 1); ctx.fillRect(13, 2, 1, 1);
    }
    if (damage >= 1) {
      ctx.fillStyle = '#1b1626';
      ctx.fillRect(7, 0, 1, 3); ctx.fillRect(8, 1, 1, 2);
      ctx.fillStyle = '#5d2417'; ctx.fillRect(14, 0, 2, 1);
    }
    if (damage >= 2) {
      ctx.fillStyle = '#1b1626';
      ctx.fillRect(7, 0, 1, 6); ctx.fillRect(6, 3, 1, 3); ctx.fillRect(8, 2, 2, 1); ctx.fillRect(4, 5, 2, 1);
      ctx.fillStyle = '#4a1c10'; ctx.fillRect(0, 6, 3, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(0, 0, 16, 8);
    }
  });
}

const PAL: Record<string, string> = {
  G: '#5d7a3f', g: '#3f5129', L: '#8fa864', e: '#e0b64a', b: '#c8b8ad',
  S: '#3d2f4a', s: '#5a4a63', r: '#c0392b', D: '#8a7a8f', d: '#7a3520',
  F: '#f2e6d8', k: '#1b1626', h: '#7d9a55', H: '#d9764a', o: '#a8532f',
  W: '#7a3520', C: '#e0b64a', R: '#5a4a63', y: '#f2e6d8',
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

function ramMask(leg: number): string[] {
  const legs = [
    '.....##..##...##..##..........',
    '......#....#...#....#.........',
    '.....##..##...##..##..........',
    '......#....#...#....#.........',
  ][leg % 4];
  return [
    '............................',
    '.........ssssss.............',
    '.......sSSSSSSSS............',
    '.....sSSSSSSSSSS............',
    '...b.SSSSSSSSSSSS....DD.....',
    '..bbSSSSSSSSSSSSSS.dd.d.....',
    '..SSSSSSSSSSSSSSSSSS........',
    '.SSSSSSSSSSSSSSSSSSS........',
    '.SSSSgSSSSSSSSSSSSSS........',
    '..SSSSSSSSSSSSSSSS..........',
    '...SSSSSSSSSSSSSS...........',
    '....##..SSSSSS..##..........',
    '....##..SSSSSS..##..........',
    legs,
    '............................',
    '............................',
    '............................',
    '............................',
    '............................',
    '............................',
    '............................',
    '............................',
    '............................',
    '............................',
  ];
}
// ram final sprite is drawn with canvas for better fidelity (32x24)
function makeRamTexture(leg: number): Texture {
  return canvasTexture(32, 24, ctx => {
    const body = '#3d2f4a', plate = '#5a4a63', dark = '#2a2136';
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
    ctx.fillStyle = '#7a3520';           // mallet
    ctx.fillRect(26, 10, 5, 4); ctx.fillStyle = '#5a4a63'; ctx.fillRect(28, 14, 2, 4);
    ctx.fillStyle = dark;                // legs by frame
    const o1 = leg % 2 === 0 ? 0 : 2, o2 = leg % 2 === 0 ? 2 : 0;
    ctx.fillRect(8 + o1, 14, 3, 8); ctx.fillRect(14 + o2, 14, 3, 8);
    ctx.fillRect(20 + o1, 14, 3, 8); ctx.fillRect(24 + o2, 14, 3, 6);
    ctx.fillStyle = '#8a7a8f'; ctx.fillRect(9, 4, 2, 1);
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
    const stone = '#3d2f4a', dark = '#2a2136', robe = dead ? '#4a4050' : '#5a4a63';
    const gold = dead ? '#8a7a4a' : '#e0b64a', face = '#c8b8ad', beard = '#f2e6d8';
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
    ctx.fillStyle = '#1b1626';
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
    ctx.fillStyle = '#7a3520'; ctx.fillRect(22, 24, 2, 16);
    ctx.fillStyle = gold; ctx.fillRect(21, 21, 4, 4);
  });
}

function makeCharacterTextures(): Pick<SpriteSet, 'archerIdle' | 'archerShoot' | 'king' | 'kingDead'> {
  const { idle, shoot } = archerMasks();
  const archerPal = { ...PAL, '-': '#c8b8ad', D: '#5a4a63', F: '#c8b8ad' };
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
      ctx.fillStyle = '#c8b8ad'; ctx.fillRect(0, 0, 6, 1);
      ctx.fillStyle = '#e0b64a'; ctx.fillRect(6, 0, 2, 2);
      ctx.fillStyle = '#8a7a8f'; ctx.fillRect(0, 0, 2, 2);
    }),
    brickTex,
    rubbleTex: canvasTexture(16, 8, ctx => {
      ctx.fillStyle = '#8a5a35'; ctx.fillRect(0, 0, 16, 8);
      ctx.fillStyle = '#a8532f'; ctx.fillRect(2, 2, 5, 3); ctx.fillRect(9, 4, 5, 2);
      ctx.fillStyle = '#e8a06a'; ctx.fillRect(2, 2, 5, 1);
      ctx.fillStyle = '#1b1626';
      for (let x = 0; x < 16; x += 6) ctx.fillRect(x, 0, 4, 1);
      for (let x = 0; x < 16; x += 6) ctx.fillRect(x, 7, 4, 1);
    }),
    debrisTex: canvasTexture(4, 4, ctx => { ctx.fillStyle = '#d9764a'; ctx.fillRect(0, 0, 4, 4); ctx.fillStyle = '#7a3520'; ctx.fillRect(0, 3, 4, 1); }),
    groundTop, groundFill,
  };
}

export { css, PAL as MASK_PALETTE };
export type { Container };
