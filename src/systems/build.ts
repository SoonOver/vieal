import { BRICK } from '../config';
import { inBounds, type Cell } from '../core/grid';
import type { Brick, BrickStore } from '../entities/brick';

export type PlaceCheck = 'ok' | 'out' | 'occupied' | 'support' | 'cap';

function brickBelow(store: BrickStore, col: number, row: number): Brick | null {
  return store.brickAt({ col, row: row - 1 });
}
function brickSide(store: BrickStore, col: number, row: number): boolean {
  const l = store.brickAt({ col: col - 1, row });
  const r = store.brickAt({ col: col + 1, row });
  return !!l && l.kind === 'brick' && !!r && r.kind === 'brick';
}

/**
 * Castle masonry rule: a new block must rest on the ground, on a block
 * directly below it, or as the keystone of an arch between two blocks.
 * A block touching only one neighbour cantilevers into the air and is
 * rejected — it would fall the moment the wave starts.
 */
export function hasSupport(store: BrickStore, cell: Cell): boolean {
  if (cell.row === 0) return true;
  const below = brickBelow(store, cell.col, cell.row);
  if (below && below.kind === 'brick') return true;
  return brickSide(store, cell.col, cell.row);
}

export function checkPlacement(store: BrickStore, cell: Cell): PlaceCheck {
  if (!inBounds(cell)) return 'out';
  if (store.blocked(cell)) return 'occupied';
  if (store.count() >= BRICK.cap) return 'cap';
  if (!hasSupport(store, cell)) return 'support';
  return 'ok';
}

/**
 * Structural support graph over the standing wall. A brick is supported if
 * it touches the ground (row 0), rests on a supported brick below, or is
 * the keystone between two supported bricks at the same row. Everything
 * else is unsupported and must be free to fall physically.
 *
 * Supported bricks stay fixed (mortared in place) during a wave; when a
 * brick is destroyed the graph is recomputed and newly unsupported bricks
 * are released to physics, so a properly built wall never creeps or
 * self-collapses, but undermining a column brings the span down on the
 * monsters below it.
 */
export function supportedBrickIds(store: BrickStore): Set<number> {
  const result = new Set<number>();
  const memo = new Map<number, boolean>();
  const visiting = new Set<number>();

  const supported = (b: Brick): boolean => {
    if (b.kind !== 'brick' || !b.cell) return false;
    const cached = memo.get(b.id);
    if (cached !== undefined) return cached;
    if (visiting.has(b.id)) return false; // arch cycle with no ground anchor
    visiting.add(b.id);
    const { col, row } = b.cell;
    let ok = row === 0;
    if (!ok) {
      const below = store.brickAt({ col, row: row - 1 });
      ok = !!below && below.kind === 'brick' && supported(below);
    }
    if (!ok) {
      const l = store.brickAt({ col: col - 1, row });
      const r = store.brickAt({ col: col + 1, row });
      ok = !!l && !!r && l.kind === 'brick' && r.kind === 'brick' && supported(l) && supported(r);
    }
    visiting.delete(b.id);
    memo.set(b.id, ok);
    if (ok) result.add(b.id);
    return ok;
  };

  for (const b of store.all()) supported(b);
  return result;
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
