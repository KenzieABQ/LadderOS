import type { ActionResult, GameState, SkillId, Website } from './types';
import { ok, fail } from './types';
import { WEB, SITE_THEMES, SITE_SECTIONS, PRODUCT_KINDS, type ProductKind } from '../config/website';
import { SKILL_IDS } from '../config/skills';
import { clamp, round2, uid, useRng, log, notify } from './util';
import { charge, deposit } from './bank';
import { spendTime } from './clock';

export function slugify(name: string) {
  return name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
}

export function siteDomain(name: string) {
  return `${slugify(name)}.${WEB.tld}`;
}

export function createSite(s: GameState, name: string): ActionResult {
  if (!s.computer.installed.includes('sitesmith')) return fail('Install Sitesmith Studio first.');
  if (s.website) return fail('You already have a website.');
  const slug = slugify(name);
  if (slug.length < 3) return fail('Choose a name with at least three letters or digits.');
  s.website = {
    name: name.trim(),
    domain: `${slug}.${WEB.tld}`,
    theme: 'paper',
    headline: `Hi, I'm ${s.character.name.split(' ')[0]}.`,
    about: '',
    sections: ['about', 'resume', 'contact'],
    shop: false,
    published: false,
    visitors: 0,
    sales: 0,
    products: [],
    posts: [],
    revenue: 0,
    history: [],
  };
  return ok(`Created ${s.website.domain}. Write your About text, then publish.`);
}

export function updateSite(s: GameState, patch: Partial<Pick<Website, 'name' | 'headline' | 'about' | 'theme' | 'sections' | 'shop'>>): ActionResult {
  const w = s.website;
  if (!w) return fail('Create your website first.');
  if (patch.headline !== undefined) {
    if (patch.headline.trim().length < 3 || patch.headline.length > 90) return fail('Headlines are 3 to 90 characters.');
    w.headline = patch.headline.trim();
  }
  if (patch.about !== undefined) {
    if (patch.about.length > 1500) return fail('Keep About under 1,500 characters.');
    w.about = patch.about;
  }
  if (patch.name !== undefined) {
    if (patch.name.trim().length < 2 || patch.name.length > 40) return fail('Site names are 2 to 40 characters.');
    w.name = patch.name.trim();
  }
  if (patch.theme !== undefined) {
    if (!SITE_THEMES[patch.theme]) return fail('Unknown theme.');
    w.theme = patch.theme;
  }
  if (patch.sections !== undefined) w.sections = Object.keys(SITE_SECTIONS).filter((k) => patch.sections!.includes(k));
  if (patch.shop !== undefined) w.shop = patch.shop;
  return ok('Saved.');
}

export function publishSite(s: GameState, on: boolean): ActionResult {
  const w = s.website;
  if (!w) return fail('Create your website first.');
  if (on) {
    if (w.about.trim().length < 40) return fail('Write at least a few sentences in About before you publish.');
    if (!w.sections.length) return fail('Turn on at least one section.');
    w.published = true;
    w.launched = w.launched ?? s.time.day;
    log(s, `Published ${w.domain}.`, 'level');
    return ok(`${w.domain} is live. Hosting is $${WEB.hostingWeekly} a week${w.shop ? ` plus $${WEB.shopWeekly} for the shop` : ''}.`);
  }
  w.published = false;
  return ok('Your site is offline. Hosting stops from next week.');
}

function postQuality(s: GameState, body: string) {
  return round2(clamp(s.skills.writing.level / 40 + Math.min(body.length, 1500) / 3000, 0.2, 1.2));
}

export function writePost(s: GameState, title: string, body: string): ActionResult {
  const w = s.website;
  if (!w) return fail('Create your website first.');
  if (!w.sections.includes('blog')) return fail('Turn on the Blog section first.');
  title = title.trim();
  if (title.length < 4) return fail('Give the post a title.');
  if (body.trim().length < 80) return fail('Write at least a short paragraph (80 characters).');
  if (w.posts.some((p) => p.day === s.time.day)) return fail('One post a day keeps it good. Write again tomorrow.');
  if (s.energy < WEB.postEnergy) return fail('Not enough energy.');
  const t = spendTime(s, WEB.postMinutes);
  if (!t.ok) return t;
  s.energy -= WEB.postEnergy;
  const quality = postQuality(s, body);
  w.posts.unshift({ id: uid(s, 'po'), title: title.slice(0, 90), body: body.slice(0, 4000), day: s.time.day, quality });
  if (w.posts.length > 60) w.posts.pop();
  s.skills.writing.xp += 160;
  return ok(`Posted "${title}". Quality ${Math.round(quality * 100)}%.`);
}

export function deletePost(s: GameState, id: string): ActionResult {
  const w = s.website;
  if (!w) return fail('No website.');
  w.posts = w.posts.filter((p) => p.id !== id);
  return ok('Post deleted.');
}

function bestSkill(s: GameState): SkillId {
  return [...SKILL_IDS].sort((a, b) => s.skills[b].level - s.skills[a].level)[0];
}

export function productSkill(s: GameState, kind: ProductKind): SkillId {
  const k = PRODUCT_KINDS[kind];
  return k.skill === 'best' ? bestSkill(s) : k.skill;
}

export function productQuality(s: GameState, kind: ProductKind) {
  const k = PRODUCT_KINDS[kind];
  return round2(clamp(s.skills[productSkill(s, kind)].level / (k.min * 3), 0.3, 1.2));
}

