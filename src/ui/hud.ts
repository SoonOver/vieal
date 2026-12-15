import { BRICK, WAVES } from '../config';
import type { RunState } from '../core/run';
import { t, type Lang } from '../i18n';

export function hudText(s: RunState, brickCount: number): { materials: string; bricks: string; core: string; wave: string } {
  const waveDisplay = Math.min(s.waveIndex + 1, WAVES.length);
  return {
    materials: String(s.economy.materials),
    bricks: `${brickCount}/${BRICK.cap}`,
    core: String(Math.max(0, Math.round(s.coreHp))),
    wave: `${waveDisplay}/${WAVES.length}`,
  };
}

export interface ShareResult { win: boolean; waveIndex: number; bricks: number; kills: number; tech: number }

/** One-line copyable result (PRD P3): wave reached, bricks left, kills, techs owned. */
export function shareText(r: ShareResult, lang: Lang = 'id'): string {
  const wave = r.win ? WAVES.length : Math.min(r.waveIndex + 1, WAVES.length);
  const tpl = t(r.win ? 'share_template_win' : 'share_template_lose', lang);
  return tpl
    .replace('{wave}', String(wave))
    .replace('{bricks}', String(r.bricks))
    .replace('{kills}', String(r.kills))
    .replace('{tech}', String(r.tech));
}
