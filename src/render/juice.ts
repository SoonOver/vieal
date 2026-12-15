export class Shake {
  private amount = 0;
  private left = 0;
  private duration = 0.12;
  private t = 0;
  constructor(private readonly maxOffset: number, private reduced = false) {}
  setReduced(v: boolean): void { this.reduced = v; }
  trigger(amount: number, seconds: number): void {
    if (this.reduced) return;
    this.amount = Math.min(this.maxOffset, Math.max(this.amount, amount));
    this.duration = Math.max(seconds, 0.01);
    this.left = this.duration;
    this.t = 0;
  }
  offset(dt: number): { x: number; y: number } {
    if (this.left <= 0 || this.amount <= 0) return { x: 0, y: 0 };
    this.t += dt;
    this.left -= dt;
    const a = this.amount * Math.max(0, this.left / this.duration);
    if (this.left <= 0) {
      // ensure exact settle happened: if dt accumulated past end, zero out
      if (this.t >= this.duration) { this.amount = 0; return { x: 0, y: 0 }; }
    }
    const x = Math.round(Math.sin(this.t * 55) * a);
    const y = Math.round(Math.cos(this.t * 73) * a * 0.7);
    if (x === 0 && y === 0 && this.left <= 0) { this.amount = 0; return { x: 0, y: 0 }; }
    return { x, y };
  }
}

export interface FloatNum { x: number; y: number; text: string; age: number; color: number }

export class FloatingNumbers {
  private items: FloatNum[] = [];
  constructor(private readonly max: number) {}
  spawn(x: number, y: number, value: number, color = 0xe0b64a): void {
    this.items.push({ x, y, text: String(Math.round(value)), age: 0, color });
    if (this.items.length > this.max) this.items.shift();
  }
  update(dt: number): void {
    for (const it of this.items) { it.age += dt; it.y -= 24 * dt; }
    this.items = this.items.filter(i => i.age < 0.6);
  }
  get active(): number { return this.items.length; }
  list(): ReadonlyArray<FloatNum> { return this.items; }
  clear(): void { this.items = []; }
}
