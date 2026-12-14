// gildedgull.bet: a fictional harbour-front casino. Play money only.
import type { ReactNode } from 'react';
import { PiCherriesFill, PiSpadeFill, PiTicketFill, PiWalletFill, PiGiftFill, PiScalesFill, PiShieldCheckFill, PiFileTextFill } from 'react-icons/pi';
import type { SiteProps } from '../types';
import { useGame } from '../../store/game';
import { A, NotFound, usd } from '../kit';
import { ReadMarker } from '../banks/Harborline';
import { Gate, Cashier, SafePlay, Card, PanelTitle, type Theme } from './common';
import { CasinoShell, Lobby, SignedIn, type SiteCfg } from './shell';
import { GameArt } from './art';
import { Slots, Blackjack, Roulette, Baccarat, Keno, CaptainsWheel, Scratch, SYM, SYMBOLS } from './gullGames';
import {
  slotsExactRTP, rouletteExactRTP, scratchExactRTP, kenoExactRTP, kenoHitChance, wheelExactRTP, baccaratExactRTP, baccaratOdds,
} from '../../engine/casino/games';
import { SLOT_STRIP, SLOT_PAYS, SCRATCH_TICKETS, BONUS_MAX, BONUS_WAGER_MULT, KENO_PAYS, WHEEL_SEGMENTS, BACCARAT_PAYS, type SlotSymbol, type ScratchKind, type WheelRisk } from '../../config/casino';
import { Logos } from '../logos';

const T: Theme = {
  brand: 'Gilded Gull', accent: '#e7b53c', onAccent: '#1c1404', bg: '#0e1519', side: '#121c21', card: '#17242a', raised: '#1f2f37',
  line: '#26383f', text: '#f3efe4', muted: '#8fa3a8', win: '#34d399', lose: '#f87171', cashier: '/cashier',
};
const pct = (x: number) => (x * 100).toFixed(2) + '%';

const CFG: SiteCfg = {
  t: T,
  logo: <Logos.gildedgull />,
  provider: 'Gull Originals',
  games: [
    { id: 'slots', path: '/slots', name: 'Harbour Reels', art: 'slots', cat: 'slots', rtp: slotsExactRTP(), blurb: 'Three reels, five lines, one golden gull.', history: 'Harbour Reels', tag: 'Hot' },
    { id: 'blackjack', path: '/blackjack', name: 'Gull 21', art: 'blackjack', cat: 'table', rtp: 0.953, blurb: 'Blackjack pays 2 to 1. A dealer 22 pushes.', history: 'Gull 21' },
    { id: 'roulette', path: '/roulette', name: 'Double-Zero Wheel', art: 'roulette', cat: 'table', rtp: rouletteExactRTP(), blurb: 'Roulette with 38 pockets: 0, 00 and 1 to 36.', history: 'Double-Zero Wheel' },
    { id: 'baccarat', path: '/baccarat', name: 'Gull Baccarat', art: 'baccarat', cat: 'table', rtp: baccaratExactRTP('banker'), blurb: 'Punto banco: Player, Banker or Tie.', history: 'Gull Baccarat', tag: 'New' },
    { id: 'keno', path: '/keno', name: 'Harbour Keno', art: 'keno', cat: 'instant', rtp: kenoExactRTP(10), blurb: 'Pick up to ten of forty numbers. Ten are drawn. Lottery keno.', history: 'Harbour Keno', tag: 'New' },
    { id: 'wheel', path: '/wheel', name: "Captain's Wheel", art: 'wheel', cat: 'instant', rtp: wheelExactRTP('low'), blurb: 'A money wheel with thirty segments and three risk levels.', history: "Captain's Wheel", tag: 'New' },
    { id: 'scratch', path: '/scratch', name: 'Scratch Gulls', art: 'scratch', cat: 'instant', rtp: scratchExactRTP('penny'), blurb: 'Scratch cards: match three amounts. From $2.', history: 'Scratch Gulls' },
  ],
  cats: [
    { id: 'slots', label: 'Slots', icon: PiCherriesFill },
    { id: 'table', label: 'Table games', icon: PiSpadeFill },
    { id: 'instant', label: 'Keno, wheel & scratch', icon: PiTicketFill },
  ],
  banners: [
    { kicker: 'Welcome offer', title: '100% match up to $100', sub: 'On your first deposit at Gilded Gull.', small: `${BONUS_WAGER_MULT}× wagering on the bonus before any withdrawal, your own money included. On $100 that costs about $150 on average.`, cta: 'Read the offer', to: '/promotions', art: 'slots', from: '#7b2cbf', via: '#2a0b3f' },
    { kicker: 'New table', title: 'Gull Baccarat', sub: 'Player, Banker or Tie. Fresh shoe every hand.', cta: 'Play now', to: '/baccarat', art: 'baccarat', from: '#a4133c', via: '#3a0418' },
    { kicker: 'New', title: "Captain's Wheel", sub: 'Thirty segments, three risk levels, one spin.', cta: 'Spin it', to: '/wheel', art: 'wheel', from: '#0f766e', via: '#042f2e' },
    { kicker: 'Every number printed', title: 'Odds on the wall', sub: 'The exact return of every game, worked out and tested.', cta: 'See the odds', to: '/rules', art: 'roulette', from: '#b45309', via: '#3b1a05' },
    { kicker: 'Play safe', title: 'Take a break any time', sub: 'Your limits grow with your career, never with your losses.', cta: 'Your limits', to: '/limits', art: 'keno', from: '#1d4ed8', via: '#0b1a4a' },
  ],
  account: [
    { label: 'Wallet', to: '/cashier', icon: PiWalletFill },
    { label: 'Promotions', to: '/promotions', icon: PiGiftFill },
    { label: 'Odds & rules', to: '/rules', icon: PiScalesFill },
    { label: 'Play safe', to: '/limits', icon: PiShieldCheckFill },
    { label: 'Terms', to: '/terms', icon: PiFileTextFill },
  ],
  footer: <>Gilded Gull · Pier 4, Port Halden. A fictional casino inside the game: play money only, no real money, prizes or cash-out. Over 18s. Every game returns between 92% and 97% of what is staked over time.</>,
};

