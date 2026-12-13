import { useEffect, useMemo, useState } from 'react';
import { FileUser, Plus, Trash2, Save, X, Sparkles, Check, FolderOpen } from 'lucide-react';
import { useGame } from '../../store/game';
import { useOS, type Win } from '../../store/os';
import { SKILLS, SKILL_IDS } from '../../config/skills';
import { PATH_KEYWORDS } from '../../config/careers';
import { SUMMARIES, MAX_KEYWORDS, MAX_RESUME_SKILLS, saveResume, deleteResume, resumeText, resumeStrength, trendingKeywords, allKeywords, type ResumeDraft } from '../../engine/resume';
import type { SkillId } from '../../engine/types';
import { fmtDate } from '../../engine/calendar';
import { Empty, Progress } from '../../ui/common';
import { sfx } from '../../os/sound';

const blank = (best: SkillId[]): ResumeDraft => ({ name: 'My resume', summary: 1, keywords: [], skills: best.slice(0, 3) });

export function ResumeApp({ win }: { win: Win }) {
  const g = useGame((s) => s.game)!;
  const act = useGame((s) => s.act);
  const open = useOS((s) => s.open);
  const best = useMemo(() => [...SKILL_IDS].sort((a, b) => g.skills[b].level - g.skills[a].level), [g.skills]);
  const [sel, setSel] = useState<string | null>(win.arg && g.resumes.some((r) => r.id === win.arg) ? win.arg : g.resumes[0]?.id ?? null);
  const current = g.resumes.find((r) => r.id === sel);
  const [draft, setDraft] = useState<ResumeDraft>(() => (current ? { ...current } : blank(best)));
  const [editing, setEditing] = useState(!g.resumes.length);
  const [kwInput, setKwInput] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (win.arg && g.resumes.some((r) => r.id === win.arg)) setSel(win.arg);
  }, [win.argSeq]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (current) { setDraft({ ...current, keywords: [...current.keywords], skills: [...current.skills] }); setEditing(false); }
  }, [current?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const trending = useMemo(() => trendingKeywords(g, 12), [g.listings, g.time.day]); // eslint-disable-line react-hooks/exhaustive-deps
  const allKw = useMemo(() => allKeywords(), []);
  const strength = resumeStrength(g, draft);

  const toggleSkill = (k: SkillId) => {
    setDraft((d) => d.skills.includes(k) ? { ...d, skills: d.skills.filter((x) => x !== k) } : d.skills.length >= MAX_RESUME_SKILLS ? d : { ...d, skills: [...d.skills, k] });
  };
  const addKw = (k: string) => {
    const v = k.trim().toLowerCase();
    if (!v) return;
    setDraft((d) => d.keywords.includes(v) || d.keywords.length >= MAX_KEYWORDS ? d : { ...d, keywords: [...d.keywords, v] });
    setKwInput('');
  };
  const removeKw = (k: string) => setDraft((d) => ({ ...d, keywords: d.keywords.filter((x) => x !== k) }));

  const save = () => {
    const r = act((s) => saveResume(s, draft));
    setMsg({ ok: r.ok, text: r.message });
    if (r.ok) {
      sfx('good');
      setSel(r.data!.id as string);
      setEditing(false);
    }
  };
  const remove = () => {
    if (!current) return;
    const r = act((s) => deleteResume(s, current.id));
    setMsg({ ok: r.ok, text: r.message });
    if (r.ok) { setSel(g.resumes.find((x) => x.id !== current.id)?.id ?? null); if (g.resumes.length <= 1) { setDraft(blank(best)); setEditing(true); } }
  };
  const startNew = () => { setSel(null); setDraft(blank(best)); setEditing(true); setMsg(null); };

  const preview = resumeText(g, draft);

  return (
    <div className="flex h-full bg-base text-fg">
      {/* list */}
      <div className="flex w-[210px] shrink-0 flex-col border-r border-line bg-surface/50">
        <div className="flex items-center justify-between px-3 py-2.5">
          <div className="text-[13px] font-semibold">Resumes</div>
          <button className="btn btn-ghost btn-sm !px-1.5" onClick={startNew} aria-label="New resume" title="New resume"><Plus size={15} /></button>
        </div>
        <div className="flex-1 space-y-0.5 overflow-auto px-2">
          {g.resumes.map((r) => (
            <button key={r.id} onClick={() => { setSel(r.id); setMsg(null); }} className={`side-item w-full !h-auto py-2 text-left ${sel === r.id && !(!current && editing) ? 'active' : ''}`}>
              <FileUser size={15} className="shrink-0" />
              <div className="min-w-0">
                <div className="truncate">{r.name}</div>
                <div className="text-[11px] font-normal text-muted">Updated {fmtDate(r.updatedDay)} · {r.keywords.length} keywords</div>
              </div>
            </button>
          ))}
          {!current && editing && <div className="side-item active"><FileUser size={15} /> New resume</div>}
        </div>
        <div className="border-t border-line p-3 text-[11.5px] leading-relaxed text-muted">
          Tip: copy keywords from the job ads you want. Resumes that match an ad's keywords get far more interviews.
        </div>
      </div>

      {/* editor */}
      <div className="flex min-w-0 flex-1 flex-col">
        {!editing && current ? (
          <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
            <div className="flex-1 truncate text-[14px] font-semibold">{current.name}</div>
            <button className="btn btn-sm" onClick={() => { const f = g.files.find((x) => x.kind === 'resume' && x.meta?.resumeId === current.id && x.parent !== 'trash'); open('files', f ? 'resumes' : undefined); }}><FolderOpen size={13} /> Show in Files</button>
            <button className="btn btn-sm" onClick={() => setEditing(true)}>Edit</button>
            <button className="btn btn-sm btn-ghost text-danger" onClick={remove} aria-label="Delete resume"><Trash2 size={14} /></button>
          </div>
        ) : (
          <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
            <input className="input h-8 flex-1 font-semibold" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} aria-label="Resume name" />
            {current && <button className="btn btn-sm" onClick={() => { setDraft({ ...current }); setEditing(false); }}>Cancel</button>}
            <button className="btn btn-primary btn-sm" onClick={save}><Save size={13} /> Save resume</button>
          </div>
        )}
        {msg && <div className={`mx-4 mt-3 rounded-lg px-3 py-2 text-[12.5px] ${msg.ok ? 'bg-success/15 text-success' : 'bg-danger/15 text-danger'}`}>{msg.text}</div>}

        <div className="flex min-h-0 flex-1">
          {editing ? (
            <div className="min-w-0 flex-1 space-y-5 overflow-auto p-4">
              <section>
                <div className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-muted">1 · Profile summary</div>
                <div className="space-y-1.5">
                  {SUMMARIES.map((s, i) => (
                    <button key={i} onClick={() => setDraft({ ...draft, summary: i })} className={`flex w-full items-start gap-2 rounded-lg border p-2.5 text-left text-[12.5px] ${draft.summary === i ? 'border-accent bg-accentsoft' : 'border-line hover:bg-hover'}`}>
                      <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${draft.summary === i ? 'border-accent bg-accent text-accentfg' : 'border-line'}`}>{draft.summary === i && <Check size={10} />}</span>
                      <span><span className="chip mr-1.5 !h-[18px] capitalize">{s.path}</span>{s.text}</span>
                    </button>
                  ))}
                </div>
              </section>

              <section>
                <div className="mb-1.5 flex items-center justify-between">
                  <div className="text-[12px] font-semibold uppercase tracking-wide text-muted">2 · Skills to highlight ({draft.skills.length}/{MAX_RESUME_SKILLS})</div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {best.map((k) => {
                    const on = draft.skills.includes(k);
                    return (
                      <button key={k} onClick={() => toggleSkill(k)} className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-[12.5px] ${on ? 'border-accent bg-accentsoft' : 'border-line hover:bg-hover'} ${!on && draft.skills.length >= MAX_RESUME_SKILLS ? 'opacity-50' : ''}`}>
                        <span>{SKILLS[k].name}</span>
                        <span className="tnum text-[11.5px] text-muted">lvl {g.skills[k].level}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section>
                <div className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-muted">3 · Keywords ({draft.keywords.length}/{MAX_KEYWORDS})</div>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {draft.keywords.map((k) => (
                    <span key={k} className="chip !bg-accent !text-accentfg">{k}<button onClick={() => removeKw(k)} aria-label={`Remove ${k}`}><X size={11} /></button></span>
                  ))}
                  {!draft.keywords.length && <span className="text-[12px] text-muted">No keywords yet.</span>}
                </div>
                <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); addKw(kwInput); }}>
                  <input className="input h-8 flex-1" list="kw-list" placeholder="Type a keyword, e.g. customer service" value={kwInput} onChange={(e) => setKwInput(e.target.value)} />
                  <datalist id="kw-list">{allKw.map((k) => <option key={k} value={k} />)}</datalist>
                  <button className="btn btn-sm h-8" type="submit" disabled={!kwInput.trim()}>Add</button>
                </form>
                <div className="mt-2.5 text-[11.5px] font-semibold text-muted"><Sparkles size={11} className="mr-1 inline" />Most wanted in open job ads right now</div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {trending.filter((k) => !draft.keywords.includes(k)).map((k) => <button key={k} className="chip hover:!bg-hover hover:!text-fg" onClick={() => addKw(k)}>+ {k}</button>)}
                </div>
                <details className="mt-2 text-[12px]">
                  <summary className="cursor-pointer text-muted hover:text-fg">Browse keywords by career path</summary>
                  <div className="mt-2 space-y-2">
                    {Object.entries(PATH_KEYWORDS).map(([p, kws]) => (
                      <div key={p}>
                        <div className="mb-1 text-[11px] font-semibold capitalize text-muted">{p}</div>
                        <div className="flex flex-wrap gap-1">{kws.map((k) => <button key={k} disabled={draft.keywords.includes(k)} className="chip hover:!bg-hover hover:!text-fg disabled:opacity-40" onClick={() => addKw(k)}>{k}</button>)}</div>
                      </div>
                    ))}
                  </div>
                </details>
              </section>
            </div>
          ) : null}

          {/* preview */}
          <div className={`${editing ? 'w-[300px] border-l border-line' : 'flex-1'} shrink-0 overflow-auto bg-surface/40 p-4`}>
            {!editing && !current ? (
              <Empty icon={FileUser} title="No resume yet" text="Every application needs one. Build it in a minute." action={<button className="btn btn-primary" onClick={startNew}>Build my resume</button>} />
            ) : (
              <>
                <div className="mb-2 flex items-center gap-2 text-[12px] text-muted">
                  <span className="font-semibold">Strength</span>
                  <div className="flex-1"><Progress value={strength / 100} color={strength >= 70 ? '#2fb873' : strength >= 40 ? '#f0a33a' : '#ef4f5f'} /></div>
                  <span className="tnum">{strength}</span>
                </div>
                <div className={`mx-auto rounded-md bg-white p-5 font-serif text-[11.5px] leading-relaxed text-[#1b1b1b] shadow-md ${editing ? '' : 'max-w-[560px] text-[13px]'}`}>
                  {preview.split('\n').map((line, i) => {
                    const head = /^[A-Z &]+$/.test(line) && line.length > 3;
                    return <div key={i} className={i === 0 ? 'text-[1.5em] font-bold tracking-wide' : head ? 'mt-1 border-b border-black/15 text-[0.85em] font-bold tracking-[0.12em] text-[#4a4a4a]' : line === '' ? 'h-2' : ''}>{line}</div>;
                  })}
                </div>
                {strength < 50 && <div className="mt-3 text-[11.5px] text-muted">Raise strength with more keywords, a job on your record, and certificates later on.</div>}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
