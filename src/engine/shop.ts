import { CATALOG_BY_ID, COLLECTIBLES, VEHICLES, flipDiminish, SOFTWARE } from '../config';
import type { GameState, ActionResult, Item, Delivery } from './types';
import { ok, fail } from './types';
import { round2, uid, useRng, notify, log, clamp } from './util';
import { spend, deposit, payAny } from './bank';
import { sendMail } from './mail';
import { addFile } from './files';
import { recentCount } from './work';
import { personName, username } from './generators/names';
import { hashSeed, Rng } from './rng';
import { fmtDate } from './calendar';
import { playerStage, currentStage, computerTier } from './jobs';

// ---------------------------------------------------------------- new goods (Crateful store)
export function buyCatalog(s: GameState, catalogId: string, useCard = false): ActionResult {
  const c = CATALOG_BY_ID[catalogId];
  if (!c) return fail('Item not found.');
  const onTheWay = s.deliveries.some((d) => d.catalogId === catalogId && ['ordered', 'shipped', 'out'].includes(d.status));
  if ((c.category === 'clothing' || c.room) && (onTheWay || s.items.some((i) => i.catalogId === catalogId))) return fail(onTheWay ? 'This is already on its way to you.' : 'You already own this.');
  if (!payAny(s, c.price, `Crateful: ${c.name}`, 'shopping', useCard)) return fail('Payment declined: not enough money.');
  const eta = s.time.day + useRng(s, (r) => r.int(1, 3));
  const d: Delivery = { id: uid(s, 'dl'), itemName: c.name, catalogId, seller: 'Crateful', orderDay: s.time.day, etaDay: eta, status: 'ordered', price: c.price, tier: c.tier, category: c.category };
  // small chance of a wrong delivery, which the player can dispute with support
  if (useRng(s, (r) => r.chance(0.04))) d.wrongItem = useRng(s, (r) => r.pick(['a box of 400 rubber ducks', 'someone else’s cat tree', 'a single left shoe', 'a karaoke machine (broken)']));
  s.deliveries.push(d);
  addFile(s, `Receipt - ${c.name}.pdf`, 'documents', 'receipt', `CRATEFUL ORDER ${d.id.toUpperCase()}\n${c.name}\n$${c.price}\nExpected: ${fmtDate(eta)}`);
  sendMail(s, { from: 'orders@crateful.shop', fromName: 'Crateful', subject: `Order confirmed: ${c.name}`, body: `Thanks for your order!\n\n${c.name} — $${c.price}\nEstimated delivery: ${fmtDate(eta)}\n\nTrack it any time at crateful.shop/orders.`, category: 'promo', silent: true });
  return ok(`Ordered ${c.name}. Arrives ${fmtDate(eta)}.`);
}

function receive(s: GameState, d: Delivery) {
  if (d.catalogId.startsWith('col:')) {
    const [, family, value] = d.catalogId.split(':');
    s.items.push({ id: uid(s, 'it'), catalogId: d.catalogId, name: d.itemName, category: 'collectible', tier: 0, condition: d.scam ? 0.2 : 0.8, value: d.scam ? Math.round(Number(value) * 0.15) : Number(value), boughtFor: d.price, boughtDay: s.time.day });
    void family;
    return;
  }
  const c = CATALOG_BY_ID[d.catalogId];
  if (!c) return;
  if (c.category === 'computer') {
    s.computer.cpu = Math.max(s.computer.cpu, c.tier);
    s.computer.ram = Math.max(s.computer.ram, c.tier);
    s.computer.storage = Math.max(s.computer.storage, c.tier);
    s.computer.gpu = Math.max(s.computer.gpu, c.tier - 1);
  }
  if (c.category === 'part' && c.part) s.computer[c.part] = Math.min(5, s.computer[c.part] + c.tier);
  s.items.push({ id: uid(s, 'it'), catalogId: c.id, name: c.name, category: c.category, tier: c.tier, condition: 1, value: Math.round(c.price * 0.6), boughtFor: d.price, boughtDay: s.time.day });
}

