import { BrickStore } from '../../src/entities/brick';

test('place menolak terisi & luar zona', () => {
  const s = new BrickStore();
  expect(s.place({ col: 5, row: 0 })).not.toBeNull();
  expect(s.place({ col: 5, row: 0 })).toBeNull();
  expect(s.place({ col: 0, row: 0 })).toBeNull(); // core keep-out
  expect(s.place({ col: -1, row: 0 })).toBeNull();
});
test('cap 350', () => {
  const s = new BrickStore();
  let placed = 0;
  outer: for (let col = 2; col < 42; col++) for (let row = 0; row < 60; row++) {
    if (s.place({ col, row })) placed++; else if (s.count() >= 350) break outer;
  }
  expect(s.count()).toBe(350);
  expect(placed).toBe(350);
  expect(s.place({ col: 39, row: 59 })).toBeNull();
});
test('damage 34 tiga kali menghancurkan', () => {
  const s = new BrickStore(); const b = s.place({ col: 5, row: 0 })!;
  expect(s.damage(b.id, 34)).toBe('alive');
  expect(s.damage(b.id, 34)).toBe('alive');
  expect(s.damage(b.id, 34)).toBe('destroyed');
  expect(s.damage(b.id, 34)).toBe('missing');
  expect(s.count()).toBe(0);
});
test('puing memblokir slot', () => {
  const s = new BrickStore(); const b = s.place({ col: 5, row: 0 })!;
  s.markRubble(b.id, 130, 470, 0.17, [{ col: 5, row: 0 }]);
  expect(s.blocked({ col: 5, row: 0 })).toBe(true);
  expect(s.brickAt({ col: 5, row: 0 })).toBeNull();
  expect(s.place({ col: 5, row: 0 })).toBeNull();
});
test('snapshot/restore', () => {
  const s = new BrickStore(); const b = s.place({ col: 3, row: 2 })!;
  s.damage(b.id, 34); const snap = s.snapshot();
  s.damage(b.id, 200); s.restore(snap);
  expect(s.all()[0].hp).toBe(66);
});
