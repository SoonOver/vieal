import { spawnPlayerArrow, stepArrow, archerTarget } from '../../src/entities/arrow';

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
