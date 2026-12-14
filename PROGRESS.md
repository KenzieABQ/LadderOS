# Ladderbound — progress log

Read this file at the start of every session.

## Architecture (phase 1 plan)

```
src/
  config/        every balance number (economy, careers, skills, time, casino, housing…)
  engine/        pure TypeScript simulation, no React, no DOM
    rng.ts       seeded generator (state lives in GameState → deterministic)
    types.ts     GameState and all data models
    calendar.ts  day ⇄ date, weeks, seasons
    state.ts     newGame(options) builds the world from a seed
    time.ts      tick(minutes), sleep(), day/week/season processing
    actions/     player actions (jobs, work, bank, courses, market, casino…)
    generators/  seeded content: companies, listings, news, mail, items, casino variants
    casino/      pure game logic with exact or simulated RTP
  store/         Zustand stores (game via immer, os windows), storage backend interface
  os/            Windoes 12 shell: boot, setup, taskbar + Start menu, windows, Task View, notifications
  apps/          desktop apps; each registers an AppDefinition in apps/registry.ts
  sites/         in-game websites; each registers a SiteDefinition in sites/registry.ts
  ui/            shared widgets (charts, buttons, icons)
tests/           vitest unit tests (engine, generators, casino RTP ≥ 1M rounds)
bot/             balance bot (casual / regular / optimiser / gambler, 2,000 days)
```

### Module system
- **Apps**: `{ id, name, icon, component, defaultSize, unlock?(state) }` in `apps/registry.ts`.
- **Sites**: `{ domain, title, brand, searchable, keywords, pages(path) }` in `sites/registry.ts`.
  The browser resolves `domain/path` to a site page or a 404 page.
- **Casino games**: engine module + UI component + rules/odds text, listed in `engine/casino/index.ts`.
- **Work mini-tasks**: one per career path in `apps/work/tasks/`.

### Game loop
- Clock runs 06:00 → 24:00. At 1x one game minute passes per real second; actions also
  jump the clock by their duration (shift 8 h, course 2 h, gig 3 h, interview 1 h, apply 20 min).
  A typical day is ~8 minutes of play. Pause / 1x / 2x / 4x / Sleep.
- `sleep()` → `advanceDay()`: energy 100, scheduled events, markets, news, weekly (payday,
  rent, bills, review, goals) every 7 days, season (promotion window, market shift) every 90.
- All randomness through `state.rng` so the bot and tests are reproducible.

## Status

### Done
- Phase 1: plan, scaffold, pure TS engine (src/engine) with seeded RNG, all balance numbers in src/config.
- Phase 2: desktop shell (renamed Windoes 12 in phase 9). Boot, login (save slots, import), setup wizard; top panel (Activities, app menu,
  clock + calendar/notifications popover, speed, sleep, quick settings); dock (pinned/running, badges,
  intellihide); windows (drag, 8-edge resize, snap left/right/max with preview, minimize/maximize);
  Activities overview with live windows, 4 workspaces, app/file search; app grid; desktop icons;
  keyboard shortcuts; themes/accents/wallpapers (some unlocked by milestones); first-week coach card.
  Apps: Files (real folders, trash/restore, hidden files, rename/move, grid/list), Terminal (40+ commands,
  history, tab completion), Settings (appearance, sound, time, gameplay, gambling hide switch,
  performance/clean, saves export/import, accessibility, about), Notes (files in Documents/Notes),
  Calculator (safe parser), Photos (generated art), Music (procedural Web Audio tracks), Software Center,
  Calendar (month view, paydays, interviews, reminders), System Monitor (processes, malware), Document viewer.

- Phase 3: Mail (folders, search, star, archive, spam/scam handling, attachments saved to Files, reply
  choices, compose with replies/bounces, offer/negotiate actions); Browser (tabs, address bar with
  suggestions, back/forward, history, bookmarks, downloads, saved passwords, page loading speed tied to
  PC speed, adware popups, per-site 404s, "server not found" with did-you-mean); Quarry search engine
  (results, news tab, pagination, sponsored labels); Daily Ledger news site; three banks (Harborline,
  Fernleaf, Granite Peak) with sign-in, statements + disputes, transfers, savings goals, loans, cards,
  security, fraud report and hidden terms clauses; password reset by mailed code, lockout after 3 tries;
  three phishing look-alike sites. Unit tests in tests/engine.test.ts.

