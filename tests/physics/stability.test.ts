import { PhysicsWorld } from '../../src/physics/world';

test('200 bata beku 10 detik drift < 1px', async () => {
  const w = await PhysicsWorld.create();
  for (let col = 0; col < 20; col++) for (let row = 0; row < 10; row++)
    w.addBrick(col * 10 + row, 200 + col * 16, 476 - row * 8, true);
  const before = w.states();
  for (let i = 0; i < 600; i++) w.step(1 / 60);
  for (const [id, s] of w.states()) {
    expect(Math.abs(s.x - before.get(id)!.x)).toBeLessThan(1);
    expect(Math.abs(s.y - before.get(id)!.y)).toBeLessThan(1);
  }
  w.destroy();
}, 30000);

test('dynamic: hapus bata dasar menjatuhkan yang di atas', async () => {
  const w = await PhysicsWorld.create();
  for (let row = 0; row < 6; row++) w.addBrick(row, 200, 476 - row * 8, false);
  // let them settle
  for (let i = 0; i < 60; i++) w.step(1 / 60);
  const y0 = w.states().get(5)!.y;
  w.remove(0); w.remove(1); w.remove(2);
  for (let i = 0; i < 120; i++) w.step(1 / 60);
  expect(w.states().get(5)!.y).toBeGreaterThan(y0 + 10);
  w.destroy();
}, 30000);

test('dinding 5x8 dynamic tetap diam (drift < 2px) dan tidur', async () => {
  const w = await PhysicsWorld.create();
  const start = new Map<number, { x: number; y: number }>();
  for (let col = 0; col < 5; col++) for (let row = 0; row < 8; row++) {
    const id = col * 8 + row;
    w.addBrick(id, 200 + col * 16, 476 - row * 8, false);
    start.set(id, { x: 200 + col * 16, y: 476 - row * 8 });
  }
  for (let i = 0; i < 600; i++) w.step(1 / 60);
  for (const [id, s] of w.states()) {
    const st = start.get(id)!;
    expect(Math.hypot(s.x - st.x, s.y - st.y)).toBeLessThan(2);
  }
  w.destroy();
}, 30000);

test('step akumulator maks 5', async () => {
  const w = await PhysicsWorld.create();
  expect(w.step(0.5)).toBe(5);
  w.destroy();
}, 30000);

test('unfreezeOnly melepas hanya body terpilih; yang lain tetap diam', async () => {
  const w = await PhysicsWorld.create();
  // mortared column of 14 (would creep/collapse if fully dynamic)
  for (let row = 0; row < 14; row++) w.addBrick(row, 200, 476 - row * 8, true);
  w.addBrick(99, 400, 476 - 3 * 8, true); // floating body, released below
  const y99 = w.states().get(99)!.y;
  expect(w.isFixed(3)).toBe(true);
  w.unfreezeOnly([99]);
  expect(w.isFixed(3)).toBe(true);
  expect(w.isFixed(99)).toBe(false);
  for (let i = 0; i < 300; i++) w.step(1 / 60);
  for (let row = 0; row < 14; row++) {
    const s = w.states().get(row)!;
    expect(Math.hypot(s.x - 200, s.y - (476 - row * 8))).toBeLessThan(0.5);
  }
  expect(w.states().get(99)!.y).toBeGreaterThan(y99 + 10); // released body fell
  w.destroy();
}, 30000);
