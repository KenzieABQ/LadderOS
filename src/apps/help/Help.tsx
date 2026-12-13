import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Home, Search, ExternalLink, Lightbulb, ChevronRight } from 'lucide-react';
import type { Win } from '../../store/os';
import { useOS } from '../../store/os';
import { Glossy } from '../../ui/icons';
import { HELP, HELP_GROUPS, type HelpArticle, type HelpBlock } from './content';
import { PHOTO_CREDITS, photo } from '../../assets/photos';

/** Help & Tips: a small offline help viewer with a topic tree, history and search. */
export function HelpApp({ win }: { win: Win }) {
  const [hist, setHist] = useState<string[]>(() => [typeof win.arg === 'string' && HELP.some((a) => a.id === win.arg) ? win.arg : 'home']);
  const [idx, setIdx] = useState(0);
  const [q, setQ] = useState('');
  const cur = hist[idx];
  const go = (id: string) => {
    if (id === cur) return;
    setHist((h) => [...h.slice(0, idx + 1), id]);
    setIdx((i) => i + 1);
    setQ('');
  };
  useEffect(() => {
    if (typeof win.arg === 'string' && HELP.some((a) => a.id === win.arg)) go(win.arg);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [win.arg, win.argSeq]);

  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return null;
    return HELP.filter((a) => (a.title + ' ' + a.summary + ' ' + JSON.stringify(a.body)).toLowerCase().includes(t));
  }, [q]);
  const art = HELP.find((a) => a.id === cur);

  return (
    <div className="flex h-full flex-col bg-base text-fg">
      <div className="toolbar">
        <button className="btn btn-ghost btn-sm !px-1.5" disabled={idx === 0} onClick={() => setIdx(idx - 1)} title="Back"><ArrowLeft size={15} /></button>
        <button className="btn btn-ghost btn-sm !px-1.5" disabled={idx >= hist.length - 1} onClick={() => setIdx(idx + 1)} title="Forward"><ArrowRight size={15} /></button>
        <button className="btn btn-ghost btn-sm !px-1.5" onClick={() => go('home')} title="Help home"><Home size={15} /></button>
        <div className="mx-1 flex min-w-0 items-center gap-1 text-[12px] text-muted">
          <span className="cursor-pointer hover:underline" onClick={() => go('home')}>Help & Tips</span>
          {art && <><ChevronRight size={12} /><span>{art.group}</span><ChevronRight size={12} /><span className="truncate text-fg">{art.title}</span></>}
        </div>
        <div className="relative ml-auto w-[220px]">
          <Search size={13} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input w-full !pl-7" placeholder="Search help" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <div className="flex min-h-0 flex-1">
        <nav className="w-[220px] shrink-0 overflow-y-auto border-r border-line bg-surface py-2">
          {HELP_GROUPS.map((g) => (
            <div key={g} className="mb-2">
              <div className="px-3 pb-1 pt-1.5 text-[11px] font-bold uppercase tracking-wide text-muted">{g}</div>
              {HELP.filter((a) => a.group === g).map((a) => (
                <button key={a.id} onClick={() => go(a.id)} className={`side-item mx-1.5 !w-[calc(100%-12px)] ${cur === a.id && !results ? 'active' : ''}`}>
                  <Glossy name={a.glyph} size={18} />
                  <span className="truncate">{a.title}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="min-w-0 flex-1 overflow-y-auto">
          {results ? <Results q={q} list={results} go={go} /> : art ? <Article a={art} go={go} /> : <HelpHome go={go} />}
        </div>
      </div>
      <div className="statusbar"><span>{HELP.length} topics</span><span className="ml-auto">Works offline</span></div>
    </div>
  );
}

function HelpHome({ go }: { go: (id: string) => void }) {
  return (
    <div>
      <div className="flex items-center gap-5 border-b border-line px-8 py-7" style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--accent) 16%, var(--surface)), var(--surface))' }}>
        <Glossy name="help" size={64} />
        <div>
          <div className="text-[22px] font-bold">Help & Tips</div>
          <div className="mt-1 text-[13px] text-muted">How Windoes 12 works, and how to get from a shared room to the top.</div>
        </div>
      </div>
      {HELP_GROUPS.map((g) => (
        <div key={g} className="px-8 pt-5">
          <div className="mb-2 text-[13px] font-bold">{g}</div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-2.5">
            {HELP.filter((a) => a.group === g).map((a) => (
              <button key={a.id} onClick={() => go(a.id)} className="card flex items-start gap-3 p-3 text-left transition hover:border-accent hover:bg-hover">
                <Glossy name={a.glyph} size={32} />
                <div className="min-w-0">
                  <div className="text-[13px] font-bold">{a.title}</div>
                  <div className="mt-0.5 text-[12px] leading-snug text-muted">{a.summary}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      ))}
      <div className="h-8" />
    </div>
  );
}

function Results({ q, list, go }: { q: string; list: HelpArticle[]; go: (id: string) => void }) {
  return (
    <div className="px-8 py-6">
      <div className="text-[16px] font-bold">Results for “{q.trim()}”</div>
      <div className="mt-1 text-[12px] text-muted">{list.length ? `${list.length} topic${list.length === 1 ? '' : 's'}` : 'No topics match. Try a shorter word, like rent or resume.'}</div>
      <div className="mt-4 space-y-2">
        {list.map((a) => (
          <button key={a.id} onClick={() => go(a.id)} className="card flex w-full items-center gap-3 p-3 text-left hover:border-accent hover:bg-hover">
            <Glossy name={a.glyph} size={28} />
            <div>
              <div className="text-[13px] font-bold text-accent">{a.title}</div>
              <div className="text-[12px] text-muted">{a.group} · {a.summary}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function Article({ a, go }: { a: HelpArticle; go: (id: string) => void }) {
  const related = HELP.filter((x) => x.group === a.group && x.id !== a.id);
  return (
    <article className="max-w-[720px] px-8 py-6">
      <div className="flex items-center gap-3">
        <Glossy name={a.glyph} size={40} />
        <div>
          <h1 className="text-[20px] font-bold leading-tight">{a.title}</h1>
          <div className="text-[12.5px] text-muted">{a.summary}</div>
        </div>
      </div>
      <div className="mt-5 space-y-3 text-[13px] leading-relaxed">
        {a.body.map((b, i) => <Block key={i} b={b} />)}
      </div>
      {related.length > 0 && (
        <div className="mt-8 border-t border-line pt-4">
          <div className="mb-2 text-[12px] font-bold uppercase tracking-wide text-muted">Related topics</div>
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            {related.map((r) => <button key={r.id} onClick={() => go(r.id)} className="text-[12.5px] text-accent hover:underline">{r.title}</button>)}
          </div>
        </div>
      )}
    </article>
  );
}

function Block({ b }: { b: HelpBlock }) {
  const open = useOS((s) => s.open);
  if ('h' in b) return <h2 className="!mt-5 text-[14.5px] font-bold">{b.h}</h2>;
  if ('p' in b) return <p>{b.p}</p>;
  if ('steps' in b)
    return (
      <ol className="space-y-2">
        {b.steps.map((t, i) => (
          <li key={i} className="flex gap-3">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-accentfg">{i + 1}</span>
            <span>{t}</span>
          </li>
        ))}
      </ol>
    );
  if ('list' in b) return <ul className="list-disc space-y-1 pl-5">{b.list.map((t, i) => <li key={i}>{t}</li>)}</ul>;
  if ('tip' in b)
    return (
      <div className="flex gap-2.5 rounded-[4px] border border-[#e9c46a]/60 bg-[#fff6d6] px-3 py-2.5 text-[12.5px] text-[#5b4a12]">
        <Lightbulb size={16} className="mt-0.5 shrink-0 text-[#c99a06]" />
        <span>{b.tip}</span>
      </div>
    );
  if ('keys' in b)
    return (
      <table className="w-full text-[12.5px]">
        <tbody>
          {b.keys.map(([k, d]) => (
            <tr key={k} className="border-b border-line last:border-0">
              <td className="w-[180px] py-1.5"><span className="kbd">{k}</span></td>
              <td className="py-1.5">{d}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  if ('actions' in b)
    return (
      <div className="flex flex-wrap gap-2 pt-1">
        {b.actions.map((x) => <button key={x.label} className="btn btn-primary" onClick={() => open(x.app, x.arg)}>{x.label}</button>)}
      </div>
    );
  if ('credits' in b) return <Credits />;
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
      {b.links.map((l) => (
        <button key={l.url} className="flex items-center gap-1 text-[12.5px] font-semibold text-accent hover:underline" onClick={() => open('browser', l.url)}>
          {l.label} <ExternalLink size={11} />
        </button>
      ))}
    </div>
  );
}

function Credits() {
  const rows = Object.entries(PHOTO_CREDITS);
  return (
    <table className="w-full text-[11.5px]">
      <thead><tr className="border-b border-line text-left text-muted"><th className="py-1 pr-2 font-normal">Photo</th><th className="py-1 pr-2 font-normal">Title</th><th className="py-1 pr-2 font-normal">Author</th><th className="py-1 font-normal">Original</th></tr></thead>
      <tbody>
        {rows.map(([k, c]) => (
          <tr key={k} className="border-b border-line last:border-0 align-middle">
            <td className="py-1 pr-2"><img src={photo(k)} alt="" loading="lazy" className="h-8 w-12 rounded-[3px] object-cover" /></td>
            <td className="max-w-[220px] truncate py-1 pr-2" title={c.title}>{c.title}</td>
            <td className="max-w-[160px] truncate py-1 pr-2" title={c.author}>{c.author}</td>
            <td className="select-text py-1 text-muted">{c.source.replace('https://www.', '')} · {c.license}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
