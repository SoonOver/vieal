import { STRUCTURE, WORLD } from '../config';
import { cellToWorld, inBounds, type Cell } from '../core/grid';
import type { BrickStore, StructureKind } from '../entities/brick';

export interface MonsterLike {
  id: number; x: number; y: number; hp: number;
  kind?: string; dead?: boolean;
}

export interface Spike {
  id: number;
  cell: Cell;
  x: number; y: number;
  uses: number;
  cooldown: number;
}

export function monsterWidth(kind: string | undefined): number {
  return kind === 'ram' ? 32 : 16;
}

export function structureCost(kind: StructureKind): number {
  return STRUCTURE[kind].cost;
}

/** A mounted structure needs an intact brick with a free top. */
export function canMount(store: BrickStore, cell: Cell): boolean {
  const b = store.brickAt(cell);
  return !!b && b.kind === 'brick' && b.structure === null;
}

export function canPlaceSpike(store: BrickStore, cell: Cell, spikes: readonly Spike[]): boolean {
  if (cell.row !== 0) return false;
  if (!inBounds(cell)) return false;
  if (store.blocked(cell)) return false;
  return !spikes.some(s => s.cell.col === cell.col && s.cell.row === cell.row);
}

export function makeSpike(id: number, cell: Cell): Spike {
  const w = cellToWorld(cell);
  return { id, cell: { ...cell }, x: w.x, y: w.y + 4, uses: STRUCTURE.spikes.uses, cooldown: 0 };
}

export interface SpikeHit {
  spikeId: number; monsterId: number; damage: number; consumed: boolean; x: number; y: number;
}

/** Damages every grounded monster standing on a live spike. Mutates spike state. */
export function stepSpikes(spikes: Spike[], monsters: readonly MonsterLike[], dt: number): SpikeHit[] {
  const hits: SpikeHit[] = [];
  for (const s of spikes) {
    if (s.cooldown > 0) s.cooldown = Math.max(0, s.cooldown - dt);
    if (s.uses <= 0) continue;
    for (const m of monsters) {
      if (m.dead || m.hp <= 0) continue;
      if (m.y < WORLD.floorY - 2) continue;
      const cx = m.x + monsterWidth(m.kind) / 2;
      if (Math.abs(cx - s.x) > 10) continue;
      if (s.cooldown > 0) continue;
      s.uses--; s.cooldown = STRUCTURE.spikes.cooldown;
      hits.push({
        spikeId: s.id, monsterId: m.id, damage: STRUCTURE.spikes.damage,
        consumed: s.uses <= 0, x: s.x, y: s.y,
      });
      if (s.uses <= 0) break;
    }
  }
  return hits;
}

/** The monster most in need of oil: closest to the keep, below the cauldron. */
export function oilTarget(cx: number, cy: number, monsters: readonly MonsterLike[],
  range: number = STRUCTURE.oil.range): MonsterLike | null {
  void cy;
  let best: MonsterLike | null = null;
  for (const m of monsters) {
    if (m.dead || m.hp <= 0) continue;
    const mx = m.x + monsterWidth(m.kind) / 2;
    if (mx > cx + range || mx < cx - 24) continue;
    if (!best || m.x < best.x) best = m;
  }
  return best;
}

export interface SplashHit { monsterId: number; damage: number; x: number; y: number }

/** Everyone standing inside the pour splash radius. */
export function oilSplash(x: number, y: number, monsters: readonly MonsterLike[],
  radius: number = STRUCTURE.oil.splash): SplashHit[] {
  const out: SplashHit[] = [];
  for (const m of monsters) {
    if (m.dead || m.hp <= 0) continue;
    const mx = m.x + monsterWidth(m.kind) / 2;
    const my = m.y - 8;
    if (Math.hypot(mx - x, my - y) > radius) continue;
    out.push({ monsterId: m.id, damage: STRUCTURE.oil.damage, x: mx, y: my });
  }
  return out;
}

/** Closest threat ahead of the ballista, in front (to the right). */
export function ballistaTarget(cx: number, cy: number, monsters: readonly MonsterLike[],
  range: number = STRUCTURE.ballista.range): MonsterLike | null {
  void cy;
  let best: MonsterLike | null = null;
  for (const m of monsters) {
    if (m.dead || m.hp <= 0) continue;
    const mx = m.x + monsterWidth(m.kind) / 2;
    if (mx < cx - 8) continue;
    if (mx - cx > range) continue;
    if (!best || m.x < best.x) best = m;
  }
  return best;
}

export interface Mounted {
  brickId: number; kind: StructureKind; x: number; y: number;
}

/** Every mounted structure with the world position of its brick top. */
export function mountedStructures(bricks: ReadonlyArray<{ id: number; kind: string; cell: Cell | null; x: number; y: number; structure: StructureKind | null }>): Mounted[] {
  const out: Mounted[] = [];
  for (const b of bricks) {
    if (b.kind !== 'brick' || !b.structure) continue;
    const c = b.cell ? cellToWorld(b.cell) : { x: b.x, y: b.y };
    out.push({ brickId: b.id, kind: b.structure, x: c.x, y: c.y });
  }
  return out;
}
