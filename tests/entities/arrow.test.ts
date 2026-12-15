import { spawnPlayerArrow, stepArrow, archerTarget, arrowHitsBrick } from '../../src/entities/arrow';

test('panah manual 500px/s searah bidik', () => {
  const a = spawnPlayerArrow(100, 400, 200, 400);
  expect(a.vx).toBeCloseTo(500, 5);
  expect(a.vy).toBeCloseTo(0, 5);
});
test('pemanah tidak menembak di balik bata', () => {
  // archer origin (200,388); monster centre (308,388) horizontal line;
  // blocker brick centre (250,388) AABB y 384..392 truly intersects the line
  const id = archerTarget({ x: 200, y: 400 }, [{ id: 7, x: 300, y: 396 }], [{ x: 250, y: 388 }]);
  expect(id).toBeNull();
});
test('pemanah memilih terdekat dalam jangkauan', () => {
  expect(archerTarget({ x: 200, y: 400 }, [{ id: 7, x: 330, y: 392 }, { id: 8, x: 260, y: 392 }], [])).toBe(8);
});
test('di luar 180 diabaikan', () => {
  expect(archerTarget({ x: 200, y: 400 }, [{ id: 9, x: 420, y: 392 }], [])).toBeNull();
});
test('stepArrow menambah gravitasi', () => {
  const a = spawnPlayerArrow(0, 0, 100, 0);
  const vy0 = a.vy;
  stepArrow(a, 0.1);
  expect(a.vy).toBeGreaterThan(vy0);
  expect(a.x).toBeGreaterThan(40);
});
test('panah menabrak bata di titiknya', () => {
  const bricks = [{ x: 200, y: 400, angle: 0 }];
  expect(arrowHitsBrick({ x: 205, y: 402 }, bricks)).toBe(true);
  expect(arrowHitsBrick({ x: 220, y: 400 }, bricks)).toBe(false);
  expect(arrowHitsBrick({ x: 200, y: 380 }, bricks)).toBe(false);
});
test('panah menabrak bata miring sesuai rotasinya', () => {
  const bricks = [{ x: 200, y: 400, angle: Math.PI / 2 }];
  expect(arrowHitsBrick({ x: 200, y: 407 }, bricks)).toBe(true); // vertical extent 8
  expect(arrowHitsBrick({ x: 207, y: 400 }, bricks)).toBe(false); // horizontal extent only 4
});
