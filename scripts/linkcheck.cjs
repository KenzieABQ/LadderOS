// In-game link checker: opens every site in the Windoes 12 browser, follows every link inside the sites,
// and reports 404 pages, "server not found" pages, blank pages and script errors.
//   npm run dev            (in another terminal)
//   npm run linkcheck      (or: node scripts/linkcheck.cjs [http://localhost:5173])
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

/** Every literal in-game URL in the source: buttons, mail actions, app shortcuts and bookmarks. */
function sourceUrls() {
  const out = new Set();
  const walk = (dir) => {
    for (const f of fs.readdirSync(dir)) {
      const p = path.join(dir, f);
      if (fs.statSync(p).isDirectory()) walk(p);
      else if (/\.(tsx?|ts)$/.test(f)) {
        const src = fs.readFileSync(p, 'utf8');
        // a literal only: skip 'domain/prefix/' + id, which is built at run time
        const re = /(?:go|navigate)\(\s*'([^'$]+)'(?!\s*\+)|open\(\s*'browser'\s*,\s*'([^'$]+)'(?!\s*\+)|payload:\s*'([^'$]+)'(?!\s*\+)|url:\s*'([^'$]+)'(?!\s*\+)/g;
        let m;
        while ((m = re.exec(src))) {
          const u = (m[1] || m[2] || m[3] || m[4]).replace(/^https?:\/\//, '');
          if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/|$|\?)/i.test(u)) out.add(u.replace(/\/$/, ''));
        }
      }
    }
  };
  walk(path.join(__dirname, '..', 'src'));
  return [...out];
}

const BASE = process.argv[2] || 'http://localhost:5173/';
const PER_DOMAIN = Number(process.env.PER_DOMAIN || 40);
const MAX_PAGES = Number(process.env.MAX_PAGES || 900);
const START = Date.now();

function resolve(from, to) {
  const [domain, ...rest] = from.split('/');
  const path = '/' + rest.join('/');
  if (to.startsWith('/')) return domain + to;
  if (to.startsWith('?')) return domain + path.split('?')[0] + to;
  return to.replace(/^https?:\/\//, '').replace(/\/$/, '');
}

(async () => {
  let browser = await chromium.launch();
  let page;
  let errors = [];
  const G = (fn, arg) => page.evaluate(fn, arg);
  /** A fresh tab and a new life: a fast, clean computer so pages load quickly, and the hidden sites unlocked. */
  async function setup() {
    if (page) await page.context().close().catch(() => {});
    // a renderer crash can take the whole browser down with it: start a new one
    if (!browser.isConnected()) browser = await chromium.launch();
    page = await (await browser.newContext({ viewport: { width: 1360, height: 860 } })).newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(BASE);
    await page.waitForTimeout(400);
    await page.mouse.click(700, 450);
    await page.waitForTimeout(300);
    await page.getByText('New life').first().click();
    await page.getByRole('button', { name: 'Continue' }).first().click();
    await page.locator('input').first().fill('Link Checker');
    for (let i = 0; i < 4; i++) { await page.getByRole('button', { name: 'Continue' }).first().click(); await page.waitForTimeout(150); }
    await page.getByRole('button', { name: 'Start my life' }).click();
    await page.waitForFunction(() => window.__game && window.__game.getState().game, null, { timeout: 5000 });
    await G(() => window.__game.getState().act((s) => {
      s.tutorial.active = false; s.flags.tutorialDone = 1;
      s.items.push({ id: 'lc-pc', catalogId: 'pc_elite', name: 'Elite workstation', category: 'computer', tier: 4, condition: 1, value: 5000, boughtFor: 5200, boughtDay: 1 });
      s.computer.junk = 0; s.computer.malware = 0; s.computer.cpu = 2; s.computer.ram = 2;
      s.flags.foundBackroom = true;
    }, { quiet: true }));
    await G(() => window.__os.getState().setSpeed(0));
  }
  await setup();
  const seeds = await G(async () => {
    const reg = await import('/src/sites/registry.ts');
    const g = window.__game.getState().game;
    const out = new Set();
    for (const s of reg.SITES) { out.add(s.domain); for (const p of s.pages ?? []) out.add(s.domain + p.path); }
    for (const s of reg.visibleSites(g)) out.add(s.domain);
    return [...out];
  });

  const fromSource = sourceUrls();
  console.log(`${seeds.length} registry pages and ${fromSource.length} URLs from the source code to start from.`);
  const queue = [...new Set([...seeds, ...fromSource])];
  const seen = new Set(queue);
  const perDomain = {};
  const problems = [];
  const report = (p) => { problems.push(p); console.log(`  ${p.kind.padEnd(16)} ${p.url}${p.detail ? '  ' + p.detail : ''}`); };
  let checked = 0;
  while (queue.length && checked < MAX_PAGES) {
    const url = queue.shift();
    const domain = url.split('/')[0];
    perDomain[domain] = (perDomain[domain] || 0) + 1;
    if (perDomain[domain] > PER_DOMAIN) continue;
    let info;
    try {
      errors = [];
      await G((u) => {
        window.__game.getState().act((s) => { s.browser.history = []; }, { quiet: true });
        const os = window.__os.getState();
        for (const w of [...os.wins]) os.close(w.id);
        const id = window.__os.getState().open('browser', u);
        window.__os.getState().toggleMax(id);
      }, url);
      // loaded once the browser has written the visit to history and no spinner (page or code chunk) is left
      await page
        .waitForFunction(() => window.__game.getState().game.browser.history.length > 0 && !document.querySelector('.animate-spin'), null, { timeout: 4000, polling: 40 })
        .catch(() => report({ url, kind: 'slow page', detail: 'still loading after 4 s' }));
      await page.waitForTimeout(80);
      info = await G(() => {
        const text = document.body.innerText;
        const links = [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href').slice(1)).filter(Boolean);
        return { text, links };
      });
    } catch (e) {
      // the tab died (out of memory or a renderer crash): note it and start again in a fresh tab
      report({ url, kind: 'tab crashed', detail: String(e.message || e).split('\n')[0] });
      await setup();
      continue;
    }
    checked++;
    const from = url;
    if (info.text.includes('This page does not exist on')) report({ url, kind: '404' });
    else if (info.text.includes('No server answers at')) report({ url, kind: 'server not found' });
    else if (info.text.includes('stopped working')) report({ url, kind: 'crashed page' });
    else if (info.text.trim().length < 120) report({ url, kind: 'blank page' });
    if (errors.length) report({ url, kind: 'script error', detail: errors.slice(0, 2).join(' | ') });
    for (const to of info.links) {
      const next = resolve(from, to);
      if (!next || seen.has(next) || next.startsWith('browser://')) continue;
      seen.add(next);
      queue.push(next);
    }
    if (checked % 50 === 0) console.log(`${checked} pages checked in ${Math.round((Date.now() - START) / 1000)} s, ${queue.length} queued, ${problems.length} problems`);
  }
  console.log(`\nChecked ${checked} pages on ${Object.keys(perDomain).length} sites in ${Math.round((Date.now() - START) / 1000)} s (${seen.size} unique links found).`);
  if (!problems.length) console.log('No broken links.');
  for (const p of problems) console.log(`${p.kind.padEnd(16)} ${p.url}${p.detail ? '  ' + p.detail : ''}`);
  await browser.close();
  process.exitCode = problems.length ? 1 : 0;
})();