- Phase 4: job sites Rungs (search, filters, match badges, company pages with reviews, salaries, advice,
  terms with secret boost code), QuickShift (gigs with diminishing pay, shift listings), Linkwell (account,
  feed, network, referrals, leaderboard), TaskForge (freelance contracts), a generated careers site for every
  company (3 layouts). Apply flow: resume → screening questions → skills test → review (cover letter,
  referral code). Resume Builder (summaries, 4 skills, 8 keywords, trending keywords, strength meter, copy in
  Files). Interview app (video call, generated face, dress check, timed questions, leave = score so far).
  Work app: shifts with 6 mini-tasks (service orders, tech tickets, finance invoices, health triage, creative
  brief, engineering line puzzle), autopilot, mastery ranks, weekly ratings, promotion checklist, gigs,
  freelance, portfolio, career ladder. Messages app (threads, reply choices, free text). Goals & Profile
  (net worth, weekly/season goals, milestones, what-to-do-next, skills, achievements, timeline, stats).
  Guided first session runs end to end (checked in a real browser). Tests in tests/jobs.test.ts.

- Phase 5: Crateful (departments, product pages with reviews, orders with delivery steps, refunds, terms);
  Swapyard (daily listings, haggling, buyer protection vs direct transfer, auctions settled by a seeded rival
  bid, seller pages, selling your items, disputes, scams that arrive as replicas); Nestfind (rent and buy,
  move-in costs, mortgage slider, my home); Wheelhouse (cars, cash or finance, garage, car-vs-transit);
  Shieldwise (health, contents, vehicle cover, claims); Basketful (food plans, weekly box, recipes);
  Learnloft (31 courses, daily study sessions with a 3-question check), Apex Certification (licences with
  timed 8-question exams, a fresh paper per attempt, two-session penalty on failure), Campus Online (MBA);
  Tickerly (stocks, index funds, bonds, charts, portfolio, activity, Premium at $10k) and CoinCove (coins,
  risk checkboxes, 1.5% fee); Civic Portal (tax return with education credit, year-to-date estimate,
  job-seeker allowance, debt relief plan, transit, business permit and company registry, fines, records).
  Quarry finds products, courses and assets. Checked in a real browser; tests in tests/life.test.ts.

- Phase 6: two fictional casinos, play money only (names checked against real gambling brands).
  Gilded Gull (gildedgull.bet): Harbour Reels slots (exact RTP from the reel strips), Gull 21 blackjack
  (blackjack pays 2:1, dealer 22 pushes, basic-strategy tip), Double-Zero Wheel roulette (chip board, animated
  wheel), Scratch Gulls (three tickets, scratch by click), cashier with an opt-in 30× wagering bonus that terms
  §14.3 lets you cancel, odds & rules page, terms, play-safe page. Tallwind (tallwind.bet): Kite crash game
  (auto cash-out), Dice (2–95% chance), Pegfall (12 rows, three risk levels), wallet, published formulas.
  Engine: pure games in engine/casino/games.ts, seeded actions in play.ts, stakes leave the wallet at once
  and multi-click rounds (blackjack, kite, scratch) are stored and finished overnight. Shared daily stake limit
  and win stop by career stage, 1/7/30-day breaks, reality check every 50 rounds, lifetime result on every page.
  Gambling profit never counts toward milestones or net-worth goals (earnedNetWorth). The Settings switch hides
  the sites, search results, promo mail and the stats row. tests/casino.test.ts: every game 1M+ rounds within
  0.92–0.97, plus limits, bonus, break and hide-switch rules. Checked in a real browser.

- Phase 7: Company Console (register a company on the Civic Portal; overview with revenue and profit charts,
  hiring and letting go, price and marketing, founder's work days that reuse the job mini-tasks, founder
  salary, capital and dividends, acquisitions). ladderboards.net (7 boards, 20 seeded threads with tips that
  match the real config, replies from 10 regulars that arrive over game time, new threads, member pages,
  leaderboard against the rivals) and the hidden back room (password via the hidden .old_notes file or ssh in
  Terminal; three puzzles: cipher, fine print, the keeper). Legacy: retire after 720 days with $400k earned
  (or from age 62); progressive inheritance tax; the heir starts at 22 with up to $120k, paid tuition and +5%
  per generation, up to 5 generations; family history in Goals. Sitesmith Studio + the player's own
  .ladder website (themes, sections, blog, shop with 5 product kinds, weekly visitors and payouts, small
  reputation boost; visible in the in-game browser and search once published). Gridcalc (formulas with
  ranges, IF, comparisons, cycle and error detection; budget and bank statement templates; .grid files;
  auto-fit columns). Sweep Cleaner (scan, junk, malware, untrusted downloads), LedgerPro (tax estimate,
  filing, spending and net worth charts), Canvas Studio (draw, save to Pictures, portfolio sessions) and Forge
  IDE (code files, highlighting, bracket lint, build sessions). Pro apps add small task-score bonuses.
  Software Center shows why an app is locked. tests/phase7.test.ts (19 tests). Checked in a real browser:
  every flow above runs with no page errors.