export function dailyDeliveries(s: GameState) {
  for (const d of s.deliveries) {
    if (['delivered', 'lost', 'refunded', 'wrong'].includes(d.status)) continue;
    const left = d.etaDay - s.time.day;
    if (left <= 0) {
      if (d.scam && d.catalogId.startsWith('col:') && !d.wrongItem) {
        // a fake arrives: worth little, but it can be disputed as "not as described"
        d.status = 'wrong';
        d.wrongItem = 'a cheap replica, nothing like the photos';
        receive(s, d);
        notify(s, 'Not as described', `The ${d.itemName} from ${d.seller} is a cheap replica. Open a dispute on Swapyard.`, 'bad', 'browser', 'swapyard.com/orders');
      } else if (d.scam) {
        d.status = 'lost';
        notify(s, 'Package never arrived', `Your order "${d.itemName}" from ${d.seller} is marked delivered, but nothing came. Open a dispute on Swapyard.`, 'bad', 'browser', 'swapyard.com/orders');
      } else if (d.wrongItem) {
        d.status = 'wrong';
        notify(s, 'Wrong item delivered', `Instead of ${d.itemName} you received ${d.wrongItem}. Contact support for a refund.`, 'bad', 'browser', d.seller === 'Crateful' ? 'crateful.shop/support' : 'swapyard.com/orders');
      } else {
        d.status = 'delivered';
        receive(s, d);
        notify(s, 'Delivered', `${d.itemName} arrived.`, 'good');
      }
    } else if (left === 1) d.status = 'out';
    else d.status = 'shipped';
  }
  if (s.deliveries.length > 80) s.deliveries.splice(0, s.deliveries.length - 80);
}

/** Customer support resolution for wrong/lost deliveries. */
export function openDispute(s: GameState, deliveryId: string): ActionResult {
  const d = s.deliveries.find((x) => x.id === deliveryId);
  if (!d || !['lost', 'wrong'].includes(d.status)) return fail('Nothing to dispute for this order.');
  if (d.dispute) return fail('A dispute is already open.');
  d.dispute = 'open';
  const chance = d.protected ? 0.95 : s.flags.readSwapyardTerms ? 0.7 : 0.25;
  const win = d.seller === 'Crateful' ? true : useRng(s, (r) => r.chance(chance));
  if (win) {
    d.dispute = 'won';
    d.status = 'refunded';
    deposit(s, d.price, `Refund: ${d.itemName}`, 'shopping');
    if (d.seller !== 'Crateful') s.stats.scamsAvoided++;
    return ok(`Refund of $${d.price} approved. ${d.seller === 'Crateful' ? 'Keep the wrong item, sorry for the mix-up!' : ''}`);
  }
  d.dispute = 'lost';
  s.stats.scamsLost++;
  return fail(d.protected ? 'Dispute rejected: the seller proved delivery to your address.' : 'Dispute rejected: you paid by direct transfer, so Swapyard could not hold the money. (Tip: read Swapyard’s terms before your next dispute.)');
}

// ---------------------------------------------------------------- marketplace (Swapyard)
export interface MarketListing {
  id: string;
  title: string;
  family: string;
  price: number;
  value: number; // true resale value
  seller: string;
  rating: number;
  reviews: number;
  scam: boolean;
  condition: string;
  auction: boolean;
  endsDay: number;
  bids: number;
  desc: string;
  catalogId?: string;
}

export const PROTECT_FEE = 0.04;

/** Listings are generated per day from a seed so they are stable while you browse. */
export function marketListings(s: GameState): MarketListing[] {
  return marketListingsFor(s, s.time.day);
}

export function marketListingsFor(s: GameState, day: number): MarketListing[] {
  const r = new Rng(hashSeed(s.seed, 'swapyard', day));
  const out: MarketListing[] = [];
  const conds = ['Like new', 'Good', 'Fair', 'Well loved'];
  for (let i = 0; i < 18; i++) {
    const col = r.pick(COLLECTIBLES);
    const value = Math.round(col.base * Math.exp(r.normal(0, 0.35)));
    const scam = r.chance(0.12);
    const underpriced = r.chance(0.35);
    const price = Math.round(value * (scam ? r.float(0.35, 0.6) : underpriced ? r.float(0.55, 0.85) : r.float(0.95, 1.35)));
    const seller = username(r, personName(r));
    const year = r.int(1962, 2019);
    out.push({
      id: `sy${day}_${i}`,
      title: `${col.family} (${year})`,
      family: col.family,
      price,
      value,
      seller,
      rating: scam ? round2(r.float(2.1, 4.9)) : round2(r.float(3.8, 5)),
      reviews: scam ? r.int(0, 3) : r.int(4, 380),
      scam,
      condition: r.pick(conds),
      auction: r.chance(0.3),
      endsDay: day + r.int(1, 3),
      bids: r.int(0, 9),
      desc: scam ? r.pick(['Urgent sale, moving abroad. Pay by direct transfer only for discount!', 'Brand new, price is low because I need money fast. No returns, transfer only.', 'Perfect condition. Contact me off-site for the best price.']) : r.pick(['Smoke-free home. Some wear, works perfectly.', 'Selling my collection piece by piece.', 'Original box included. Happy to answer questions.', 'Inherited, not my thing. Priced to sell.']),
    });
  }
  // second-hand gear also appears
  for (let i = 0; i < 4; i++) {
    const id = r.pick(['pc_refurb', 'pc_mid', 'cl_suit', 'eq_headset', 'dc_desk', 'eq_bike', 'dc_monitor']);
    const c = CATALOG_BY_ID[id];
    const price = Math.round(c.price * r.float(0.5, 0.75));
    out.push({ id: `sg${day}_${i}`, title: `${c.name} (used)`, family: c.category, price, value: Math.round(c.price * 0.55), seller: username(r, personName(r)), rating: round2(r.float(4, 5)), reviews: r.int(3, 90), scam: false, condition: r.pick(conds.slice(0, 3)), auction: false, endsDay: day + 2, bids: 0, desc: 'Used, fully working. Pick-up or courier.', catalogId: id });
  }
  return out;
}

