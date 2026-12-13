import type { Asset, CareerPath, Company, GameState, ActionResult } from './types';
import { ok, fail } from './types';
import { Rng, hashSeed } from './rng';
import { clamp, round2, useRng, notify, log } from './util';
import { spend, deposit } from './bank';
import { playerStage, currentStage } from './jobs';

/** Tickerly needs proof of regular income (career stage 2) or a $10,000 net worth invitation. */
export function canOpenBroker(s: GameState): ActionResult {
  if (s.flags.brokerOpen) return fail('Your Tickerly account is already open.');
  if (Math.max(playerStage(s), currentStage(s)) < 2 && !s.flags.brokerInvite) return fail('Tickerly needs proof of regular income: reach career stage 2 (Entry) first.');
  return ok('ready');
}

export function openBroker(s: GameState): ActionResult {
  const c = canOpenBroker(s);
  if (!c.ok) return c;
  s.flags.brokerOpen = true;
  log(s, 'Opened a Tickerly brokerage account.', 'money');
  return ok('Account open. You can buy shares, funds and bonds with money from your main bank account.');
}

export function openCoinWallet(s: GameState): ActionResult {
  if (s.flags.coinOpen) return fail('Your CoinCove wallet is already open.');
  s.flags.coinOpen = true;
  log(s, 'Opened a CoinCove wallet.', 'money');
  return ok('Wallet created. Remember: coins can lose most of their value in a day.');
}

/** Trading fee for an order of this size. Premium (the $10k milestone) trades stocks and funds for free. */
export function tradeFee(s: GameState, kind: Asset['kind'], amount: number) {
  if (kind === 'coin') return round2(amount * FEES.coin);
  if (s.flags.brokerInvite) return 0;
  return Math.max(FEES.minStock, round2(amount * FEES.stock));
}

const HISTORY = 360;

export const COINS = [
  { symbol: 'GLM', name: 'Glimmer', price: 1.8, vol: 0.075 },
  { symbol: 'DRF', name: 'Driftcoin', price: 640, vol: 0.055 },
  { symbol: 'PBC', name: 'Pebblecash', price: 0.042, vol: 0.095 },
  { symbol: 'MSH', name: 'Moonshard', price: 12.5, vol: 0.085 },
  { symbol: 'TDL', name: 'Tidal', price: 88, vol: 0.06 },
];

export const FEES = { stock: 0.002, coin: 0.015, minStock: 0.5 };

export function generateAssets(seed: number, companies: Company[]): Asset[] {
  const r = new Rng(hashSeed(seed, 'assets'));
  const assets: Asset[] = [];
  for (const c of companies.filter((x) => x.ticker)) {
    assets.push({
      symbol: c.ticker!,
      name: c.name,
      kind: 'stock',
      companyId: c.id,
      price: round2(r.float(12, 240)),
      history: [],
      vol: round2(r.float(0.011, 0.024) * 1000) / 1000,
      drift: r.float(0.00008, 0.00034),
      dividend: r.chance(0.5) ? round2(r.float(0.01, 0.04) * 100) / 100 : 0,
      path: c.path,
    });
  }
  assets.push({ symbol: 'HALX', name: 'Halden Total Market Index Fund', kind: 'fund', price: 100, history: [], vol: 0, drift: 0, dividend: 0.015 });
  const sectorNames: Record<CareerPath, string> = { tech: 'Technology', finance: 'Financials', health: 'Healthcare', creative: 'Media & Design', engineering: 'Energy & Industrials', service: 'Consumer & Services' };
  for (const p of Object.keys(sectorNames) as CareerPath[]) {
    assets.push({ symbol: 'HS' + p.slice(0, 2).toUpperCase(), name: `Halden ${sectorNames[p]} Sector Fund`, kind: 'fund', price: 50, history: [], vol: 0, drift: 0, dividend: 0.01, path: p });
  }
  assets.push({ symbol: 'PHT1', name: 'Port Halden Treasury Bond (1-year)', kind: 'bond', price: 100, history: [], vol: 0.0007, drift: 0.04 / 360, dividend: 0, path: undefined });
  assets.push({ symbol: 'CORP', name: 'Investment-Grade Corporate Bond Fund', kind: 'bond', price: 25, history: [], vol: 0.0022, drift: 0.052 / 360, dividend: 0 });
  for (const c of COINS) assets.push({ symbol: c.symbol, name: c.name, kind: 'coin', price: c.price, history: [], vol: c.vol, drift: -0.0002, dividend: 0 });
  // pre-history so charts are full on day one
  const fake: GameState['boom'] = { tech: 1, finance: 1, health: 1, creative: 1, engineering: 1, service: 1 };
  for (let i = 0; i < 160; i++) stepAssets(assets, r, fake, 1);
  return assets;
}

