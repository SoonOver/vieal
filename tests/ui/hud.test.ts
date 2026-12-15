import { hudText, shareText } from '../../src/ui/hud';
import { newRun, startWave, hitCore } from '../../src/core/run';
import { STRINGS, t } from '../../src/i18n';

test('hud menampilkan cap & gelombang', () => {
  const s = newRun();
  expect(hudText(s, 218)).toEqual({ materials: '60', bricks: '218/350', core: '500', wave: '1/5' });
});
test('hud mengikuti damage inti', () => {
  let s = newRun(); s = startWave(s, []); s = hitCore(s, 100);
  expect(hudText(s, 0).core).toBe('400');
});
test('i18n paritas kunci id/en', () => {
  expect(Object.keys(STRINGS.id).sort()).toEqual(Object.keys(STRINGS.en).sort());
});
test('i18n kunci hilang', () => {
  // @ts-expect-error deliberate bad key
  expect(t('nonexistent', 'id')).toBe('???nonexistent???');
});
test('shareText format PRD untuk kemenangan', () => {
  expect(shareText({ win: true, waveIndex: 5, bricks: 63, kills: 12, tech: 3 }, 'id'))
    .toBe('Vieal — menang, 5 gelombang, 63 bata tersisa, 12 monster mati, 3 teknologi');
});
test('shareText kalah menunjukkan gelombang yang dicapai', () => {
  expect(shareText({ win: false, waveIndex: 2, bricks: 10, kills: 4, tech: 1 }, 'id'))
    .toBe('Vieal — kalah, mencapai gelombang 3, 10 bata tersisa, 4 monster mati, 1 teknologi');
});
test('shareText bahasa inggris', () => {
  expect(shareText({ win: true, waveIndex: 5, bricks: 63, kills: 12, tech: 3 }, 'en'))
    .toBe('Vieal — victory, 5 waves, 63 bricks left, 12 monsters killed, 3 technologies');
});