export function buyMarket(s: GameState, listingId: string, price: number, protectedPay: boolean): ActionResult {
  const l = marketListings(s).find((x) => x.id === listingId);
  if (!l) return fail('This listing is gone.');
  if (s.flags['bought_' + listingId]) return fail('You already bought this.');
  if (l.auction) return fail('This is an auction. Place a bid instead.');
  const fee = protectedPay ? round2(price * PROTECT_FEE) : 0;
  if (!spend(s, price + fee, `Swapyard: ${l.title}${fee ? ' (+ Protect fee)' : ''}`, 'shopping')) return fail('Not enough money.');
  s.flags['bought_' + listingId] = true;
  const scam = l.scam && !protectedPay ? true : l.scam ? useRng(s, (r) => r.chance(0.5)) : false;
  const d: Delivery = {
    id: uid(s, 'dl'),
    itemName: l.title,
    catalogId: l.catalogId ?? `col:${l.family}:${l.value}`,
    seller: l.seller,
    orderDay: s.time.day,
    etaDay: s.time.day + useRng(s, (r) => r.int(2, 4)),
    status: 'ordered',
    price,
    scam,
    tier: l.catalogId ? CATALOG_BY_ID[l.catalogId].tier : 0,
    category: l.catalogId ? CATALOG_BY_ID[l.catalogId].category : 'collectible',
    protected: protectedPay,
  };
  if (!protectedPay && l.scam) d.dispute = undefined;
  s.deliveries.push(d);
  return ok(`Bought for $${price}. Delivery expected ${fmtDate(d.etaDay)}.${!protectedPay ? ' You paid by direct transfer: no buyer protection.' : ''}`);
}

/** Bid on an auction. Bids are paid through Swapyard, so they are always protected. */
export function placeBid(s: GameState, listingId: string, amount: number): ActionResult {
  const l = marketListings(s).find((x) => x.id === listingId);
  if (!l || !l.auction) return fail('This auction is closed.');
  amount = Math.round(amount);
  const min = Math.round(l.price * 1.05);
  if (amount < min) return fail(`Bids must be at least $${min} (5% over the current bid).`);
  if (amount > cashTotalSafe(s)) return fail('You cannot bid more than you have in the bank.');
  const prev = Number(s.flags['bid_' + listingId] || 0);
  if (amount <= prev) return fail(`Your bid is already $${prev}.`);
  s.flags['bid_' + listingId] = amount;
  return ok(`Bid of $${amount} placed. The auction ends ${fmtDate(l.endsDay)}; you only pay if you win, and never more than $1 over the next-highest bid.`);
}

function cashTotalSafe(s: GameState) {
  return s.accounts.reduce((t, a) => t + Math.max(0, a.balance), 0);
}

