import { crushDamage, DebrisPool, classifySettle } from '../../src/systems/crush';

test('crush 1kg @632px/s (jatuh 200px @g1000) = 63 membunuh goblin', () => {
  expect(crushDamage(1, 632)).toBeCloseTo(63.2, 5);
});
test('di bawah ambang 0', () => { expect(crushDamage(1, 119)).toBe(0); });
test('jatuh 40px (283px/s) tidak membunuh goblin', () => { expect(crushDamage(1, 283)).toBeLessThan(60); });
test('cap 80', () => { expect(crushDamage(1, 1400)).toBe(80); });
test('pool pecahan batas 120', () => {
  const p = new DebrisPool(120);
  for (let i = 0; i < 200; i++) p.spawn(0, 0, 4);
  expect(p.active).toBe(120);
});
test('settle dalam toleransi -> brick, di luar -> rubble, jauh -> gone', () => {
  expect(classifySettle(128.5, 476.2, 0.02, { col: 0, row: 0 }).kind).toBe('brick');
  expect(classifySettle(133, 470, 0.17, { col: 0, row: 0 }).kind).toBe('rubble');
  expect(classifySettle(50, 470, 0.5, { col: 0, row: 0 }).kind).toBe('gone');
});
