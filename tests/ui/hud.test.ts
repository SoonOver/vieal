import { hudText } from '../../src/ui/hud';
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
