// tallwind.bet: fictional instant games. Play money only, formulas published.
import type { ReactNode } from 'react';
import { PiLightningFill, PiCardsFill, PiWalletFill, PiSigmaFill, PiShieldCheckFill, PiFileTextFill, PiChartLineUpFill } from 'react-icons/pi';
import type { SiteProps } from '../types';
import { useGame } from '../../store/game';
import { NotFound } from '../kit';
import { ReadMarker } from '../banks/Harborline';
import { Gate, Cashier, SafePlay, Card, PanelTitle, type Theme } from './common';
import { CasinoShell, Lobby, SignedIn, type SiteCfg } from './shell';
import { Kite, Dice, Pegfall, Mines, Limbo, HiLo } from './windGames';
import { diceMultiple, pegExactRTP, pegBinChance, minesExactRTP, minesMultiplier, hiloChance } from '../../engine/casino/games';
import { KITE_EDGE, KITE_MAX, DICE_EDGE, PEG_ROWS, PEG_MULTS, MINES_EDGE, LIMBO_EDGE, HILO_EDGE, type PegRisk } from '../../config/casino';
import { Logos } from '../logos';

const T: Theme = {
  brand: 'Tallwind', accent: '#1fb4ff', onAccent: '#00121f', bg: '#0f1923', side: '#13202c', card: '#182836', raised: '#213444',
  line: '#243a4c', text: '#eaf2ff', muted: '#8aa0b8', win: '#22e08d', lose: '#ff5c7a', cashier: '/wallet',
};
const pct = (x: number) => (x * 100).toFixed(2) + '%';

const CFG: SiteCfg = {
  t: T,
  logo: <Logos.tallwind />,
  provider: 'Tallwind Originals',
  games: [
    { id: 'kite', path: '/kite', name: 'Kite', art: 'kite', cat: 'multiplier', rtp: KITE_EDGE, blurb: 'Crash game: watch the multiplier climb, cash out before the string snaps.', history: 'Kite', tag: 'Hot' },
    { id: 'mines', path: '/mines', name: 'Mines', art: 'mines', cat: 'pick', rtp: MINES_EDGE, blurb: 'Find gems, dodge mines, cash out any time.', history: 'Mines', tag: 'New' },
    { id: 'dice', path: '/dice', name: 'Dice', art: 'dice', cat: 'multiplier', rtp: DICE_EDGE, blurb: 'Pick your own odds from 2% to 95%.', history: 'Dice' },
    { id: 'pegfall', path: '/pegfall', name: 'Pegfall', art: 'pegfall', cat: 'multiplier', rtp: pegExactRTP('medium'), blurb: 'Plinko-style: twelve rows of pegs, thirteen bins.', history: 'Pegfall' },
    { id: 'limbo', path: '/limbo', name: 'Limbo', art: 'limbo', cat: 'multiplier', rtp: LIMBO_EDGE, blurb: 'Set a target multiplier. Reach it and win.', history: 'Limbo', tag: 'New' },
    { id: 'hilo', path: '/hilo', name: 'Hi-Lo', art: 'hilo', cat: 'pick', rtp: HILO_EDGE, blurb: 'Higher or lower? Chain right guesses, cash out when you like.', history: 'Hi-Lo', tag: 'New' },
  ],
  cats: [
    { id: 'multiplier', label: 'Multiplier games', icon: PiChartLineUpFill },
    { id: 'pick', label: 'Pick & cash out', icon: PiCardsFill },
  ],
  banners: [
    { kicker: 'Tallwind Originals', title: 'Six games, every formula published', sub: 'Crash, mines, dice, plinko, limbo and hi-lo.', cta: 'See the maths', to: '/fair', art: 'pegfall', from: '#6d28d9', via: '#1e0b4a' },
    { kicker: 'New', title: 'Mines', sub: 'Pick 1 to 24 mines. Every gem raises the multiplier.', cta: 'Play Mines', to: '/mines', art: 'mines', from: '#047857', via: '#022c22' },
    { kicker: 'No bonus, no strings', title: 'Your deposit stays yours', sub: 'We do not offer bonuses, so there is never wagering on your money.', cta: 'Open wallet', to: '/wallet', art: 'kite', from: '#0369a1', via: '#0c1f3a' },
    { kicker: 'New', title: 'Hi-Lo', sub: 'Higher or lower? A tie counts for you.', cta: 'Play Hi-Lo', to: '/hilo', art: 'hilo', from: '#c2410c', via: '#431407' },
    { kicker: 'Limits', title: 'Set a break in one click', sub: 'Shared with every casino in Port Halden.', cta: 'Your limits', to: '/limits', art: 'limbo', from: '#1d4ed8', via: '#0b1a4a' },
  ],
  account: [
    { label: 'Wallet', to: '/wallet', icon: PiWalletFill },
    { label: 'How the odds work', to: '/fair', icon: PiSigmaFill },
    { label: 'Limits', to: '/limits', icon: PiShieldCheckFill },
    { label: 'Terms', to: '/terms', icon: PiFileTextFill },
  ],
  footer: <>Tallwind · instant games for Port Halden. A fictional site inside the game: play money only, no real money, prizes or cash-out. Every game returns {pct(KITE_EDGE)} to {pct(DICE_EDGE)} of what you stake over time.</>,
};

