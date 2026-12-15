import { cellToWorld, worldToCell, inBounds, cellsInLine } from '../../src/core/grid';

test('cellToWorld slot 0,0', () => {
  expect(cellToWorld({ col: 0, row: 0 })).toEqual({ x: 128, y: 476 });
});
test('roundtrip', () => {
  for (const c of [{ col: 0, row: 0 }, { col: 39, row: 59 }, { col: 20, row: 30 }]) {
    const w = cellToWorld(c);
    expect(worldToCell(w.x, w.y)).toEqual(c);
  }
});
test('inBounds batas', () => {
  expect(inBounds({ col: 0, row: 0 })).toBe(false); // core keep-out (col<2)
  expect(inBounds({ col: 2, row: 0 })).toBe(true);
  expect(inBounds({ col: -1, row: 0 })).toBe(false);
  expect(inBounds({ col: 39, row: 0 })).toBe(true);
  expect(inBounds({ col: 40, row: 0 })).toBe(false);
  expect(inBounds({ col: 20, row: 60 })).toBe(false);
  expect(inBounds({ col: 20, row: 59 })).toBe(true);
});
test('cellsInLine horizontal & vertikal & diagonal', () => {
  expect(cellsInLine({ col: 2, row: 3 }, { col: 5, row: 3 })).toHaveLength(4);
  expect(cellsInLine({ col: 2, row: 3 }, { col: 2, row: 1 })).toEqual([
    { col: 2, row: 3 }, { col: 2, row: 2 }, { col: 2, row: 1 },
  ]);
  expect(cellsInLine({ col: 2, row: 3 }, { col: 4, row: 1 })).toHaveLength(5); // 2 horiz + 2 vert +1
});
