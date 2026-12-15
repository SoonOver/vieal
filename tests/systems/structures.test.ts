import { BrickStore } from '../../src/entities/brick';
import { canMount, canPlaceSpike, makeSpike, stepSpikes, oilTarget, oilSplash, ballistaTarget, type Spike } from '../../src/systems/structures';

const monster = (id: number, x: number, y = 480, kind = 'goblin') => ({ id, x, y, hp: 100, kind, dead: false });

test('canMount hanya bata kosong tanpa struktur', () => {
  const s = new BrickStore();
  const b = s.place({ col: 5, row: 0 })!;
  expect(canMount(s, { col: 5, row: 0 })).toBe(true);
  b.structure = 'archer';
  expect(canMount(s, { col: 5, row: 0 })).toBe(false);
  expect(canMount(s, { col: 6, row: 0 })).toBe(false);
});

test('spike hanya di tanah kosong row 0', () => {
  const s = new BrickStore();
  expect(canPlaceSpike(s, { col: 5, row: 0 }, [])).toBe(true);
  expect(canPlaceSpike(s, { col: 5, row: 1 }, [])).toBe(false);
  s.place({ col: 6, row: 0 });
  expect(canPlaceSpike(s, { col: 6, row: 0 }, [])).toBe(false);
  const sp = makeSpike(1, { col: 5, row: 0 });
  expect(canPlaceSpike(s, { col: 5, row: 0 }, [sp])).toBe(false);
});

test('spike melukai monster di atasnya dan terkonsumsi 3x', () => {
  const sp = makeSpike(1, { col: 10, row: 0 });
  const m = monster(9, sp.x - 8);
  let hits = stepSpikes([sp], [m], 0);
  expect(hits).toHaveLength(1);
  expect(hits[0].damage).toBe(25);
  // cooldown blocks immediate second hit
  expect(stepSpikes([sp], [m], 0)).toHaveLength(0);
  stepSpikes([sp], [m], 1);
  stepSpikes([sp], [m], 1);
  expect(sp.uses).toBe(0);
});

test('monster terbang tidak kena spike', () => {
  const sp = makeSpike(1, { col: 10, row: 0 });
  const m = monster(9, sp.x - 8, 400);
  expect(stepSpikes([sp], [m], 0)).toHaveLength(0);
});

test('oilTarget memilih monster paling kiri di bawah kuali', () => {
  const list = [monster(1, 500), monster(2, 430), monster(3, 700)];
  expect(oilTarget(460, 380, list)?.id).toBe(2);
  expect(oilTarget(460, 380, [monster(3, 700)])).toBeNull();
});

test('oilSplash mengenai semua dalam radius', () => {
  const hits = oilSplash(460, 472, [monster(1, 452), monster(2, 500), monster(3, 700)]);
  expect(hits.map(h => h.monsterId)).toContain(1);
  expect(hits[0].damage).toBe(40);
});

test('ballistaTarget memilih yang paling dekat ke kastil dalam jangkauan', () => {
  const list = [monster(1, 600), monster(2, 450), monster(3, 900)];
  expect(ballistaTarget(300, 400, list)?.id).toBe(2);
  expect(ballistaTarget(300, 400, [monster(3, 900)])).toBeNull();
});
