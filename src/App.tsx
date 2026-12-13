import { useCallback, useEffect, useState } from 'react';
import { BootScreen, LoginScreen, SetupWizard } from './os/Boot';
import { Desktop } from './os/Desktop';
import { LegacyScreen } from './os/Legacy';
import { useGame } from './store/game';
import { useOS } from './store/os';
import './apps/registry';

type Phase = 'boot' | 'login' | 'setup' | 'desktop';

export default function App() {
  const [phase, setPhase] = useState<Phase>('boot');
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
  if (phase === 'login') return <LoginScreen onLoaded={enterDesktop} onNew={() => setPhase('setup')} />;
  if (phase === 'setup') return <SetupWizard onDone={() => { useOS.getState().reset(); enterDesktop(); }} onBack={() => setPhase('login')} />;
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
