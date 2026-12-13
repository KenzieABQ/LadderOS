import { Glossy, type IconName } from './icons';

/** An app's glossy icon with an optional unread badge. */
export function AppIcon({ glyph, size = 44, badge }: { glyph: IconName; size?: number; badge?: number }) {
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <Glossy name={glyph} size={size} />
      {badge ? (
        <div className="absolute -right-1 -top-1 flex h-[16px] min-w-[16px] items-center justify-center rounded-full border border-white/70 bg-gradient-to-b from-[#ff6b6b] to-[#d92f3b] px-1 text-[9.5px] font-bold text-white shadow">{badge > 99 ? '99+' : badge}</div>
      ) : null}
    </div>
  );
}
