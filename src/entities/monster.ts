import { CORE, MONSTERS, SPAWN_X, STRUCTURE, WAVE_FIRST, WAVE_GAP, WAVES, WORLD, type MonsterKind } from '../config';
import { cellToWorld, type Cell } from '../core/grid';
import type { Brick, BrickStore } from './brick';

export type { MonsterKind };

export interface Monster {
  id: number;
  kind: MonsterKind;
  hp: number;
  x: number; y: number;       // feet-left-bottom in world coords (y = floor when on ground)
  vx: number; vy: number;
  attackTimer: number;
  targetBrickId: number | null;
  climbing: boolean;
  climbBricks: number;
  stuckTimer: number;
  lastX: number;
  spawnTime: number;
  dead: boolean;
  hitFlash: number;
  /** seconds of oil burn remaining */
  burn: number;
}

export type MonsterEvent =
  | { type: 'hitBrick'; monsterId: number; brickId: number; damage: number }
  | { type: 'hitCore'; monsterId: number; damage: number }
  | { type: 'blocked'; monsterId: number };

export const MONSTER_STATS = MONSTERS;

let nextMonsterId = 1;
export function makeMonster(kind: MonsterKind, x: number, spawnTime = 0): Monster {
  const s = MONSTERS[kind];
  return {
    id: nextMonsterId++, kind, hp: s.hp, x, y: WORLD.floorY, vx: 0, vy: 0,
    attackTimer: 0, targetBrickId: null, climbing: false, climbBricks: 0,
    stuckTimer: 0, lastX: x, spawnTime, dead: false, hitFlash: 0, burn: 0,
  };
}

export interface SpawnItem { kind: MonsterKind; time: number }

export function spawnSchedule(waveIndex: number): SpawnItem[] {
  const comp = WAVES[Math.min(Math.max(waveIndex, 0), WAVES.length - 1)];
  const items: SpawnItem[] = [];
  (Object.keys(comp) as MonsterKind[]).forEach(kind => {
    const n = comp[kind];
    for (let i = 0; i < n; i++) items.push({ kind, time: WAVE_FIRST[kind] + i * WAVE_GAP[kind] });
  });
  return items.sort((a, b) => a.time - b.time);
}

export function spawnWave(waveIndex: number, startX: number = SPAWN_X): Monster[] {
  return spawnSchedule(waveIndex).map((it, i) => makeMonster(it.kind, startX + i * 24, it.time));
}

/** AABB overlap test helper exported for tests / probe logic. */
export function brickAabb(b: Brick): { x0: number; y0: number; x1: number; y1: number } {
  // Centre follows the brick's physical position when it has one (fallen
  // bricks during a wave); grid cell is the fallback for freshly placed
  // bricks whose x/y have not been synced yet.
  let cx: number, cy: number;
  if (b.kind === 'brick' && b.cell) {
    const c = cellToWorld(b.cell as Cell);
    cx = b.x || c.x; cy = b.y || c.y;
  } else {
    cx = b.x; cy = b.y;
  }
  const cos = Math.abs(Math.cos(b.angle)), sin = Math.abs(Math.sin(b.angle));
  const hw = 8 * cos + 4 * sin, hh = 8 * sin + 4 * cos;
  return { x0: cx - hw, y0: cy - hh, x1: cx + hw, y1: cy + hh };
}

/** Top edge (world y) of the highest brick in a grid column. */
function columnTopY(bricks: BrickStore, col: number): number {
  let top: number = WORLD.floorY;
  for (const b of bricks.all()) {
    if (b.kind === 'brick' && b.cell && b.cell.col === col) {
      const a = brickAabb(b);
      if (a.y0 < top) top = a.y0;
    }
  }
  return top;
}

/** While climbing, the wall is beside the climber's body, not ahead of it. */
function probeClimbTarget(m: Monster, bricks: BrickStore): Brick | null {
  const s = MONSTERS[m.kind];
  const px0 = m.x - 2, px1 = m.x + s.w;
  const py0 = m.y - s.h, py1 = m.y;
  for (const b of bricks.all()) {
    const a = brickAabb(b);
    if (a.x1 < px0 || a.x0 > px1 || a.y1 < py0 || a.y0 > py1) continue;
    return b;
  }
  return null;
}

