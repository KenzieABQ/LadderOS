import { HOUSING, HOMES_FOR_SALE, FOOD_PLANS, TRANSPORT, PHONE_WEEKLY, INSURANCE, EMERGENCIES, DIFFICULTY, HEALTH } from '../config/economy';
import type { GameState, ActionResult } from './types';
import { ok, fail } from './types';
import { clamp, round2, useRng, notify, log } from './util';
import { charge, spend, deposit, takeLoan, cashTotal } from './bank';
import { sendMail } from './mail';
import { playerStage, currentStage } from './jobs';

export function housingOption(id: string) {
  return HOUSING.find((h) => h.id === id) ?? HOMES_FOR_SALE.find((h) => h.id === id)!;
}

export function weeklyCosts(s: GameState) {
  const m = DIFFICULTY[s.difficulty].costMult;
  const h = housingOption(s.housing.id);
  const items: { label: string; amount: number; category: 'rent' | 'food' | 'transport' | 'utilities' | 'insurance' }[] = [];
  if (!s.housing.owned) items.push({ label: `Rent: ${h.name}`, amount: round2(s.housing.rent * m), category: 'rent' });
  items.push({ label: FOOD_PLANS[s.foodPlan].name, amount: round2(FOOD_PLANS[s.foodPlan].weekly * m), category: 'food' });
  const transport = s.transport === 'car' && s.vehicle ? s.vehicle.weeklyCost : TRANSPORT[s.transport].weekly;
  if (transport) items.push({ label: s.transport === 'car' ? `Vehicle running costs` : TRANSPORT[s.transport].name, amount: round2(transport * m), category: 'transport' });
  const util = h.utilities + PHONE_WEEKLY;
  items.push({ label: h.utilities ? 'Utilities, phone & internet' : 'Phone & internet', amount: round2(util * m), category: 'utilities' });
  for (const k of Object.keys(s.insurance) as (keyof typeof INSURANCE)[]) {
    if (s.insurance[k]) items.push({ label: INSURANCE[k].name, amount: round2(INSURANCE[k].weekly * m), category: 'insurance' });
  }
  return items;
}

export const weeklyCostTotal = (s: GameState) => round2(weeklyCosts(s).reduce((t, i) => t + i.amount, 0));

export function payWeeklyBills(s: GameState) {
  const items = weeklyCosts(s);
  for (const i of items) charge(s, i.amount, i.label, i.category);
  const food = FOOD_PLANS[s.foodPlan];
  const h = housingOption(s.housing.id);
  s.character.health = clamp(s.character.health + food.health + (h.quality - 1) * 0.3 + (s.items.some((x) => x.catalogId === 'dc_chair') ? 0.4 : 0), 0, 100);
  s.character.happiness = clamp(s.character.happiness + food.happiness + (h.quality - 1.5) * 0.8 + Math.min(3, s.items.filter((x) => x.category === 'decor').length * 0.4) - 0.5, 0, 100);
  // rent reminder for the next week if money is tight
  const total = items.reduce((t, i) => t + i.amount, 0);
  if (cashTotal(s) < total) {
    sendMail(s, {
      from: 'accounts@eastgatelettings.com',
      fromName: 'Eastgate Lettings',
      subject: 'Reminder: next week’s rent',
      body: `Hi ${s.character.name.split(' ')[0]},\n\nJust a friendly reminder that rent of $${s.housing.rent} is due again in 7 days. Your account looks short. If you're struggling, smaller gigs on QuickShift or a cheaper food plan can help.\n\nEastgate Lettings`,
      category: 'bill',
      silent: true,
    });
  }
}

export function moveHousing(s: GameState, id: string): ActionResult {
  const h = HOUSING.find((x) => x.id === id);
  if (!h) return fail('Unknown listing.');
  if (s.housing.id === id) return fail('You already live here.');
  if (Math.max(playerStage(s), currentStage(s)) < h.minStage) return fail(`The landlord wants proof of income at stage ${h.minStage} or higher.`);
  if (s.housing.owned) return fail('Sell your home first (Nestfind › My home).');
  const moving = 80;
  if (!spend(s, h.deposit + moving, `Nestfind: deposit and moving (${h.name})`, 'rent')) return fail(`You need $${h.deposit + moving} for the deposit and moving van.`);
  const old = housingOption(s.housing.id);
  if (old.deposit) deposit(s, old.deposit, `Deposit returned (${old.name})`, 'rent');
  s.housing = { id: h.id, rent: h.rent, owned: false };
  s.character.happiness = clamp(s.character.happiness + (h.quality - old.quality) * 6, 0, 100);
  log(s, `Moved to ${h.name}.`, 'life');
  return ok(`Welcome home! You moved into ${h.name}.`);
}

export function buyHome(s: GameState, id: string, downPct: number): ActionResult {
  const h = HOMES_FOR_SALE.find((x) => x.id === id);
  if (!h || !h.price) return fail('Unknown property.');
  if (Math.max(playerStage(s), currentStage(s)) < h.minStage) return fail(`Lenders need stage ${h.minStage}+ income.`);
  const minDown = h.id === 'buy_condo' ? 0.1 : h.id === 'buy_house' ? 0.15 : 0.2;
  downPct = Math.max(minDown, downPct);
  const down = Math.round(h.price * downPct);
  const fees = Math.round(h.price * 0.02);
  if (!spend(s, down + fees, `Nestfind: down payment and fees (${h.name})`, 'rent')) return fail(`You need $${(down + fees).toLocaleString()} (down payment + 2% fees).`);
  const loanAmt = h.price - down;
  const res = takeLoan(s, 'harborline', loanAmt, 52 * 25, 'mortgage');
  if (!res.ok) {
    deposit(s, down + fees, 'Nestfind: purchase cancelled, refund', 'rent');
    return fail('Mortgage declined: ' + res.message);
  }
  const old = housingOption(s.housing.id);
  if (old.deposit && !s.housing.owned) deposit(s, old.deposit, `Deposit returned (${old.name})`, 'rent');
  s.housing = { id: h.id, rent: 0, owned: true, value: h.price, mortgageId: String(res.data?.id) };
  log(s, `Bought ${h.name} for $${h.price.toLocaleString()}.`, 'life');
  return ok(`Keys in hand! You bought ${h.name}.`);
}

