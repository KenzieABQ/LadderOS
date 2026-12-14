import { useState } from 'react';
import { PenTool, LayoutTemplate, Newspaper, ShoppingBag, BarChart3, Globe, Trash2, Eye, Rocket, PowerOff } from 'lucide-react';
import { useGame } from '../../store/game';
import { useOS, type Win } from '../../store/os';
import type { GameState, Website } from '../../engine/types';
import { createSite, updateSite, publishSite, writePost, deletePost, createProduct, setProductPrice, removeProduct, siteQuality, visitorTarget, productQuality, productConversion, siteDomain, productSkill } from '../../engine/website';
import { WEB, SITE_THEMES, SITE_SECTIONS, PRODUCT_KINDS, type ProductKind } from '../../config/website';
import { SKILLS } from '../../config/skills';
import { fmtDate, money } from '../../engine/calendar';
import { Empty, Stat, Toggle, Glyph } from '../../ui/common';
import { LineChart } from '../../ui/charts';
import { sfx } from '../../os/sound';
import { PlayerSiteView } from '../../sites/player/PlayerSite';

type Tab = 'design' | 'blog' | 'shop' | 'stats';

function useFlash() {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const show = (r: { ok: boolean; message: string }) => { setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'good' : 'bad'); return r.ok; };
  const node = msg && <div className={`mb-3 rounded-lg px-3 py-2 text-[12.5px] ${msg.ok ? 'bg-success/15 text-success' : 'bg-danger/15 text-danger'}`}>{msg.text}</div>;
  return { show, node };
}

export function SitesmithApp({ win }: { win: Win }) {
  const g = useGame((s) => s.game)!;
  const [tab, setTab] = useState<Tab>((['design', 'blog', 'shop', 'stats'] as Tab[]).includes(win.arg as Tab) ? (win.arg as Tab) : 'design');
  const w = g.website;
  if (!w) return <Setup g={g} />;
  const items: [Tab, string, typeof PenTool][] = [['design', 'Design', LayoutTemplate], ['blog', 'Blog', Newspaper], ['shop', 'Shop', ShoppingBag], ['stats', 'Stats', BarChart3]];
  return (
    <div className="flex h-full bg-base text-fg">
      <div className="flex w-[180px] shrink-0 flex-col gap-0.5 border-r border-line bg-surface/50 p-2">
        {items.map(([id, label, Icon]) => <button key={id} onClick={() => setTab(id)} className={`side-item ${tab === id ? 'active' : ''}`}><Glyph icon={Icon} /> <span className="flex-1 text-left">{label}</span></button>)}
        <div className="mt-auto rounded-lg bg-surface p-2.5 text-[11.5px] text-muted">
          <div className="truncate font-semibold text-fg">{w.domain}</div>
          <div className={w.published ? 'text-success' : ''}>{w.published ? 'Live' : 'Not published'}</div>
          <div className="mt-1">{w.visitors} visitors last week</div>
        </div>
      </div>
      <div className="min-w-0 flex-1 overflow-auto p-5">
        {tab === 'design' && <Design g={g} w={w} />}
        {tab === 'blog' && <Blog g={g} w={w} />}
        {tab === 'shop' && <Shop g={g} w={w} />}
        {tab === 'stats' && <Stats g={g} w={w} />}
      </div>
    </div>
  );
}

function Setup({ g }: { g: GameState }) {
  const act = useGame((s) => s.act);
  const [name, setName] = useState(g.character.name);
  const f = useFlash();
  return (
    <Empty icon={PenTool} title="Build your own website" text="A portfolio, a blog and a small shop, all in one place. A busy website slowly raises your reputation, which helps every job application." action={
      <div className="w-[360px] text-left">
        {f.node}
        <label className="text-[12px] text-muted" htmlFor="site-name">Site name</label>
        <input id="site-name" className="input mt-1 w-full" value={name} onChange={(e) => setName(e.target.value)} />
        <div className="mt-1 text-[11.5px] text-muted">Your address: <b className="text-fg">{siteDomain(name)}</b></div>
        <button className="btn btn-primary mt-3 w-full" onClick={() => f.show(act((s) => createSite(s, name)))}>Create my site</button>
      </div>
    } />
  );
}

