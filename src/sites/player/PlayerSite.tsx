import '../fonts.css';
import type { ReactNode } from 'react';
import { useGame } from '../../store/game';
import type { SiteProps } from '../types';
import type { GameState, Website } from '../../engine/types';
import { A, NotFound } from '../kit';
import { SITE_THEMES, SITE_SECTIONS, PRODUCT_KINDS, type ProductKind } from '../../config/website';
import { SKILLS, SKILL_IDS } from '../../config/skills';
import { CERTS, JOB_BY_ID } from '../../config/careers';
import { fmtDate } from '../../engine/calendar';
import { company } from '../../engine/jobs';

/** The player's own website, as visitors see it. Also used as the live preview in Sitesmith Studio. */
export function PlayerSite(p: SiteProps) {
  const g = useGame((s) => s.game)!;
  const w = g.website;
  if (!w || w.domain !== p.domain) return <NotFound go={p.go} home="/" brand="Sitesmith" />;
  return <PlayerSiteView g={g} w={w} path={p.path} go={p.go} />;
}

export function PlayerSiteView({ g, w, path, go }: { g: GameState; w: Website; path: string; go: (u: string) => void }) {
  const t = SITE_THEMES[w.theme] ?? SITE_THEMES.paper;
  const parts = path.split('/').filter(Boolean);
  const nav: [string, string][] = [['/', 'Home']];
  if (w.sections.includes('blog')) nav.push(['/blog', 'Blog']);
  if (w.shop) nav.push(['/shop', 'Shop']);
  let body: ReactNode;
  if (path === '/') body = <Home g={g} w={w} go={go} />;
  else if (parts[0] === 'blog' && w.sections.includes('blog')) {
    const post = parts[1] ? w.posts.find((x) => x.id === parts[1]) : null;
    body = parts[1] ? (post ? <article><A to="/blog" go={go} className="text-[13px] underline" style={{ color: t.accent }}>← All posts</A><h1 className="mt-3 text-[30px] font-bold leading-tight">{post.title}</h1><div className="mt-1 text-[13px] opacity-60">{fmtDate(post.day)}</div><div className="mt-5 whitespace-pre-wrap text-[15.5px] leading-relaxed">{post.body}</div></article> : <Missing go={go} accent={t.accent} />) : <Blog w={w} go={go} accent={t.accent} />;
  } else if (path === '/shop' && w.shop) body = <Shop w={w} accent={t.accent} card={t.card} />;
  else body = <Missing go={go} accent={t.accent} />;
  return (
    <div className="min-h-full" style={{ background: t.bg, color: t.ink, fontFamily: t.font }}>
      {!w.published && <div className="px-4 py-1.5 text-center text-[12px] font-semibold text-white" style={{ background: '#b45309' }}>Preview: this site is not published yet. Only you can see it.</div>}
      <header className="mx-auto flex max-w-[860px] items-center gap-6 px-6 py-6">
        <A to="/" go={go} className="text-[20px] font-bold" style={{ color: t.ink }}>{w.name}</A>
        <nav className="ml-auto flex gap-5 text-[14px]">{nav.map(([to, label]) => <A key={to} to={to} go={go} className="hover:underline" style={{ color: t.accent }}>{label}</A>)}</nav>
      </header>
      <main className="mx-auto max-w-[860px] px-6 pb-16">{body}</main>
      <footer className="mx-auto max-w-[860px] px-6 pb-8 text-[12px] opacity-50">© Year {Math.floor((g.time.day - 1) / 360) + 1} {w.name} · built with Sitesmith Studio</footer>
    </div>
  );
}

function Missing({ go, accent }: { go: (u: string) => void; accent: string }) {
  return <div className="py-16 text-center"><div className="text-[48px] font-bold opacity-30">404</div><div className="mt-2">This page doesn’t exist.</div><A to="/" go={go} className="mt-3 inline-block underline" style={{ color: accent }}>Back home</A></div>;
}

