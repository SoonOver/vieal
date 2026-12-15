import { effects, canBuy, techState, TECHS } from '../../src/systems/tech';
import { newRun, research, endWave, startWave } from '../../src/core/run';

test('tier 2 terkunci di gelombang 1, tier 1 terbuka', () => {
  const empty = new Set<any>();
  expect(techState('masonry', empty, 0)).toBe('ready');
  expect(techState('oil', empty, 0)).toBe('locked');
  expect(techState('oil', empty, 1)).toBe('ready');
  expect(techState('ballista', empty, 1)).toBe('locked');
  expect(techState('ballista', empty, 2)).toBe('ready');
});

test('canBuy butuh bahan cukup dan belum dimiliki', () => {
  const empty = new Set<any>();
  expect(canBuy('masonry', empty, 0, 14)).toBe(false);
  expect(canBuy('masonry', empty, 0, 15)).toBe(true);
  expect(canBuy('masonry', new Set<any>(['masonry']), 0, 99)).toBe(false);
});

test('semua tech punya definisi UI', () => {
  expect(new Set(TECHS.map(t => t.id)).size).toBe(8);
  for (const t of TECHS) { expect(t.nameKey.length).toBeGreaterThan(0); expect(t.cost).toBeGreaterThan(0); }
});

test('effects awal adalah angka dasar', () => {
  const e = effects(new Set());
  expect(e.brickHp).toBe(100);
  expect(e.archerInterval).toBeCloseTo(1.1);
  expect(e.mounted).toEqual(['archer']);
  expect(e.spikes).toBe(false);
});

test('effects teknologi mengubah mekanik nyata', () => {
  const e = effects(new Set(['masonry', 'drill', 'heavy', 'mortar', 'quarry', 'oil', 'ballista', 'spikes'] as any));
  expect(e.brickHp).toBe(150);
  expect(e.archerDamage).toBe(15);
  expect(e.archerInterval).toBeCloseTo(0.85);
  expect(e.crushFactor).toBeCloseTo(0.16);
  expect(e.crushCap).toBe(120);
  expect(e.settlePx).toBe(8);
  expect(e.quarryBonus).toBe(6);
  expect(e.mounted).toEqual(['archer', 'oil', 'ballista']);
  expect(e.spikes).toBe(true);
});

test('research memotong bahan dan menolak saat kurang', () => {
  let s = newRun();
  s = research(s, 'masonry');
  expect(s.techs.has('masonry')).toBe(true);
  expect(s.economy.materials).toBe(45);
  const poor = { ...s, economy: s.economy };
  poor.economy.materials = 1;
  expect(research(poor, 'quarry').techs.has('quarry')).toBe(false);
});

test('tambang menambah reward gelombang', () => {
  let s = newRun();
  s.techs.add('quarry' as any);
  s = startWave(s, []);
  s = endWave(s);
  expect(s.economy.materials).toBe(60 + 12 + 6);
});
