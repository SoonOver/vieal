import { WORLD } from '../config';
import { cellKey, cellsInLine, inBounds, type Cell } from './grid';
import type { Phase } from './run';

export type Mode = 'brick' | 'archer' | 'spikes' | 'oil' | 'ballista';

export type Command =
  | { type: 'place'; cells: Cell[] }
  | { type: 'remove'; cell: Cell }
  | { type: 'archer'; cell: Cell }
  | { type: 'structure'; mode: Mode; cell: Cell }
  | { type: 'toggleShop' }
  | { type: 'togglePause' }
  | { type: 'shoot'; x: number; y: number }
  | { type: 'repair' }
  | { type: 'startWave' }
  | { type: 'setMode'; mode: Mode }
  | { type: 'toggleMute' }
  | { type: 'toggleMotion' }
  | { type: 'nothing' };

export function commandFor(button: 0 | 2, cell: Cell, phase: Phase, mode: Mode, onCore = false): Command {
  if (button === 2) {
    if (phase !== 'build') return { type: 'nothing' };
    if (mode !== 'brick') return { type: 'nothing' };
    return { type: 'remove', cell };
  }
  // left button
  if (phase === 'wave') return { type: 'nothing' }; // shooting handled by caller with world coords
  if (phase !== 'build') return { type: 'nothing' };
  if (onCore) return { type: 'repair' };
  if (mode === 'archer') return { type: 'archer', cell };
  if (mode !== 'brick') return { type: 'structure', mode, cell };
  return { type: 'place', cells: [cell] };
}

export function commandForKey(key: string, phase: Phase): Command | null {
  switch (key) {
    case '1': return phase === 'build' ? { type: 'setMode', mode: 'brick' } : { type: 'nothing' };
    case '2': return phase === 'build' ? { type: 'setMode', mode: 'archer' } : { type: 'nothing' };
    case '3': return phase === 'build' ? { type: 'setMode', mode: 'spikes' } : { type: 'nothing' };
    case '4': return phase === 'build' ? { type: 'setMode', mode: 'oil' } : { type: 'nothing' };
    case '5': return phase === 'build' ? { type: 'setMode', mode: 'ballista' } : { type: 'nothing' };
    case 'b': case 'B': return phase === 'build' ? { type: 'toggleShop' } : { type: 'nothing' };
    case 'p': case 'P': return (phase === 'build' || phase === 'wave') ? { type: 'togglePause' } : { type: 'nothing' };
    case ' ': return phase === 'build' ? { type: 'startWave' } : { type: 'nothing' };
    case 'Escape': return phase === 'build' ? { type: 'setMode', mode: 'brick' } : { type: 'nothing' };
    case 'm': case 'M': return { type: 'toggleMute' };
    case 'r': case 'R': return { type: 'toggleMotion' };
    default: return null;
  }
}

export function planDrag(a: Cell, b: Cell, budget: number, blocked: (c: Cell) => boolean,
  isRubbleCell: (c: Cell) => boolean = () => false,
  hasBrick: (c: Cell) => boolean = () => false): Cell[] {
  const out: Cell[] = [];
  for (const c of cellsInLine(a, b)) {
    if (isRubbleCell(c)) break;
    if (hasBrick(c)) continue;
    if (!inBounds(c)) continue;
    if (blocked(c)) continue;
    if (out.length >= budget) break;
    out.push(c);
  }
  return out;
}

export function screenToWorld(clientX: number, clientY: number, rect: DOMRect, canvasW: number, canvasH: number): { x: number; y: number } {
  const s = Math.min(rect.width / canvasW, rect.height / canvasH);
  const ox = (rect.width - canvasW * s) / 2;
  const oy = (rect.height - canvasH * s) / 2;
  const sx = clientX - rect.left - ox;
  const sy = clientY - rect.top - oy;
  return { x: sx / s / WORLD.scale, y: sy / s / WORLD.scale };
}

export { cellKey };