export function createProduct(s: GameState, kind: ProductKind, name: string, price: number): ActionResult {
  const w = s.website;
  if (!w) return fail('Create your website first.');
  const k = PRODUCT_KINDS[kind];
  if (!k) return fail('Unknown product type.');
  const skill = productSkill(s, kind);
  if (s.skills[skill].level < k.min) return fail(`You need level ${k.min} in ${skill === 'design' ? 'Design' : skill === 'writing' ? 'Writing' : skill === 'programming' ? 'Programming' : 'your best skill'} to make this.`);
  if (w.products.length >= WEB.maxProducts) return fail(`The shop holds ${WEB.maxProducts} products. Remove one first.`);
  name = name.trim();
  if (name.length < 3) return fail('Name the product.');
  price = Math.round(price);
  if (price < 1 || price > k.ref * 5) return fail(`Price it between $1 and $${k.ref * 5}.`);
  if (s.energy < WEB.productEnergy) return fail('Not enough energy.');
  const t = spendTime(s, WEB.productMinutes);
  if (!t.ok) return t;
  s.energy -= WEB.productEnergy;
  const quality = productQuality(s, kind);
  w.products.push({ id: uid(s, 'pr'), name: name.slice(0, 60), price, kind, quality, sold: 0, created: s.time.day });
  s.skills[skill].xp += 300;
  return ok(`"${name}" is in your shop at $${price}. Quality ${Math.round(quality * 100)}%.`);
}

export function setProductPrice(s: GameState, id: string, price: number): ActionResult {
  const p = s.website?.products.find((x) => x.id === id);
  if (!p) return fail('Unknown product.');
  const k = PRODUCT_KINDS[p.kind as ProductKind];
  price = Math.round(price);
  if (price < 1 || price > k.ref * 5) return fail(`Price it between $1 and $${k.ref * 5}.`);
  p.price = price;
  return ok('Price updated.');
}

export function removeProduct(s: GameState, id: string): ActionResult {
  const w = s.website;
  if (!w) return fail('No website.');
  w.products = w.products.filter((p) => p.id !== id);
  return ok('Removed from the shop.');
}

/** The design quality of the site itself: design skill, helped a little by programming. */
export function siteQuality(s: GameState) {
  return round2(clamp(0.25 + s.skills.design.level / 100 + s.skills.programming.level / 200, 0.25, 1.1));
}

export function visitorTarget(s: GameState) {
  const w = s.website!;
  const recent = w.posts.filter((p) => s.time.day - p.day <= 28);
  let content = WEB.baseVisitors + w.sections.length * WEB.perSection;
  content += recent.reduce((t, p) => t + p.quality * WEB.perRecentPost, 0);
  content += Math.min(WEB.oldPostCap, w.posts.length * WEB.perOldPost);
  if (w.sections.includes('portfolio')) content += s.projects * WEB.perProject;
  if (w.shop) content += w.products.length * WEB.perProduct;
  return content * siteQuality(s) * (1 + s.character.reputation * 2);
}

function randRound(r: () => number, x: number) {
  const f = Math.floor(x);
  return f + (r() < x - f ? 1 : 0);
}

/** Expected sales of one product from a number of visitors. */
export function productConversion(p: { price: number; kind: string; quality: number }) {
  const k = PRODUCT_KINDS[p.kind as ProductKind];
  return WEB.baseConversion * (0.4 + p.quality) * Math.pow(k.ref / p.price, WEB.priceElasticity);
}

export function weeklyWebsite(s: GameState) {
  const w = s.website;
  if (!w || !w.published) return;
  const target = visitorTarget(s);
  const noise = useRng(s, (r) => r.float(0.85, 1.15));
  w.visitors = Math.max(0, Math.round((w.visitors + (target - w.visitors) * WEB.smoothing) * noise));
  let revenue = 0;
  if (w.shop && w.products.length) {
    const share = w.visitors / w.products.length;
    useRng(s, (r) => {
      for (const p of w.products) {
        const n = randRound(() => r.next(), share * productConversion(p) * w.products.length * 0.5);
        p.sold += n;
        w.sales += n;
        revenue += n * p.price;
      }
    });
  }
  const payout = round2(revenue * (1 - WEB.fee));
  w.revenue = round2(w.revenue + payout);
  w.history.push({ day: s.time.day, visitors: w.visitors, revenue: payout });
  if (w.history.length > 104) w.history.shift();
  charge(s, WEB.hostingWeekly + (w.shop ? WEB.shopWeekly : 0), `Sitesmith hosting: ${w.domain}`, 'business');
  if (payout > 0) {
    deposit(s, payout, `Sitesmith payout: ${w.domain}`, 'income');
    s.taxYear.income = round2(s.taxYear.income + payout);
    s.stats.totalEarned = round2(s.stats.totalEarned + payout);
    notify(s, 'Website sales', `${w.domain}: ${w.visitors} visitors, $${payout.toFixed(2)} paid out this week.`, 'money', 'sitesmith');
  }
  const gained = Number(s.flags.webRep ?? 0);
  if (gained < WEB.repCap) {
    const add = Math.min(WEB.repCap - gained, WEB.repPerWeek * Math.min(1, w.visitors / 400));
    s.flags.webRep = round2(gained + add);
    s.character.reputation = clamp(s.character.reputation + add, 0, 1);
  }
}
