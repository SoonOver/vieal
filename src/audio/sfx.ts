export type SfxName = 'place' | 'remove' | 'arrow' | 'hit' | 'break' | 'core' | 'oil' | 'spike' | 'ballista' | 'research';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
const cooldown = new Map<SfxName, number>();

function ensureCtx(): AudioContext | null {
  if (ctx) return ctx;
  const AC = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
    ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.25;
    master.connect(ctx.destination);
    // deterministic noise buffer via xorshift
    const len = ctx.sampleRate;
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let state = 0x51ED;
    for (let i = 0; i < len; i++) {
      state ^= state << 13; state ^= state >>> 17; state ^= state << 5; state >>>= 0;
      data[i] = (state / 0xffffffff) * 2 - 1;
    }
  } catch { return null; }
  return ctx;
}

export function unlockAudio(): void {
  const c = ensureCtx();
  if (c && c.state === 'suspended') void c.resume();
}

function osc(type: OscillatorType, f0: number, f1: number, dur: number, gainPeak: number, filterType?: BiquadFilterType, freq?: number, q = 1): void {
  if (!ctx || !master) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.linearRampToValueAtTime(Math.max(1, f1), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gainPeak, t + 0.005);
  g.gain.setValueAtTime(gainPeak, t + Math.max(0.005, dur * 0.3));
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  let node: AudioNode = o;
  if (filterType) {
    const f = ctx.createBiquadFilter();
    f.type = filterType; f.frequency.value = freq ?? 1000; f.Q.value = q;
    o.connect(f); node = f;
  }
  node.connect(g); g.connect(master);
  o.onended = () => { try { o.disconnect(); g.disconnect(); } catch { /* noop */ } };
  o.start(t); o.stop(t + dur + 0.05);
}

function noise(dur: number, gainPeak: number, filterType: BiquadFilterType, freq: number, q = 1, rate = 1): void {
  if (!ctx || !master || !noiseBuffer) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer; src.loop = true; src.playbackRate.value = rate;
  const f = ctx.createBiquadFilter();
  f.type = filterType; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gainPeak, t + 0.005);
  g.gain.setValueAtTime(gainPeak, t + Math.max(0.005, dur * 0.3));
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(master);
  src.onended = () => { try { src.disconnect(); f.disconnect(); g.disconnect(); } catch { /* noop */ } };
  src.start(t); src.stop(t + dur + 0.05);
}

export function playSfx(name: SfxName, muted: boolean): void {
  if (muted) return;
  const now = performance.now();
  const last = cooldown.get(name) ?? -9999;
  if (now - last < 40) return;
  cooldown.set(name, now);
  const c = ensureCtx();
  if (!c || c.state !== 'running') {
    if (c && c.state === 'suspended') { /* still try silently */ }
    else if (!c) return;
  }
  switch (name) {
    case 'place': osc('square', 220, 150, 0.06, 0.25); break;
    case 'remove': osc('square', 140, 90, 0.08, 0.20); break;
    case 'arrow': noise(0.1, 0.18, 'bandpass', 2000, 1.2); break;
    case 'hit': noise(0.12, 0.30, 'lowpass', 400); osc('sine', 90, 60, 0.12, 0.18); break;
    case 'break': noise(0.25, 0.35, 'lowpass', 800); osc('sine', 60, 40, 0.25, 0.20); break;
    case 'core': osc('sawtooth', 110, 80, 0.4, 0.30, 'lowpass', 600); osc('square', 55, 45, 0.4, 0.18, 'lowpass', 600); break;
    case 'oil': noise(0.35, 0.22, 'bandpass', 900, 0.8); osc('sine', 300, 120, 0.3, 0.1); break;
    case 'spike': noise(0.08, 0.22, 'highpass', 2500); osc('square', 700, 500, 0.06, 0.12); break;
    case 'ballista': noise(0.18, 0.3, 'bandpass', 500, 1.5); osc('sawtooth', 180, 90, 0.15, 0.15); break;
    case 'research': osc('triangle', 523, 523, 0.12, 0.18); setTimeout(() => osc('triangle', 784, 784, 0.16, 0.18), 70); break;
  }
}
