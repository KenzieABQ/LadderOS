// Original logos for every fictional company in the game. Each brand has a mark (also its browser tab icon)
// and a wordmark set in the site's own typeface. None of them copy a real company's logo.
import { useId, type CSSProperties, type ReactNode } from 'react';

type MarkProps = { size?: number };
const uid = (s: string) => 'l' + s.replace(/[^a-zA-Z0-9]/g, '');

// ---------------------------------------------------------------- marks (32×32)
function QuarryMark({ size = 28 }: MarkProps) {
  const id = uid(useId());
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#36d1c4" /><stop offset="1" stopColor="#2459d6" /></linearGradient>
      </defs>
      <path d="M16 2 28 9v14l-12 7L4 23V9Z" fill={`url(#${id})`} />
      <path d="M16 2v12l12-5M16 14 4 9M16 14v16" stroke="#fff" strokeOpacity=".55" strokeWidth="1.2" fill="none" />
      <path d="M16 14 28 23 16 30Z" fill="#0b2a7a" opacity=".35" />
    </svg>
  );
}
function HarborlineMark({ size = 28 }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <circle cx="16" cy="16" r="15" fill="#0f2d52" />
      <circle cx="16" cy="16" r="13" fill="none" stroke="#c9a45c" strokeWidth="1" />
      <path d="M13 25h6l-1.2-12h-3.6Z" fill="#fff" />
      <path d="M13.6 17h4.8M13.3 21h5.4" stroke="#c43c3c" strokeWidth="1.6" />
      <path d="M14 13h4l-.4-2.4h-3.2Z" fill="#c9a45c" />
      <path d="M18.5 11.5 27 8.5v6Z M13.5 11.5 5 8.5v6Z" fill="#ffe08a" opacity=".75" />
      <path d="M6 25.5q3-1.6 6 0t6 0 8 0" stroke="#7fb0e6" strokeWidth="1.2" fill="none" />
    </svg>
  );
}
function FernleafMark({ size = 28 }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <rect width="32" height="32" rx="10" fill="#0fa968" />
      <path d="M10 26c0-8 3-14 9-16 3.5-1.2 5.5 1 5 3.5-.5 2.6-3.5 3.6-5.2 2-1.3-1.2-.6-3 .8-3" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      <path d="M12.5 20.5 9 19M13.6 17 10.5 14.8M15.5 14 13.5 11" stroke="#c9ffe4" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
function GraniteMark({ size = 28 }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <path d="M16 1.5 29 7v10c0 7.5-6 12-13 13.5C9 29 3 24.5 3 17V7Z" fill="#7a3e1d" />
      <path d="m6.5 22 6.5-10 3.5 5 3-4 6.5 9Z" fill="#f3e3cf" />
      <path d="m13 12 1.8 2.8-1.8-.6-1.6 1.6Z m6.5 1 1.3 1.9-1.4-.3Z" fill="#7a3e1d" />
      <path d="M8 25h16" stroke="#e9a24a" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
function LedgerMark({ size = 28 }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <rect width="32" height="32" rx="3" fill="#111" />
      <text x="16" y="25" textAnchor="middle" fontFamily="'UnifrakturMaguntia', serif" fontSize="24" fill="#fff">L</text>
    </svg>
  );
}
function RungsMark({ size = 28 }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <rect width="32" height="32" rx="8" fill="#0d6b4f" />
      <path d="M10 26V6M22 26V6" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M10 21h12M10 15h12" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M10 9h12" stroke="#f5c033" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}
function QuickShiftMark({ size = 28 }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <path d="M4 6q0-3 3-3h18q3 0 3 3v14q0 3-3 3H14l-7 6v-6H7q-3 0-3-3Z" fill="#6d28d9" />
      <path d="M18 5.5 10 15h5l-2 8 8.5-10.5h-5.2Z" fill="#ffd43b" />
    </svg>
  );
}
function LinkwellMark({ size = 28 }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <rect width="32" height="32" rx="6" fill="#2643c4" />
      <rect x="5" y="11" width="13" height="10" rx="5" fill="none" stroke="#fff" strokeWidth="2.6" />
      <rect x="14" y="11" width="13" height="10" rx="5" fill="none" stroke="#5eead4" strokeWidth="2.6" />
    </svg>
  );
}
function TaskforgeMark({ size = 28 }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <path d="M16 1.5 29 9v14l-13 7.5L3 23V9Z" fill="#0f172a" />
      <path d="M9 13h11l3-3v5h-3v2h-3l1.5 5h-7l1.5-5H9Z" fill="#a3e635" />
      <path d="M24 7l1.5-2M26.5 10.5l2.2-.6M21.5 6l.3-2.2" stroke="#d9f99d" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}
