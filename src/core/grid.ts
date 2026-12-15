import { GRID, WORLD } from '../config';

export type Cell = { readonly col: number; readonly row: number };
export interface Vec2 { x: number; y: number }

export function cellToWorld(c: Cell): Vec2 {
  return { x: GRID.minX + GRID.w / 2 + c.col * GRID.w, y: WORLD.floorY - GRID.h / 2 - c.row * GRID.h };
}
export function worldToCell(x: number, y: number): Cell {
  return {
    col: Math.round((x - GRID.minX - GRID.w / 2) / GRID.w),
    row: Math.round((WORLD.floorY - GRID.h / 2 - y) / GRID.h),
  };
}
export function inBounds(c: Cell): boolean {
  if (c.col < 0 || c.col >= GRID.cols || c.row < 0 || c.row >= GRID.rows) return false;
  if (c.col < GRID.coreKeepOutCols) return false;
  return cellToWorld(c).x <= GRID.maxX;
}
function steps(a: Cell, b: Cell): Cell[] {
  const out: Cell[] = [];
  const dc = Math.sign(b.col - a.col), dr = Math.sign(b.row - a.row);
  let cur: Cell = a;
  out.push(cur);
  while (cur.col !== b.col || cur.row !== b.row) {
    cur = { col: cur.col + (cur.col !== b.col ? dc : 0), row: cur.row + (cur.row !== b.row ? dr : 0) };
    out.push(cur);
  }
  return out;
}
export function cellsInLine(a: Cell, b: Cell): Cell[] {
  if (a.col !== b.col && a.row !== b.row) {
    const mid: Cell = { col: b.col, row: a.row };
    return [...steps(a, mid), ...steps(mid, b).slice(1)];
  }
  return steps(a, b);
}
export const cellKey = (c: Cell): string => `${c.col},${c.row}`;
