import type { CareerPath, GameState, NewsItem } from '../types';
import { PATH_NAMES } from '../../config/skills';
import { useRng, uid, round2, notify } from '../util';
import { assetBySymbol } from '../market';
import { makeListing } from '../jobs';
import { JOB_TITLES } from '../../config/careers';
import { personName } from './names';

const LOCAL = [
  ['Harbour ferry adds late-night crossings', 'Commuters on the Old Harbour line get two extra sailings after 22:00 from next week.'],
  ['Millbrook night market returns', 'Forty stalls, three bands and the famous dumpling queue are back every Friday.'],
  ['City council debates new bike lanes', 'Cyclists cheered and drivers grumbled as plans for a cross-town route were unveiled.'],
  ['Rainstorm floods Docklands underpass', 'Crews worked overnight. Expect delays near Pier 4 for the rest of the week.'],
  ['Library extends weekend hours', 'Free study rooms and Wi-Fi now open until 21:00 on Saturdays.'],
  ['Housing report: rents keep climbing', 'Average rents in Port Halden rose again this quarter. Shared rooms are hardest hit.'],
  ['Eastgate bakery wins regional prize', 'Lines are already around the block for the award-winning cardamom bun.'],
  ['Transit fares frozen for another year', 'The council confirmed weekly passes stay at $22.'],
];

export function seasonShift(s: GameState, first = false) {
  const paths: CareerPath[] = ['tech', 'finance', 'health', 'creative', 'engineering', 'service'];
  useRng(s, (r) => {
    for (const p of paths) {
      const prev = s.boom[p];
      let next = r.pickWeighted([0.8, 0.9, 1, 1.1, 1.25], (v) => (v === 1 ? 3 : v === 0.9 || v === 1.1 ? 2 : 1));
      if (s.scenario === 'recession' && s.time.day < 360) next = Math.min(next, 0.9);
      s.boom[p] = first ? Math.min(1.1, Math.max(0.9, next)) : round2(next);
      if (!first && Math.abs(s.boom[p] - prev) >= 0.15) {
        const up = s.boom[p] > prev;
        addNews(s, {
          category: 'jobs',
          path: p,
          headline: up ? `${PATH_NAMES[p]} hiring boom: employers scramble for talent` : `${PATH_NAMES[p]} sector braces for a slowdown`,
          body: up
            ? `Recruiters report the busiest season in years for ${PATH_NAMES[p].toLowerCase()} roles. Expect more listings, higher offers and less competition.`
            : `Several ${PATH_NAMES[p].toLowerCase()} employers have frozen hiring. Analysts warn of layoffs and tougher competition for every opening.`,
        });
      }
    }
  });
}

export function addNews(s: GameState, n: Omit<NewsItem, 'id' | 'day'>) {
  const item: NewsItem = { id: uid(s, 'nw'), day: s.time.day, ...n };
  s.news.push(item);
  if (s.news.length > 300) s.news.splice(0, s.news.length - 300);
  return item;
}

/** Generate the day's news. Company events move prices and job listings. */
export function dailyNews(s: GameState) {
  useRng(s, (r) => {
    const count = r.int(1, 3);
    for (let i = 0; i < count; i++) {
      const roll = r.next();
      const pub = s.companies.filter((c) => c.ticker);
      if (roll < 0.35 && pub.length) {
        const c = r.pick(pub);
        const a = assetBySymbol(s, c.ticker!);
        const beat = r.chance(0.55);
        const shock = round2((beat ? 1 : -1) * r.float(0.04, 0.13));
        if (a) a.price = round2(a.price * (1 + shock));
        addNews(s, {
          category: 'markets',
          companyId: c.id,
          symbol: c.ticker,
          effect: shock,
          headline: beat ? `${c.name} beats expectations, shares jump ${Math.round(shock * 100)}%` : `${c.name} misses forecasts; ${c.ticker} slides ${Math.round(-shock * 100)}%`,
          body: beat
            ? `${c.name} (${c.ticker}) reported quarterly revenue well ahead of analyst estimates. CEO ${c.ceo} credited "a team that never stopped shipping."`
            : `${c.name} (${c.ticker}) cut its outlook after a weak quarter. ${c.ceo} promised "disciplined focus" in a short call with investors.`,
        });
      } else if (roll < 0.55) {
        const c = r.pick(s.companies);
        const titles = JOB_TITLES.filter((t) => t.path === c.path && !t.legacy && t.stage <= 4);
        const n = r.int(2, 4);
        for (let k = 0; k < n; k++) s.listings.push(makeListing(s, r.pick(titles), c, { board: 'company' }));
        addNews(s, { category: 'business', companyId: c.id, path: c.path, headline: `${c.name} announces hiring push in ${c.city}`, body: `${c.name} plans to add staff across several teams this season. Openings are posted on its careers page at ${c.domain}/careers.` });
      } else if (roll < 0.66) {
        const c = r.pick(s.companies);
        addNews(s, { category: 'business', companyId: c.id, path: c.path, headline: `${c.name} trims staff amid "realignment"`, body: `${c.name} confirmed a round of job cuts. A spokesperson said affected employees would receive support. Competition for ${PATH_NAMES[c.path].toLowerCase()} roles may rise.` });
        const a = c.ticker ? assetBySymbol(s, c.ticker) : undefined;
        if (a) a.price = round2(a.price * 0.97);
      } else if (roll < 0.74) {
        const coin = r.pick(s.assets.filter((x) => x.kind === 'coin'));
        const up = r.chance(0.45);
        const shock = round2((up ? 1 : -1) * r.float(0.08, 0.25));
        coin.price = Math.max(0.0001, coin.price * (1 + shock));
        addNews(s, { category: 'markets', symbol: coin.symbol, effect: shock, headline: up ? `${coin.name} surges as influencers pile in` : `${coin.name} plunges after exchange glitch`, body: up ? `${coin.symbol} jumped ${Math.round(shock * 100)}% in hours. Veterans warn it can fall just as fast.` : `${coin.symbol} fell ${Math.round(-shock * 100)}% after a trading halt. "This is why you never invest money you need for rent," one forum user wrote.` });
      } else if (roll < 0.86) {
        const [h, b] = r.pick(LOCAL);
        addNews(s, { category: 'local', headline: h, body: b });
      } else {
        const p = r.pick(['tech', 'finance', 'health', 'creative', 'engineering', 'service'] as CareerPath[]);
        const person = personName(r);
        addNews(s, { category: 'tech', path: p, headline: `Opinion: the ${PATH_NAMES[p].toLowerCase()} skills worth learning this year`, body: `${person}, a hiring manager, says certificates still open doors: "A good resume gets you the interview. The certificate gets you past the filter."` });
      }
    }
  });
}

export function rumourFor(s: GameState): string | null {
  const boomers = (Object.keys(s.boom) as CareerPath[]).filter((p) => s.boom[p] >= 1.1);
  if (!boomers.length) return null;
  return `heard ${PATH_NAMES[boomers[0]].toLowerCase()} is where the money is this season`;
}

export function pushNewsNotice(s: GameState, n: NewsItem) {
  notify(s, 'Breaking news', n.headline, 'info', 'browser', 'dailyledger.news');
}
