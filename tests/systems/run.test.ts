import { newRun, startWave, endWave, hitCore } from '../../src/core/run';

test('newRun', () => {
  const s = newRun();
  expect([s.phase, s.waveIndex, s.coreHp, s.outcome, s.economy.materials]).toEqual(['build', 0, 500, null, 60]);
});
test('kalah', () => {
  let s = newRun(); s = startWave(s, []); s = hitCore(s, 500);
  expect(s.outcome).toBe('lose'); expect(s.phase).toBe('result');
});
test('menang setelah 5 gelombang', () => {
  let s = newRun();
  for (let i = 0; i < 5; i++) { s = startWave(s, []); s = endWave(s); }
  expect(s.outcome).toBe('win'); expect(s.phase).toBe('result');
});
test('antara gelombang: +bahan, kembali build', () => {
  let s = newRun(); const before = s.economy.materials;
  s = startWave(s, []); s = endWave(s);
  expect(s.phase).toBe('build'); expect(s.waveIndex).toBe(1);
  expect(s.economy.materials).toBe(before + 12);
});
test('HP inti tidak di bawah 0', () => {
  let s = newRun(); s = startWave(s, []); s = hitCore(s, 700);
  expect(s.coreHp).toBe(0);
});
