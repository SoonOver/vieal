import { BRICK, CRUSH, GRID, SETTLE, WORLD } from '../config';
import { cellToWorld, type Cell } from '../core/grid';

export function crushDamage(massKg: number, speed: number, factor: number = CRUSH.factor, cap: number = CRUSH.cap): number {
  if (speed < CRUSH.minSpeed) return 0;
  return Math.min(cap, massKg * speed * factor);
}

export class DebrisPool {
  private items: Array<{ x: number; y: number; age: number }> = [];
  constructor(private readonly max: number) {}
  spawn(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      this.items.push({ x, y, age: 0 });
      if (this.items.length > this.max) this.items.shift();
    }
  }
  update(dt: number): void {
    for (const it of this.items) it.age += dt;
    this.items = this.items.filter(it => it.age < 2);
  }
  get active(): number { return this.items.length; }
  list(): ReadonlyArray<{ x: number; y: number; age: number }> { return this.items; }
  clear(): void { this.items = []; }
}

export function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export type SettleResult = { kind: 'brick'; cell: Cell } | { kind: 'rubble' } | { kind: 'gone' };

export function classifySettle(x: number, y: number, angle: number, cell: Cell,
  limits: { px: number; deg: number } = { px: SETTLE.maxOffsetPx, deg: SETTLE.maxAngleDeg }): SettleResult {
  const c = cellToWorld(cell);
  const dx = Math.abs(x - c.x), dy = Math.abs(y - c.y);
  const angDeg = Math.abs(wrapAngle(angle)) * 180 / Math.PI;
  if (dx <= limits.px && dy <= limits.px && angDeg <= limits.deg) {
    return { kind: 'brick', cell: { col: cell.col, row: cell.row } };
  }
  // rubble only if still inside build zone / above floor
  if (x < GRID.minX - 8 || x > GRID.maxX + 8 || y > WORLD.floorY + 4) return { kind: 'gone' };
  return { kind: 'rubble' };
}

/** Cells whose centres lie inside the rubble AABB expanded by 2px. */
export function rubbleCells(x: number, y: number, angle: number): Cell[] {
  const hw = (GRID.w / 2) * Math.abs(Math.cos(angle)) + (GRID.h / 2) * Math.abs(Math.sin(angle));
  const hh = (GRID.w / 2) * Math.abs(Math.sin(angle)) + (GRID.h / 2) * Math.abs(Math.cos(angle));
  const out: Cell[] = [];
  for (let col = 0; col < GRID.cols; col++) {
    for (let row = 0; row < GRID.rows; row++) {
      const c = cellToWorld({ col, row });
      if (Math.abs(c.x - x) <= hw + 2 && Math.abs(c.y - y) <= hh + 2) out.push({ col, row });
    }
  }
  return out;
}

export { BRICK, WORLD };
