import { useState } from 'react';
import { Search, Newspaper, Globe, Sparkles } from '../iconsets/tb';
import { useGame } from '../../store/game';
import type { GameState } from '../../engine/types';
import type { SiteProps } from '../types';
import { A, NotFound } from '../kit';
import { fmtDate } from '../../engine/calendar';
import { searchAll, siteFor, SITES } from '../registry';
import { Logos, SITE_MARKS } from '../logos';

function Logo({ size = 40 }: { size?: number }) {
  return <Logos.quarry size={size / 40} />;
}

function SearchBox({ initial, go, big }: { initial: string; go: (u: string) => void; big?: boolean }) {
  const [q, setQ] = useState(initial);
  return (
    <form className={`flex items-center gap-2 rounded-full border border-black/15 bg-white px-4 shadow-sm focus-within:shadow-md ${big ? 'h-12 w-[560px]' : 'h-10 w-[520px]'}`} onSubmit={(e) => { e.preventDefault(); if (q.trim()) go('/search?q=' + encodeURIComponent(q.trim())); }}>
      <Search size={16} className="text-black/40" />
      <input autoFocus={big} className="flex-1 bg-transparent text-[14.5px] text-[#111] outline-none" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the web" />
    </form>
  );
}

export function QuarrySite(p: SiteProps) {
  const { path, go, query } = p;
  const g = useGame((s) => s.game!);
  if (path === '/') {
    const visible = SITES.filter((s) => s.searchable && (!s.discoverable || s.discoverable(g)) && !(g.settings.hideGambling && s.gambling));
    return (
      <div className="flex min-h-full flex-col items-center pt-[14vh] text-[#1f2d4d]" style={{ background: 'radial-gradient(1200px 420px at 50% -120px, #e3f3ff 0%, #ffffff 70%)' }}>
        <Logo size={66} />
        <div className="mt-6"><SearchBox initial="" go={go} big /></div>
        <div className="mt-5 flex gap-3">
          <button className="rounded-md bg-[#f3f4f6] px-4 py-2 text-[13px] hover:bg-[#e5e7eb]" onClick={() => go('/search?q=jobs')}>Find jobs</button>
          <button className="rounded-md bg-[#f3f4f6] px-4 py-2 text-[13px] hover:bg-[#e5e7eb]" onClick={() => { const s = visible[Math.floor(Math.random() * visible.length)]; go(s.domain); }}>I’m feeling curious</button>
        </div>
        <div className="mt-auto flex w-full justify-center gap-6 border-t border-black/5 py-4 text-[12px] text-black/50">
          <A to="/about" go={go}>About Quarry</A><A to="/privacy" go={go}>Privacy</A><span>{visible.length} sites indexed</span>
        </div>
      </div>
    );
  }
  if (path === '/search' || path === '/news') return <Results p={p} q={query.q ?? ''} tab={path === '/news' ? 'news' : 'all'} page={Number(query.page ?? 1)} g={g} />;
  if (path === '/about') return <Plain go={go} title="About Quarry">Quarry indexes every public site in Port Halden. Results are ranked by how well a site matches your words. Sponsored results are always labelled. Some sites choose not to be listed; you can still visit them if you know the address.</Plain>;
  if (path === '/privacy') return <Plain go={go} title="Privacy">We remember your searches to improve results. We never sell them to casinos. Your browser keeps its own history, which you can clear from the browser menu.</Plain>;
  return <NotFound go={go} home="/" brand="Quarry" color="#1a8cff" />;
}

