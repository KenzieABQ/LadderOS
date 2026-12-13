# Ladderbound

A long-term career and money simulator played inside **Windoes 12**, a fictional desktop operating system in
the browser. Start with $150, work shifts, apply for jobs, take courses, rent, invest and climb seven career
stages across six career paths, using in-game apps (Mail, Browser, Work, Terminal, Spreadsheet and more) and
fictional websites. Everything runs locally: no backend, and no site ever contacts the real internet.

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

## Layout

- `src/engine` — the game itself: pure TypeScript with a seeded RNG, no React.
- `src/config` — every balance number (pay, prices, energy, odds).
- `src/os`, `src/apps`, `src/sites` — Windoes 12 (taskbar, Start menu, windows, Task View), its apps and the
  in-game websites. `src/ui/icons.tsx` is the original app icon set; `src/sites/logos.tsx` holds every
  company's logo and `src/sites/siteFonts.ts` gives each site its own typefaces.
- `src/assets/photos` — the product, home, car, food and news photos (CC BY 2.0, credited in `CREDITS.md`).
- `bot` — the balance bot. `tests` — Vitest suites. `scripts` — link checker and single-file build.

Saves live in the browser's localStorage; Control Panel → Saves & Backup can export, copy, import and paste
them. Casino games use play money only, and a switch in Control Panel hides all gambling content.

The Windoes 12 interface is set in Verdana, which ships with Windows, macOS and iOS; on Linux a similar
system font stands in. Every company, person and website in the game is fictional.

See `PROGRESS.md` for the build log and known issues.
