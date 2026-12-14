# Ladderbound

A long-term career and money simulator played inside **Windoes 12**, a fictional desktop operating system in
the browser. Start with $150, work shifts, apply for jobs, take courses, rent, invest and climb seven career
stages across six career paths, using in-game apps (Mail, Browser, Work, Terminal, Spreadsheet and more) and
fictional websites. A single-player life runs entirely in the browser, and no in-game site ever contacts the
real internet. The one exception is the optional **online match** server (`api/online.ts`), which lets 2 to 12
players race each other in the same city.

## Run it

Needs Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Then open http://localhost:5173.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm test` | Unit tests (engine, casino RTP over 1M+ rounds, balance) |
| `npm run bot` | Balance bot: four player profiles over 2,000 game days, checked against the targets |
| `npm run linkcheck` | Crawls every in-game website for broken links (needs `npm run dev` running) |
| `npm run build` | Production build in `dist/` |
| `npm run build:single` | One self-contained `dist-single/index.html` that opens straight from disk |

## Work, gigs and sleep

- **Shifts:** every shift is a short task for your career path, played by hand. There is no autopilot.
- **Gigs (quickshift.work):** a new board of offers every morning, at most 2 gigs a day, each a short game.
  Pay depends on your score (about 30% of the rate for showing up, the full rate and a tip for great work) and
  on your star rating. Quitting a gig pays nothing.
- **Sleep:** the taskbar's Sleep button opens a bedtime panel with your alarm and sleep debt. 7 to 9 hours is
  ideal. Short nights build debt that lowers morning energy, long nights leave you groggy, and at 02:00 you
  pass out wherever you are.

## Online matches

Pick **Online match** on the sign-in screen to create a match or join one with its six-character code. Every
player gets the same world seed, difficulty and finish day (60, 90, 180 or 365 in-game days). The score is net
worth without casino winnings, inheritance or money from other players, and the standings compare everyone on
the latest day all players have reached. Players can chat, refer each other to their employer (a referral boost
for 30 days) and, in team matches, send teammates up to $10,000 at a time. In the game the match lives at
`ladderleague.live/match`; anyone can follow a match from outside the game at `/?league=CODE`.

- **Locally:** `npm run dev` (and `npm run preview`) answer `/api/online` themselves and keep matches in memory, so
  two browser windows (or a private window) can play against each other with no setup.
- **On Vercel:** `api/online.ts` deploys as a serverless function with the site. Matches need a Redis store:
  in the Vercel dashboard open the project, then Storage → Create → **Upstash for Redis** (free plan is enough),
  connect it to the project and redeploy. That sets `KV_REST_API_URL` and `KV_REST_API_TOKEN` (the
  `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` names work too). Without them the game shows a short
  setup message instead of creating a match. `GET /api/online?health` reports whether storage is connected.
- The server stores only display names, in-game numbers and chat, and forgets a match 45 days after its last move.
  The single-file build (`dist-single`) has no server, so it cannot join matches.

## Layout

- `src/engine` — the game itself: pure TypeScript with a seeded RNG, no React.
- `src/config` — every balance number (pay, prices, energy, odds).
- `src/os`, `src/apps`, `src/sites` — Windoes 12 (taskbar, Start menu, windows, Task View), its apps and the
  in-game websites. `src/ui/icons.tsx` is the original app icon set; `src/sites/logos.tsx` holds every
  company's logo and `src/sites/siteFonts.ts` gives each site its own typefaces.
- `src/assets/photos` — the product, home, car, food and news photos (CC BY 2.0, credited in `CREDITS.md`).
- `src/online` — the online match client (sync loop, sign-in dialog, standings, race chart, public page);
  `src/engine/online.ts` — match score, gifts and referrals; `api/online.ts` — the match server.
- `bot` — the balance bot. `tests` — Vitest suites. `scripts` — link checker and single-file build.

Saves live in the browser's localStorage; Control Panel → Saves & Backup can export, copy, import and paste
them. Casino games use play money only, and a switch in Control Panel hides all gambling content.

The Windoes 12 interface is set in Verdana, which ships with Windows, macOS and iOS; on Linux a similar
system font stands in. Every company, person and website in the game is fictional.

See `PROGRESS.md` for the build log and known issues.

## Online matches on Supabase

The hosted game keeps matches in Supabase and calls it straight from the browser, so no server setup is needed on Vercel.

1. In the Supabase dashboard open **SQL Editor → New query**, paste all of `supabase/ladder_online.sql` and press **Run** (safe to run again).
2. Deploy or run the game. The project URL and anon key are built in (`src/online/config.ts`); override them with `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`, or set `VITE_SUPABASE_URL=off` to use the built-in `/api/online` server instead.

The anon key is the browser-safe public key. The tables sit in a private `ladder` schema with row level security on and no policies; the key can only call `public.ladder_online`, which checks seat tokens, team rules, gift limits and the chat rate limit. Never put the `service_role` key in the game.

Testing the SQL locally: load `supabase/ladder_online.sql` and `tests/sql/ladder_test_hooks.sql` into a local Postgres (with `anon` and `authenticated` roles), serve it with PostgREST, then run `LADDER_PGRST_URL=http://localhost:3300 npx vitest run tests/online.test.ts`. The room tests then run against both servers, plus a parity test that compares their answers.
