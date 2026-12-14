// Small building blocks shared by in-game websites. Each site still has its own layout and brand.
import { useState, type ReactNode, type CSSProperties } from 'react';
import { KeyRound, Lock } from './iconsets/bs';
import { useGame } from '../store/game';
import { signIn, signUp, requestReset, resetPassword, savePassword } from '../engine/accounts';
import type { SiteProps } from './types';

export function A({ to, go, children, className = '', style }: { to: string; go: (u: string) => void; children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <a href={'#' + to} className={`cursor-pointer ${className}`} style={style} onClick={(e) => { e.preventDefault(); go(to); }}>
      {children}
    </a>
  );
}

export function NotFound({ go, home, brand, color = '#334' }: { go: (u: string) => void; home: string; brand: string; color?: string }) {
  return (
    <div className="flex flex-col items-center px-6 py-24 text-center">
      <div className="text-[64px] font-black leading-none" style={{ color }}>404</div>
      <div className="mt-2 text-[18px] font-semibold">This page does not exist on {brand}.</div>
      <div className="mt-1 text-[13px] opacity-70">The link may be old, or the address has a typo.</div>
      <button className="mt-6 rounded-lg px-4 py-2 text-[13px] font-semibold text-white" style={{ background: color }} onClick={() => go(home)}>Back to {brand}</button>
    </div>
  );
}

type AuthMode = 'signin' | 'signup' | 'forgot' | 'reset';

/**
 * Sign-in / sign-up / password reset forms wired to the engine. Styling comes from the site via classes.
 * Never asks for real-world details: just a username and a password for this fictional site.
 */
export function AuthBox({ p, brand, color, allowSignup = true, onSignedIn, initial = 'signin', className = '' }: { p: SiteProps; brand: string; color: string; allowSignup?: boolean; onSignedIn?: () => void; initial?: AuthMode; className?: string }) {
  const act = useGame((s) => s.act);
  const saved = useGame((s) => s.game!.browser.savedPasswords[p.domain]);
  const acc = useGame((s) => s.game!.siteAccounts[p.domain]);
  const [mode, setMode] = useState<AuthMode>(initial === 'signup' && acc ? 'signin' : initial);
  const [user, setUser] = useState('');
  const [pw, setPw] = useState('');
  const [code, setCode] = useState('');
  const [remember, setRemember] = useState(true);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const input = 'w-full rounded-md border border-black/15 bg-white px-3 py-2 text-[13.5px] text-[#111] outline-none focus:border-black/40';

  const submit = () => {
    if (mode === 'signin') {
      const r = act((s) => signIn(s, p.domain, user, pw), { quiet: true });
      setMsg({ ok: r.ok, text: r.message });
      if (r.ok) {
        if (remember) act((s) => savePassword(s, p.domain, user, pw), { quiet: true });
        p.setSession(user.trim().toLowerCase());
        onSignedIn?.();
      }
    } else if (mode === 'signup') {
      const r = act((s) => signUp(s, p.domain, user, pw), { quiet: true });
      setMsg({ ok: r.ok, text: r.message });
      if (r.ok) {
        if (remember) act((s) => savePassword(s, p.domain, user, pw), { quiet: true });
        p.setSession(user.trim().toLowerCase());
        onSignedIn?.();
      }
    } else if (mode === 'forgot') {
      const r = act((s) => requestReset(s, p.domain, brand), { quiet: true });
      setMsg({ ok: r.ok, text: r.message });
      if (r.ok) setMode('reset');
    } else {
      const r = act((s) => resetPassword(s, p.domain, code, pw), { quiet: true });
      setMsg({ ok: r.ok, text: r.message });
      if (r.ok) { setMode('signin'); setPw(''); }
    }
  };

  return (
    <form className={`text-[#111] ${className}`} onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <div className="mb-3 text-[19px] font-bold">{mode === 'signin' ? `Sign in to ${brand}` : mode === 'signup' ? `Create your ${brand} account` : 'Reset your password'}</div>
      {mode === 'signin' && saved && (
        <button type="button" className="mb-3 flex w-full items-center gap-2 rounded-md border border-dashed border-black/25 bg-black/[0.03] px-3 py-2 text-left text-[12.5px] hover:bg-black/[0.06]" onClick={() => { setUser(saved.username); setPw(saved.password); }}>
          <KeyRound size={14} /> Use saved password for <b>{saved.username}</b>
        </button>
      )}
      {(mode === 'signin' || mode === 'signup') && (
        <>
          <label className="mb-1 block text-[12px] font-semibold opacity-70">Username</label>
          <input className={input + ' mb-3'} value={user} onChange={(e) => setUser(e.target.value)} autoComplete="off" />
          <label className="mb-1 block text-[12px] font-semibold opacity-70">Password</label>
          <input className={input + ' mb-2'} type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="off" />
          {mode === 'signup' && <div className="mb-2 text-[11.5px] opacity-60">At least 8 characters with a number. Never reuse your real passwords in a game.</div>}
          <label className="mb-3 flex items-center gap-2 text-[12.5px]"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Save password in browser</label>
        </>
      )}
      {mode === 'forgot' && <div className="mb-3 text-[13px] opacity-80">We will mail a 6-digit verification code to the address on your {brand} account.</div>}
      {mode === 'reset' && (
        <>
          <label className="mb-1 block text-[12px] font-semibold opacity-70">6-digit code from your Mail</label>
          <input className={input + ' mb-3 tracking-[0.3em]'} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
          <label className="mb-1 block text-[12px] font-semibold opacity-70">New password</label>
          <input className={input + ' mb-3'} type="password" value={pw} onChange={(e) => setPw(e.target.value)} />
        </>
      )}
      {msg && <div className={`mb-3 rounded-md px-3 py-2 text-[12.5px] ${msg.ok ? 'bg-[#e6f6ec] text-[#17663a]' : 'bg-[#fdeaea] text-[#a12a2a]'}`}>{msg.text}</div>}
      <button type="submit" className="w-full rounded-md py-2.5 text-[13.5px] font-semibold text-white" style={{ background: color }}>
        {mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send code' : 'Set new password'}
      </button>
      <div className="mt-3 flex justify-between text-[12.5px]">
        {mode === 'signin' ? (
          <>
            <button type="button" className="underline opacity-80" onClick={() => { setMode('forgot'); setMsg(null); }}>Forgot password?</button>
            {allowSignup && !acc && <button type="button" className="font-semibold underline" onClick={() => { setMode('signup'); setMsg(null); }}>Create account</button>}
          </>
        ) : (
          <button type="button" className="underline opacity-80" onClick={() => { setMode('signin'); setMsg(null); }}>Back to sign in</button>
        )}
      </div>
      <div className="mt-4 flex items-center gap-1.5 text-[11px] opacity-50"><Lock size={11} /> Fictional site. Never enter real personal or payment details.</div>
    </form>
  );
}

export const usd = (n: number, signed = false) => (signed && n > 0 ? '+' : n < 0 ? '−' : '') + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