function Design({ g, w }: { g: GameState; w: Website }) {
  const act = useGame((s) => s.act);
  const open = useOS((s) => s.open);
  const f = useFlash();
  const [name, setName] = useState(w.name);
  const [headline, setHeadline] = useState(w.headline);
  const [about, setAbout] = useState(w.about);
  const save = () => f.show(act((s) => updateSite(s, { name, headline, about })));
  const toggleSection = (k: string) => act((s) => updateSite(s, { sections: w.sections.includes(k) ? w.sections.filter((x) => x !== k) : [...w.sections, k] }), { quiet: true });
  return (
    <div className="grid grid-cols-[minmax(320px,1fr)_minmax(300px,1fr)] gap-5">
      <div>
        <div className="flex items-center justify-between">
          <div className="text-[17px] font-semibold">Design</div>
          <div className="flex gap-2">
            <button className="btn btn-sm" onClick={() => open('browser', w.domain)}><Eye size={13} /> View site</button>
            {w.published ? <button className="btn btn-sm" onClick={() => f.show(act((s) => publishSite(s, false)))}><PowerOff size={13} /> Unpublish</button> : <button className="btn btn-primary btn-sm" onClick={() => { save(); f.show(act((s) => publishSite(s, true))); }}><Rocket size={13} /> Publish</button>}
          </div>
        </div>
        <div className="mb-3 text-[12.5px] text-muted">Hosting costs {money(WEB.hostingWeekly)} a week while the site is live.</div>
        {f.node}
        <label className="text-[12px] text-muted" htmlFor="ss-name">Site name</label>
        <input id="ss-name" className="input mb-2 mt-1 w-full" value={name} onChange={(e) => setName(e.target.value)} />
        <label className="text-[12px] text-muted" htmlFor="ss-head">Headline</label>
        <input id="ss-head" className="input mb-2 mt-1 w-full" value={headline} onChange={(e) => setHeadline(e.target.value)} />
        <label className="text-[12px] text-muted" htmlFor="ss-about">About you</label>
        <textarea id="ss-about" className="input mt-1 h-28 w-full py-2" value={about} onChange={(e) => setAbout(e.target.value)} placeholder="A few sentences about what you do and what you care about." />
        <div className="mb-3 text-right text-[11px] text-muted">{about.length}/1500</div>
        <button className="btn btn-primary btn-sm" onClick={save}>Save text</button>

        <div className="mt-5 text-[13px] font-semibold">Theme</div>
        <div className="mt-2 flex flex-wrap gap-2">
          {Object.entries(SITE_THEMES).map(([id, t]) => (
            <button key={id} aria-label={`Theme ${t.name}`} onClick={() => act((s) => updateSite(s, { theme: id }), { quiet: true })} className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[12.5px] ${w.theme === id ? 'border-accent' : 'border-line'}`}>
              <span className="h-4 w-4 rounded-full border border-black/20" style={{ background: `linear-gradient(135deg, ${t.bg} 50%, ${t.accent} 50%)` }} />{t.name}
            </button>
          ))}
        </div>
        <div className="mt-5 text-[13px] font-semibold">Sections</div>
        <div className="mt-2 space-y-1.5">
          {Object.entries(SITE_SECTIONS).map(([id, sct]) => (
            <div key={id} className="flex items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2">
              <div className="flex-1"><div className="text-[13px] font-medium">{sct.name}</div><div className="text-[11.5px] text-muted">{sct.desc}</div></div>
              <Toggle on={w.sections.includes(id)} onChange={() => toggleSection(id)} label={`Section ${sct.name}`} />
            </div>
          ))}
        </div>
      </div>
      <div className="min-w-0">
        <div className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted">Live preview</div>
        <div className="pointer-events-none h-[520px] overflow-hidden rounded-xl border border-line" aria-hidden>
          <div className="origin-top-left" style={{ transform: 'scale(0.55)', width: '182%', height: '182%', overflow: 'auto' }}>
            <PlayerSiteView g={g} w={w} path="/" go={() => undefined} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Blog({ g, w }: { g: GameState; w: Website }) {
  const act = useGame((s) => s.act);
  const open = useOS((s) => s.open);
  const f = useFlash();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const enabled = w.sections.includes('blog');
  return (
    <div className="max-w-[720px]">
      <div className="text-[17px] font-semibold">Blog</div>
      <div className="mb-3 text-[12.5px] text-muted">Fresh posts bring visitors for about four weeks. Better Writing skill and longer posts mean better quality. One post a day; {WEB.postEnergy} energy and an hour each.</div>
      {f.node}
      {!enabled ? (
        <div className="card p-4 text-[13px]">The Blog section is off. <button className="btn btn-sm ml-2" onClick={() => act((s) => updateSite(s, { sections: [...w.sections, 'blog'] }), { quiet: true })}>Turn it on</button></div>
      ) : (
        <div className="card p-4">
          <input aria-label="Post title" className="input w-full" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <textarea aria-label="Post text" className="input mt-2 h-40 w-full py-2" placeholder="Write about what you are learning, a project, or advice for someone starting out." value={body} onChange={(e) => setBody(e.target.value)} />
          <div className="mt-2 flex items-center justify-between">
            <span className="text-[11.5px] text-muted">{body.length} characters · Writing level {g.skills.writing.level}</span>
            <button className="btn btn-primary btn-sm" onClick={() => { if (f.show(act((s) => writePost(s, title, body)))) { setTitle(''); setBody(''); } }}>Publish post</button>
          </div>
        </div>
      )}
      <div className="mt-5 text-[13px] font-semibold">Posts ({w.posts.length})</div>
      <div className="mt-2 space-y-1.5">
        {w.posts.length === 0 && <div className="rounded-lg border border-dashed border-line p-4 text-center text-[12.5px] text-muted">No posts yet.</div>}
        {w.posts.map((p) => (
          <div key={p.id} className="flex items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2">
            <div className="flex-1"><div className="text-[13.5px] font-medium">{p.title}</div><div className="text-[11.5px] text-muted">{fmtDate(p.day)} · quality {Math.round(p.quality * 100)}% · {g.time.day - p.day <= 28 ? 'bringing visitors' : 'in the archive'}</div></div>
            <button className="btn btn-sm btn-ghost" onClick={() => open('browser', `${w.domain}/blog/${p.id}`)}><Globe size={13} /></button>
            <button className="btn btn-sm btn-ghost" aria-label={`Delete ${p.title}`} onClick={() => f.show(act((s) => deletePost(s, p.id)))}><Trash2 size={13} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

function Shop({ g, w }: { g: GameState; w: Website }) {
  const act = useGame((s) => s.act);
  const f = useFlash();
  const [kind, setKind] = useState<ProductKind>('print');
  const [name, setName] = useState('');
  const [price, setPrice] = useState(String(PRODUCT_KINDS.print.ref));
  const k = PRODUCT_KINDS[kind];
  const skill = productSkill(g, kind);
  const level = g.skills[skill].level;
  const q = productQuality(g, kind);
  const per100 = productConversion({ price: Number(price) || k.ref, kind, quality: q }) * 50;
  return (
    <div className="max-w-[780px]">
      <div className="flex items-center justify-between">
        <div><div className="text-[17px] font-semibold">Shop</div><div className="text-[12.5px] text-muted">Sell digital products you make. Sitesmith keeps {Math.round(WEB.fee * 100)}% and charges {money(WEB.shopWeekly)} a week while the shop is on.</div></div>
        <Toggle on={w.shop} onChange={(v) => f.show(act((s) => updateSite(s, { shop: v })))} label="Shop on" />
      </div>
      <div className="mt-3">{f.node}</div>
      <div className="card p-4">
        <div className="text-[13.5px] font-semibold">Make a product</div>
        <div className="mt-2 grid grid-cols-5 gap-2">
          {(Object.keys(PRODUCT_KINDS) as ProductKind[]).map((id) => (
            <button key={id} onClick={() => { setKind(id); setPrice(String(PRODUCT_KINDS[id].ref)); }} className={`rounded-lg border p-2 text-left text-[12px] ${kind === id ? 'border-accent bg-accentsoft' : 'border-line bg-surface'}`}>
              <div className="font-semibold">{PRODUCT_KINDS[id].name}</div><div className="text-muted">{PRODUCT_KINDS[id].skill === 'best' ? 'Best skill' : SKILLS[PRODUCT_KINDS[id].skill as keyof typeof SKILLS].name} {PRODUCT_KINDS[id].min}+</div>
            </button>
          ))}
        </div>
        <div className="mt-3 text-[12px] text-muted">{k.desc} Your {SKILLS[skill].name} is {level}: quality would be <b className="text-fg">{Math.round(q * 100)}%</b>. Takes 3 hours and {WEB.productEnergy} energy.</div>
        <div className="mt-2 flex items-center gap-2">
          <input aria-label="Product name" className="input flex-1" placeholder="Product name" value={name} onChange={(e) => setName(e.target.value)} />
          <span className="text-muted">$</span><input aria-label="Product price" className="input w-20" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^0-9]/g, ''))} />
          <button className="btn btn-primary btn-sm" disabled={level < k.min} onClick={() => { if (f.show(act((s) => createProduct(s, kind, name, Number(price))))) setName(''); }}>Make it</button>
        </div>
        <div className="mt-1 text-[11.5px] text-muted">Typical price {money(k.ref)}. At {money(Number(price) || 0)} expect about {per100.toFixed(1)} sales per 100 visitors. Cheaper sells more; quality sells more.</div>
      </div>
      <div className="mt-5 text-[13px] font-semibold">Products ({w.products.length}/{WEB.maxProducts})</div>
      <table className="mt-2 w-full text-[12.5px]">
        <thead className="text-left text-[11px] uppercase tracking-wide text-muted"><tr><th className="py-1">Product</th><th>Quality</th><th>Sold</th><th>Price</th><th /></tr></thead>
        <tbody>
          {w.products.length === 0 && <tr><td colSpan={5} className="py-4 text-center text-muted">Nothing for sale yet.</td></tr>}
          {w.products.map((p) => <ProductRow key={p.id} p={p} onPrice={(v) => f.show(act((s) => setProductPrice(s, p.id, v)))} onRemove={() => f.show(act((s) => removeProduct(s, p.id)))} />)}
        </tbody>
      </table>
    </div>
  );
}

function ProductRow({ p, onPrice, onRemove }: { p: Website['products'][number]; onPrice: (v: number) => void; onRemove: () => void }) {
  const [v, setV] = useState(String(p.price));
  return (
    <tr className="border-t border-line">
      <td className="py-1.5"><div className="font-medium">{p.name}</div><div className="text-[11px] text-muted">{PRODUCT_KINDS[p.kind as ProductKind]?.name}</div></td>
      <td className="tnum">{Math.round(p.quality * 100)}%</td>
      <td className="tnum">{p.sold}</td>
      <td><div className="flex items-center gap-1"><span className="text-muted">$</span><input aria-label={`Price of ${p.name}`} className="input h-7 w-16" value={v} onChange={(e) => setV(e.target.value.replace(/[^0-9]/g, ''))} onBlur={() => Number(v) !== p.price && onPrice(Number(v))} /></div></td>
      <td className="text-right"><button className="btn btn-sm btn-ghost" aria-label={`Remove ${p.name}`} onClick={onRemove}><Trash2 size={13} /></button></td>
    </tr>
  );
}

function Stats({ g, w }: { g: GameState; w: Website }) {
  const target = Math.round(visitorTarget(g));
  const last = w.history.at(-1);
  return (
    <div>
      <div className="text-[17px] font-semibold">Stats</div>
      <div className="mb-3 text-[12.5px] text-muted">Updated every payday. Visitors move about halfway toward the level your content supports each week.</div>
      <div className="grid grid-cols-4 gap-3">
        <Stat label="Visitors last week" value={w.visitors.toLocaleString()} sub={w.published ? `Heading toward ~${target}` : 'Publish to get visitors'} />
        <Stat label="Paid out last week" value={money(last?.revenue ?? 0)} />
        <Stat label="Paid out, all time" value={money(w.revenue)} sub={`${w.sales} items sold`} />
        <Stat label="Site quality" value={`${Math.round(siteQuality(g) * 100)}%`} sub="From Design, helped by Programming" />
      </div>
      <div className="card mt-4 p-4">
        <div className="mb-2 text-[13px] font-semibold">Visitors per week</div>
        {w.history.length >= 2 ? <LineChart data={w.history.map((h) => h.visitors)} labels={w.history.map((h) => fmtDate(h.day))} height={140} format={(v) => String(Math.round(v))} /> : <div className="py-8 text-center text-[12.5px] text-muted">The chart starts after two paydays with the site live.</div>}
      </div>
      <div className="card mt-4 p-4">
        <div className="mb-2 text-[13px] font-semibold">Shop payouts per week</div>
        {w.history.length >= 2 ? <LineChart data={w.history.map((h) => h.revenue)} labels={w.history.map((h) => fmtDate(h.day))} height={120} format={(v) => money(v)} /> : <div className="py-6 text-center text-[12.5px] text-muted">Nothing yet.</div>}
      </div>
      <div className="mt-3 text-[12px] text-muted">Reputation earned from the site so far: +{Math.round(Number(g.flags.webRep ?? 0) * 100)} of a possible {Math.round(WEB.repCap * 100)}.</div>
    </div>
  );
}
