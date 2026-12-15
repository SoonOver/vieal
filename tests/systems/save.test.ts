import { serializeSave, parseSave, type SaveData } from '../../src/systems/save';
import { BrickStore } from '../../src/entities/brick';

function sampleSave(): SaveData {
  const s = new BrickStore();
  s.place({ col: 10, row: 0 });
  s.place({ col: 10, row: 1 });
  return {
    waveIndex: 2, coreHp: 430, materials: 37,
    techs: ['masonry', 'oil'],
    bricks: s.snapshot(),
    spikes: [{ cell: { col: 20, row: 0 }, uses: 2 }],
  };
}

test('save roundtrip mempertahankan run', () => {
  const data = sampleSave();
  const back = parseSave(serializeSave(data));
  expect(back).not.toBeNull();
  expect(back!.waveIndex).toBe(2);
  expect(back!.coreHp).toBe(430);
  expect(back!.materials).toBe(37);
  expect(back!.techs).toEqual(['masonry', 'oil']);
  expect(back!.bricks).toHaveLength(2);
  expect(back!.bricks[0].cell).toEqual({ col: 10, row: 0 });
  expect(back!.spikes).toEqual([{ cell: { col: 20, row: 0 }, uses: 2 }]);
});

test('parse menolak JSON rusak dan bentuk salah', () => {
  expect(parseSave('bukan-json')).toBeNull();
  expect(parseSave('{"waveIndex":"x"}')).toBeNull();
  expect(parseSave('[]')).toBeNull();
  expect(parseSave('null')).toBeNull();
});

test('parse membuang tech tak dikenal', () => {
  const data = sampleSave();
  const raw = JSON.parse(serializeSave(data));
  raw.techs = ['masonry', 'tidak-ada', 42];
  const back = parseSave(JSON.stringify(raw));
  expect(back!.techs).toEqual(['masonry']);
});
