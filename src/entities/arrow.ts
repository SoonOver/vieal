import { ARCHER, ARROW, STRUCTURE } from '../config';

export type ArrowFrom = 'archer' | 'player' | 'ballista';

export interface Arrow {
  id: number;
  x: number; y: number; vx: number; vy: number;
  from: ArrowFrom;
  damage: number;
  pierce: number;
  hitIds: number[];
  age: number;
  dead: boolean;
}

let nextArrowId = 1;

export function spawnPlayerArrow(x: number, y: number, aimX: number, aimY: number, from: ArrowFrom = 'player',
  opts: { damage?: number; pierce?: number; speed?: number } = {}): Arrow {
  const dx = aimX - x, dy = aimY - y;
  const len = Math.hypot(dx, dy) || 1;
  const speed = opts.speed ?? (from === 'ballista' ? STRUCTURE.ballista.boltSpeed : from === 'archer' ? ARCHER.arrowSpeed : ARROW.speed);
  const damage = opts.damage ?? (from === 'ballista' ? STRUCTURE.ballista.damage : from === 'archer' ? ARCHER.damage : ARROW.damage);
  const pierce = opts.pierce ?? (from === 'ballista' ? STRUCTURE.ballista.pierce : 0);
  return {
    id: nextArrowId++, x, y,
    vx: (dx / len) * speed, vy: (dy / len) * speed,
    from, damage, pierce, hitIds: [], age: 0, dead: false,
  };
}

export function stepArrow(a: Arrow, dt: number): Arrow {
  // gravity, then move in substeps handled by caller if needed; here single integrate
  a.vy += ARROW.gravity * dt;
  a.x += a.vx * dt;
  a.y += a.vy * dt;
  a.age += dt;
  if (a.age >= ARROW.life) a.dead = true;
  return a;
}

export function arrowHits(a: Arrow, m: { x: number; y: number; hp: number; kind?: string }): boolean {
  // monster (x,y) is feet-left-bottom; centre approx
  const isRam = m.kind === 'ram';
  const w = isRam ? 32 : 16, h = isRam ? 24 : 16;
  const cx = m.x + w / 2, cy = m.y - h / 2;
  const r = isRam ? 16 : 9;
  return Math.hypot(a.x - cx, a.y - cy) <= r + ARROW.radius;
}

export function arrowHitsBrick(a: { x: number; y: number }, bricks: Array<{ x: number; y: number; angle?: number }>): boolean {
  for (const b of bricks) {
    const ang = b.angle ?? 0;
    const cos = Math.abs(Math.cos(ang)), sin = Math.abs(Math.sin(ang));
    const hw = 8 * cos + 4 * sin + 2;
    const hh = 8 * sin + 4 * cos + 2;
    if (Math.abs(a.x - b.x) <= hw && Math.abs(a.y - b.y) <= hh) return true;
  }
  return false;
}

export function segmentBlocked(x0: number, y0: number, x1: number, y1: number,
  bricks: Array<{ x: number; y: number }>): boolean {
  for (const b of bricks) {
    // brick centre; treat as 16x8 block, sample the midpoint region
    if (pointInBrick(b.x, b.y, x0, y0) || pointInBrick(b.x, b.y, x1, y1)) continue;
    // segment vs AABB (slab method)
    if (segmentIntersectsAabb(x0, y0, x1, y1, b.x - 8, b.y - 4, b.x + 8, b.y + 4)) return true;
  }
  return false;
}
function pointInBrick(cx: number, cy: number, x: number, y: number): boolean {
  return Math.abs(x - cx) <= 8 && Math.abs(y - cy) <= 4;
}
function segmentIntersectsAabb(x0: number, y0: number, x1: number, y1: number,
  minX: number, minY: number, maxX: number, maxY: number): boolean {
  const dx = x1 - x0, dy = y1 - y0;
  let tmin = 0, tmax = 1;
  if (Math.abs(dx) < 1e-9) { if (x0 < minX || x0 > maxX) return false; }
  else {
    let t1 = (minX - x0) / dx, t2 = (maxX - x0) / dx;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }
  if (Math.abs(dy) < 1e-9) { if (y0 < minY || y0 > maxY) return false; }
  else {
    let t1 = (minY - y0) / dy, t2 = (maxY - y0) / dy;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }
  return true;
}

export function archerTarget(brick: { x: number; y: number },
  monsters: Array<{ id: number; x: number; y: number; hp?: number; kind?: string }>,
  bricks: Array<{ x: number; y: number }>): number | null {
  const ox = brick.x, oy = brick.y - 12;
  let bestId: number | null = null;
  let bestD = Infinity;
  for (const m of monsters) {
    if (m.hp !== undefined && m.hp <= 0) continue;
    const isRam = m.kind === 'ram';
    const tx = m.x + (isRam ? 16 : 8), ty = m.y - (isRam ? 12 : 8);
    const d = Math.hypot(tx - ox, ty - oy);
    if (d > ARCHER.range || d >= bestD) continue;
    // only 'brick' kind bricks block (caller passes bricks, not rubble, per spec)
    if (segmentBlocked(ox, oy, tx, ty, bricks)) continue;
    bestD = d; bestId = m.id;
  }
  return bestId;
}