function Home({ g, w, go }: { g: GameState; w: Website; go: (u: string) => void }) {
  const t = SITE_THEMES[w.theme] ?? SITE_THEMES.paper;
  const top = [...SKILL_IDS].sort((a, b) => g.skills[b].level - g.skills[a].level).slice(0, 5);
  const title = g.job ? `${JOB_BY_ID[g.job.titleId].title} at ${company(g, g.job.companyId).name}` : g.businesses.length ? `Founder of ${g.businesses[0].name}` : 'Open to work';
  const H = ({ children }: { children: ReactNode }) => <h2 className="mb-3 mt-12 text-[13px] font-bold uppercase tracking-[0.15em]" style={{ color: t.accent }}>{children}</h2>;
  return (
    <div>
      <section className="py-10">
        <h1 className="text-[40px] font-bold leading-tight">{w.headline}</h1>
        <div className="mt-2 text-[16px] opacity-70">{title}</div>
      </section>
      {w.sections.includes('about') && (<><H>{SITE_SECTIONS.about.name}</H><div className="whitespace-pre-wrap text-[15.5px] leading-relaxed">{w.about || 'Nothing here yet.'}</div></>)}
      {w.sections.includes('resume') && (
        <>
          <H>{SITE_SECTIONS.resume.name}</H>
          <div className="text-[15px] font-semibold">{title}</div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">{top.map((k) => <div key={k} className="rounded-lg p-3 text-center" style={{ background: t.card }}><div className="text-[22px] font-bold" style={{ color: t.accent }}>{g.skills[k].level}</div><div className="text-[12px] opacity-70">{SKILLS[k].name}</div></div>)}</div>
          {g.certificates.length > 0 && <ul className="mt-3 list-disc pl-5 text-[14px]">{g.certificates.map((c) => <li key={c}>{CERTS[c]?.name ?? c}</li>)}</ul>}
        </>
      )}
      {w.sections.includes('portfolio') && (
        <>
          <H>{SITE_SECTIONS.portfolio.name}</H>
          {g.projects ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{Array.from({ length: g.projects }, (_, i) => <div key={i} className="rounded-lg p-4" style={{ background: t.card }}><div className="h-20 rounded" style={{ background: `linear-gradient(135deg, ${t.accent}, ${t.accent}55)` }} /><div className="mt-2 text-[14px] font-semibold">Project {i + 1}</div></div>)}</div> : <div className="text-[14px] opacity-60">Projects will appear here once they are finished.</div>}
        </>
      )}
      {w.sections.includes('blog') && (
        <>
          <H>Latest posts</H>
          {w.posts.length ? <ul className="space-y-2">{w.posts.slice(0, 3).map((p) => <li key={p.id}><A to={`/blog/${p.id}`} go={go} className="text-[16px] font-semibold hover:underline" style={{ color: t.ink }}>{p.title}</A><span className="ml-2 text-[12.5px] opacity-50">{fmtDate(p.day)}</span></li>)}</ul> : <div className="text-[14px] opacity-60">No posts yet.</div>}
        </>
      )}
      {w.sections.includes('services') && (
        <>
          <H>{SITE_SECTIONS.services.name}</H>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">{top.slice(0, 3).map((k) => <div key={k} className="rounded-lg p-4" style={{ background: t.card }}><div className="text-[15px] font-semibold">{SKILLS[k].name}</div><div className="mt-1 text-[13px] opacity-70">{SKILLS[k].desc}</div></div>)}</div>
        </>
      )}
      {w.shop && w.products.length > 0 && (<><H>From the shop</H><A to="/shop" go={go} className="text-[15px] underline" style={{ color: t.accent }}>See all {w.products.length} products</A></>)}
      {w.sections.includes('contact') && (<><H>{SITE_SECTIONS.contact.name}</H><div className="text-[15px]">Email <b>hello@{w.domain}</b></div></>)}
    </div>
  );
}

function Blog({ w, go, accent }: { w: Website; go: (u: string) => void; accent: string }) {
  return (
    <div className="py-6">
      <h1 className="text-[32px] font-bold">Blog</h1>
      {w.posts.length === 0 && <div className="mt-4 opacity-60">No posts yet.</div>}
      <ul className="mt-6 space-y-6">
        {w.posts.map((p) => (
          <li key={p.id}>
            <A to={`/blog/${p.id}`} go={go} className="text-[20px] font-semibold hover:underline" style={{ color: accent }}>{p.title}</A>
            <div className="text-[12.5px] opacity-50">{fmtDate(p.day)}</div>
            <div className="mt-1 line-clamp-2 text-[14.5px] opacity-80">{p.body}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Shop({ w, accent, card }: { w: Website; accent: string; card: string }) {
  return (
    <div className="py-6">
      <h1 className="text-[32px] font-bold">Shop</h1>
      <div className="mt-1 text-[13.5px] opacity-70">Digital downloads. Checkout is handled by Sitesmith.</div>
      {w.products.length === 0 && <div className="mt-4 opacity-60">The shop is empty for now.</div>}
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {w.products.map((p) => (
          <div key={p.id} className="rounded-xl p-4" style={{ background: card }}>
            <div className="grid h-28 place-items-center rounded-lg text-[13px] font-semibold text-white" style={{ background: `linear-gradient(135deg, ${accent}, ${accent}88)` }}>{PRODUCT_KINDS[p.kind as ProductKind]?.name ?? 'Download'}</div>
            <div className="mt-3 text-[15px] font-semibold">{p.name}</div>
            <div className="mt-1 flex items-center justify-between text-[13.5px]"><b style={{ color: accent }}>${p.price}</b><span className="opacity-60">{p.sold} sold</span></div>
          </div>
        ))}
      </div>
    </div>
  );
}