const GAMES: Record<string, (x: { p: SiteProps; cfg: SiteCfg }) => ReactNode> = {
  '/slots': Slots, '/blackjack': Blackjack, '/roulette': Roulette, '/baccarat': Baccarat, '/keno': Keno, '/wheel': CaptainsWheel, '/scratch': Scratch,
};

export function GildedGullSite(p: SiteProps) {
  const { path, go, session } = p;
  const g = useGame((s) => s.game!);
  const Game = GAMES[path];
  let page;
  if (path === '/') page = <Lobby cfg={CFG} p={p} intro={<Intro />} />;
  else if (Game) page = <Gate p={p} t={T}><Game p={p} cfg={CFG} /></Gate>;
  else if (path === '/signin') page = <Gate p={p} t={T}><SignedIn p={p} t={T} /></Gate>;
  else if (path === '/cashier') page = session && g.casino[p.domain] ? <Cashier p={p} t={T} allowBonus /> : <Gate p={p} t={T}><div /></Gate>;
  else if (path === '/promotions') page = <Promotions p={p} />;
  else if (path === '/rules') page = <Rules />;
  else if (path === '/limits') page = <SafePlay t={T} />;
  else if (path === '/terms') page = <Terms />;
  else page = <NotFound go={go} home="/" brand="Gilded Gull" color={T.accent} />;
  return <CasinoShell cfg={CFG} p={p}>{page}</CasinoShell>;
}

function Intro() {
  return (
    <section className="mt-8 grid grid-cols-[1.3fr_1fr] gap-4">
      <Card t={T}>
        <div className="font-serif text-[22px] font-bold" style={{ color: T.accent }}>An evening on the pier, with the odds printed on the wall.</div>
        <p className="mt-2 text-[13px]" style={{ color: T.muted }}>Every Gilded Gull game shows its exact return to player. The house keeps between 3% and 8% of everything staked over time, so play for the fun of it, not for the rent.</p>
      </Card>
      <Card t={T}>
        <div className="text-[14px] font-bold">House edge, game by game</div>
        <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[12.5px]">
          {CFG.games.map((x) => <div key={x.id} className="flex justify-between"><span style={{ color: T.muted }}>{x.name}</span><b>{pct(1 - x.rtp)}</b></div>)}
        </div>
      </Card>
    </section>
  );
}