- Phase 8 (in progress): balance bot (bot/run.ts; casual, regular, optimiser and heavy-gambler profiles over
  2,000 days, 6 seeds × 6 career paths plus debt, recession and job-loss stress runs; all section 16 targets
  pass: regular median $100k at ~54 h, optimiser fastest ~42 h, stage 6 earliest ~66 h, longest negative-cash
  stretch 11 days). Balance changes from it: rest days restore health (shifts wear it down), the caregiver
  perk works, stage pay and experience gates raised, founding needs 180 days at stage 5, company valuation
  based on profit, headhunter crash fixed. Link checker (scripts/linkcheck.cjs, npm run linkcheck): crawls
  every in-game site and literal URL in the source; 500+ pages, the only real broken link (fraud alert mail ->
  harborline.bank/statements) fixed. Apps and sites load lazily (main chunk 1.4 MB -> 320 kB + 302 kB vendor),
  every window and web page has an error boundary, toasts cap at 3 with an "earlier notifications" pill.
  Saves: storage access is guarded (the game runs in memory and says so where the browser blocks it), Copy and
  Paste save text next to Export/Import. npm run build:single makes dist-single/index.html, one self-contained
  file that opens from disk or in a sandboxed viewer.

- Phase 9 (look and feel, from the player's reference images): the OS is now **Windoes 12** (boot screen,
  login, setup, welcome mail and file, terminal, process names, mail domain). Verdana as the system font with
  OS-style controls (square-ish buttons, inputs, toolbars, status bars, scoped radii). An original glossy icon
  set (src/ui/icons.tsx: gradients, highlights and shadows) for every app, file type and Control Panel item.
  A Windows-style taskbar (Start button, search, Task View, pinned and running apps, tray, clock) replaces the
  top panel and dock; Start menu with pinned apps, all apps and power. New window chrome. A new default
  wallpaper (Glasswave) and the light theme by default for new saves. Apps work like OS tools: Control Panel
  (home with grouped icons, breadcrumbs, search, grouped sidebar), File Manager (address bar, command bar,
  Quick access, large icons / details views, details pane), Package Center-style Software (categories,
  publishers, versions, detail pages), and a new Help & Tips app (18 articles, search, history, related
  topics, actions that open apps). Websites: each of the 24 sites has its own typefaces (41 open-licence font
  families, src/sites/siteFonts.ts; company sites get one of six pairings), an original logo and tab icon
  (src/sites/logos.tsx; company sites get a generated mark), and real CC BY 2.0 photos from Open Images for
  products, collectibles, cars, homes, groceries, recipes, news stories, course covers, bank and company heroes
  (78 photos, no people, credited in Help → Photo and font credits and in CREDITS.md). Inter is gone. The
  single-file build drops the .woff font fallbacks (8.4 MB -> 5.6 MB).

- Phase 10 (from the player's feedback and reference images):
  - **Interviews:** leaving a video interview early now ends it as a rejection (status `left`), with a
    confirmation first; it never fast-tracks an offer.
  - **One OS look everywhere:** shared flyout, menu and tile pieces (src/os/shell.tsx) for Start, quick settings
    (control centre), calendar, notifications, jump lists and right-click menus; setup has glossy icons on
    every option and a classic wizard frame; dialogs, tabs and toasts share the window chrome.
  - **Rougher websites:** sites now differ in shape (square, tight, soft, hard: siteShape in siteFonts.ts) and
    use five icon sets instead of one. Rungs is rebuilt like a busy professional network: feed, filters
    sidebar, dense job cards, company pages, salary tables.
  - **Casinos reworked:** both casinos use a sportsbook-style shell (collapsible sidebar, search, balance and
    wallet in the top bar, banners, game tiles with drawn art, live wins, latest bets, favourites, recently
    played). Six new games with exact RTP tests: Mines, Limbo, Hi-Lo, Keno, Captain's Wheel and Baccarat
    (Gilded Gull now has 7 games, Tallwind 6). Cashier with deposit, withdraw and history tabs; honest
    promotions page; all play money.
  - **Online matches:** api/online.ts (Vercel function on Upstash Redis, in-memory store in dev), sign-in
    dialog to create or join with a code, setup locks seed, difficulty and scenario, a 15-second sync loop
    that uploads one score per in-game day, standings ranked on the shared day, race chart, team totals,
    chat with links, job referrals between players (interview odds +0.22 for 30 days), team transfers that
    never change scores, a taskbar rank chip, the in-game site ladderleague.live and a public standings page at
    /?league=CODE. 12 new tests (room logic, finish freeze, gifts, referrals, daily scores).

- Phase 11, online matches on Supabase: supabase/ladder_online.sql holds the whole match server as one
  security-definer function, `public.ladder_online(body)`, over tables that anon users cannot read or write
  directly. The game calls it through PostgREST with the project's anon key (src/online/config.ts; override
  with VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY, or `VITE_SUPABASE_URL=off` for the old /api/online server).
  The room tests run against both servers, and a parity test checks that they give the same answers.

