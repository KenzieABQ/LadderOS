import type { LucideIcon } from 'lucide-react';

export function AppIcon({ icon: Icon, colors, size = 44, badge }: { icon: LucideIcon; colors: [string, string]; size?: number; badge?: number }) {
  const r = Math.round(size * 0.26);
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <div
        className="flex h-full w-full items-center justify-center"
        style={{
          borderRadius: r,
          background: `linear-gradient(145deg, ${colors[0]}, ${colors[1]})`,
          boxShadow: `inset 0 1px 0 rgba(255,255,255,0.35), inset 0 -2px 0 rgba(0,0,0,0.12), 0 4px 10px rgba(0,0,0,0.25)`,
        }}
      >
        <Icon size={Math.round(size * 0.5)} color="#fff" strokeWidth={2.1} style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.25))' }} />
      </div>
      {badge ? (
        <div className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#ef4f5f] px-1 text-[10px] font-bold text-white shadow">{badge > 99 ? '99+' : badge}</div>
      ) : null}
    </div>
  );
}
