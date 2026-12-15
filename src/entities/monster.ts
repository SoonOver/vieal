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
  if (b.kind === 'brick' && b.cell) {
    const c = cellToWorld(b.cell as Cell);
    return { x0: c.x - 8, y0: c.y - 4, x1: c.x + 8, y1: c.y + 4 };
  }
  // rubble: approximate by its rotation extents around centre
  const cos = Math.abs(Math.cos(b.angle)), sin = Math.abs(Math.sin(b.angle));
  const hw = 8 * cos + 4 * sin, hh = 8 * sin + 4 * cos;
  return { x0: b.x - hw, y0: b.y - hh, x1: b.x + hw, y1: b.y + hh };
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
    // climb up the left face of the wall
    m.y -= 60 * dt;
    m.climbBricks += 60 * dt / (s.h || 16);
    const top = probeTarget(m, bricks);
    if (!top || m.climbBricks >= 12) {
      m.climbing = false;
      // step onto/behind top: move left a bit and resume walking (will re-probe)
      m.x -= 4;
      if (m.climbBricks >= 12) { m.y = WORLD.floorY; m.x -= 8; }
    }
    m.vx = 0; m.vy = -60;
    return events;
  }

  let target = probeTarget(m, bricks);
  if (!target && m.stuckTimer >= 3) target = nearestAhead(m, bricks);
  m.targetBrickId = target ? target.id : null;

  const coreRight = coreX + CORE.w;
  const reachedCore = m.x <= coreRight + 2;

  if (m.kind === 'climber' && target) {
    // decide to climb if wall is tall: target column higher than 1 brick
    const a = brickAabb(target);
    const wallTop = a.y0;
    if (WORLD.floorY - wallTop > s.h * 1.5) {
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
