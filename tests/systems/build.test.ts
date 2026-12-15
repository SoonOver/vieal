import { BrickStore } from '../../src/entities/brick';
import { hasSupport, checkPlacement, isTopOfColumn } from '../../src/systems/build';

test('bata di tanah selalu punya penopang', () => {
  const s = new BrickStore();
  expect(hasSupport(s, { col: 10, row: 0 })).toBe(true);
  expect(checkPlacement(s, { col: 10, row: 0 })).toBe('ok');
});

test('bata melayang ditolak', () => {
  const s = new BrickStore();
  expect(hasSupport(s, { col: 10, row: 3 })).toBe(false);
  expect(checkPlacement(s, { col: 10, row: 3 })).toBe('support');
});

test('bata bersebelahan dan di atas bata lain diterima', () => {
  const s = new BrickStore();
  s.place({ col: 10, row: 0 });
  expect(checkPlacement(s, { col: 11, row: 0 })).toBe('ok'); // ground + neighbour
  expect(checkPlacement(s, { col: 10, row: 1 })).toBe('ok'); // above
  s.place({ col: 11, row: 0 });
  expect(checkPlacement(s, { col: 11, row: 1 })).toBe('ok'); // above its own column
});

test('slot terisi dan luar zona ditolak dengan alasan berbeda', () => {
  const s = new BrickStore();
  s.place({ col: 10, row: 0 });
  expect(checkPlacement(s, { col: 10, row: 0 })).toBe('occupied');
  expect(checkPlacement(s, { col: 99, row: 0 })).toBe('out');
});

test('top of column untuk parapet', () => {
  const s = new BrickStore();
  const a = s.place({ col: 10, row: 0 })!;
  expect(isTopOfColumn(s, a.cell!)).toBe(true);
  const b = s.place({ col: 10, row: 1 })!;
  expect(isTopOfColumn(s, a.cell!)).toBe(false);
  expect(isTopOfColumn(s, b.cell!)).toBe(true);
});
