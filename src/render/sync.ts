import type { BodyState } from '../physics/world';

export interface RenderTarget { x: number; y: number; rotation: number }

export function syncPosition(prev: BodyState, next: BodyState, alpha: number): RenderTarget {
  if (next.asleep || prev.asleep) {
    return { x: next.x, y: next.y, rotation: next.angle };
  }
  const a = Math.max(0, Math.min(1, alpha));
  return {
    x: prev.x + (next.x - prev.x) * a,
    y: prev.y + (next.y - prev.y) * a,
    rotation: prev.angle + (next.angle - prev.angle) * a,
  };
}

export function lerp(a: number, b: number, t: number): number { return a + (b - a) * t; }
