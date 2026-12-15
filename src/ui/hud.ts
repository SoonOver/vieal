import { BRICK, WAVES } from '../config';
import type { RunState } from '../core/run';

export function hudText(s: RunState, brickCount: number): { materials: string; bricks: string; core: string; wave: string } {
  const waveDisplay = Math.min(s.waveIndex + 1, WAVES.length);
  return {
    materials: String(s.economy.materials),
    bricks: `${brickCount}/${BRICK.cap}`,
    core: String(Math.max(0, Math.round(s.coreHp))),
    wave: `${waveDisplay}/${WAVES.length}`,
  };
}
