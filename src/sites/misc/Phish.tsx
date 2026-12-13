import { useState } from 'react';
import { useGame } from '../../store/game';
import { phishCapture } from '../../engine/accounts';
import type { SiteProps } from '../types';

const FAKES: Record<string, { real: string; brand: string; color: string }> = {
  'harb0rline-secure.com': { real: 'harborline.bank', brand: 'Harborline Bank', color: '#1d4e89' },
  'fernleaf-verify.net': { real: 'fernleaf.money', brand: 'Fernleaf', color: '#1f9d6b' },
  'granitepeak-alerts.info': { real: 'granitepeak.coop', brand: 'Granite Peak CU', color: '#7a4a2a' },
};

/** Look-alike phishing pages. They copy the brand badly and only ever ask for the in-game login. */
export function PhishSite(p: SiteProps) {
  const act = useGame((s) => s.act);
  const fake = FAKES[p.domain];
  const [user, setUser] = useState('');
  const [pw, setPw] = useState('');
  const [done, setDone] = useState(false);
  const [secs] = useState(() => 23 * 60 + 41);
  if (!fake) return null;
  return (
    <div className="min-h-full bg-[#eef0f3] text-[#111]" style={{ fontFamily: 'Arial, sans-serif' }}>
      <div className="px-6 py-3 text-white" style={{ background: fake.color }}>
        <span className="text-[20px] font-bold">{fake.brand}</span> <span className="text-[12px] opacity-80">Secure Verificaton Center</span>
      </div>
      <div className="mx-auto mt-10 w-[420px] bg-white p-7 shadow">
        {done ? (
          <>
            <div className="text-[20px] font-bold text-[#17663a]">✔ Verification complete</div>
            <p className="mt-2 text-[13.5px]">Thank you. Your account is now verified and will not be suspended. You may close this window.</p>
          </>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); act((s) => phishCapture(s, fake.real, user, pw), { quiet: true }); setDone(true); }}>
            <div className="mb-3 rounded bg-[#fff3cd] p-3 text-[13px] text-[#7a5b00]">⚠ Your account has been temporarly locked due to suspicous activity. Verify within <b>{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}</b> hours to avoid permanent closure!!</div>
            <label className="text-[12px] font-bold">Online banking username</label>
            <input className="mb-3 mt-1 w-full border border-[#999] px-2 py-1.5 text-[14px]" value={user} onChange={(e) => setUser(e.target.value)} />
            <label className="text-[12px] font-bold">Password</label>
            <input className="mb-4 mt-1 w-full border border-[#999] px-2 py-1.5 text-[14px]" type="password" value={pw} onChange={(e) => setPw(e.target.value)} />
            <button className="w-full py-2 text-[14px] font-bold text-white" style={{ background: fake.color }}>VERIFY NOW</button>
            <div className="mt-3 text-[11px] text-[#666]">© {fake.brand} 2O24. All right reserved.</div>
          </form>
        )}
      </div>
    </div>
  );
}

export const PHISH_DOMAINS = Object.keys(FAKES);
