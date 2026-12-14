import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Clock } from '../../iconsets/pifill';
export { useCountdown, clamp01 } from '../../../apps/work/tasks/common';

export const QS = { C: '#6d28d9', Y: '#ffd43b', ink: '#1d1530', soft: '#efe7ff', good: '#16a34a', bad: '#dc2626' };

export interface GigProps {
  seed: string;
  /** The gig's skill level, 1..100. Higher skill buys a little more time. */
  level: number;
  onDone: (score: number) => void;
}

/** Extra seconds from skill: up to +8s at level 80. */
export const skillTime = (level: number) => Math.min(8, Math.floor(level / 10));

export function GigFrame({ title, left, total, progress, hint, children }: { title: string; left: number; total: number; progress: ReactNode; hint?: ReactNode; children: ReactNode }) {
  const low = left < 8;
  return (
    <div className="flex h-full flex-col" style={{ color: QS.ink }}>
      <div className="flex items-center gap-3 px-5 pt-4">
        <div className="text-[19px] font-black">{title}</div>
        <div className="rounded-full px-3 py-1 text-[12px] font-bold" style={{ background: QS.soft, color: QS.C }}>{progress}</div>
        <div className={`ml-auto flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-black tabular-nums ${low ? 'bg-[#ffe5ec] text-[#a3133f]' : 'bg-white'}`}>
          <Clock size={14} /> {Math.ceil(left)}s
        </div>
      </div>
      <div className="mx-5 mt-2 h-2 overflow-hidden rounded-full bg-white">
        <div className="h-full rounded-full transition-[width] duration-100" style={{ width: `${(left / total) * 100}%`, background: low ? '#e11d48' : QS.C }} />
      </div>
      {hint && <div className="px-5 pt-2 text-[12.5px] text-black/60">{hint}</div>}
      <div className="min-h-0 flex-1 overflow-auto p-5">{children}</div>
    </div>
  );
}

export function Pill({ children, tone = 'plain', onClick, disabled, className = '' }: { children: ReactNode; tone?: 'plain' | 'go' | 'ghost' | 'dark'; onClick?: () => void; disabled?: boolean; className?: string }) {
  const style = tone === 'go' ? { background: QS.Y, color: QS.ink } : tone === 'dark' ? { background: QS.C, color: '#fff' } : tone === 'ghost' ? { background: 'transparent', color: QS.C, boxShadow: `inset 0 0 0 2px ${QS.C}40` } : { background: '#fff', color: QS.ink };
  return (
    <button className={`rounded-full px-4 py-2 text-[13px] font-black shadow-sm transition active:scale-95 disabled:opacity-40 ${className}`} style={style} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}


/** Countdown with time penalties. Calls onEnd once when it runs out. */
export function useGigTimer(total: number, onEnd: () => void) {
  const start = useRef(Date.now());
  const penalty = useRef(0);
  const ended = useRef(false);
  const cb = useRef(onEnd);
  cb.current = onEnd;
  const [left, setLeft] = useState(total);
  useEffect(() => {
    const t = setInterval(() => {
      const rem = Math.max(0, total - (Date.now() - start.current) / 1000 - penalty.current);
      setLeft(rem);
      if (rem <= 0 && !ended.current) { ended.current = true; clearInterval(t); cb.current(); }
    }, 100);
    return () => clearInterval(t);
  }, [total]);
  const stop = () => { ended.current = true; };
  const lose = (sec: number) => { penalty.current += sec; };
  /** Seconds since the start. */
  const elapsed = () => (Date.now() - start.current) / 1000;
  return { left, lose, stop, elapsed, ended };
}
