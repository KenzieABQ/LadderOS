import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { X } from 'lucide-react';

export function Empty({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center">
      <Icon size={40} className="text-muted opacity-60" strokeWidth={1.5} />
      <div className="text-[15px] font-semibold text-fg">{title}</div>
      {text && <div className="max-w-xs text-[13px] text-muted">{text}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'good' | 'bad' }) {
  return (
    <div className="card p-3">
      <div className="text-[11px] font-medium uppercase tracking-wide text-muted">{label}</div>
      <div className={`mt-1 text-[20px] font-semibold tnum ${tone === 'good' ? 'text-success' : tone === 'bad' ? 'text-danger' : 'text-fg'}`}>{value}</div>
      {sub && <div className="mt-0.5 text-[12px] text-muted">{sub}</div>}
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string; badge?: number }[]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="flex gap-1 rounded-[10px] bg-surface p-1">
      {tabs.map((t) => (
        <button key={t.id} onClick={() => onChange(t.id)} className={`flex h-7 items-center gap-1.5 rounded-[7px] px-3 text-[12.5px] font-medium transition ${value === t.id ? 'bg-base text-fg shadow-sm' : 'text-muted hover:text-fg'}`}>
          {t.label}
          {t.badge ? <span className="rounded-full bg-accent px-1.5 text-[10px] font-bold text-accentfg">{t.badge}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Dialog({ title, children, onClose, width = 420, footer }: { title: string; children: ReactNode; onClose: () => void; width?: number; footer?: ReactNode }) {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/40 anim-fade" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="anim-pop overflow-hidden rounded-xl border border-line bg-base shadow-2xl" style={{ width }} onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <div className="text-[14px] font-semibold text-fg">{title}</div>
          <button className="btn btn-ghost btn-sm !px-1.5" onClick={onClose} aria-label="Close"><X size={15} /></button>
        </div>
        <div className="p-4 text-[13px] text-fg">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line bg-surface px-4 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} className={`toggle ${on ? 'on' : ''}`} onClick={() => onChange(!on)} />
  );
}

export function Progress({ value, color }: { value: number; color?: string }) {
  return (
    <div className="progress">
      <div style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, background: color }} />
    </div>
  );
}

export function Avatar({ name, color, size = 32 }: { name: string; color?: string; size?: number }) {
  const ini = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('');
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return (
    <div className="flex shrink-0 items-center justify-center rounded-full font-semibold text-white" style={{ width: size, height: size, fontSize: size * 0.38, background: color ?? `hsl(${h} 55% 50%)` }}>
      {ini}
    </div>
  );
}