function CratefulMark({ size = 28 }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <path d="M16 3 28 9v14l-12 6-12-6V9Z" fill="#e8590c" />
      <path d="M16 15 28 9 16 3 4 9Z" fill="#ff8a3d" />
      <path d="M16 15v14" stroke="#b8440a" strokeWidth="1" />
      <path d="M8.5 16.5q3.5 4 7.5 3" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M10 6l12 6" stroke="#fff" strokeOpacity=".5" strokeWidth="1.4" />
    </svg>
  );
}
function SwapyardMark({ size = 28 }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <circle cx="16" cy="16" r="15" fill="#0f766e" />
      <path d="M9 13a7.5 7.5 0 0 1 13.2-3.6" stroke="#facc15" strokeWidth="2.8" fill="none" strokeLinecap="round" />
      <path d="m23.5 5.5-.6 5.3-5.2-1.2Z" fill="#facc15" />
      <path d="M23 19a7.5 7.5 0 0 1-13.2 3.6" stroke="#fff" strokeWidth="2.8" fill="none" strokeLinecap="round" />
      <path d="m8.5 26.5.6-5.3 5.2 1.2Z" fill="#fff" />
    </svg>
  );
}
function NestfindMark({ size = 28 }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <path d="M3 15 16 4l13 11" stroke="#c2410c" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M7 21q9 6 18 0" stroke="#8a5a2b" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <path d="M8 19.5q8 4 16 0" stroke="#b07a42" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      <ellipse cx="13.5" cy="17" rx="2.6" ry="3.2" fill="#f4e6d2" stroke="#c9a77f" />
      <ellipse cx="18.5" cy="17.4" rx="2.4" ry="3" fill="#f4e6d2" stroke="#c9a77f" />
    </svg>
  );
}
function WheelhouseMark({ size = 28 }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <circle cx="16" cy="16" r="15.5" fill="#111827" />
      <circle cx="16" cy="16" r="12" stroke="#dc2626" strokeWidth="3.4" fill="none" />
      <circle cx="16" cy="16" r="3.4" fill="#fff" />
      <path d="M5 15h22M16 19v9" stroke="#fff" strokeWidth="2.8" />
      <path d="M7 19q9-4 18 0" stroke="#fff" strokeWidth="2.4" fill="none" />
    </svg>
  );
}
function ShieldwiseMark({ size = 28 }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <path d="M16 2 28 6.5V15c0 7.5-5.5 12.8-12 15-6.5-2.2-12-7.5-12-15V6.5Z" fill="#4338ca" />
      <circle cx="11.6" cy="14" r="3.6" fill="#fff" />
      <circle cx="20.4" cy="14" r="3.6" fill="#fff" />
      <circle cx="12.2" cy="14.4" r="1.7" fill="#14104a" />
      <circle cx="19.8" cy="14.4" r="1.7" fill="#14104a" />
      <path d="m14.6 19 1.4 2 1.4-2Z" fill="#ffc53d" />
      <path d="M8 8.5l4 2.5M24 8.5l-4 2.5" stroke="#a69dff" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
function BasketfulMark({ size = 28 }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <circle cx="11" cy="11" r="5" fill="#ff7a29" />
      <path d="M17 12c0-5 3-8 8-8 0 5-3 8-8 8Z" fill="#3fae4a" />
      <circle cx="20" cy="13" r="3.6" fill="#e03b3b" />
      <path d="M3 14h26l-3 14H6Z" fill="#15803d" />
      <path d="M8 18v6M13 18v6M19 18v6M24 18v6" stroke="#8fe0a0" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
function LearnloftMark({ size = 28 }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <path d="M2 14 16 4l14 10" stroke="#7c3aed" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M5 16q5.5-2 11 1.5V28q-5.5-3.5-11-1.5Z" fill="#a78bfa" />
      <path d="M27 16q-5.5-2-11 1.5V28q5.5-3.5 11-1.5Z" fill="#7c3aed" />
    </svg>
  );
}
function ApexMark({ size = 28 }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <circle cx="16" cy="16" r="15" fill="#0c4a6e" />
      <path d="M16 6 25 23H7Z" fill="none" stroke="#eab308" strokeWidth="2" strokeLinejoin="round" />
      <path d="m16 12 4.5 8h-9Z" fill="#eab308" />
      <path d="M5.5 18q0 6 5 8.5M26.5 18q0 6-5 8.5" stroke="#9fc3dd" strokeWidth="1.3" fill="none" />
    </svg>
  );
}
function CampusMark({ size = 28 }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <path d="M16 2 29 6v10c0 7-5.8 12.3-13 14-7.2-1.7-13-7-13-14V6Z" fill="#7f1d1d" />
      <path d="M8 13h16L16 8Z" fill="#f3e6c9" />
      <path d="M10 14.5v7M14 14.5v7M18 14.5v7M22 14.5v7" stroke="#f3e6c9" strokeWidth="1.8" />
      <path d="M8 23h16" stroke="#f3e6c9" strokeWidth="1.8" />
    </svg>
  );
}
function TickerlyMark({ size = 28 }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <rect width="32" height="32" rx="16" fill="#0b3b2e" />
      <path d="m7 17 5 5 13-13" stroke="#22c55e" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <circle cx="25" cy="9" r="2.4" fill="#b7ffd5" />
    </svg>
  );
}
function CoinCoveMark({ size = 28 }: MarkProps) {
  const id = uid(useId());
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#c86bff" /><stop offset="1" stopColor="#24d4ff" /></linearGradient>
      </defs>
      <circle cx="16" cy="16" r="14.5" fill={`url(#${id})`} />
      <circle cx="16" cy="16" r="11" fill="none" stroke="#120a24" strokeOpacity=".35" strokeWidth="1.2" strokeDasharray="2 2" />
      <path d="M21.5 11.5A7 7 0 1 0 21.5 20.5" stroke="#120a24" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M9.5 18q3-2 6 0t6 0" stroke="#fff" strokeWidth="1.6" fill="none" />
    </svg>
  );
}
function GildedGullMark({ size = 28 }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <circle cx="16" cy="16" r="15" fill="#0f2a22" />
      <circle cx="16" cy="16" r="13" fill="none" stroke="#d9b45a" strokeWidth="1.4" />
      <path d="M5.5 15q5.5-5 10.5 1 5-6 10.5-1-5-1.8-10.5 4Q10.5 13.2 5.5 15Z" fill="#e9cd7c" />
      <path d="M9 23q7 2.5 14 0" stroke="#d9b45a" strokeWidth="1.2" fill="none" />
    </svg>
  );
}
function TallwindMark({ size = 28 }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <rect width="32" height="32" rx="7" fill="#0a1230" />
      <path d="M5 11h14a3.5 3.5 0 1 0-3.5-3.5" stroke="#38bdf8" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <path d="M5 17h20a3.5 3.5 0 1 1-3.5 3.5" stroke="#a5f3fc" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <path d="M5 23h9" stroke="#38bdf8" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}