function Promotions({ p }: { p: SiteProps }) {
  const bonusUsed = useGame((s) => !!s.game!.flags['bonus_gildedgull.bet']);
  return (
    <div className="space-y-4">
      <h1 className="font-serif text-[28px] font-bold">Promotions</h1>
      <div className="relative grid grid-cols-[1fr_220px] overflow-hidden rounded-xl" style={{ background: 'linear-gradient(120deg,#7b2cbf,#2a0b3f)' }}>
        <div className="p-6">
          <div className="text-[11px] font-black uppercase tracking-[0.16em] text-white/75">Welcome offer {bonusUsed && '· already used'}</div>
          <div className="mt-1 font-serif text-[30px] font-black text-white">100% match up to ${BONUS_MAX}</div>
          <p className="mt-2 max-w-[520px] text-[13.5px] text-white/85">Tick the bonus box on your first deposit in the wallet and we add the same amount as bonus money, up to ${BONUS_MAX}.</p>
          <A to="/cashier" go={p.go} className="mt-4 inline-block rounded-md bg-white px-5 py-2.5 text-[13.5px] font-black text-[#2a0b3f]">Go to the wallet</A>
        </div>
        <div className="relative"><GameArt id="slots" /></div>
      </div>
      <Card t={T}>
        <PanelTitle t={T} icon={<PiScalesFill size={18} />}>What the offer really costs</PanelTitle>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px]">
          <li>Bonus money is spent before your own, and winnings made with it stay locked as bonus.</li>
          <li>You must stake {BONUS_WAGER_MULT}× the bonus before you can withdraw <b>anything</b>, your own deposit included.</li>
          <li>On a $100 bonus that is $3,000 of bets. At a 5% house edge those bets cost about $150 on average, more than the bonus is worth.</li>
          <li>You can cancel a bonus at any time in the wallet (terms §14.3). The bonus and its locked winnings are removed and your own money is free again.</li>
        </ul>
      </Card>
      <p className="text-[12.5px]" style={{ color: T.muted }}>There are no other promotions. Gilded Gull does not offer cashback, free spins or VIP rewards.</p>
    </div>
  );
}

