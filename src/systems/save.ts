import { TECHS, type TechId } from './tech';
import type { Brick } from '../entities/brick';
import type { Cell } from '../core/grid';

export interface SaveSpike { cell: Cell; uses: number }

export interface SaveData {
  waveIndex: number;
  coreHp: number;
  materials: number;
  techs: TechId[];
  bricks: Brick[];
  spikes: SaveSpike[];
}

const VALID_TECHS = new Set<string>(TECHS.map(t => t.id));

export function serializeSave(data: SaveData): string {
  return JSON.stringify(data);
}

function isCell(v: unknown): v is Cell {
  if (!v || typeof v !== 'object') return false;
  const c = v as Cell;
  return Number.isFinite(c.col) && Number.isFinite(c.row);
}

function isBrick(v: unknown): v is Brick {
  if (!v || typeof v !== 'object') return false;
  const b = v as Brick;
  return Number.isFinite(b.id) && Number.isFinite(b.hp) &&
    (b.cell === null || isCell(b.cell)) &&
    (b.kind === 'brick' || b.kind === 'rubble');
}

/** Parse + validate a saved run. Returns null for anything malformed. */
export function parseSave(json: string): SaveData | null {
  let raw: unknown;
  try { raw = JSON.parse(json); } catch { return null; }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const d = raw as Partial<SaveData>;
  if (!Number.isFinite(d.waveIndex) || !Number.isFinite(d.coreHp) || !Number.isFinite(d.materials)) return null;
  if (!Array.isArray(d.bricks) || !d.bricks.every(isBrick)) return null;
  const techs = (Array.isArray(d.techs) ? d.techs : [])
    .filter((t): t is TechId => typeof t === 'string' && VALID_TECHS.has(t));
  const spikes: SaveSpike[] = [];
  if (Array.isArray(d.spikes)) {
    for (const s of d.spikes) {
      if (s && typeof s === 'object' && isCell((s as SaveSpike).cell) && Number.isFinite((s as SaveSpike).uses)) {
        spikes.push({ cell: { ...(s as SaveSpike).cell }, uses: Math.max(1, Math.floor((s as SaveSpike).uses)) });
      }
    }
  }
  return {
    waveIndex: Math.max(0, Math.floor(d.waveIndex!)),
    coreHp: Math.max(0, d.coreHp!),
    materials: Math.max(0, Math.floor(d.materials!)),
    techs,
    bricks: d.bricks as Brick[],
    spikes,
  };
}
