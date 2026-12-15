import { commandFor, commandForKey, planDrag, screenToWorld } from '../../src/core/input';

test('klik kanan saat wave -> nothing', () => {
  expect(commandFor(2, { col: 1, row: 1 }, 'wave', 'brick').type).toBe('nothing');
});
test('klik kanan mode pemanah -> nothing', () => {
  expect(commandFor(2, { col: 1, row: 1 }, 'build', 'archer').type).toBe('nothing');
});
test('planDrag berhenti di puing', () => {
  const cells = planDrag({ col: 2, row: 1 }, { col: 6, row: 1 }, 99,
    () => false, (c) => c.col === 4, () => false);
  expect(cells.map(c => c.col)).toEqual([2, 3]);
});
test('planDrag melewati bata yang sudah ada', () => {
  const cells = planDrag({ col: 2, row: 1 }, { col: 5, row: 1 }, 99,
    () => false, () => false, (c) => c.col === 3);
  expect(cells.map(c => c.col)).toEqual([2, 4, 5]);
});
test('planDrag anggaran', () => {
  expect(planDrag({ col: 2, row: 1 }, { col: 9, row: 1 }, 3, () => false)).toHaveLength(3);
});
test('screenToWorld letterbox 1920x1440 -> tengah dunia', () => {
  const rect = { width: 1920, height: 1440, left: 0, top: 0 } as DOMRect;
  // buffer 1920x1080 letterboxed in 1920x1440: offsetY=180, centre maps to world (480,270)
  expect(screenToWorld(960, 720, rect, 1920, 1080)).toEqual({ x: 480, y: 270 });
});
test('screenToWorld letterbox horizontal', () => {
  const rect = { width: 2400, height: 1080, left: 0, top: 0 } as DOMRect;
  // scale=min(2400/1920,1)=1, offsetX=240 -> x=240 maps to world 0
  expect(screenToWorld(240, 540, rect, 1920, 1080)).toEqual({ x: 0, y: 270 });
});
test('tombol P adalah jeda', () => {
  expect(commandForKey('p', 'wave')?.type).toBe('togglePause');
  expect(commandForKey('P', 'build')?.type).toBe('togglePause');
});
test('tombol 3/4/5 memilih mode struktur', () => {
  expect(commandForKey('3', 'build')).toEqual({ type: 'setMode', mode: 'spikes' });
  expect(commandForKey('4', 'build')).toEqual({ type: 'setMode', mode: 'oil' });
  expect(commandForKey('5', 'build')).toEqual({ type: 'setMode', mode: 'ballista' });
});