const GAMES: Record<string, (x: { p: SiteProps; cfg: SiteCfg }) => ReactNode> = {
  '/kite': Kite, '/dice': Dice, '/pegfall': Pegfall, '/mines': Mines, '/limbo': Limbo, '/hilo': HiLo,
};

export function TallwindSite(p: SiteProps) {
  const { path, go, session } = p;
  const g = useGame((s) => s.game!);
  const Game = GAMES[path];
  let page;
  if (path === '/') page = <Lobby cfg={CFG} p={p} intro={<Intro />} />;
  else if (Game) page = <Gate p={p} t={T}><Game p={p} cfg={CFG} /></Gate>;
  else if (path === '/signin') page = <Gate p={p} t={T}><SignedIn p={p} t={T} /></Gate>;
  else if (path === '/wallet') page = session && g.casino[p.domain] ? <Cashier p={p} t={T} allowBonus={false} /> : <Gate p={p} t={T}><div /></Gate>;
  else if (path === '/fair') page = <Fair />;
  else if (path === '/limits') page = <SafePlay t={T} />;
  else if (path === '/terms') page = <Terms />;
  else page = <NotFound go={go} home="/" brand="Tallwind" color={T.accent} />;
  return <CasinoShell cfg={CFG} p={p}>{page}</CasinoShell>;
}

function Intro() {
  return (
    <section className="mt-8 grid grid-cols-3 gap-4">
      {[
        [PiSigmaFill, 'Formulas, not promises', 'Every game page shows the maths that decides the result.'],
        [PiLightningFill, 'Instant rounds', 'Most rounds take a second. That is exactly why limits matter.'],
        [PiShieldCheckFill, 'Shared limits', 'Your daily stake limit is shared with every Port Halden casino.'],
      ].map(([Icon, h, b]) => {
        const I = Icon as typeof PiSigmaFill;
        return <Card key={h as string} t={T}><PanelTitle t={T} icon={<I size={18} />}>{h as string}</PanelTitle><p className="mt-1 text-[12.5px]" style={{ color: T.muted }}>{b as string}</p></Card>;
      })}
    </section>
  );
}