// ================================================================ odds and rules
function Rules() {
  const n = SLOT_STRIP.length;
  const count = (k: SlotSymbol) => SLOT_STRIP.filter((x) => x === k).length;
  const odds = baccaratOdds();
  const th = 'py-1.5 font-semibold';
  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-serif text-[30px] font-bold" style={{ color: T.accent }}>Odds & rules</h1>
        <p className="text-[13.5px]" style={{ color: T.muted }}>Return to player (RTP) is the share of all stakes a game pays back over a very long run. The rest is the house edge. Short runs swing both ways; long runs do not. Every figure here is checked by simulating at least a million rounds.</p>
      </div>
      <Card t={T}>
        <PanelTitle t={T}>Harbour Reels · RTP {pct(slotsExactRTP())}</PanelTitle>
        <p className="mt-1 text-[13px]" style={{ color: T.muted }}>Each reel has {n} stops. A spin picks a stop on each reel at random; the window shows that stop and the two below it. Five lines pay independently and your stake is split evenly across them.</p>
        <table className="mt-2 w-full text-[13px]">
          <thead><tr className="text-left" style={{ color: T.muted }}><th className={th}>Symbol</th><th className="text-right">Stops per reel</th><th className="text-right">Three on a line</th><th className="text-right">Chance per line</th></tr></thead>
          <tbody>{SYMBOLS.map((k) => <tr key={k} className="border-t" style={{ borderColor: T.line }}><td className="flex items-center gap-2 py-1">{SYM[k].draw(16)} {SYM[k].label}</td><td className="text-right">{count(k)}</td><td className="text-right">{SLOT_PAYS[k]}×</td><td className="text-right">1 in {Math.round((n / count(k)) ** 3).toLocaleString()}</td></tr>)}</tbody>
        </table>
      </Card>
      <Card t={T}>
        <PanelTitle t={T}>Gull 21 · RTP about 95.3% with basic strategy</PanelTitle>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px]">
          <li>Every hand is dealt from a freshly shuffled shoe. Dealer peeks for blackjack and stands on all 17s.</li>
          <li>Blackjack pays 2 to 1 (better than the usual 3 to 2). In exchange, when the dealer finishes on exactly 22 every hand still standing is a push. That rule is the house edge.</li>
          <li>Double on any first two cards, also after a split. Split a pair once. Split aces get one card each, and 21 after a split is not a blackjack.</li>
          <li>Basic strategy in short: stand on 12–16 against a dealer 2–6, hit them against 7 or higher, always split aces and eights, double 11 against anything but an ace.</li>
        </ul>
      </Card>
      <Card t={T}>
        <PanelTitle t={T}>Double-Zero Wheel · RTP {pct(rouletteExactRTP())}</PanelTitle>
        <table className="mt-2 w-full text-[13px]">
          <thead><tr className="text-left" style={{ color: T.muted }}><th className={th}>Bet</th><th className="text-right">Pays</th><th className="text-right">Wins on</th><th className="text-right">RTP</th></tr></thead>
          <tbody>
            {[['Single number (incl. 0 and 00)', '35 to 1', 1], ['Dozen or column', '2 to 1', 12], ['Red, black, odd, even, 1–18, 19–36', '1 to 1', 18]].map(([b, pays, w]) => (
              <tr key={b as string} className="border-t" style={{ borderColor: T.line }}><td className="py-1">{b}</td><td className="text-right">{pays}</td><td className="text-right">{w} of 38</td><td className="text-right">{pct(rouletteExactRTP())}</td></tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card t={T}>
        <PanelTitle t={T}>Gull Baccarat</PanelTitle>
        <p className="mt-1 text-[13px]" style={{ color: T.muted }}>Punto banco with standard third-card rules, every card from a fresh shoe. Exact chances, worked out by checking every possible deal:</p>
        <table className="mt-2 w-full text-[13px]">
          <thead><tr className="text-left" style={{ color: T.muted }}><th className={th}>Bet</th><th className="text-right">Wins</th><th className="text-right">Pays (stake included)</th><th className="text-right">RTP</th></tr></thead>
          <tbody>{(['player', 'banker', 'tie'] as const).map((k) => <tr key={k} className="border-t capitalize" style={{ borderColor: T.line }}><td className="py-1">{k}</td><td className="text-right">{pct(odds[k])}</td><td className="text-right">{BACCARAT_PAYS[k]}×{k !== 'tie' ? ', pushes on a tie' : ''}</td><td className="text-right">{pct(baccaratExactRTP(k))}</td></tr>)}</tbody>
        </table>
      </Card>
      <Card t={T}>
        <PanelTitle t={T}>Harbour Keno</PanelTitle>
        <p className="mt-1 text-[13px]" style={{ color: T.muted }}>Ten balls are drawn from forty. Pays are multiples of your stake, stake included.</p>
        <table className="mt-2 w-full text-[12px]">
          <thead><tr className="text-left" style={{ color: T.muted }}><th className={th}>Picks</th>{[...Array(11)].map((_, h) => <th key={h} className="text-right">{h} hit{h === 1 ? '' : 's'}</th>)}<th className="text-right">RTP</th></tr></thead>
          <tbody>{Object.keys(KENO_PAYS).map(Number).map((k) => <tr key={k} className="border-t" style={{ borderColor: T.line }}><td className="py-1">{k}</td>{[...Array(11)].map((_, h) => <td key={h} className="text-right" title={h <= k ? `chance ${pct(kenoHitChance(k, h))}` : ''}>{h <= k && KENO_PAYS[k][h] ? `${KENO_PAYS[k][h]}×` : h <= k ? '·' : ''}</td>)}<td className="text-right font-semibold">{pct(kenoExactRTP(k))}</td></tr>)}</tbody>
        </table>
      </Card>
      <Card t={T}>
        <PanelTitle t={T}>Captain's Wheel</PanelTitle>
        <table className="mt-2 w-full text-[13px]">
          <thead><tr className="text-left" style={{ color: T.muted }}><th className={th}>Risk</th><th>Segments (of 30)</th><th className="text-right">RTP</th></tr></thead>
          <tbody>{(Object.keys(WHEEL_SEGMENTS) as WheelRisk[]).map((k) => {
            const segs = WHEEL_SEGMENTS[k];
            return <tr key={k} className="border-t capitalize" style={{ borderColor: T.line }}><td className="py-1">{k}</td><td>{[...new Set(segs)].sort((a, b) => a - b).map((m) => `${segs.filter((x) => x === m).length} × ${m}×`).join(' · ')}</td><td className="text-right">{pct(wheelExactRTP(k))}</td></tr>;
          })}</tbody>
        </table>
      </Card>
      <Card t={T}>
        <PanelTitle t={T}>Scratch Gulls</PanelTitle>
        <div className="mt-2 grid grid-cols-3 gap-4 text-[12.5px]">
          {(Object.keys(SCRATCH_TICKETS) as ScratchKind[]).map((k) => {
            const x = SCRATCH_TICKETS[k];
            return (
              <div key={k}>
                <div className="font-bold">{x.name} ({usd(x.price)}) · RTP {pct(scratchExactRTP(k))}</div>
                <table className="mt-1 w-full"><tbody>{x.table.map(([m, q]) => <tr key={m} className="border-t" style={{ borderColor: T.line }}><td className="py-0.5">{usd(m * x.price)}</td><td className="text-right">1 in {Math.round(1 / q).toLocaleString()}</td></tr>)}</tbody></table>
              </div>
            );
          })}
        </div>
      </Card>
      <Card t={T}>
        <PanelTitle t={T}>Play money</PanelTitle>
        <p className="mt-1 text-[13px]" style={{ color: T.muted }}>Gilded Gull exists only inside this game. You cannot buy chips with real money, win anything real or cash out of the game. Winnings never count toward milestones, goals, promotions, company founding or online match scores.</p>
      </Card>
    </div>
  );
}

function Terms() {
  const act = useGame((s) => s.act);
  const S = ({ n, title, children }: { n: string; title: string; children: ReactNode }) => <section className="mt-4"><h3 className="font-bold">{n} {title}</h3><div className="mt-1 text-[13px] leading-relaxed" style={{ color: T.muted }}>{children}</div></section>;
  return (
    <div className="mx-auto max-w-[760px]">
      <h1 className="font-serif text-[30px] font-bold" style={{ color: T.accent }}>Terms of play</h1>
      <p className="text-[12.5px]" style={{ color: T.muted }}>Last updated at the start of the season. By opening a wallet you agree to these terms.</p>
      <S n="1." title="Play money">All balances are in-game money that comes from your in-game bank. Nothing can be bought with real money, exchanged for real prizes or taken out of the game.</S>
      <S n="2." title="Age">Players must be 18 or older.</S>
      <S n="3." title="Limits">Daily stake limits and a daily win stop apply in every Port Halden casino and depend on your career stage. They reset when you sleep.</S>
      <S n="4." title="Withdrawals">Withdrawals reach your bank in 1 to 3 days. Withdrawals are not possible while a bonus has wagering left (section 14).</S>
      <S n="7." title="Game faults">A round in progress when you leave is completed for you overnight: open hands stand, scratch tickets are revealed.</S>
      <S n="9." title="Fair play">Results come from a certified random generator. Every game's return to player is published on the odds page.</S>
      <S n="11." title="Other players">Wins and bets from other players shown in the lobby are illustrations generated with the same odds as your games. They are not real people.</S>
      <S n="14." title="Welcome bonus">
        <p>14.1 We match your first deposit up to ${BONUS_MAX}. Bonus money is spent before your own money.</p>
        <p className="mt-1">14.2 Before any withdrawal, you must stake {BONUS_WAGER_MULT} times the bonus amount. Winnings made with bonus money stay locked as bonus until then.</p>
        <p className="mt-1">14.3 You may cancel a bonus at any time in the Cashier. The remaining bonus and any locked winnings are removed, and your own balance becomes withdrawable immediately.</p>
      </S>
      <S n="18." title="Taking a break">You can close your account to stakes and deposits for 1, 7 or 30 days on the Play safe page. A break cannot be shortened.</S>
      <ReadMarker onSeen={() => act((s) => { s.flags['readTerms_gildedgull.bet'] = true; }, { quiet: true })} />
    </div>
  );
}
