import { MAX_FRAME_DT, MAX_STEPS, TICK } from '../config';

export interface LoopHooks {
  fixedUpdate(tick: number): void;
  render(alpha: number, dt: number): void;
  onVisibility?(hidden: boolean): void;
}

export class Loop {
  private raf = 0;
  private last = 0;
  private acc = 0;
  private tickCount = 0;
  private running = false;
  constructor(private hooks: LoopHooks, private now: () => number = () => performance.now()) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = this.now();
    const frame = (t: number) => {
      if (!this.running) return;
      const raw = (t - this.last) / 1000;
      this.last = t;
      const dt = Math.min(Math.max(raw, 0), MAX_FRAME_DT);
      this.acc += dt;
      let steps = 0;
      while (this.acc >= TICK && steps < MAX_STEPS) {
        this.hooks.fixedUpdate(this.tickCount++);
        this.acc -= TICK;
        steps++;
      }
      if (steps === MAX_STEPS) this.acc = 0;
      this.hooks.render(this.acc / TICK, dt);
      this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
    document.addEventListener('visibilitychange', this.onVis);
  }
  private onVis = (): void => { this.hooks.onVisibility?.(document.hidden); };
  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    document.removeEventListener('visibilitychange', this.onVis);
  }
  get ticks(): number { return this.tickCount; }
}
