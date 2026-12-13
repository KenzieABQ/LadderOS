import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Timer } from 'lucide-react';

export interface TaskProps {
  /** Mastery rank 0..5: higher = harder and longer. */
  rank: number;
  seed: string;
  onDone: (score: number) => void;
}

/** Countdown that calls onEnd once. Returns seconds left. */
export function useCountdown(seconds: number, onEnd: () => void, running = true) {
  const [left, setLeft] = useState(seconds);
  const ended = useRef(false);
  const cb = useRef(onEnd);
  cb.current = onEnd;
  useEffect(() => {
    if (!running) return;
    const start = Date.now() - (seconds - left) * 1000;
    const t = setInterval(() => {
      const rem = Math.max(0, seconds - (Date.now() - start) / 1000);
      setLeft(rem);
      if (rem <= 0 && !ended.current) {
        ended.current = true;
        clearInterval(t);
        cb.current();
      }
    }, 100);
    return () => clearInterval(t);
  }, [running]); // eslint-disable-line react-hooks/exhaustive-deps
  return left;
}

export function TaskFrame({ title, left, total, progress, children, hint }: { title: string; left: number; total: number; progress: string; children: ReactNode; hint?: string }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-line px-4 py-2.5">
        <div className="text-[14px] font-semibold">{title}</div>
        <div className="chip">{progress}</div>
        <div className="ml-auto flex items-center gap-2 text-[13px] tnum">
          <Timer size={14} className={left < 8 ? 'text-danger' : 'text-muted'} />
          <span className={left < 8 ? 'font-semibold text-danger' : ''}>{Math.ceil(left)}s</span>
        </div>
      </div>
      <div className="h-1 bg-surface2"><div className="h-full transition-[width] duration-100" style={{ width: `${(left / total) * 100}%`, background: left < 8 ? '#ef4f5f' : 'var(--accent)' }} /></div>
      {hint && <div className="px-4 pt-2 text-[12px] text-muted">{hint}</div>}
      <div className="min-h-0 flex-1 overflow-auto p-4">{children}</div>
    </div>
  );
}

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
