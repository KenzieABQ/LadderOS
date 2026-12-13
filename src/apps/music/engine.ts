// Procedural music: every track is generated from a seed with Web Audio. No samples, all original.
import { audioCtx } from '../../os/sound';
import { seeded } from '../../engine/rng';

export interface Track {
  id: number;
  title: string;
  artist: string;
  bpm: number;
  root: number; // midi note
  minor: boolean;
  prog: number[]; // scale degrees per bar
  swing: number;
  color: [string, string];
}

export const TRACKS: Track[] = [
  { id: 0, title: 'Lofi Morning', artist: 'Harbour Static', bpm: 78, root: 57, minor: false, prog: [0, 5, 3, 4], swing: 0.12, color: ['#ffb36b', '#ff6f91'] },
  { id: 1, title: 'Night Shift', artist: 'Warehouse Lights', bpm: 86, root: 50, minor: true, prog: [0, 5, 6, 4], swing: 0.08, color: ['#5a6cff', '#1b1f5e'] },
  { id: 2, title: 'Spreadsheet Rain', artist: 'Cell Theory', bpm: 72, root: 55, minor: true, prog: [0, 3, 4, 0], swing: 0.15, color: ['#43c6ac', '#191654'] },
  { id: 3, title: 'Promotion Season', artist: 'The Rungs', bpm: 96, root: 60, minor: false, prog: [0, 4, 5, 3], swing: 0.04, color: ['#f7971e', '#ffd200'] },
  { id: 4, title: 'Overdraft Blues', artist: 'Fernleaf & Friends', bpm: 70, root: 52, minor: true, prog: [0, 3, 0, 4], swing: 0.2, color: ['#4b6cb7', '#182848'] },
  { id: 5, title: 'Commute', artist: 'Halden Transit', bpm: 90, root: 58, minor: false, prog: [0, 3, 5, 4], swing: 0.1, color: ['#a8e063', '#56ab2f'] },
  { id: 6, title: 'Interview Nerves', artist: 'Cold Open', bpm: 100, root: 53, minor: true, prog: [0, 6, 5, 6], swing: 0, color: ['#ee0979', '#ff6a00'] },
  { id: 7, title: 'Compound Interest', artist: 'Slow Money', bpm: 66, root: 56, minor: false, prog: [0, 2, 3, 4], swing: 0.12, color: ['#2bc0e4', '#eaecc6'] },
];

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export class Player {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private nextTime = 0;
  private melody: (number | null)[] = [];
  track: Track | null = null;
  startedAt = 0;
  onStep?: (step: number) => void;

  play(t: Track, volume: number) {
    this.stop();
    const c = audioCtx();
    if (!c) return;
    this.ctx = c;
    this.track = t;
    this.master = c.createGain();
    this.master.gain.value = 0.5 * volume;
    const comp = c.createDynamicsCompressor();
    this.master.connect(comp).connect(c.destination);
    const r = seeded('track', t.id);
    const scale = t.minor ? MINOR : MAJOR;
    this.melody = Array.from({ length: 64 }, (_, i) => (r.chance(i % 4 === 0 ? 0.7 : 0.28) ? scale[[0, 2, 4, 1, 3, 5][r.int(0, 5)]] + 12 * r.int(1, 2) : null));
    this.step = 0;
    this.nextTime = c.currentTime + 0.08;
    this.startedAt = c.currentTime;
    this.timer = setInterval(() => this.schedule(), 25);
  }

  setVolume(v: number) {
    if (this.master) this.master.gain.value = 0.5 * v;
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.master) {
      const m = this.master;
      try { m.gain.setTargetAtTime(0, this.ctx!.currentTime, 0.05); } catch { /* ignore */ }
      setTimeout(() => m.disconnect(), 300);
    }
    this.master = null;
    this.track = null;
  }

  get playing() {
    return !!this.timer;
  }

  private schedule() {
    const c = this.ctx!;
    const t = this.track!;
    if (!t || !this.master) return;
    const sixteenth = 60 / t.bpm / 4;
    while (this.nextTime < c.currentTime + 0.12) {
      const s = this.step;
      const swingDelay = s % 2 === 1 ? sixteenth * t.swing : 0;
      this.playStep(s, this.nextTime + swingDelay, sixteenth);
      this.onStep?.(s);
      this.nextTime += sixteenth;
      this.step++;
    }
  }

  private playStep(s: number, time: number, dur16: number) {
    const t = this.track!;
    const scale = t.minor ? MINOR : MAJOR;
    const bar = Math.floor(s / 16) % t.prog.length;
    const pos = s % 16;
    const deg = t.prog[bar];
    const chord = [0, 2, 4, 6].map((k) => t.root + scale[(deg + k) % 7] + 12 * Math.floor((deg + k) / 7));
    if (pos === 0) chord.forEach((n, i) => this.pad(hz(n), time, dur16 * 16, i));
    if (pos === 0 || pos === 7 || pos === 10) this.bass(hz(chord[0] - 24), time, dur16 * (pos === 0 ? 5 : 2));
    if (pos === 0 || pos === 8 || (pos === 11 && bar % 2 === 1)) this.kick(time);
    if (pos === 4 || pos === 12) this.snare(time);
    if (pos % 2 === 0) this.hat(time, pos % 4 === 2 ? 0.05 : 0.025);
    const m = this.melody[s % 64];
    if (m !== null && s >= 32) this.lead(hz(t.root + m + (scale[deg] ?? 0) - (deg > 3 ? 12 : 0)), time, dur16 * 2);
  }

  private env(time: number, attack: number, decay: number, peak: number) {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(peak, time + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, time + attack + decay);
    g.connect(this.master!);
    return g;
  }

  private pad(f: number, time: number, dur: number, i: number) {
    const c = this.ctx!;
    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.value = f;
    o.detune.value = (i - 1.5) * 6;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    const g = this.env(time, 0.3, dur, 0.045);
    o.connect(lp).connect(g);
    o.start(time);
    o.stop(time + dur + 0.4);
  }
  private bass(f: number, time: number, dur: number) {
    const c = this.ctx!;
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    const g = this.env(time, 0.01, dur, 0.22);
    o.connect(g);
    o.start(time);
    o.stop(time + dur + 0.1);
  }
  private lead(f: number, time: number, dur: number) {
    const c = this.ctx!;
    const o = c.createOscillator();
    o.type = 'square';
    o.frequency.value = f;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1600;
    const g = this.env(time, 0.01, dur * 1.5, 0.03);
    o.connect(lp).connect(g);
    o.start(time);
    o.stop(time + dur * 2);
  }
  private kick(time: number) {
    const c = this.ctx!;
    const o = c.createOscillator();
    o.frequency.setValueAtTime(130, time);
    o.frequency.exponentialRampToValueAtTime(40, time + 0.15);
    const g = this.env(time, 0.002, 0.25, 0.5);
    o.connect(g);
    o.start(time);
    o.stop(time + 0.3);
  }
  private noise(time: number, dur: number, peak: number, freq: number, type: BiquadFilterType) {
    const c = this.ctx!;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = this.env(time, 0.001, dur, peak);
    src.connect(f).connect(g);
    src.start(time);
  }
  private snare(time: number) {
    this.noise(time, 0.18, 0.12, 1800, 'bandpass');
  }
  private hat(time: number, peak: number) {
    this.noise(time, 0.04, peak, 7000, 'highpass');
  }
}

export const player = new Player();