function probeTarget(m: Monster, bricks: BrickStore): Brick | null {
  const s = MONSTERS[m.kind];
  const px0 = m.x - 12, px1 = m.x;
  const py0 = m.y - s.h, py1 = m.y;
  let best: Brick | null = null;
  let bestX = -Infinity;
  for (const b of bricks.all()) {
    const a = brickAabb(b);
    if (a.x1 < px0 || a.x0 > px1 || a.y1 < py0 || a.y0 > py1) continue;
    if (a.x1 > bestX) { bestX = a.x1; best = b; }
  }
  return best;
}

function nearestAhead(m: Monster, bricks: BrickStore): Brick | null {
  const s = MONSTERS[m.kind];
  let best: Brick | null = null; let bestDx = Infinity;
  for (const b of bricks.all()) {
    const a = brickAabb(b);
    const dx = a.x1 - m.x;
    if (dx < -s.w || dx > 300) continue;
    if (Math.abs(a.y1 - m.y) > s.h + 40 && !m.climbing) continue;
    if (dx >= 0 && dx < bestDx) { bestDx = dx; best = b; }
  }
  return best;
}

export function stepMonster(mOrig: Monster, dt: number, bricks: BrickStore, coreX: number = CORE.x): MonsterEvent[] {
  const m = mOrig;
  const s = MONSTERS[m.kind];
  const events: MonsterEvent[] = [];
  if (m.dead) return events;
  m.hitFlash = Math.max(0, m.hitFlash - dt);
  if (m.burn > 0) {
    m.burn = Math.max(0, m.burn - dt);
    m.hp -= STRUCTURE.oil.burnDps * dt;
    m.hitFlash = Math.max(m.hitFlash, 0.05);
    if (m.hp <= 0) return events; // main loop routes the kill through damageMonster
  }
  m.attackTimer += dt;

  // stuck detection
  if (Math.abs(m.x - m.lastX) < 1 && !m.climbing) m.stuckTimer += dt; else m.stuckTimer = 0;
  m.lastX = m.x;

  if (m.climbing) {
    // climb up the left face until there is no brick beside us (the top),
    // then step over the parapet and drop behind the wall
    m.y -= 60 * dt;
    m.climbBricks += 60 * dt / 8;
    const beside = probeClimbTarget(m, bricks);
    if (!beside) {
      m.climbing = false;
      m.x -= s.w + 4;
    }
    m.vx = 0; m.vy = -60;
    return events;
  }

  const coreRight = coreX + CORE.w;
  const reachedCore = m.x <= coreRight + 2;

  let target = probeTarget(m, bricks);
  // Stuck fallback must not pull a core-attacking monster off the core
  // toward a distant wall behind it.
  if (!target && !reachedCore && m.stuckTimer >= 3) target = nearestAhead(m, bricks);
  m.targetBrickId = target ? target.id : null;

  if (m.kind === 'climber' && target) {
    // climb when the wall column ahead is taller than the climber itself,
    // and only from beside that wall — never teleport to a distant face
    const a = brickAabb(target);
    const wallTop = target.cell ? columnTopY(bricks, target.cell.col) : a.y0;
    if (WORLD.floorY - wallTop > s.h * 1.5 && a.x0 <= m.x + 4 && m.x - a.x0 <= 28) {
      m.climbing = true; m.climbBricks = 0;
      m.x = a.x0 - 2;
      return events;
    }
  }

  if (target) {
    m.vx = 0;
    if (m.attackTimer >= s.interval) {
      m.attackTimer = 0;
      events.push({ type: 'hitBrick', monsterId: m.id, brickId: target.id, damage: s.damage });
    }
    events.push({ type: 'blocked', monsterId: m.id });
    return events;
  }

  if (reachedCore) {
    m.vx = 0;
    if (m.attackTimer >= s.interval) {
      m.attackTimer = 0;
      events.push({ type: 'hitCore', monsterId: m.id, damage: CORE.hit });
    }
    return events;
  }

  m.vx = -s.speed; m.vy = 0;
  m.x += m.vx * dt;
  if (m.y < WORLD.floorY) m.y = Math.min(WORLD.floorY, m.y + 300 * dt);
  return events;
}
