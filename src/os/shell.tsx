// Shared Windoes 12 shell pieces: flyout panels, context menus and tiles. Every popup that is not a
// window (Start, quick settings, the clock flyout, jump lists, right-click menus) is built from these,
// so they all share the window chrome: tight corners, a title strip, a hairline border and one shadow.
import type { CSSProperties, ReactNode } from 'react';
import { Glossy } from '../ui/icons';

/** The glossy icon for each kind of notification. */
export const NOTE_ICON: Record<string, string> = { good: 'check', bad: 'warning', info: 'info', money: 'hustler', level: 'goals', mail: 'mail' };

export const FLYOUT_BORDER = 'color-mix(in srgb, var(--fg) 28%, transparent)';

export function Flyout({ title, icon, right, children, footer, className = '', style }: { title?: string; icon?: string; right?: ReactNode; children: ReactNode; footer?: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div
      className={`os-ui flex flex-col overflow-hidden text-fg ${className}`}
      style={{ background: 'var(--win-bg)', border: `1px solid ${FLYOUT_BORDER}`, borderRadius: 'var(--win-radius)', boxShadow: 'var(--shadow)', ...style }}
    >
      {title && (
        <div className="flex h-[30px] shrink-0 items-center gap-2 border-b border-line px-3 text-[12px]" style={{ background: 'linear-gradient(var(--win-head), color-mix(in srgb, var(--win-head) 90%, black 10%))' }}>
          {icon && <Glossy name={icon} size={16} />}
          <span className="flex-1 truncate">{title}</span>
          {right}
        </div>
      )}
      {children}
      {footer && <div className="statusbar shrink-0 !h-[30px] justify-between">{footer}</div>}
    </div>
  );
}

/** A labelled group inside a flyout, like the group boxes in Control Panel. */
export function FlyoutSection({ label, children, className = '' }: { label?: string; children: ReactNode; className?: string }) {
  return (
    <div className={`border-b border-line px-3 py-2.5 last:border-b-0 ${className}`}>
      {label && <div className="mb-2 text-[10.5px] font-bold uppercase tracking-wide text-muted">{label}</div>}
      {children}
    </div>
  );
}

/** A classic context menu: icon gutter on the left, hairline separators, accent highlight. */
export function Menu({ children, style, className = '' }: { children: ReactNode; style?: CSSProperties; className?: string }) {
  return (
    <div
      role="menu"
      className={`os-ui anim-pop absolute z-[9600] w-60 overflow-hidden py-[3px] text-fg ${className}`}
      style={{ background: 'linear-gradient(90deg, var(--surface) 0 30px, var(--win-bg) 30px)', border: `1px solid ${FLYOUT_BORDER}`, borderRadius: 4, boxShadow: '2px 4px 14px rgba(0,0,0,0.3)', ...style }}
    >
      {children}
    </div>
  );
}

export function MenuItem({ icon, children, onClick, danger, disabled, hint }: { icon?: ReactNode | string; children: ReactNode; onClick: () => void; danger?: boolean; disabled?: boolean; hint?: string }) {
  return (
    <button
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className={`mx-[3px] flex w-[calc(100%-6px)] items-center gap-0 py-[5px] pr-3 text-left text-[12px] hover:bg-accent hover:text-accentfg disabled:opacity-45 disabled:hover:bg-transparent disabled:hover:text-fg ${danger ? 'text-danger' : ''}`}
      style={{ borderRadius: 2 }}
    >
      <span className="flex w-[27px] shrink-0 items-center justify-center">{typeof icon === 'string' ? <Glossy name={icon} size={16} /> : icon}</span>
      <span className="flex-1 truncate pl-2">{children}</span>
      {hint && <span className="ml-3 text-[11px] opacity-60">{hint}</span>}
    </button>
  );
}

export function MenuSeparator() {
  return <div className="my-[3px] ml-[33px] mr-[3px] border-t border-line" />;
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <div className="py-1 pl-[36px] pr-3 text-[10.5px] font-bold uppercase tracking-wide text-muted">{children}</div>;
}

/** A square quick-settings tile: glossy icon, label, and an accent fill when switched on. */
export function Tile({ on, icon, label, sub, onClick }: { on?: boolean; icon: string; label: string; sub?: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className="flex h-[66px] flex-col justify-between border p-2 text-left transition-[filter] hover:brightness-[1.04] active:brightness-95"
      style={{
        borderRadius: 3,
        background: on ? 'linear-gradient(color-mix(in srgb, var(--accent) 82%, white 18%), var(--accent))' : 'linear-gradient(var(--btn-top), var(--btn-bot))',
        borderColor: on ? 'color-mix(in srgb, var(--accent) 70%, black 30%)' : 'var(--btn-border)',
        color: on ? 'var(--accent-fg)' : 'var(--fg)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.3)',
      }}
    >
      <Glossy name={icon} size={20} />
      <span className="block w-full leading-tight">
        <span className="block truncate text-[11px]">{label}</span>
        {sub && <span className="block truncate text-[10px] opacity-75">{sub}</span>}
      </span>
    </button>
  );
}
