// Original synthesized UI sounds (Web Audio), no samples.
let ctx: AudioContext | null = null;
let enabled = true;
let volume = 0.5;

export function configureSound(on: boolean, vol: number) {
  enabled = on;
  volume = vol;
}

export function audioCtx() {
  return ac();
}

function ac() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.12, delay = 0, slide?: number) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain * volume, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export type Sfx = 'click' | 'open' | 'close' | 'notify' | 'mail' | 'good' | 'bad' | 'coin' | 'level' | 'boot' | 'type' | 'win' | 'lose' | 'spin' | 'tick';

export function sfx(kind: Sfx) {
  if (!enabled || volume <= 0) return;
  switch (kind) {
    case 'click': tone(1200, 0.03, 'square', 0.03); break;
    case 'type': tone(1800 + Math.random() * 400, 0.015, 'square', 0.015); break;
    case 'tick': tone(900, 0.02, 'triangle', 0.04); break;
    case 'open': tone(520, 0.09, 'sine', 0.06, 0, 780); break;
    case 'close': tone(700, 0.08, 'sine', 0.05, 0, 420); break;
    case 'notify': tone(880, 0.12, 'sine', 0.08); tone(1320, 0.18, 'sine', 0.06, 0.08); break;
    case 'mail': tone(660, 0.1, 'triangle', 0.08); tone(990, 0.16, 'triangle', 0.06, 0.09); break;
    case 'good': tone(523, 0.12, 'triangle', 0.09); tone(659, 0.12, 'triangle', 0.09, 0.1); tone(784, 0.22, 'triangle', 0.09, 0.2); break;
    case 'bad': tone(330, 0.18, 'sawtooth', 0.05); tone(247, 0.3, 'sawtooth', 0.05, 0.14); break;
    case 'coin': tone(988, 0.07, 'square', 0.05); tone(1319, 0.2, 'square', 0.05, 0.07); break;
    case 'level': [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.08, i * 0.08)); break;
    case 'win': [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.16, 'square', 0.05, i * 0.07)); break;
    case 'lose': tone(392, 0.2, 'triangle', 0.07, 0, 196); break;
    case 'spin': tone(300, 0.05, 'square', 0.03); break;
    case 'boot': [262, 392, 523, 784].forEach((f, i) => tone(f, 0.5, 'sine', 0.07, i * 0.12)); break;
  }
}