function Plain({ go, title, children }: { go: (u: string) => void; title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-full bg-white text-[#111]">
      <div className="flex items-center gap-6 border-b border-black/10 px-8 py-3"><A to="/" go={go}><Logo size={26} /></A></div>
      <div className="mx-auto max-w-[640px] px-8 py-10"><h1 className="mb-3 text-[26px] font-bold">{title}</h1><p className="text-[14.5px] leading-relaxed text-black/70">{children}</p></div>
    </div>
  );
}

function Results({ p, q, tab, page, g }: { p: SiteProps; q: string; tab: 'all' | 'news'; page: number; g: GameState }) {
  const { go } = p;
  const all = searchAll(g, q);
  const news = all.filter((r) => r.kind === 'news');
  const list = tab === 'news' ? news : all.filter((r) => r.kind !== 'news');
  const per = 8;
  const pages = Math.max(1, Math.ceil(list.length / per));
  const shown = list.slice((page - 1) * per, page * per);
  return (
    <div className="min-h-full bg-white text-[#111]">
      <div className="flex items-center gap-6 border-b border-black/10 px-8 py-3">
        <A to="/" go={go}><Logo size={28} /></A>
        <SearchBox initial={q} go={go} />
      </div>
      <div className="flex gap-5 border-b border-black/5 px-8 pl-[150px] text-[13px]">
        <A to={'/search?q=' + encodeURIComponent(q)} go={go} className={`flex items-center gap-1.5 py-2.5 ${tab === 'all' ? 'border-b-2 border-[#1a8cff] font-semibold text-[#1a8cff]' : 'text-black/60'}`}><Globe size={14} /> All</A>
        <A to={'/news?q=' + encodeURIComponent(q)} go={go} className={`flex items-center gap-1.5 py-2.5 ${tab === 'news' ? 'border-b-2 border-[#1a8cff] font-semibold text-[#1a8cff]' : 'text-black/60'}`}><Newspaper size={14} /> News ({news.length})</A>
      </div>
      <div className="max-w-[720px] px-8 py-4 pl-[150px]">
        <div className="mb-4 text-[12px] text-black/50">About {list.length} results</div>
        {tab === 'all' && page === 1 && news.length > 0 && (
          <div className="mb-6 rounded-xl border border-black/10 p-4">
            <div className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold"><Newspaper size={14} /> Top stories</div>
            {news.slice(0, 3).map((n) => <div key={n.url} className="mb-2"><A to={n.url} go={go} className="text-[14px] text-[#1a4fd6] hover:underline">{n.title}</A><div className="text-[11.5px] text-black/50">{n.meta}</div></div>)}
          </div>
        )}
        {shown.map((r) => {
          const site = siteFor(r.url.split('/')[0]);
          return (
            <div key={r.url + r.title} className="mb-6">
              <div className="flex items-center gap-2 text-[12px] text-black/60">
                {r.kind === 'ad' ? <span className="rounded border border-black/30 px-1 text-[10px] font-bold">Sponsored</span> : site ? <ResultIcon domain={site.domain} bg={site.icon.bg} fg={site.icon.fg} mark={site.icon.mark} /> : <Sparkles size={14} />}
                <span>{r.url.split('?')[0]}</span>
              </div>
              <A to={r.url} go={go} className="text-[18px] text-[#1a4fd6] hover:underline">{r.title}</A>
              <div className="text-[13.5px] leading-snug text-black/70">{r.meta && <span className="text-black/50">{r.meta} — </span>}{r.desc}</div>
              {!!r.links?.length && <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 pl-3 text-[13px]">{r.links.map((l) => <A key={l.url} to={l.url} go={go} className="text-[#1a4fd6] hover:underline">{l.title}</A>)}</div>}
            </div>
          );
        })}
        {!shown.length && (
          <div className="py-6 text-[14px]">
            <p>Your search <b>{q}</b> did not match any pages.</p>
            <ul className="mt-2 list-disc pl-5 text-[13px] text-black/60"><li>Check the spelling.</li><li>Try more general words, like “bank”, “jobs” or “news”.</li></ul>
          </div>
        )}
        {pages > 1 && (
          <div className="mt-4 flex items-center gap-1 text-[14px]">
            {Array.from({ length: pages }, (_, i) => <A key={i} to={`/${tab === 'news' ? 'news' : 'search'}?q=${encodeURIComponent(q)}&page=${i + 1}`} go={go} className={`grid h-8 w-8 place-items-center rounded-full ${page === i + 1 ? 'bg-[#1a8cff] text-white' : 'text-[#1a4fd6] hover:bg-black/5'}`}>{i + 1}</A>)}
          </div>
        )}
        <div className="mt-8 text-[11.5px] text-black/40">Results as of {fmtDate(g.time.day, true)}.</div>
      </div>
    </div>
  );
}

function ResultIcon({ domain, bg, fg, mark }: { domain: string; bg: string; fg: string; mark: string }) {
  const Mark = SITE_MARKS[domain];
  if (Mark) return <span className="grid h-6 w-6 place-items-center rounded-full border border-black/10 bg-white"><Mark size={16} /></span>;
  return <span className="grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold" style={{ background: bg, color: fg }}>{mark}</span>;
}