function LadderboardsMark({ size = 28 }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <path d="M3 7q0-4 4-4h18q4 0 4 4v12q0 4-4 4H13l-6 6v-6q-4 0-4-4Z" fill="#f08a24" />
      <path d="M12 7v13M20 7v13" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M12 11h8M12 16h8" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
function CivicMark({ size = 28 }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <circle cx="16" cy="16" r="15" fill="#1e3a8a" />
      <circle cx="16" cy="16" r="12.5" fill="none" stroke="#f59e0b" strokeWidth="1.2" />
      <path d="M9 21h14M10.5 21v-6M14 21v-6M18 21v-6M21.5 21v-6M9 14.5h14L16 9.5Z" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinejoin="round" />
      <path d="M8.5 24q3.75-1.6 7.5 0t7.5 0" stroke="#8fb3ff" strokeWidth="1.2" fill="none" />
    </svg>
  );
}

// ---------------------------------------------------------------- full logos
function Lockup({ mark, children, gap = 8, style, className = '' }: { mark?: ReactNode; children: ReactNode; gap?: number; style?: CSSProperties; className?: string }) {
  return (
    <span className={`inline-flex items-center ${className}`} style={{ gap, ...style }}>
      {mark}
      <span className="leading-none">{children}</span>
    </span>
  );
}
const display: CSSProperties = { fontFamily: 'var(--site-display)' };

