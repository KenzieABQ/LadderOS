import { useCallback, useEffect, useState } from 'react';
import { BootScreen, LoginScreen, SetupWizard } from './os/Boot';
import { Desktop } from './os/Desktop';
import { LegacyScreen } from './os/Legacy';
import { useGame } from './store/game';
import { useOS } from './store/os';
import './apps/registry';
import type { MatchTicket } from './online/MatchDialog';
import { callMatch, forgetToken } from './online/api';

type Phase = 'boot' | 'login' | 'setup' | 'desktop';

export default function App() {
  const [phase, setPhase] = useState<Phase>('boot');
  const [match, setMatch] = useState<MatchTicket | null>(null);
  const slot = useGame((s) => s.slot);
  const quit = useGame((s) => s.quit);
  const retired = useGame((s) => !!s.game?.retired);

  const enterDesktop = useCallback(() => {
    const s = useGame.getState().slot;
    if (s) useOS.getState().restore(s);
    setPhase('desktop');
  }, []);

  useEffect(() => {
    if (phase === 'desktop' && !slot) setPhase('login');
  }, [phase, slot]);

  if (phase === 'boot') return <BootScreen onDone={() => setPhase('login')} />;
  if (phase === 'login') return <LoginScreen onLoaded={enterDesktop} onNew={() => { setMatch(null); setPhase('setup'); }} onMatch={(t) => { setMatch(t); setPhase('setup'); }} />;
  if (phase === 'setup') {
    const leave = () => {
      // backing out of setup gives the seat back so the match does not keep an empty player
      if (match) {
        void callMatch({ action: 'leave', code: match.view.room.code, id: match.me.id, token: match.me.token }).catch(() => undefined);
        forgetToken(match.view.room.code, match.me.id);
      }
      setMatch(null);
      setPhase('login');
    };
    return <SetupWizard key={match?.me.id ?? 'solo'} match={match} onDone={() => { setMatch(null); useOS.getState().reset(); enterDesktop(); }} onBack={leave} />;
  }
  const logout = () => {
    const s = useGame.getState().slot;
    if (s) useOS.getState().persist(s);
    quit();
    useOS.getState().reset();
    setPhase('login');
  };
  if (retired) return <LegacyScreen onContinue={() => { useOS.getState().reset(); enterDesktop(); }} onLogout={logout} />;
  return <Desktop onLogout={logout} />;
}
