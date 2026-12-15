import { Economy } from '../../src/systems/economy';

test('spend gagal tanpa mengubah saldo', () => {
  const e = new Economy(10); expect(e.spend(11)).toBe(false); expect(e.materials).toBe(10);
});
test('refund penuh', () => {
  const e = new Economy(10); e.spend(5); e.refund(5); expect(e.materials).toBe(10);
});
test('grantWave 12n', () => {
  const e = new Economy(60); expect(e.grantWave(1)).toBe(72); expect(e.grantWave(2)).toBe(96);
});
test('repair penuh tidak memotong', () => {
  const e = new Economy(20); expect(e.repair(500, 500)).toBe(500); expect(e.materials).toBe(20);
});
test('repair 470 -> 495 seharga 2; 490 -> 500 bukan 515', () => {
  const e = new Economy(20); expect(e.repair(470, 500)).toBe(495); expect(e.materials).toBe(18);
  expect(e.repair(490, 500)).toBe(500);
});
test('materials tidak pernah negatif', () => {
  const e = new Economy(3); e.materials = -5; expect(e.materials).toBe(0);
});