export function sellHome(s: GameState): ActionResult {
  if (!s.housing.owned || !s.housing.value) return fail('You do not own a home.');
  const value = s.housing.value;
  const loan = s.loans.find((l) => l.id === s.housing.mortgageId);
  const proceeds = round2(value * 0.97 - (loan?.balance ?? 0));
  if (loan) s.loans = s.loans.filter((l) => l !== loan);
  deposit(s, Math.max(0, proceeds), 'Nestfind: home sale proceeds', 'rent');
  if (proceeds < 0) charge(s, -proceeds, 'Mortgage shortfall', 'loan');
  const room = HOUSING[1];
  s.housing = { id: room.id, rent: room.rent, owned: false };
  return ok(`Sold for $${Math.round(value).toLocaleString()}. You moved into a studio while you look.`);
}

export function setFoodPlan(s: GameState, plan: GameState['foodPlan']): ActionResult {
  s.foodPlan = plan;
  return ok(`Food plan set to ${FOOD_PLANS[plan].name} ($${FOOD_PLANS[plan].weekly}/week).`);
}

export function setTransport(s: GameState, t: GameState['transport']): ActionResult {
  if (t === 'car' && !s.vehicle) return fail('Buy a vehicle first (Wheelhouse Motors).');
  s.transport = t;
  return ok(`Commute: ${TRANSPORT[t].name}.`);
}

export function setInsurance(s: GameState, k: keyof GameState['insurance'], on: boolean): ActionResult {
  if (k === 'vehicle' && on && !s.vehicle) return fail('You have no vehicle to insure.');
  s.insurance[k] = on;
  return ok(`${INSURANCE[k].name} ${on ? 'activated' : 'cancelled'}.`);
}

/** Weekly random emergencies. Insurance covers most of the cost (claim). */
export function weeklyEmergencies(s: GameState) {
  if (s.tutorial.active || s.time.day < 10) return;
  const mult = DIFFICULTY[s.difficulty].eventMult;
  for (const e of EMERGENCIES) {
    if (e.needsCar && !s.vehicle) continue;
    if (e.minQuality && housingOption(s.housing.id).quality < e.minQuality) continue;
    if (!useRng(s, (r) => r.chance(e.chance * mult))) continue;
    const scale = 1 + Math.min(2, currentStage(s) * 0.25);
    let cost = useRng(s, (r) => r.int(e.cost[0], e.cost[1])) * scale;
    cost = Math.round(cost);
    const insured = e.insured && s.insurance[e.insured as keyof GameState['insurance']];
    if (insured) {
      const excess = Math.round(cost * 0.15);
      charge(s, excess, `Insurance excess: ${e.id}`, 'insurance');
      sendMail(s, {
        from: 'claims@shieldwise.co',
        fromName: 'Shieldwise Claims',
        subject: 'Claim approved',
        body: `${e.text}\n\nYour Shieldwise policy covered $${cost - excess} of the $${cost} cost. You paid the $${excess} excess.\n\nNo further action needed.`,
        category: 'bill',
      });
      notify(s, 'Emergency (insured)', `${e.text} You paid only the $${excess} excess.`, 'info');
    } else {
      charge(s, cost, `Emergency: ${e.text}`, 'health');
      notify(s, 'Emergency', `${e.text} Cost: $${cost}.`, 'bad', 'browser', 'bank');
      log(s, `${e.text} (−$${cost})`, 'bad');
    }
    s.stats.emergencies++;
    if (e.id === 'flu') s.flags.sickDays = 2;
    break; // at most one per week
  }
}

/** Daily: health, happiness and morning effects. */
export function dailyLiving(s: GameState) {
  if (s.items.some((i) => i.catalogId === 'dc_coffee')) s.energy = Math.min(100, s.energy + 5);
  if ((s.flags.sickDays as number) > 0) {
    s.energy = Math.max(Math.min(s.energy, 40), s.energy - 30);
    s.flags.sickDays = (s.flags.sickDays as number) - 1;
  }
  // a day without a shift is a rest day: health recovers
  if (s.time.day > 1 && s.flags.lastShiftDay !== s.time.day - 1) s.character.health = clamp(s.character.health + HEALTH.restDay, 0, 100);
  if (s.character.health < 25) s.energy = Math.max(Math.min(s.energy, 50), s.energy - 15);
  s.character.age = s.character.age; // aging handled yearly
}

export function vehicleSale(s: GameState): ActionResult {
  if (!s.vehicle) return fail('No vehicle.');
  const v = Math.round(s.vehicle.value * 0.85);
  deposit(s, v, `Wheelhouse: sold ${s.vehicle.name}`, 'transport');
  s.vehicle = null;
  if (s.transport === 'car') s.transport = 'bus';
  s.insurance.vehicle = false;
  return ok(`Sold for $${v.toLocaleString()}.`);
}
