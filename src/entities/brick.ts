import { BRICK } from '../config';
import { cellKey, inBounds, type Cell } from '../core/grid';

export type BrickKind = 'brick' | 'rubble';
/** Anything mounted on top of a brick. Spikes stand on the floor instead. */
export type StructureKind = 'archer' | 'oil' | 'ballista';

export interface Brick {
  id: number;
  cell: Cell | null;      // null for rubble
  kind: BrickKind;
  hp: number;
  maxHp: number;
  x: number; y: number; angle: number;
  structure: StructureKind | null;
  blockedCells: Cell[];   // cells this brick/rubble blocks (rubble may block several)
}

export class BrickStore {
  private bricks = new Map<number, Brick>();
  private byCell = new Map<string, number>();
  private blockedSet = new Set<string>();
  private nextId = 1;
  private sortedCache: Brick[] | null = null;
  private invalidate(): void { this.sortedCache = null; }
  private rebuildBlocked(): void {
    this.blockedSet.clear();
    for (const b of this.bricks.values()) {
      if (b.kind === 'brick' && b.cell) this.blockedSet.add(cellKey(b.cell));
      for (const c of b.blockedCells) this.blockedSet.add(cellKey(c));
    }
  }
  private rebuildIndex(): void {
    this.byCell.clear();
    for (const b of this.bricks.values()) {
      if (b.kind === 'brick' && b.cell) this.byCell.set(cellKey(b.cell), b.id);
    }
  }
  place(cell: Cell, hp: number = BRICK.hp): Brick | null {
    if (!inBounds(cell)) return null;
    if (this.count() >= BRICK.cap) return null;
    if (this.blocked(cell)) return null;
    const id = this.nextId++;
    const b: Brick = {
      id, cell: { col: cell.col, row: cell.row }, kind: 'brick', hp, maxHp: hp,
      x: 0, y: 0, angle: 0, structure: null, blockedCells: [],
    };
    this.bricks.set(id, b);
    this.byCell.set(cellKey(cell), id);
    this.blockedSet.add(cellKey(cell));
    this.invalidate();
    return b;
  }
  /** Insert a pre-built brick (used by restore / settle snap-back). */
  insert(b: Brick): void {
    this.bricks.set(b.id, b);
    if (b.id >= this.nextId) this.nextId = b.id + 1;
    this.rebuildIndex(); this.rebuildBlocked(); this.invalidate();
  }
  remove(id: number): boolean {
    if (!this.bricks.has(id)) return false;
    this.bricks.delete(id);
    this.rebuildIndex(); this.rebuildBlocked(); this.invalidate();
    return true;
  }
  damage(id: number, amount: number): 'alive' | 'destroyed' | 'missing' {
    const b = this.bricks.get(id);
    if (!b) return 'missing';
    b.hp -= amount;
    if (b.hp <= 0) { this.remove(id); return 'destroyed'; }
    return 'alive';
  }
  /** 0 = pristine, 1 = cracked, 2 = about to fail. */
  damageLevel(b: Brick): 0 | 1 | 2 {
    const r = b.hp / Math.max(1, b.maxHp);
    return r > 0.7 ? 0 : r > 0.4 ? 1 : 2;
  }
  brickAt(cell: Cell): Brick | null {
    const id = this.byCell.get(cellKey(cell));
    return id === undefined ? null : (this.bricks.get(id) ?? null);
  }
  hasBrick(cell: Cell): boolean { return this.byCell.has(cellKey(cell)); }
  blocked(cell: Cell): boolean { return this.blockedSet.has(cellKey(cell)); }
  count(): number { return this.bricks.size; }
  rubbleCount(): number { let n = 0; for (const b of this.bricks.values()) if (b.kind === 'rubble') n++; return n; }
  /** Sorted by id. Cached; callers must not mutate the returned array. */
  all(): Brick[] {
    if (!this.sortedCache) this.sortedCache = [...this.bricks.values()].sort((a, b) => a.id - b.id);
    return this.sortedCache;
  }
  get(id: number): Brick | null { return this.bricks.get(id) ?? null; }
  markRubble(id: number, x: number, y: number, angle: number, cells: Cell[] = []): void {
    const b = this.bricks.get(id); if (!b) return;
    b.kind = 'rubble'; b.cell = null; b.x = x; b.y = y; b.angle = angle; b.structure = null;
    b.blockedCells = cells;
    this.rebuildIndex(); this.rebuildBlocked(); this.invalidate();
  }
  snapshot(): Brick[] {
    return this.all().map(b => ({ ...b, cell: b.cell ? { ...b.cell } : null, blockedCells: b.blockedCells.map(c => ({ ...c })) }));
  }
  restore(snap: Brick[]): void {
    this.bricks.clear();
    for (const b of snap) this.bricks.set(b.id, { ...b, cell: b.cell ? { ...b.cell } : null, blockedCells: b.blockedCells.map(c => ({ ...c })) });
    if (snap.length) this.nextId = Math.max(...snap.map(b => b.id)) + 1;
    this.rebuildIndex(); this.rebuildBlocked(); this.invalidate();
  }
  clear(): void { this.bricks.clear(); this.byCell.clear(); this.blockedSet.clear(); this.invalidate(); }
}