- Phase 12, harder work (from the player's feedback: gigs too easy and too many, sleep free, autopilot):
  - **Autopilot is gone.** Every shift is the job's task, played by hand. Walking out of a shift still pays the
    hours but counts as a zero score in the weekly review and earns no mastery. Old saves lose the setting.
  - **Gigs are games.** Eight short games (src/sites/jobs/gigs): route planning with deadlines, van
    packing, a group dog walk, street surveys, a flyer round, proofreading with a student, laptop repair and
    a shoebox of receipts. Pay is `base × (0.3 + 0.8 × score)` plus a tip above 80%; quitting pays nothing.
  - **Daily board and limit.** QuickShift shows 3 seeded offers a day (4 from stage 2), and a worker can take
    2 a day. A star rating (average of the last 10 gigs) moves pay by −10% to +8%. A gig is 20 energy and
    must end by midnight.
  - **Sleep has a cost.** The Sleep button opens a bedtime panel: hours in bed, wake time, energy, alarm
    (05:30 to 09:00) and sleep debt. Under 7 hours you start tired and build debt; over 9 hours you wake
    groggy (less energy than a normal night) and lose the evening. You can stay up past midnight, but at 02:00
    you pass out wherever you are: worse sleep and a later start. Each hour of debt costs 3 morning energy
    (up to 35) until hours over 7 a night pay it back; 8 hours of debt also costs health and mood. The terminal's `sleep` shows the plan and `sleep --now` goes to bed.
  - **Being sick no longer heals you.** Sickness and low health used to raise energy to a floor; they now
    only cap it.
  - Balance bot: profiles now play every shift and gig with a skill score and have a bedtime (late nights
    for casual and gambler players). Regular median 60h, optimiser 41h, all 24 runs reach stage 6, all
    gamblers lose. 13 new tests (tests/gigs-sleep.test.ts).

### Next
- Finish phase 8: full link-check run to the end, sound pass, final first-session run, bot re-run, final report.

### Known weak spots (phase 9)
- Verdana is not installed in the Linux build container, so screenshots taken there show DejaVu Sans.
- Some photos are approximate stand-ins (a coffee cup for customer service courses, a keyboard for every
  laptop). Trading cards, vinyl records and the stethoscope have no photo and keep drawn icons.
- News photos are picked from headline keywords; a story about something unusual gets a generic city shot.

### Known weak spots (phase 10)
- Online scores are reported by each player's browser. The server checks ranges and freezes old days, but a
  player who edits their save can still report a false score. Matches are meant for friends.
- Players in a match share a seed, but their worlds drift apart as their choices use the random number stream
  differently; only the companies and the day-one listings are guaranteed to match.
- Upstash's free plan allows about 500,000 commands a month; one active player uses roughly 2,000 an hour.
- The race chart colours the first eight players who joined; players 9 to 12 are drawn in grey.

### Known weak spots (phase 12)
- Each gig type has one game, so the same gig type plays the same way every time, with new layouts only.
- Gig scores are worked out in the browser; a player who edits the page can report a perfect score.
- The bot plays gigs and shifts with a random skill score, not by playing the games themselves, so its hours
  assume a steady player.

### Known bugs
- Late game balloons: founders reach $5–13M by day 2,000.
- The link checker's browser died twice mid-crawl (once near page 500 in phase 8, once near page 150 in phase 9);
  the cause is not found. It now starts a new browser when that happens. The latest full run, after phase 12,
  checked 533 pages on 41 sites with no broken links and no crash.