export const Logos = {
  quarry: ({ size = 1 }: { size?: number }) => (
    <Lockup mark={<QuarryMark size={34 * size} />} gap={6 * size}>
      <span style={{ ...display, fontSize: 40 * size, fontWeight: 600, color: '#1f2d4d', letterSpacing: -1 }}>quarry</span>
    </Lockup>
  ),
  harborline: ({ light = false }: { light?: boolean }) => (
    <Lockup mark={<HarborlineMark size={34} />} gap={10}>
      <span className="flex flex-col">
        <span style={{ ...display, fontSize: 20, fontWeight: 700, letterSpacing: 3, color: light ? '#fff' : '#0f2d52' }}>HARBORLINE</span>
        <span style={{ fontSize: 9, letterSpacing: 3.2, marginTop: 3, color: '#b08a3e', fontWeight: 600 }}>BANK · EST. 1891</span>
      </span>
    </Lockup>
  ),
  fernleaf: () => (
    <Lockup mark={<FernleafMark size={28} />}>
      <span style={{ ...display, fontSize: 22, fontWeight: 700, letterSpacing: -0.8, color: '#062b1c' }}>fernleaf</span>
    </Lockup>
  ),
  granite: ({ light = true }: { light?: boolean }) => (
    <Lockup mark={<GraniteMark size={34} />} gap={10}>
      <span className="flex flex-col">
        <span style={{ ...display, fontSize: 20, fontWeight: 700, color: light ? '#fff' : '#3b1f0e' }}>Granite Peak</span>
        <span style={{ fontSize: 9.5, letterSpacing: 2.6, marginTop: 3, opacity: 0.8, color: light ? '#f6dfc4' : '#7a3e1d', fontWeight: 700 }}>CREDIT UNION · MEMBER-OWNED</span>
      </span>
    </Lockup>
  ),
  ledger: ({ size = 1 }: { size?: number }) => (
    <span style={{ fontFamily: "'UnifrakturMaguntia', serif", fontSize: 52 * size, lineHeight: 1, color: '#111' }}>The Daily Ledger</span>
  ),
  rungs: ({ light = false }: { light?: boolean }) => (
    <Lockup mark={<RungsMark size={28} />}>
      <span style={{ ...display, fontSize: 23, fontWeight: 800, letterSpacing: -0.6, color: light ? '#fff' : '#0d6b4f' }}>rungs</span>
    </Lockup>
  ),
  quickshift: () => (
    <Lockup mark={<QuickShiftMark size={30} />} gap={6}>
      <span style={{ ...display, fontSize: 21, fontStyle: 'italic', letterSpacing: -0.4, color: '#fff' }}>Quick<span style={{ color: '#ffd43b' }}>Shift</span></span>
    </Lockup>
  ),
  linkwell: () => (
    <Lockup mark={<LinkwellMark size={30} />}>
      <span style={{ ...display, fontSize: 20, fontWeight: 700, color: '#2643c4', letterSpacing: -0.5 }}>linkwell</span>
    </Lockup>
  ),
  taskforge: () => (
    <Lockup mark={<TaskforgeMark size={28} />}>
      <span style={{ ...display, fontSize: 19, fontWeight: 700, color: '#fff', letterSpacing: -0.4 }}>task<span style={{ color: '#a3e635' }}>forge</span></span>
    </Lockup>
  ),
  crateful: () => (
    <Lockup mark={<CratefulMark size={32} />} gap={7}>
      <span style={{ ...display, fontSize: 24, fontWeight: 700, color: '#fff', letterSpacing: -0.5 }}>crateful<span style={{ color: '#ff8a3d' }}>.</span></span>
    </Lockup>
  ),
  swapyard: () => (
    <Lockup mark={<SwapyardMark size={30} />}>
      <span style={{ ...display, fontSize: 22, fontWeight: 800, color: '#fff', letterSpacing: -0.6 }}>swap<span style={{ color: '#facc15' }}>yard</span></span>
    </Lockup>
  ),
  nestfind: () => (
    <Lockup mark={<NestfindMark size={32} />} gap={6}>
      <span style={{ ...display, fontSize: 26, color: '#7c2d12' }}>nestfind</span>
    </Lockup>
  ),
  wheelhouse: () => (
    <Lockup mark={<WheelhouseMark size={32} />} gap={8}>
      <span style={{ ...display, fontSize: 24, fontWeight: 700, fontStyle: 'italic', color: '#fff', letterSpacing: 0.5 }}>WHEELHOUSE <span style={{ color: '#dc2626' }}>MOTORS</span></span>
    </Lockup>
  ),
  shieldwise: () => (
    <Lockup mark={<ShieldwiseMark size={30} />}>
      <span style={{ ...display, fontSize: 21, fontWeight: 600, color: '#1e1b4b' }}>Shield<span style={{ color: '#4338ca', fontWeight: 700 }}>wise</span></span>
    </Lockup>
  ),
  basketful: () => (
    <Lockup mark={<BasketfulMark size={32} />} gap={6}>
      <span style={{ ...display, fontSize: 27, fontWeight: 800, color: '#15803d', letterSpacing: -0.5, lineHeight: 0.9 }}>basketful</span>
    </Lockup>
  ),
  learnloft: () => (
    <Lockup mark={<LearnloftMark size={30} />} gap={6}>
      <span style={{ ...display, fontSize: 23, fontWeight: 700, color: '#2e1065', letterSpacing: -0.6 }}>learn<span style={{ color: '#7c3aed' }}>loft</span></span>
    </Lockup>
  ),
  apex: () => (
    <Lockup mark={<ApexMark size={34} />} gap={10}>
      <span className="flex flex-col">
        <span style={{ ...display, fontSize: 21, fontWeight: 700, letterSpacing: 4, color: '#fff' }}>APEX</span>
        <span style={{ fontSize: 8.5, letterSpacing: 2.4, marginTop: 3, color: '#eab308', fontWeight: 700 }}>CERTIFICATION INSTITUTE</span>
      </span>
    </Lockup>
  ),
  campus: () => (
    <Lockup mark={<CampusMark size={34} />} gap={10}>
      <span className="flex flex-col">
        <span style={{ ...display, fontSize: 23, fontWeight: 700, color: '#7f1d1d' }}>Campus Online</span>
        <span style={{ fontSize: 12, fontStyle: 'italic', marginTop: 2, color: '#6b5a4a' }}>School of Business · Port Halden</span>
      </span>
    </Lockup>
  ),
  tickerly: ({ light = false }: { light?: boolean }) => (
    <Lockup mark={<TickerlyMark size={28} />} gap={7}>
      <span style={{ ...display, fontSize: 22, fontWeight: 800, letterSpacing: -0.8, color: light ? '#fff' : '#0b3b2e' }}>tickerly</span>
    </Lockup>
  ),
  coincove: () => (
    <Lockup mark={<CoinCoveMark size={28} />} gap={8}>
      <span style={{ ...display, fontSize: 17, fontWeight: 900, letterSpacing: 2, background: 'linear-gradient(90deg,#d48bff,#5fe2ff)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>COINCOVE</span>
    </Lockup>
  ),
  gildedgull: () => (
    <Lockup mark={<GildedGullMark size={34} />} gap={10}>
      <span style={{ ...display, fontSize: 27, fontWeight: 700, fontStyle: 'italic', color: '#e9cd7c' }}>Gilded Gull</span>
    </Lockup>
  ),
  tallwind: () => (
    <Lockup mark={<TallwindMark size={28} />} gap={8}>
      <span style={{ ...display, fontSize: 24, fontWeight: 700, letterSpacing: 3, color: '#fff' }}>TALLWIND</span>
    </Lockup>
  ),
  ladderboards: () => (
    <Lockup mark={<LadderboardsMark size={28} />} gap={7}>
      <span style={{ ...display, fontSize: 19, fontWeight: 700, color: '#fff', letterSpacing: -0.3 }}>ladder<span style={{ color: '#f08a24' }}>boards</span></span>
    </Lockup>
  ),
  civic: () => (
    <Lockup mark={<CivicMark size={38} />} gap={10}>
      <span className="flex flex-col">
        <span style={{ ...display, fontSize: 20, fontWeight: 700, color: '#fff' }}>Civic Portal</span>
        <span style={{ fontSize: 11, marginTop: 3, color: '#c7d5ff' }}>City of Port Halden</span>
      </span>
    </Lockup>
  ),
};

/** Tab icons: the brand's mark, keyed by domain. */
export const SITE_MARKS: Record<string, (p: MarkProps) => ReactNode> = {
  'quarry.com': QuarryMark,
  'harborline.bank': HarborlineMark,
  'fernleaf.money': FernleafMark,
  'granitepeak.coop': GraniteMark,
  'dailyledger.news': LedgerMark,
  'rungs.jobs': RungsMark,
  'quickshift.work': QuickShiftMark,
  'linkwell.net': LinkwellMark,
  'taskforge.io': TaskforgeMark,
  'crateful.shop': CratefulMark,
  'swapyard.com': SwapyardMark,
  'nestfind.homes': NestfindMark,
  'wheelhouse.cars': WheelhouseMark,
  'shieldwise.co': ShieldwiseMark,
  'basketful.market': BasketfulMark,
  'learnloft.edu': LearnloftMark,
  'apexcert.org': ApexMark,
  'campusonline.edu': CampusMark,
  'tickerly.com': TickerlyMark,
  'coincove.io': CoinCoveMark,
  'gildedgull.bet': GildedGullMark,
  'tallwind.bet': TallwindMark,
  'ladderboards.net': LadderboardsMark,
  'backroom.ladderboards.net': LadderboardsMark,
  'civic.gov.ph': CivicMark,
};

/** Stable shape number for a company id, so its site header and its browser tab show the same mark. */
export function companyShape(id: string): number {
  let h = 7;
  for (const ch of id) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
  return h % 6;
}

/** A generated mark for an employer: one of six shapes in the company colour with its initials. */
export function CompanyMark({ name, color, seed, size = 34 }: { name: string; color: string; seed: number; size?: number }) {
  const initials = name.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  const shape = seed % 6;
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      {shape === 0 && <rect width="32" height="32" rx="7" fill={color} />}
      {shape === 1 && <circle cx="16" cy="16" r="16" fill={color} />}
      {shape === 2 && <path d="M16 0 30 8v16l-14 8-14-8V8Z" fill={color} />}
      {shape === 3 && <path d="M16 0 32 16 16 32 0 16Z" fill={color} />}
      {shape === 4 && <><rect width="32" height="32" rx="2" fill={color} /><path d="M0 24h32v8H0Z" fill="#000" opacity=".2" /></>}
      {shape === 5 && <path d="M4 0h24q4 0 4 4v18q0 10-16 10T0 22V4q0-4 4-4Z" fill={color} />}
      <text x="16" y={shape === 4 ? 19 : 21} textAnchor="middle" fontFamily="var(--site-display)" fontWeight="700" fontSize={initials.length > 1 ? 13 : 16} fill="#fff" letterSpacing=".5">{initials}</text>
    </svg>
  );
}
