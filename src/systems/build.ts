import { BRICK } from '../config';
import { inBounds, type Cell } from '../core/grid';
import type { BrickStore } from '../entities/brick';

export type PlaceCheck = 'ok' | 'out' | 'occupied' | 'support' | 'cap';

/**
 * Castle masonry rule: a new block must sit on the ground or touch a block
 * left, right or below it. Nothing hangs in the air before the wave starts.
 */
export function hasSupport(store: BrickStore, cell: Cell): boolean {
  if (cell.row === 0) return true;
  const neighbours: Cell[] = [
    { col: cell.col - 1, row: cell.row },
    { col: cell.col + 1, row: cell.row },
    { col: cell.col, row: cell.row - 1 },
  ];
  for (const n of neighbours) {
    if (n.col < 0 || n.row < 0) continue;
    const b = store.brickAt(n);
    if (b && b.kind === 'brick') return true;
  }
  return false;
}

export function checkPlacement(store: BrickStore, cell: Cell): PlaceCheck {
  if (!inBounds(cell)) return 'out';
  if (store.blocked(cell)) return 'occupied';
  if (store.count() >= BRICK.cap) return 'cap';
  if (!hasSupport(store, cell)) return 'support';
  return 'ok';
}

/** Count of bricks directly above a cell, used for the load warning tint. */
export function columnHeight(store: BrickStore, cell: Cell): number {
  let n = 0;
  for (let row = cell.row + 1; row < cell.row + 60; row++) {
    const b = store.brickAt({ col: cell.col, row });
    if (!b || b.kind !== 'brick') break;
    n++;
  }
  return n;
}

/** True when no brick sits directly on top of this cell: draw battlements. */
export function isTopOfColumn(store: BrickStore, cell: Cell): boolean {
  const above = store.brickAt({ col: cell.col, row: cell.row + 1 });
  return !above || above.kind !== 'brick';
}