/** Settle auctions that ended. Other bidders top out around the item's real value. */
export function dailyAuctions(s: GameState) {
  for (const key of Object.keys(s.flags)) {
    if (!key.startsWith('bid_')) continue;
    const id = key.slice(4);
    const m = /^sy(\d+)_/.exec(id);
    const listingDay = m ? Number(m[1]) : s.time.day;
    const l = marketListingsFor(s, listingDay).find((x) => x.id === id);
    if (!l) { delete s.flags[key]; continue; }
    if (l.endsDay > s.time.day) continue;
    const bid = Number(s.flags[key]);
    delete s.flags[key];
    const rival = Math.round(Math.max(l.price, l.value * new Rng(hashSeed(s.seed, 'auction', id)).float(0.8, 1.12)));
    if (bid <= rival) {
      notify(s, 'Outbid on Swapyard', `${l.title} sold to someone else for $${rival + 1}. Your bid was $${bid}.`, 'info', 'browser', 'swapyard.com/orders');
      continue;
    }
    const price = Math.min(bid, rival + 1);
    if (!spend(s, price, `Swapyard auction: ${l.title}`, 'shopping')) {
      s.flags.swapyardStrike = Number(s.flags.swapyardStrike || 0) + 1;
      notify(s, 'Auction lost: payment failed', `You won ${l.title} but your account could not cover $${price}. Swapyard gave it to the next bidder.`, 'bad', 'browser', 'swapyard.com/orders');
      continue;
    }
    s.flags['bought_' + id] = true;
    s.deliveries.push({ id: uid(s, 'dl'), itemName: l.title, catalogId: `col:${l.family}:${l.value}`, seller: l.seller, orderDay: s.time.day, etaDay: s.time.day + 2, status: 'ordered', price, scam: l.scam ? useRng(s, (r) => r.chance(0.5)) : false, tier: 0, category: 'collectible', protected: true });
    notify(s, 'You won an auction', `${l.title} for $${price}. It ships in about 2 days.`, 'good', 'browser', 'swapyard.com/orders');
  }
}

/** Haggle with a seller: returns a counter-offer or acceptance. */
export function haggle(s: GameState, listingId: string, offer: number): ActionResult {
  const l = marketListings(s).find((x) => x.id === listingId);
  if (!l) return fail('Listing gone.');
  const key = 'haggle_' + listingId;
  const tries = ((s.flags[key] as number) || 0) + 1;
  s.flags[key] = tries;
  if (tries > 3) return fail(`${l.seller} stopped replying.`);
  // A seller never goes below their own floor and never asks more than the listed price.
  const floor = Math.min(l.price, l.scam ? l.price * 0.9 : Math.max(l.value * 0.7, l.price * (0.8 - s.skills.negotiation.level / 500)));
  if (offer >= floor) {
    const price = Math.min(l.price, Math.round(offer));
    s.flags['deal_' + listingId] = price;
    return ok(`${l.seller}: "Deal at $${price}."`, { price, accepted: true });
  }
  if (floor >= l.price) {
    s.flags['deal_' + listingId] = l.price;
    return ok(`${l.seller}: "Sorry, the price is firm at $${l.price}. It's already cheap."`, { price: l.price, accepted: false });
  }
  const counter = Math.min(l.price, Math.max(Math.ceil(floor), Math.round((l.price + floor) / 2 - (tries - 1) * (l.price - floor) * 0.2)));
  s.flags['deal_' + listingId] = counter;
  return ok(`${l.seller}: "I can do $${counter}, final."`, { price: counter, accepted: false });
}

/** Sell an owned item on Swapyard. Repeated flipping in a short time earns less. */
export function sellItem(s: GameState, itemId: string, ask: number): ActionResult {
  const it = s.items.find((x) => x.id === itemId);
  if (!it) return fail('Item not found.');
  if (it.category === 'computer' && s.items.filter((x) => x.category === 'computer').length === 1 && computerTier(s) === it.tier) {
    // allowed, but warn via message
  }
  const recent = recentCount(s.stats.flipLog, s.time.day);
  const mult = flipDiminish(recent) * (s.character.strength === 'hustler' ? 1.1 : 1);
  // buyers pay at most ~value × (1.05 + negotiation), discounted by flip saturation for collectibles
  const maxPay = it.value * (1.05 + s.skills.negotiation.level / 300) * (it.category === 'collectible' ? mult + (1 - mult) * 0.4 : 1);
  if (ask > maxPay * 1.25) return fail(`No buyers at $${ask}. Similar items sell for about $${Math.round(it.value)}.`);
  const price = Math.round(Math.min(ask, maxPay));
  deposit(s, round2(price * 0.95), `Swapyard sale: ${it.name} (5% fee)`, 'shopping');
  s.items = s.items.filter((x) => x !== it);
  if (it.category === 'collectible') {
    s.stats.flipLog.push(s.time.day);
    if (s.stats.flipLog.length > 40) s.stats.flipLog.shift();
    s.taxYear.income = round2(s.taxYear.income + Math.max(0, price - it.boughtFor));
  }
  if (it.category === 'computer' || it.category === 'part') recomputeComputer(s);
  return ok(`Sold ${it.name} for $${price} (Swapyard keeps 5%).`);
}