/** Advance every price one trading day. */
export function stepAssets(assets: Asset[], r: Rng, boom: GameState['boom'], crash = 1) {
  const returns: Record<string, number> = {};
  for (const a of assets) {
    if (a.kind === 'fund') continue;
    let ret = a.drift + a.vol * r.normal();
    if (a.kind === 'stock' && a.path) ret += (boom[a.path] - 1) * 0.0012;
    if (a.kind === 'stock' && crash !== 1) ret += (crash - 1) * 0.6;
    if (a.kind === 'coin') {
      if (r.chance(0.006)) ret -= r.float(0.2, 0.45); // crash
      if (r.chance(0.005)) ret += r.float(0.15, 0.4); // pump
      if (crash !== 1) ret += (crash - 1) * 1.2;
    }
    ret = clamp(ret, -0.6, 0.8);
    returns[a.symbol] = ret;
    a.price = Math.max(a.kind === 'coin' ? 0.0001 : 0.5, a.price * (1 + ret));
    a.price = a.price < 1 ? Math.round(a.price * 10000) / 10000 : round2(a.price);
  }
  const stocks = assets.filter((a) => a.kind === 'stock');
  for (const f of assets.filter((a) => a.kind === 'fund')) {
    const members = f.path ? stocks.filter((x) => x.path === f.path) : stocks;
    const avg = members.length ? members.reduce((t, m) => t + (returns[m.symbol] ?? 0), 0) / members.length : 0;
    const ret = avg - 0.0005 / 360; // tiny expense ratio
    f.price = round2(Math.max(1, f.price * (1 + ret)));
  }
  for (const a of assets) {
    a.history.push(a.price);
    if (a.history.length > HISTORY) a.history.splice(0, a.history.length - HISTORY);
  }
}

export function assetBySymbol(s: GameState, sym: string) {
  return s.assets.find((a) => a.symbol === sym);
}

export function portfolioValue(s: GameState): number {
  return round2(s.holdings.reduce((t, h) => t + h.qty * (assetBySymbol(s, h.symbol)?.price ?? 0), 0));
}

export function buyAsset(s: GameState, symbol: string, amount: number): ActionResult {
  const a = assetBySymbol(s, symbol);
  if (!a) return fail('Unknown symbol.');
  if (a.kind !== 'coin' && !s.flags.brokerOpen) return fail('Open a Tickerly account first.');
  if (a.kind === 'coin' && !s.flags.coinOpen) return fail('Open a CoinCove wallet first.');
  amount = round2(amount);
  if (!(amount >= 1)) return fail('Minimum order is $1.');
  const fee = tradeFee(s, a.kind, amount);
  if (!spend(s, amount + fee, `${a.kind === 'coin' ? 'CoinCove' : 'Tickerly'}: buy ${a.symbol}`, 'investing')) return fail('Not enough money in your main account.');
  const qty = amount / a.price;
  const h = s.holdings.find((x) => x.symbol === symbol);
  if (h) {
    h.qty += qty;
    h.cost = round2(h.cost + amount + fee);
  } else s.holdings.push({ symbol, qty, cost: round2(amount + fee) });
  return ok(`Bought ${qty < 1 ? qty.toFixed(4) : qty.toFixed(2)} ${a.symbol} for $${amount.toFixed(2)} (fee $${fee.toFixed(2)}).`);
}

export function sellAsset(s: GameState, symbol: string, fraction: number): ActionResult {
  const a = assetBySymbol(s, symbol);
  const h = s.holdings.find((x) => x.symbol === symbol);
  if (!a || !h || h.qty <= 0) return fail('You do not own that.');
  fraction = clamp(fraction, 0, 1);
  const qty = h.qty * fraction;
  const gross = round2(qty * a.price);
  const fee = Math.min(gross, tradeFee(s, a.kind, gross));
  const costPart = round2(h.cost * fraction);
  const gain = round2(gross - fee - costPart);
  deposit(s, gross - fee, `${a.kind === 'coin' ? 'CoinCove' : 'Tickerly'}: sell ${a.symbol}`, 'investing');
  h.qty -= qty;
  h.cost = round2(h.cost - costPart);
  if (h.qty < 1e-9 || fraction >= 0.9999) s.holdings = s.holdings.filter((x) => x !== h);
  s.taxYear.gains = round2((s.taxYear.gains ?? 0) + gain);
  s.stats.investedProfit = round2(s.stats.investedProfit + gain);
  return ok(`Sold for $${(gross - fee).toFixed(2)} (${gain >= 0 ? 'gain' : 'loss'} $${Math.abs(gain).toFixed(2)}).`);
}

/** Daily market step for the live game, with news shocks. */
export function dailyMarket(s: GameState) {
  useRng(s, (r) => stepAssets(s.assets, r, s.boom, (s.flags.crashDays as number) > 0 ? 0.985 : 1));
  if ((s.flags.crashDays as number) > 0) s.flags.crashDays = (s.flags.crashDays as number) - 1;
}

export function weeklyDividends(s: GameState) {
  let total = 0;
  for (const h of s.holdings) {
    const a = assetBySymbol(s, h.symbol);
    if (!a) continue;
    const d = a.kind === 'bond' ? 0 : (a.dividend * a.price * h.qty) / 52;
    total += d;
  }
  if (total >= 0.01) {
    deposit(s, round2(total), 'Tickerly: dividends', 'investing');
    s.taxYear.income = round2(s.taxYear.income + total);
  }
}

export function triggerCrash(s: GameState) {
  s.flags.crashDays = 6;
  for (const a of s.assets) if (a.kind !== 'bond') a.price = round2(a.price * (a.kind === 'coin' ? 0.7 : 0.88));
  notify(s, 'Markets tumble', 'A sell-off is sweeping every exchange. Investments are down sharply.', 'bad', 'browser', 'dailyledger.news');
  log(s, 'Market crash began.', 'bad');
}
