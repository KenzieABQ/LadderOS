import { useEffect, useState } from 'react';
import { Play, Pause, SkipBack, SkipForward, Music2, Shuffle } from 'lucide-react';
import type { Win } from '../../store/os';
import { useGame } from '../../store/game';
import { TRACKS, player, type Track } from './engine';

function Cover({ t, size }: { t: Track; size: number }) {
  return (
    <div className="relative shrink-0 overflow-hidden rounded-lg" style={{ width: size, height: size, background: `linear-gradient(135deg, ${t.color[0]}, ${t.color[1]})` }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full opacity-40">
        {Array.from({ length: 6 }, (_, i) => <circle key={i} cx={50} cy={50} r={8 + i * 9 + (t.id % 3) * 2} fill="none" stroke="white" strokeWidth={0.8} />)}
      </svg>
      <div className="absolute bottom-1 left-1.5 text-[9px] font-bold uppercase tracking-wider text-white/80">{size > 60 ? t.artist : ''}</div>
    </div>
  );
}

export function MusicApp({ win }: { win: Win }) {
  const volume = useGame((s) => s.game!.settings.volume);
  const files = useGame((s) => s.game!.files);
  const [cur, setCur] = useState<number | null>(player.track?.id ?? null);
  const [playing, setPlaying] = useState(player.playing);
  const [beat, setBeat] = useState(0);
  const [shuffle, setShuffle] = useState(false);

  // a file opened from Files ("track:1") starts that track
  useEffect(() => {
    if (!win.arg) return;
    const f = files.find((x) => x.id === win.arg);
    const m = /track:(\d+)/.exec(f?.content ?? String(win.arg));
    if (m) start(Number(m[1]));
  }, [win.arg, win.argSeq]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    player.onStep = (s) => setBeat(s);
    return () => { player.onStep = undefined; player.stop(); };
  }, []);
  useEffect(() => { player.setVolume(volume); }, [volume]);

  // after 32 bars move to the next track
  useEffect(() => {
    if (playing && beat > 0 && beat % (16 * 32) === 0) next();
  }, [beat]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = (id: number) => {
    player.play(TRACKS[id], volume);
    setCur(id);
    setPlaying(true);
  };
  const toggle = () => {
    if (playing) { player.stop(); setPlaying(false); }
    else start(cur ?? 0);
  };
  const next = () => start(shuffle ? Math.floor(Math.random() * TRACKS.length) : ((cur ?? -1) + 1) % TRACKS.length);
  const prev = () => start(((cur ?? 1) - 1 + TRACKS.length) % TRACKS.length);
  const t = cur !== null ? TRACKS[cur] : null;
  const elapsed = t ? Math.floor((beat * 60) / t.bpm / 4) : 0;
  const total = t ? Math.floor((16 * 32 * 60) / t.bpm / 4) : 0;
  const fmt = (x: number) => `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`;
  const owned = new Set(files.filter((f) => f.kind === 'audio').map((f) => /track:(\d+)/.exec(f.content ?? '')?.[1]).filter(Boolean).map(Number));

  return (
    <div className="flex h-full flex-col bg-base">
      <div className="flex min-h-0 flex-1">
        <div className="flex-1 overflow-y-auto p-3">
          <div className="mb-2 flex items-center justify-between px-2">
            <div className="text-[15px] font-semibold">Library</div>
            <div className="text-[11.5px] text-muted">{TRACKS.length} original tracks · generated live</div>
          </div>
          {TRACKS.map((tr, i) => (
            <button key={tr.id} onDoubleClick={() => start(tr.id)} onClick={() => start(tr.id)} className={`flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left ${cur === tr.id ? 'bg-accentsoft' : 'hover:bg-hover'}`}>
              <span className="w-5 text-right text-[12px] text-muted tnum">{cur === tr.id && playing ? <span className="inline-flex gap-[2px]">{[0, 1, 2].map((k) => <span key={k} className="inline-block w-[3px] bg-accent" style={{ height: 4 + ((beat + k * 3) % 8) }} />)}</span> : i + 1}</span>
              <Cover t={tr} size={34} />
              <div className="min-w-0 flex-1">
                <div className={`truncate text-[13px] font-medium ${cur === tr.id ? 'text-accent' : ''}`}>{tr.title}</div>
                <div className="truncate text-[11.5px] text-muted">{tr.artist}{owned.has(tr.id) ? ' · in your Music folder' : ''}</div>
              </div>
              <span className="text-[11.5px] text-muted tnum">{tr.bpm} bpm</span>
            </button>
          ))}
        </div>
        {t && win.w > 620 && (
          <div className="flex w-[220px] flex-col items-center border-l border-line p-5 text-center">
            <Cover t={t} size={170} />
            <div className="mt-3 text-[15px] font-semibold">{t.title}</div>
            <div className="text-[12.5px] text-muted">{t.artist}</div>
          </div>
        )}
      </div>
      <div className="flex items-center gap-4 border-t border-line bg-surface px-4 py-2.5">
        <div className="flex w-[200px] min-w-0 items-center gap-2.5">
          {t ? <Cover t={t} size={40} /> : <div className="grid h-10 w-10 place-items-center rounded-lg bg-surface2"><Music2 size={18} className="text-muted" /></div>}
          <div className="min-w-0">
            <div className="truncate text-[13px] font-medium">{t?.title ?? 'Nothing playing'}</div>
            <div className="truncate text-[11.5px] text-muted">{t?.artist ?? 'Pick a track'}</div>
          </div>
        </div>
        <div className="flex flex-1 flex-col items-center gap-1">
          <div className="flex items-center gap-2">
            <button className={`rounded-full p-1.5 hover:bg-hover ${shuffle ? 'text-accent' : 'text-muted'}`} onClick={() => setShuffle(!shuffle)} title="Shuffle"><Shuffle size={15} /></button>
            <button className="rounded-full p-1.5 hover:bg-hover" onClick={prev}><SkipBack size={17} /></button>
            <button className="grid h-9 w-9 place-items-center rounded-full bg-accent text-accentfg" onClick={toggle}>{playing ? <Pause size={17} /> : <Play size={17} className="ml-0.5" />}</button>
            <button className="rounded-full p-1.5 hover:bg-hover" onClick={next}><SkipForward size={17} /></button>
          </div>
          <div className="flex w-full max-w-[360px] items-center gap-2 text-[10.5px] text-muted tnum">
            <span>{fmt(Math.min(elapsed, total))}</span>
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface2"><div className="h-full bg-accent" style={{ width: `${total ? Math.min(100, (elapsed / total) * 100) : 0}%` }} /></div>
            <span>{fmt(total)}</span>
          </div>
        </div>
        <div className="w-[120px] text-right text-[11px] text-muted">Volume follows Control Panel</div>
      </div>
    </div>
  );
}
