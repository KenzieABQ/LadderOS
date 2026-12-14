import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { X } from 'lucide-react';
import { Glossy } from './icons';

/** Which glossy icon stands in for the line icon an app passes to an empty state. */
const EMPTY_GLYPH: Record<string, string> = {
  Briefcase: 'work', FileText: 'fileText', FileUser: 'resume', ImageOff: 'photos', Mail: 'mail', MessageCircle: 'messages',
  PenTool: 'sitesmith', StickyNote: 'notes', Video: 'interview', Building2: 'company', BuildingComplex: 'company', Building: 'company', Code: 'forge', FolderOpen: 'folder',
};

/** Glossy stand-ins for the line icons apps use in their sidebars and empty states. */
const LUCIDE_GLYPH: Record<string, string> = {
  Briefcase: 'work', Zap: 'bolt', Hammer: 'trade', FolderGit2: 'folder', History: 'clock', Landmark: 'college', PieChart: 'numbers', ChartPie: 'numbers',
  TrendingUp: 'hustler', Users: 'people', SlidersHorizontal: 'settings', Wallet: 'ledgerpro', Handshake: 'people', LayoutTemplate: 'sitesmith',
  Newspaper: 'fileText', ShoppingBag: 'box', BarChart3: 'numbers', ChartColumn: 'numbers', Inbox: 'mail', Star: 'star', Receipt: 'debt', Send: 'send',
  Archive: 'box', ShieldAlert: 'warning', ShieldExclamationPoint: 'warning', Trash2: 'trash', Trash: 'trash', RotateCcwClock: 'clock', BuildingComplex: 'company', Building2: 'company', FileUser: 'resume', Megaphone: 'sound', Settings: 'settings',
};

/** Draws a line icon as its glossy Windoes 12 counterpart when there is one. */
export function Glyph({ icon: Icon, size = 18 }: { icon: LucideIcon; size?: number }) {
  const name = LUCIDE_GLYPH[(Icon as { displayName?: string }).displayName ?? ''];
  return name ? <Glossy name={name} size={size} /> : <Icon size={size - 3} />;
}

export function Empty({ icon: Icon, title, text, action }: { icon: LucideIcon | string; title: string; text?: string; action?: ReactNode }) {
  const glyph = typeof Icon === 'string' ? Icon : EMPTY_GLYPH[(Icon as { displayName?: string }).displayName ?? ''];
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center">
      {glyph ? <Glossy name={glyph} size={56} style={{ opacity: 0.85 }} /> : typeof Icon !== 'string' && <Icon size={40} className="text-muted opacity-60" strokeWidth={1.5} />}
      <div className="mt-1 text-[14px] font-bold text-fg">{title}</div>
      {text && <div className="max-w-xs text-[12px] leading-relaxed text-muted">{text}</div>}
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
    <div className="inline-flex overflow-hidden border" style={{ borderRadius: 3, borderColor: 'var(--btn-border)' }} role="tablist">
      {tabs.map((t, i) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={`flex h-[26px] items-center gap-1.5 px-3 text-[11.5px] ${i ? 'border-l' : ''} ${value === t.id ? 'text-accentfg' : 'text-fg hover:brightness-[0.97]'}`}
          style={{ borderColor: 'var(--btn-border)', background: value === t.id ? 'linear-gradient(color-mix(in srgb, var(--accent) 80%, white 20%), var(--accent))' : 'linear-gradient(var(--btn-top), var(--btn-bot))' }}
        >
          {t.label}
          {t.badge ? <span className="rounded-full bg-danger px-1.5 text-[9.5px] font-bold text-white">{t.badge}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Dialog({ title, children, onClose, width = 420, footer }: { title: string; children: ReactNode; onClose: () => void; width?: number; footer?: ReactNode }) {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/40 anim-fade" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="anim-pop overflow-hidden bg-base" style={{ width, borderRadius: 'var(--win-radius)', border: '1px solid color-mix(in srgb, var(--fg) 28%, transparent)', boxShadow: 'var(--shadow)' }} onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex h-[30px] items-center justify-between border-b border-line pl-3 pr-1" style={{ background: 'linear-gradient(var(--win-head), color-mix(in srgb, var(--win-head) 90%, black 10%))' }}>
          <div className="text-[12px] text-fg">{title}</div>
          <button className="flex h-[22px] w-[30px] items-center justify-center text-fg hover:bg-[#e81123] hover:text-white" style={{ borderRadius: 2 }} onClick={onClose} aria-label="Close"><X size={14} /></button>
        </div>
        <div className="p-4 text-[12.5px] text-fg">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line bg-surface px-3 py-2">{footer}</div>}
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
