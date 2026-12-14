import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type CSSProperties } from 'react';
import { create } from 'zustand';
import { ArrowLeft, ArrowRight, RotateCw, X, Plus, Lock, Star, Download, Menu, History, Bookmark, KeyRound, Search, ShieldAlert, Globe, Ban, FileDown, FolderOpen, Trash2, Eye, EyeOff } from 'lucide-react';
import type { Win } from '../../store/os';
import { useOS } from '../../store/os';
import { useGame } from '../../store/game';
import { computerSpeed } from '../../engine/shop';
import { fmtDate } from '../../engine/calendar';
import { SITES, siteFor, searchSites } from '../../sites/registry';
import type { SiteDef } from '../../sites/types';
import { openFileById } from '../files/openFile';
import { Boundary } from '../../ui/Boundary';
import { SITE_MARKS, CompanyMark, companyShape } from '../../sites/logos';
import { siteFontVars, siteShape } from '../../sites/siteFonts';

// ---------------------------------------------------------------- url helpers
export function normalizeUrl(raw: string): string {
  let u = raw.trim();
  if (!u) return 'browser://newtab';
  if (u.startsWith('browser://')) return u;
  if (u.startsWith('ladder://')) return 'browser://' + u.slice(9); // links from older saves
  u = u.replace(/^[a-z]+:\/\//i, '').replace(/^www\./i, '');
  const [host, ...rest] = u.split('/');
  // no dot or contains spaces: treat as a search
  if (!host.includes('.') || /\s/.test(u)) return 'quarry.com/search?q=' + encodeURIComponent(raw.trim());
  const path = rest.join('/');
  return host.toLowerCase() + (path ? '/' + path : '');
}

export function parseUrl(url: string) {
  if (url.startsWith('browser://')) return { domain: 'browser', path: '/' + url.slice(10), query: {} as Record<string, string> };
  const [hostPath, qs = ''] = url.split('?');
  const slash = hostPath.indexOf('/');
  const domain = slash < 0 ? hostPath : hostPath.slice(0, slash);
  const path = slash < 0 ? '/' : hostPath.slice(slash) || '/';
  const query: Record<string, string> = {};
  for (const part of qs.split('&').filter(Boolean)) {
    const [k, v = ''] = part.split('=');
    query[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '));
  }
  return { domain, path: path.replace(/\/+$/, '') || '/', query };
}

function titleFor(url: string): string {
  const { domain, path } = parseUrl(url);
  if (domain === 'browser') return { '/newtab': 'New tab', '/history': 'History', '/bookmarks': 'Bookmarks', '/downloads': 'Downloads', '/passwords': 'Passwords' }[path] ?? 'Browser';
  const site = siteFor(domain);
  if (!site) return domain;
  return site.title?.(path) ?? site.name;
}

// ---------------------------------------------------------------- session store (memory only: closing the game signs you out)
interface BrowserSessions {
  sessions: Record<string, string | null>;
  set: (domain: string, user: string | null) => void;
}
export const useSessions = create<BrowserSessions>((set) => ({
  sessions: {},
  set: (domain, user) => set((st) => ({ sessions: { ...st.sessions, [domain]: user } })),
}));

interface Tab {
  id: string;
  stack: string[];
  idx: number;
  loading: boolean;
  loadId: number;
  popup: boolean;
  /** The url whose page is on screen (the old page stays visible while the next one loads). */
  shown: string;
}
let tabSeq = 0;
const newTab = (url = 'browser://newtab'): Tab => ({ id: 't' + tabSeq++, stack: [url], idx: 0, loading: false, loadId: 0, popup: false, shown: url.startsWith('browser://') ? url : '' });

function Favicon({ url, size = 16 }: { url: string; size?: number }) {
  const { domain } = parseUrl(url);
  const companies = useGame((s) => s.game?.companies);
  const site = siteFor(domain);
  if (domain === 'browser') return <Globe size={size - 2} className="text-muted" />;
  if (!site) return <Globe size={size - 2} className="text-muted" />;
  const Mark = SITE_MARKS[domain];
  if (Mark) return <span className="grid shrink-0 place-items-center" style={{ width: size, height: size }}><Mark size={size} /></span>;
  const co = companies?.find((c) => c.domain === domain);
  if (co) return <span className="grid shrink-0 place-items-center" style={{ width: size, height: size }}><CompanyMark name={co.name} color={co.color} seed={companyShape(co.id)} size={size} /></span>;
  return (
    <span className="grid shrink-0 place-items-center rounded-[4px] font-bold" style={{ width: size, height: size, background: site.icon.bg, color: site.icon.fg, fontSize: size * 0.55 }}>
      {site.icon.mark}
    </span>
  );
}

export function BrowserApp({ win }: { win: Win }) {
  const g = useGame((s) => s.game!);
  const act = useGame((s) => s.act);
  const [tabs, setTabs] = useState<Tab[]>(() => [newTab(win.arg ? normalizeUrl(String(win.arg)) : 'browser://newtab')]);
  const [active, setActive] = useState(tabs[0].id);
  const [addr, setAddr] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [dlBubble, setDlBubble] = useState(false);
  const addrRef = useRef<HTMLInputElement>(null);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const tab = tabs.find((t) => t.id === active) ?? tabs[0];
  const url = tab.stack[tab.idx];
  const speed = computerSpeed(g);

  const patch = (id: string, fn: (t: Tab) => Tab) => setTabs((ts) => ts.map((t) => (t.id === id ? fn(t) : t)));

  const startLoad = (id: string, u: string) => {
    clearTimeout(timers.current[id]);
    const internal = u.startsWith('browser://');
    const delay = internal ? 0 : Math.min(2600, (160 + Math.random() * 380) / Math.max(0.15, speed));
    patch(id, (t) => ({ ...t, loading: !internal, popup: false }));
    const finish = () => {
      delete timers.current[id];
      const st = useGame.getState().game!;
      const popup = !internal && st.computer.malware >= 30 && Math.random() < 0.3;
      patch(id, (t) => ({ ...t, loading: false, loadId: t.loadId + 1, popup, shown: u }));
      if (!internal) {
        act((s) => {
          s.browser.history.unshift({ url: u, title: titleFor(u), day: s.time.day });
          if (s.browser.history.length > 300) s.browser.history.length = 300;
        }, { quiet: true });
      }
    };
    if (delay) timers.current[id] = setTimeout(finish, delay);
    else finish();
  };

  const navigate = (raw: string, id = active, replace = false) => {
    const cur = tabs.find((t) => t.id === id);
    if (!cur) return;
    let u = raw;
    // relative links inside a site
    if (raw.startsWith('/') || raw.startsWith('?')) {
      const { domain, path } = parseUrl(cur.stack[cur.idx]);
      u = domain + (raw.startsWith('?') ? path + raw : raw);
    } else u = normalizeUrl(raw);
    patch(id, (t) => {
      const stack = replace ? [...t.stack.slice(0, t.idx), u] : [...t.stack.slice(0, t.idx + 1), u];
      return { ...t, stack, idx: stack.length - 1 };
    });
    setAddr(null);
    startLoad(id, u);
  };

  // finish (or restart) any load that is not on screen yet, e.g. the first page or after a remount
  useEffect(() => {
    for (const t of tabs) if (t.shown !== t.stack[t.idx] && !timers.current[t.id]) startLoad(t.id, t.stack[t.idx]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // window argument: open the url in a new tab (or this one if it's empty)
  const handledArg = useRef(win.argSeq);
  useEffect(() => {
    if (handledArg.current === win.argSeq) return;
    handledArg.current = win.argSeq;
    if (!win.arg) return;
    const u = normalizeUrl(String(win.arg));
    if (url === 'browser://newtab') navigate(u);
    else {
      const t = newTab(u);
      setTabs((ts) => [...ts, t]);
      setActive(t.id);
      setTimeout(() => startLoad(t.id, u), 0);
    }
  }, [win.argSeq]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { Object.values(timers.current).forEach(clearTimeout); timers.current = {}; }, []);

  const dlCount = g.browser.downloads.length;
  const prevDl = useRef(dlCount);
  useEffect(() => {
    if (dlCount > prevDl.current) setDlBubble(true);
    prevDl.current = dlCount;
  }, [dlCount]);

  const back = () => { if (tab.idx > 0) { patch(tab.id, (t) => ({ ...t, idx: t.idx - 1 })); startLoad(tab.id, tab.stack[tab.idx - 1]); } };
  const forward = () => { if (tab.idx < tab.stack.length - 1) { patch(tab.id, (t) => ({ ...t, idx: t.idx + 1 })); startLoad(tab.id, tab.stack[tab.idx + 1]); } };
  const reload = () => startLoad(tab.id, url);
  const addTab = (u = 'browser://newtab') => {
    const t = newTab(u);
    setTabs((ts) => [...ts, t]);
    setActive(t.id);
    if (u !== 'browser://newtab') setTimeout(() => startLoad(t.id, u), 0);
    else setTimeout(() => addrRef.current?.focus(), 30);
  };
  const closeTab = (id: string) => {
    clearTimeout(timers.current[id]);
    const idx = tabs.findIndex((t) => t.id === id);
    const rest = tabs.filter((t) => t.id !== id);
    if (!rest.length) {
      const t = newTab();
      setTabs([t]);
      setActive(t.id);
      return;
    }
    setTabs(rest);
    if (id === active) setActive(rest[Math.min(idx, rest.length - 1)].id);
  };

  const bookmarked = g.browser.bookmarks.some((b) => b.url === url);
  const toggleBookmark = () => act((s) => {
    if (s.browser.bookmarks.some((b) => b.url === url)) s.browser.bookmarks = s.browser.bookmarks.filter((b) => b.url !== url);
    else s.browser.bookmarks.push({ url, title: titleFor(url) });
  }, { quiet: true });

  const onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey && e.key.toLowerCase() === 't') { e.preventDefault(); addTab(); }
    else if (e.ctrlKey && e.key.toLowerCase() === 'w' && !e.altKey) { e.preventDefault(); closeTab(active); }
    else if (e.ctrlKey && e.key.toLowerCase() === 'l') { e.preventDefault(); addrRef.current?.focus(); addrRef.current?.select(); }
    else if (e.ctrlKey && e.key.toLowerCase() === 'r') { e.preventDefault(); reload(); }
    else if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); back(); }
    else if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); forward(); }
  };

  const { domain } = parseUrl(url);
  const secure = domain !== 'browser' && !!siteFor(domain);
  const display = url.startsWith('browser://') ? (url === 'browser://newtab' ? '' : url) : url;

  return (
    <div className="flex h-full flex-col bg-base" onKeyDown={onKey}>
      {/* tab strip */}
      <div className="flex items-end gap-1 bg-surface2 px-2 pt-1.5">
        {tabs.map((t) => {
          const tu = t.stack[t.idx];
          return (
            <div key={t.id} onMouseDown={(e) => { if (e.button === 1) { e.preventDefault(); closeTab(t.id); } }} onClick={() => setActive(t.id)}
              className={`group flex h-8 min-w-0 max-w-[210px] flex-1 cursor-default items-center gap-2 rounded-t-lg px-2.5 text-[12px] ${t.id === active ? 'bg-base' : 'hover:bg-hover'}`}>
              {t.loading ? <RotateCw size={13} className="shrink-0 animate-spin text-accent" /> : <Favicon url={tu} />}
              <span className="flex-1 truncate">{titleFor(tu)}</span>
              <button className="rounded p-0.5 opacity-60 hover:bg-hover hover:opacity-100" onClick={(e) => { e.stopPropagation(); closeTab(t.id); }}><X size={12} /></button>
            </div>
          );
        })}
        <button className="mb-1 rounded-md p-1.5 hover:bg-hover" title="New tab (Ctrl+T)" onClick={() => addTab()}><Plus size={14} /></button>
      </div>
      {/* toolbar */}
      <div className="relative flex items-center gap-1 border-b border-line px-2 py-1.5">
        <button className="rounded-md p-1.5 hover:bg-hover disabled:opacity-30" disabled={tab.idx === 0} onClick={back} title="Back"><ArrowLeft size={16} /></button>
        <button className="rounded-md p-1.5 hover:bg-hover disabled:opacity-30" disabled={tab.idx >= tab.stack.length - 1} onClick={forward} title="Forward"><ArrowRight size={16} /></button>
        <button className="rounded-md p-1.5 hover:bg-hover" onClick={tab.loading ? () => { clearTimeout(timers.current[tab.id]); patch(tab.id, (t) => ({ ...t, loading: false })); } : reload} title="Reload">{tab.loading ? <X size={16} /> : <RotateCw size={15} />}</button>
        <AddressBar inputRef={addrRef} value={addr ?? display} editing={addr !== null} secure={secure} onEdit={setAddr} onGo={(v) => navigate(v)} bookmarked={bookmarked} onBookmark={toggleBookmark} canBookmark={!url.startsWith('browser://')} />
        <div className="relative">
          <button className="relative rounded-md p-1.5 hover:bg-hover" title="Downloads" onClick={() => { setDlBubble(!dlBubble); setMenu(false); }}>
            <Download size={16} />
          </button>
          {dlBubble && <DownloadsBubble onClose={() => setDlBubble(false)} onAll={() => { setDlBubble(false); navigate('browser://downloads'); }} />}
        </div>
        <div className="relative">
          <button className="rounded-md p-1.5 hover:bg-hover" title="Menu" onClick={() => { setMenu(!menu); setDlBubble(false); }}><Menu size={16} /></button>
          {menu && (
            <div className="anim-pop absolute right-0 top-9 z-40 w-52 rounded-xl border border-line bg-surface p-1 shadow-xl" onMouseLeave={() => setMenu(false)}>
              {[
                { l: 'New tab', i: Plus, f: () => addTab() },
                { l: 'History', i: History, f: () => navigate('browser://history') },
                { l: 'Bookmarks', i: Bookmark, f: () => navigate('browser://bookmarks') },
                { l: 'Downloads', i: FileDown, f: () => navigate('browser://downloads') },
                { l: 'Passwords', i: KeyRound, f: () => navigate('browser://passwords') },
              ].map((m) => <button key={m.l} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-left text-[12.5px] hover:bg-hover" onClick={() => { m.f(); setMenu(false); }}><m.i size={14} /> {m.l}</button>)}
            </div>
          )}
        </div>
        {tab.loading && <div className="absolute bottom-0 left-0 h-[2px] animate-[loadbar_1.2s_ease-out_forwards] bg-accent" />}
      </div>
      {/* bookmarks bar */}
      <div className="flex items-center gap-0.5 overflow-hidden border-b border-line px-2 py-1">
        {g.browser.bookmarks.slice(0, 12).map((b) => (
          <button key={b.url} className="flex max-w-[160px] shrink-0 items-center gap-1.5 rounded-md px-2 py-0.5 text-[11.5px] hover:bg-hover" onClick={() => navigate(b.url)} title={b.url}>
            <Favicon url={b.url} size={14} /><span className="truncate">{b.title}</span>
          </button>
        ))}
      </div>
      {/* page */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {tabs.map((t) => (
          <div key={t.id} className="absolute inset-0" style={{ display: t.id === active ? 'block' : 'none' }}>
            {t.shown ? <Page tab={t} url={t.shown} go={(u) => navigate(u, t.id)} /> : <div className="absolute inset-0 bg-base" />}
            {t.popup && <AdPopup onClose={() => patch(t.id, (x) => ({ ...x, popup: false }))} />}
          </div>
        ))}
      </div>
    </div>
  );
}

function AddressBar({ value, editing, secure, onEdit, onGo, bookmarked, onBookmark, canBookmark, inputRef }: { value: string; editing: boolean; secure: boolean; onEdit: (v: string | null) => void; onGo: (v: string) => void; bookmarked: boolean; onBookmark: () => void; canBookmark: boolean; inputRef: React.RefObject<HTMLInputElement | null> }) {
  const history = useGame((s) => s.game!.browser.history);
  const hideGambling = useGame((s) => s.game!.settings.hideGambling);
  const [hi, setHi] = useState(0);
  const suggestions = useMemo(() => {
    if (!editing || !value.trim()) return [];
    const q = value.trim().toLowerCase();
    const out: { url: string; title: string; kind: 'site' | 'history' | 'search' }[] = [];
    for (const s of SITES) if ((s.domain.startsWith(q) || s.name.toLowerCase().includes(q)) && (s.searchable || history.some((h) => h.url.startsWith(s.domain))) && !(hideGambling && s.gambling)) out.push({ url: s.domain, title: s.name, kind: 'site' });
    for (const h of history) if (h.url.includes(q) && !out.some((o) => o.url === h.url)) out.push({ url: h.url, title: h.title, kind: 'history' });
    const res = out.slice(0, 6);
    res.push({ url: 'quarry.com/search?q=' + encodeURIComponent(value.trim()), title: `Search Quarry for “${value.trim()}”`, kind: 'search' });
    return res;
  }, [editing, value, history, hideGambling]);
  useEffect(() => setHi(0), [value]);
  return (
    <div className="relative mx-1 flex h-8 flex-1 items-center gap-2 rounded-full bg-surface px-3 focus-within:ring-2 focus-within:ring-accent/50">
      {secure && !editing ? <Lock size={13} className="shrink-0 text-[#2fb873]" /> : <Search size={13} className="shrink-0 text-muted" />}
      <input
        ref={inputRef}
        className="min-w-0 flex-1 bg-transparent text-[13px] outline-none"
        placeholder="Search Quarry or type an address"
        value={value}
        spellCheck={false}
        onFocus={(e) => { onEdit(value); setTimeout(() => e.target.select(), 0); }}
        onBlur={() => setTimeout(() => onEdit(null), 150)}
        onChange={(e) => onEdit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { const s = suggestions[hi]; onGo(s && hi > 0 ? s.url : value); (e.target as HTMLInputElement).blur(); }
          else if (e.key === 'Escape') { onEdit(null); (e.target as HTMLInputElement).blur(); }
          else if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(suggestions.length - 1, h + 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); }
        }}
      />
      {canBookmark && !editing && <button onClick={onBookmark} title={bookmarked ? 'Remove bookmark' : 'Bookmark this page'} className="text-muted hover:text-fg"><Star size={14} fill={bookmarked ? '#f0a33a' : 'none'} color={bookmarked ? '#f0a33a' : 'currentColor'} /></button>}
      {suggestions.length > 0 && (
        <div className="absolute left-0 right-0 top-9 z-40 overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-xl">
          {suggestions.map((s, i) => (
            <button key={s.url + i} onMouseDown={(e) => { e.preventDefault(); onGo(s.url); inputRef.current?.blur(); }} className={`flex w-full items-center gap-2.5 px-3 py-1.5 text-left text-[12.5px] ${i === hi ? 'bg-hover' : ''}`}>
              {s.kind === 'search' ? <Search size={14} className="text-muted" /> : s.kind === 'history' ? <History size={14} className="text-muted" /> : <Favicon url={s.url} size={15} />}
              <span className="truncate">{s.title}</span>
              {s.kind !== 'search' && <span className="truncate text-muted">— {s.url}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function DownloadsBubble({ onClose, onAll }: { onClose: () => void; onAll: () => void }) {
  const dls = useGame((s) => s.game!.browser.downloads);
  return (
    <div className="anim-pop absolute right-0 top-9 z-40 w-72 rounded-xl border border-line bg-surface p-2 shadow-xl" onMouseLeave={onClose}>
      <div className="px-1 pb-1 text-[12px] font-semibold">Recent downloads</div>
      {dls.slice(0, 5).map((d, i) => (
        <button key={i} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left hover:bg-hover" onClick={() => d.fileId && openFileById(d.fileId)}>
          <FileDown size={16} className="shrink-0 text-accent" />
          <div className="min-w-0"><div className="truncate text-[12.5px]">{d.name}</div><div className="truncate text-[11px] text-muted">{d.url}</div></div>
        </button>
      ))}
      {!dls.length && <div className="px-2 py-4 text-center text-[12px] text-muted">No downloads yet.</div>}
      <button className="mt-1 w-full rounded-lg py-1 text-[12px] text-accent hover:bg-hover" onClick={onAll}>Show all downloads</button>
    </div>
  );
}

function AdPopup({ onClose }: { onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-black/40">
      <div className="anim-pop w-[360px] rounded-lg border-4 border-[#ffe600] bg-[#ff2d55] p-5 text-center text-white shadow-2xl">
        <div className="text-[22px] font-black">🎉 YOU ARE VISITOR #1,000,000! 🎉</div>
        <div className="mt-2 text-[13px]">Claim your FREE phone now!!! Only 2 minutes left!!!</div>
        <div className="mt-3 text-[11px] opacity-80">This pop-up comes from adware on your computer. Clean it in Control Panel › Performance or with the terminal command <b>clean</b>.</div>
        <button className="mt-4 rounded bg-white px-4 py-1.5 text-[12px] font-bold text-[#ff2d55]" onClick={onClose}>Close ✕</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- page rendering
function Page({ tab, url, go }: { tab: Tab; url: string; go: (u: string) => void }) {
  const { domain, path, query } = parseUrl(url);
  const hideGambling = useGame((s) => s.game!.settings.hideGambling);
  const session = useSessions((s) => s.sessions[domain] ?? null);
  const setSession = useSessions((s) => s.set);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => { scroller.current?.scrollTo(0, 0); }, [tab.loadId]);
  if (domain === 'browser') return <div className="h-full overflow-y-auto"><InternalPage path={path} go={go} /></div>;
  const site = siteFor(domain);
  if (!site) return <div className="h-full overflow-y-auto"><ServerNotFound domain={domain} go={go} /></div>;
  if (site.gambling && hideGambling) return <div className="h-full overflow-y-auto"><Blocked go={go} /></div>;
  const C = site.component;
  return (
    <div ref={scroller} className="site-root h-full overflow-y-auto" data-shape={siteShape(domain)} style={siteFontVars(domain) as CSSProperties}>
      <Boundary key={tab.loadId + url} label={domain} tone="light">
        <C path={path} query={query} go={go} domain={domain} session={session} setSession={(u) => setSession(domain, u)} />
      </Boundary>
    </div>
  );
}

function lev(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

function ServerNotFound({ domain, go }: { domain: string; go: (u: string) => void }) {
  const near = SITES.filter((s) => s.searchable).map((s) => ({ s, d: lev(s.domain, domain) })).sort((a, b) => a.d - b.d)[0];
  return (
    <div className="mx-auto max-w-[560px] px-8 py-20">
      <Globe size={42} className="mb-4 text-muted" />
      <h1 className="text-[22px] font-semibold">This site can’t be found</h1>
      <p className="mt-2 text-[13.5px] text-muted">No server answers at <b className="text-fg">{domain}</b>. Check the address for typos.</p>
      {near && near.d <= 3 && <p className="mt-3 text-[13.5px]">Did you mean <button className="font-semibold text-accent underline" onClick={() => go(near.s.domain)}>{near.s.domain}</button>?</p>}
      <div className="mt-6 flex gap-2">
        <button className="btn btn-primary" onClick={() => go('quarry.com/search?q=' + encodeURIComponent(domain))}><Search size={14} /> Search Quarry for it</button>
      </div>
      <div className="mt-8 text-[11.5px] text-muted">DNS_NAME_NOT_RESOLVED</div>
    </div>
  );
}

function Blocked({ go }: { go: (u: string) => void }) {
  const open = useOS((s) => s.open);
  return (
    <div className="mx-auto max-w-[520px] px-8 py-20 text-center">
      <Ban size={40} className="mx-auto mb-4 text-muted" />
      <h1 className="text-[20px] font-semibold">Gambling content is hidden</h1>
      <p className="mt-2 text-[13.5px] text-muted">You chose to hide all gambling sites in Control Panel.</p>
      <div className="mt-5 flex justify-center gap-2">
        <button className="btn" onClick={() => go('browser://newtab')}>New tab</button>
        <button className="btn btn-ghost" onClick={() => open('settings', 'privacy')}>Open Control Panel</button>
      </div>
    </div>
  );
}

function InternalPage({ path, go }: { path: string; go: (u: string) => void }) {
  const g = useGame((s) => s.game!);
  const act = useGame((s) => s.act);
  const [q, setQ] = useState('');
  const [reveal, setReveal] = useState<string | null>(null);
  if (path === '/newtab') {
    const visits: Record<string, number> = {};
    for (const h of g.browser.history) { const d = parseUrl(h.url).domain; visits[d] = (visits[d] ?? 0) + 1; }
    const top = Object.entries(visits).sort((a, b) => b[1] - a[1]).map(([d]) => d).filter((d) => siteFor(d) && !(g.settings.hideGambling && siteFor(d)!.gambling)).slice(0, 8);
    const tiles = top.length >= 4 ? top : [...new Set([...top, ...g.browser.bookmarks.map((b) => parseUrl(b.url).domain)])].slice(0, 8);
    return (
      <div className="flex min-h-full flex-col items-center px-6 pt-[12vh]">
        <div className="mb-6 text-[44px] font-black tracking-tight"><span className="text-[#ff7a1a]">q</span><span className="text-[#ffb31a]">u</span><span className="text-[#2bb673]">a</span><span className="text-[#1a8cff]">r</span><span className="text-[#8b5cf6]">r</span><span className="text-[#ff4d6d]">y</span></div>
        <form className="flex w-full max-w-[560px] items-center gap-2 rounded-full border border-line bg-surface px-4 py-2.5 shadow-sm focus-within:ring-2 focus-within:ring-accent/40" onSubmit={(e) => { e.preventDefault(); if (q.trim()) go('quarry.com/search?q=' + encodeURIComponent(q.trim())); }}>
          <Search size={16} className="text-muted" />
          <input autoFocus className="flex-1 bg-transparent text-[14px] outline-none" placeholder="Search the web" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
        <div className="mt-10 grid grid-cols-4 gap-3">
          {tiles.map((d) => {
            const s = siteFor(d)!;
            return (
              <button key={d} onClick={() => go(d)} className="flex w-[104px] flex-col items-center gap-2 rounded-xl p-3 hover:bg-hover">
                <span className="grid h-11 w-11 place-items-center rounded-xl text-[16px] font-bold" style={{ background: s.icon.bg, color: s.icon.fg }}>{s.icon.mark}</span>
                <span className="w-full truncate text-center text-[11.5px]">{s.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }
  const Wrap = ({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) => (
    <div className="mx-auto max-w-[760px] px-6 py-8">
      <div className="mb-5 flex items-center justify-between"><h1 className="text-[22px] font-semibold">{title}</h1>{action}</div>
      {children}
    </div>
  );
  if (path === '/history') {
    const list = g.browser.history.filter((h) => !q || (h.url + h.title).toLowerCase().includes(q.toLowerCase()));
    return (
      <Wrap title="History" action={<button className="btn btn-sm" onClick={() => act((s) => { s.browser.history = []; }, { quiet: true })}><Trash2 size={13} /> Clear history</button>}>
        <input className="input mb-4 w-full" placeholder="Search history" value={q} onChange={(e) => setQ(e.target.value)} />
        {list.slice(0, 150).map((h, i) => (
          <button key={i} className="flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-hover" onClick={() => go(h.url)}>
            <span className="w-20 shrink-0 text-[11.5px] text-muted">{fmtDate(h.day).replace(/^\w+ /, '')}</span>
            <Favicon url={h.url} />
            <span className="truncate text-[13px]">{h.title}</span>
            <span className="truncate text-[12px] text-muted">{h.url}</span>
          </button>
        ))}
        {!list.length && <div className="py-10 text-center text-[13px] text-muted">No history.</div>}
      </Wrap>
    );
  }
  if (path === '/bookmarks') {
    return (
      <Wrap title="Bookmarks">
        {g.browser.bookmarks.map((b) => (
          <div key={b.url} className="group flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-hover">
            <Favicon url={b.url} />
            <button className="flex-1 truncate text-left text-[13px]" onClick={() => go(b.url)}>{b.title} <span className="text-muted">— {b.url}</span></button>
            <button className="hidden rounded p-1 text-muted hover:bg-surface2 group-hover:block" onClick={() => act((s) => { s.browser.bookmarks = s.browser.bookmarks.filter((x) => x.url !== b.url); }, { quiet: true })}><Trash2 size={13} /></button>
          </div>
        ))}
        {!g.browser.bookmarks.length && <div className="py-10 text-center text-[13px] text-muted">Click the star in the address bar to bookmark a page.</div>}
      </Wrap>
    );
  }
  if (path === '/downloads') {
    return (
      <Wrap title="Downloads">
        {g.browser.downloads.map((d, i) => {
          const exists = d.fileId && g.files.some((f) => f.id === d.fileId && f.parent !== 'trash');
          return (
            <div key={i} className="mb-2 flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2.5">
              <FileDown size={20} className={d.bad ? 'text-[#ef4f5f]' : 'text-accent'} />
              <div className="min-w-0 flex-1">
                <div className={`truncate text-[13px] font-medium ${exists ? '' : 'text-muted line-through'}`}>{d.name}</div>
                <div className="truncate text-[11.5px] text-muted">{d.url} · {fmtDate(d.day)}{exists ? '' : ' · deleted'}</div>
              </div>
              {exists && <button className="btn btn-sm" onClick={() => openFileById(d.fileId!)}>Open</button>}
              {exists && <button className="btn btn-ghost btn-sm" onClick={() => useOS.getState().open('files', 'downloads')}><FolderOpen size={13} /></button>}
            </div>
          );
        })}
        {!g.browser.downloads.length && <div className="py-10 text-center text-[13px] text-muted">Files you download appear here and in your Downloads folder.</div>}
      </Wrap>
    );
  }
  if (path === '/passwords') {
    const entries = Object.entries(g.browser.savedPasswords);
    return (
      <Wrap title="Saved passwords">
        <div className="mb-4 flex items-start gap-2 rounded-xl bg-surface p-3 text-[12.5px] text-muted"><ShieldAlert size={15} className="mt-0.5 shrink-0" /> Passwords for in-game websites only. The browser fills them in on sign-in pages.</div>
        {entries.map(([d, p]) => (
          <div key={d} className="mb-1 grid grid-cols-[1fr_1fr_1fr_auto] items-center gap-3 rounded-lg px-2 py-2 text-[13px] hover:bg-hover">
            <button className="flex items-center gap-2 truncate text-left" onClick={() => go(d)}><Favicon url={d} />{d}</button>
            <span className="truncate">{p.username}</span>
            <span className="truncate font-mono">{reveal === d ? p.password : '••••••••'}</span>
            <div className="flex gap-1">
              <button className="rounded p-1 text-muted hover:bg-surface2" onClick={() => setReveal(reveal === d ? null : d)}>{reveal === d ? <EyeOff size={14} /> : <Eye size={14} />}</button>
              <button className="rounded p-1 text-muted hover:bg-surface2" onClick={() => act((s) => { delete s.browser.savedPasswords[d]; }, { quiet: true })}><Trash2 size={14} /></button>
            </div>
          </div>
        ))}
        {!entries.length && <div className="py-10 text-center text-[13px] text-muted">No saved passwords.</div>}
      </Wrap>
    );
  }
  return <ServerNotFound domain={'browser:/' + path} go={go} />;
}

export { searchSites };
export type { SiteDef };