// ================================================================ odds explained
function Fair() {
  const xs = [1.01, 1.5, 2, 3, 5, 10, 100];
  const th = 'py-1.5 font-semibold';
  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-[28px] font-black"><PiSigmaFill size={26} color={T.accent} /> How the odds work</h1>
        <p className="text-[13.5px]" style={{ color: T.muted }}>Return to player (RTP) is what a game pays back, on average, per dollar staked. Each number below is exact and is also checked by simulating more than a million rounds.</p>
      </div>
      <Card t={T}>
        <PanelTitle t={T}>Kite · RTP {pct(KITE_EDGE)}</PanelTitle>
        <p className="mt-1 text-[13px]" style={{ color: T.muted }}>When the kite launches, the multiplier where it falls is already decided: a random number u from 0 to 1 gives {KITE_EDGE} ÷ (1 − u), rounded down to the cent. The chance it is still flying at x is {KITE_EDGE} ÷ x. Maximum {KITE_MAX}×.</p>
        <table className="mt-2 w-full text-[13px]">
          <thead><tr className="text-left" style={{ color: T.muted }}><th className={th}>Cash out at</th><th className="text-right">Chance you get there</th><th className="text-right">Average return</th></tr></thead>
          <tbody>{xs.map((x) => <tr key={x} className="border-t" style={{ borderColor: T.line }}><td className="py-1">{x}×</td><td className="text-right">{pct(Math.min(1, KITE_EDGE / x))}</td><td className="text-right">{pct(Math.min(1, KITE_EDGE / x) * x)}</td></tr>)}</tbody>
        </table>
      </Card>
      <Card t={T}>
        <PanelTitle t={T}>Mines · RTP {pct(MINES_EDGE)}</PanelTitle>
        <p className="mt-1 text-[13px]" style={{ color: T.muted }}>With m mines, the multiplier after k gems is {MINES_EDGE} × C(25, k) ÷ C(25 − m, k), rounded down to the cent. That is exactly one over the chance of getting that far, times {MINES_EDGE}.</p>
        <table className="mt-2 w-full text-[13px]">
          <thead><tr className="text-left" style={{ color: T.muted }}><th className={th}>Mines</th>{[1, 2, 3, 5, 8].map((k) => <th key={k} className="text-right">{k} gem{k > 1 ? 's' : ''}</th>)}</tr></thead>
          <tbody>{[1, 3, 5, 10, 20].map((m) => <tr key={m} className="border-t" style={{ borderColor: T.line }}><td className="py-1">{m}</td>{[1, 2, 3, 5, 8].map((k) => <td key={k} className="text-right" title={k <= 25 - m ? `returns ${pct(minesExactRTP(m, k))}` : ''}>{k <= 25 - m ? `${minesMultiplier(m, k)}×` : '·'}</td>)}</tr>)}</tbody>
        </table>
      </Card>
      <Card t={T}>
        <PanelTitle t={T}>Dice · RTP {pct(DICE_EDGE)}</PanelTitle>
        <p className="mt-1 text-[13px]" style={{ color: T.muted }}>Payout multiple = {DICE_EDGE} × 100 ÷ win chance, rounded down to four decimals. A 50% roll pays {diceMultiple(50)}×, a 10% roll pays {diceMultiple(10)}×, a 90% roll pays {diceMultiple(90)}×.</p>
      </Card>
      <Card t={T}>
        <PanelTitle t={T}>Limbo · RTP {pct(LIMBO_EDGE)}</PanelTitle>
        <p className="mt-1 text-[13px]" style={{ color: T.muted }}>The result is {LIMBO_EDGE} ÷ (1 − u), rounded down to the cent. You win your target × stake when the result reaches your target, which happens with chance {LIMBO_EDGE} ÷ target.</p>
      </Card>
      <Card t={T}>
        <PanelTitle t={T}>Hi-Lo · RTP {pct(HILO_EDGE)}</PanelTitle>
        <p className="mt-1 text-[13px]" style={{ color: T.muted }}>Every card is drawn from a fresh 52-card deck. "Higher or same" than a card of rank r (ace = 1, king = 13) wins with chance (14 − r) ÷ 13; "lower or same" with r ÷ 13. Your multiplier starts at {HILO_EDGE} and is divided by the chance of each right guess. A 7 gives {pct(hiloChance(7, 'higher'))} either way.</p>
      </Card>
      <Card t={T}>
        <PanelTitle t={T}>Pegfall</PanelTitle>
        <p className="mt-1 text-[13px]" style={{ color: T.muted }}>Twelve 50/50 bounces. Landing in bin k has the chance of k rights out of 12: C(12, k) ÷ 4,096.</p>
        <table className="mt-2 w-full text-[12.5px]">
          <thead><tr className="text-left" style={{ color: T.muted }}><th className={th}>Bin</th><th className="text-right">Chance</th>{(Object.keys(PEG_MULTS) as PegRisk[]).map((k) => <th key={k} className="text-right capitalize">{k} · {pct(pegExactRTP(k))}</th>)}</tr></thead>
          <tbody>{[...Array(PEG_ROWS + 1)].map((_, k) => <tr key={k} className="border-t" style={{ borderColor: T.line }}><td className="py-0.5">{k}</td><td className="text-right">{(pegBinChance(k) * 100).toFixed(3)}%</td>{(Object.keys(PEG_MULTS) as PegRisk[]).map((r) => <td key={r} className="text-right">{PEG_MULTS[r][k]}×</td>)}</tr>)}</tbody>
        </table>
      </Card>
    </div>
  );
}

function Terms() {
  const act = useGame((s) => s.act);
  const P = ({ n, title, children }: { n: number; title: string; children: ReactNode }) => <p className="mt-2"><b style={{ color: T.text }}>{n}. {title}.</b> {children}</p>;
  return (
    <div className="mx-auto max-w-[760px] text-[13px] leading-relaxed" style={{ color: T.muted }}>
      <h1 className="text-[28px] font-black" style={{ color: T.text }}>Terms</h1>
      <P n={1} title="Play money">Tallwind balances come from your in-game bank. Nothing can be bought with real money, won as a real prize or cashed out of the game.</P>
      <P n={2} title="No bonuses">We do not offer deposit bonuses, so there are never wagering requirements on your money.</P>
      <P n={3} title="Limits">Daily stake limits and the daily win stop are shared with every Port Halden casino and depend on your career stage.</P>
      <P n={4} title="Rounds left open">If you leave while a kite is flying, it is settled the next time you open Kite or overnight; auto cash-out applies if you set one. Open Mines and Hi-Lo rounds cash out overnight at their current multiplier, or return the stake if nothing was played.</P>
      <P n={5} title="Withdrawals">Withdrawals reach your bank in 1 to 3 days.</P>
      <P n={6} title="Breaks">A break set on the Limits page closes every casino to you and cannot be shortened.</P>
      <P n={7} title="Other players">Wins and bets from other players shown in the lobby are illustrations generated with the same odds as your games. They are not real people.</P>
      <ReadMarker onSeen={() => act((s) => { s.flags['readTerms_tallwind.bet'] = true; }, { quiet: true })} />
    </div>
  );
}
