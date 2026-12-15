import { Shake, FloatingNumbers } from '../../src/render/juice';
import { syncPosition } from '../../src/render/sync';

test('shake meluruh ke nol', () => {
  const s = new Shake(8); s.trigger(8, 0.12);
  for (let i = 0; i < 30; i++) s.offset(0.01);
  expect(s.offset(0.01)).toEqual({ x: 0, y: 0 });
});
test('shake deterministik', () => {
  const a = new Shake(8), b = new Shake(8);
  a.trigger(8, 0.12); b.trigger(8, 0.12);
  for (let i = 0; i < 5; i++) expect(a.offset(0.01)).toEqual(b.offset(0.01));
});
test('angka melayang maks 40', () => {
  const f = new FloatingNumbers(40);
  for (let i = 0; i < 100; i++) f.spawn(0, 0, 12);
  expect(f.active).toBe(40);
});
test('sync interpolasi linear', () => {
  const p = { id: 1, x: 100, y: 200, angle: 0, asleep: false, vx: 0, vy: 0 };
  const n = { id: 1, x: 110, y: 220, angle: 0.2, asleep: false, vx: 0, vy: 0 };
  expect(syncPosition(p, n, 0.5)).toEqual({ x: 105, y: 210, rotation: 0.1 });
});
test('anggaran config konsisten', async () => {
  const { BRICK, DEBRIS } = await import('../../src/config');
  expect(BRICK.cap).toBe(350);
  expect(DEBRIS.pool).toBe(120);
  const total = 60 + 12 * (1 + 2 + 3 + 4);
  expect(total).toBe(180);
});
