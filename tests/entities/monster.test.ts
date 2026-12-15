import { BrickStore } from '../../src/entities/brick';
import { makeMonster, spawnSchedule, stepMonster } from '../../src/entities/monster';
import { WORLD } from '../../src/config';

test('spawnWave gelombang 3 sesuai tabel', () => {
  const sched = spawnSchedule(2);
  expect(sched.filter(x => x.kind === 'goblin')).toHaveLength(8);
  expect(sched.filter(x => x.kind === 'ram')).toHaveLength(1);
  expect(sched.filter(x => x.kind === 'climber')).toHaveLength(2);
});
test('goblin berhenti di bata dan memukul', () => {
  const s = new BrickStore(); const b = s.place({ col: 14, row: 0 })!; // x centre 352, left edge 344
  const m = makeMonster('goblin', 346); // probe 334..346 overlaps brick left edge 344
  m.attackTimer = 0.8;
  m.y = WORLD.floorY;
  const ev = stepMonster(m, 0.1, s);
  expect(ev.some(e => e.type === 'hitBrick' && e.brickId === b.id && e.damage === 34)).toBe(true);
});
test('tanpa bata monster memukul inti', () => {
  const s = new BrickStore();
  const m = makeMonster('goblin', 100);
  m.attackTimer = 1;
  const ev = stepMonster(m, 0.1, s, 80);
  expect(ev).toContainEqual({ type: 'hitCore', monsterId: m.id, damage: 50 });
});
test('monster berjalan ke kiri tanpa rintangan', () => {
  const s = new BrickStore();
  const m = makeMonster('goblin', 500);
  const x0 = m.x;
  stepMonster(m, 0.5, s, 80);
  expect(m.x).toBeLessThan(x0);
});
test('monster membidik bata dari posisi fisiknya, bukan sel grid', () => {
  const s = new BrickStore();
  const b = s.place({ col: 14, row: 0 })!; // cell centre x=352
  // bata sudah jatuh jauh ke kanan secara fisik; sel grid masih di 352
  b.x = 700; b.y = WORLD.floorY - 4; b.angle = 0;
  const m = makeMonster('goblin', 346);
  m.attackTimer = 0.8;
  const ev = stepMonster(m, 0.1, s);
  expect(ev.some(e => e.type === 'hitBrick')).toBe(false);
  expect(m.x).toBeLessThan(346); // berjalan melewati sel kosong itu
});
test('pemanjat mencapai puncak dinding tinggi lalu turun di belakangnya', () => {
  const s = new BrickStore();
  for (let row = 0; row < 30; row++) s.place({ col: 14, row })!;
  const face = 344; // left edge col 14
  const m = makeMonster('climber', 346);
  let transitionY: number | null = null;
  let wasClimbing = false;
  for (let i = 0; i < 900; i++) {
    stepMonster(m, 1 / 60, s, 80);
    if (m.climbing && !wasClimbing) wasClimbing = true;
    if (wasClimbing && !m.climbing && transitionY === null) transitionY = m.y;
  }
  expect(transitionY).not.toBeNull();
  expect(transitionY!).toBeLessThan(WORLD.floorY - 180); // berhenti di puncak, bukan teleport ke tanah
  expect(m.y).toBe(WORLD.floorY);
  expect(m.x).toBeLessThan(face); // berakhir di belakang dinding
});
