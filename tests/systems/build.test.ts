import { BrickStore } from '../../src/entities/brick';
import { hasSupport, checkPlacement, isTopOfColumn, supportedBrickIds } from '../../src/systems/build';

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

test('kantilever satu sisi ditolak (tidak melayang)', () => {
  const s = new BrickStore();
  s.place({ col: 10, row: 0 });
  s.place({ col: 10, row: 1 });
  // col 11 row 1 hanya menempel bata kiri; tidak ada bata di bawah/kanan -> menggantung
  expect(hasSupport(s, { col: 11, row: 1 })).toBe(false);
  expect(checkPlacement(s, { col: 11, row: 1 })).toBe('support');
});

test('bata kunci lengkung (kiri+kanan) diterima walau bawahnya kosong', () => {
  const s = new BrickStore();
  s.place({ col: 10, row: 0 });
  s.place({ col: 12, row: 0 });
  s.place({ col: 10, row: 1 });
  s.place({ col: 12, row: 1 });
  expect(hasSupport(s, { col: 11, row: 1 })).toBe(true);
  expect(checkPlacement(s, { col: 11, row: 1 })).toBe('ok');
});

test('supportedBrickIds: dinding lurus penuh semua tertopang', () => {
  const s = new BrickStore();
  for (let col = 10; col < 15; col++) for (let row = 0; row < 14; row++) s.place({ col, row });
  expect(supportedBrickIds(s).size).toBe(70);
});

test('supportedBrickIds: bata menggantung tidak tertopang', () => {
  const s = new BrickStore();
  s.place({ col: 10, row: 0 });
  s.place({ col: 10, row: 1 });
  s.place({ col: 11, row: 1 }); // via store langsung (bypass check) untuk uji graf
  s.place({ col: 12, row: 1 });
  const sup = supportedBrickIds(s);
  expect(sup.has(s.brickAt({ col: 10, row: 1 })!.id)).toBe(true);
  expect(sup.has(s.brickAt({ col: 11, row: 1 })!.id)).toBe(false);
  expect(sup.has(s.brickAt({ col: 12, row: 1 })!.id)).toBe(false);
});

test('supportedBrickIds: cabut alas menenggelamkan kolom, lengkung tetap berdiri', () => {
  const s = new BrickStore();
  s.place({ col: 10, row: 0 }); s.place({ col: 12, row: 0 });
  s.place({ col: 10, row: 1 }); s.place({ col: 11, row: 1 }); s.place({ col: 12, row: 1 });
  s.place({ col: 11, row: 2 });
  let sup = supportedBrickIds(s);
  expect(sup.size).toBe(6);
  // cabut bata dasar kolom 10
  const base = s.brickAt({ col: 10, row: 0 })!;
  s.damage(base.id, 9999);
  sup = supportedBrickIds(s);
  // (10,1) kehilangan alas & pasangan lengkung -> jatuh; (11,1) kini juga tanpa lengkung utuh
  expect(sup.has(s.brickAt({ col: 12, row: 0 })!.id)).toBe(true);
  expect(sup.has(s.brickAt({ col: 12, row: 1 })!.id)).toBe(true);
  expect(sup.has(s.brickAt({ col: 10, row: 1 })!.id)).toBe(false);
  expect(sup.has(s.brickAt({ col: 11, row: 1 })!.id)).toBe(false);
  expect(sup.has(s.brickAt({ col: 11, row: 2 })!.id)).toBe(false);
});

test('top of column untuk parapet', () => {
  const s = new BrickStore();
  const a = s.place({ col: 10, row: 0 })!;
  expect(isTopOfColumn(s, a.cell!)).toBe(true);
  const b = s.place({ col: 10, row: 1 })!;
  expect(isTopOfColumn(s, a.cell!)).toBe(false);
  expect(isTopOfColumn(s, b.cell!)).toBe(true);
});
