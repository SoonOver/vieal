import { CORE, ECONOMY, WAVES } from '../config';
import { Economy } from '../systems/economy';
import type { Brick } from '../entities/brick';

export type Phase = 'menu' | 'build' | 'wave' | 'result';
export type Outcome = 'win' | 'lose' | null;

export interface Snapshot {
  waveIndex: number;
  coreHp: number;
  materials: number;
  bricks: Brick[];
}

export interface RunState {
  phase: Phase;
  waveIndex: number;
  coreHp: number;
  economy: Economy;
  outcome: Outcome;
  snapshot: Snapshot | null;
}

export function newRun(): RunState {
  return {
    phase: 'build', waveIndex: 0, coreHp: CORE.hp,
    economy: new Economy(ECONOMY.start), outcome: null, snapshot: null,
  };
}

export function startWave(s: RunState, bricks: Brick[] = []): RunState {
  if (s.phase !== 'build') return s;
  return {
    ...s, phase: 'wave',
    snapshot: { waveIndex: s.waveIndex, coreHp: s.coreHp, materials: s.economy.materials, bricks },
  };
}

export function endWave(s: RunState): RunState {
  if (s.phase !== 'wave') return s;
  if (s.outcome === 'lose' || s.coreHp <= 0) return { ...s, phase: 'result', outcome: 'lose' };
  const nextIndex = s.waveIndex + 1;
  s.economy.grantWave(s.waveIndex + 1);
  if (nextIndex >= WAVES.length) return { ...s, phase: 'result', outcome: 'win', waveIndex: nextIndex };
  return { ...s, phase: 'build', waveIndex: nextIndex };
}

export function hitCore(s: RunState, amount: number): RunState {
  const hp = Math.max(0, s.coreHp - amount);
  if (hp <= 0) return { ...s, coreHp: 0, outcome: 'lose', phase: 'result' };
  return { ...s, coreHp: hp };
}

export function retryRun(s: RunState): RunState {
  const snap = s.snapshot;
  if (!snap) return newRun();
  const eco = new Economy(snap.materials);
  return {
    phase: 'build', waveIndex: snap.waveIndex, coreHp: snap.coreHp,
    economy: eco, outcome: null, snapshot: null,
  };
}