export function recomputeComputer(s: GameState) {
  const base = s.items.filter((i) => i.category === 'computer').reduce((m, i) => Math.max(m, i.tier), 0);
  s.computer.cpu = base;
  s.computer.ram = base;
  s.computer.storage = base;
  s.computer.gpu = Math.max(0, base - 1);
  for (const p of s.items.filter((i) => i.category === 'part')) {
    const c = CATALOG_BY_ID[p.catalogId];
    if (c?.part) s.computer[c.part] = Math.min(5, s.computer[c.part] + c.tier);
  }
}

// ---------------------------------------------------------------- vehicles
export function buyVehicle(s: GameState, id: string, financed: boolean): ActionResult {
  const v = VEHICLES.find((x) => x.id === id);
  if (!v) return fail('Unknown vehicle.');
  if (s.vehicle) return fail('Sell your current vehicle first.');
  if (financed) {
    const down = Math.round(v.price * 0.2);
    if (!spend(s, down, `Wheelhouse: down payment ${v.name}`, 'transport')) return fail(`You need $${down} down.`);
    const r = 0.09 / 52;
    const amt = v.price - down;
    const weeks = 156;
    const pay = round2((amt * r) / (1 - Math.pow(1 + r, -weeks)));
    s.loans.push({ id: uid(s, 'ln'), bank: 'harborline', kind: 'auto', principal: amt, balance: amt, apr: 0.09, weeklyPayment: pay, startDay: s.time.day, missed: 0 });
  } else if (!spend(s, v.price, `Wheelhouse: ${v.name}`, 'transport')) return fail('Not enough money.');
  s.vehicle = { id: v.id, name: v.name, value: v.price, condition: 1, weeklyCost: v.weekly };
  s.transport = 'car';
  log(s, `Bought a ${v.name}.`, 'life');
  return ok(`You drove away in your ${v.name}.`);
}

export function weeklyDepreciation(s: GameState) {
  if (s.vehicle) s.vehicle.value = round2(s.vehicle.value * 0.996);
  for (const it of s.items) if (it.category !== 'collectible') it.value = round2(it.value * 0.998);
  if (s.housing.owned && s.housing.value) s.housing.value = round2(s.housing.value * (1 + useRng(s, (r) => r.normal(0.0008, 0.004))));
}

// ---------------------------------------------------------------- software center
export function installSoftware(s: GameState, id: string): ActionResult {
  const sw = SOFTWARE.find((x) => x.id === id);
  if (!sw) return fail('Unknown app.');
  if (s.computer.installed.includes(id)) return fail('Already installed.');
  const stage = Math.max(playerStage(s), currentStage(s));
  if (id === 'company' && !s.businesses.length) return fail('Register a company first on the Civic Portal.');
  if (id === 'devkit' && !(stage >= 3 || computerTier(s) >= 2)) return fail('Requires stage 3 or a tier-2 computer.');
  if (id !== 'devkit' && id !== 'company' && stage < sw.minStage) return fail(`Unlocks at career stage ${sw.minStage}.`);
  if (s.computer.storage < 1 && s.computer.installed.length >= 6) return fail('Disk full. Upgrade storage or uninstall something.');
  if (sw.price && !spend(s, sw.price, `Software Center: ${sw.name}`, 'shopping')) return fail(`Costs $${sw.price}.`);
  s.computer.installed.push(id);
  return ok(`${sw.name} installed.`);
}

export function uninstallSoftware(s: GameState, id: string): ActionResult {
  if (!s.computer.installed.includes(id)) return fail('Not installed.');
  s.computer.installed = s.computer.installed.filter((x) => x !== id);
  return ok('Uninstalled.');
}

/** Computer speed 0..1: tiers vs malware and junk. Slow computers delay page loads. */
export function computerSpeed(s: GameState): number {
  const base = 0.45 + (s.computer.cpu + s.computer.ram) * 0.06;
  const penalty = s.computer.malware / 160 + Math.min(0.3, s.computer.junk / 4000);
  return clamp(base - penalty, 0.1, 1);
}

export function cleanComputer(s: GameState, deep: boolean): ActionResult {
  const before = { m: s.computer.malware, j: s.computer.junk };
  s.computer.junk = Math.round(s.computer.junk * (deep ? 0.05 : 0.4));
  if (deep) s.computer.malware = 0;
  else s.computer.malware = Math.max(0, s.computer.malware - 25);
  return ok(`Freed ${before.j - s.computer.junk} MB${before.m ? `, removed ${before.m - s.computer.malware}% of malware` : ''}.`);
}

export function infect(s: GameState, amount: number, junk: number) {
  s.computer.malware = clamp(s.computer.malware + amount, 0, 100);
  s.computer.junk += junk;
}

export type { Item };
