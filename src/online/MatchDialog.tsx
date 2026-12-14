// Create or join an online match from the sign-in screen. A seat is taken on the server first;
// Windoes 12 Setup then creates the character with the match's seed and difficulty.
import { useState } from 'react';
import { Glossy } from '../ui/icons';
import { Tabs } from '../ui/common';
import { DIFFICULTY } from '../config/economy';
import type { Difficulty } from '../engine/types';
import { callMatch, matchCode, rememberToken, DAY_CHOICES, MatchError, type Joined, type MatchMode, type RoomView } from './api';
import { SUPABASE } from './config';

export interface MatchTicket { view: RoomView; me: { id: string; token: string }; name: string; team: string | null }

const DIFF_ICON: Record<Difficulty, string> = { relaxed: 'relaxed', realistic: 'balance', hardcore: 'hardcore' };

function Label({ children }: { children: React.ReactNode }) {
  return <div className="mb-1 text-[12px] font-bold">{children}</div>;
}

function Choice({ on, icon, title, desc, onClick }: { on: boolean; icon: string; title: string; desc: string; onClick: () => void }) {
  return (
    <button role="radio" aria-checked={on} onClick={onClick} className={`flex w-full items-center gap-2.5 border px-2.5 py-2 text-left ${on ? 'border-accent bg-accentsoft' : 'border-line bg-base hover:bg-hover'}`} style={{ borderRadius: 4, boxShadow: on ? 'inset 0 0 0 1px var(--accent)' : undefined }}>
      <Glossy name={icon} size={28} />
      <div className="min-w-0 flex-1"><div className="text-[12.5px] font-bold">{title}</div><div className="text-[11px] leading-snug text-muted">{desc}</div></div>
    </button>
  );
}

export function MatchDialog({ onClose, onReady }: { onClose: () => void; onReady: (t: MatchTicket) => void }) {
  const [tab, setTab] = useState<'join' | 'create'>('join');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [found, setFound] = useState<RoomView | null>(null);
  const [team, setTeam] = useState('');
  const [roomName, setRoomName] = useState('');
  const [endDay, setEndDay] = useState<number>(90);
  const [mode, setMode] = useState<MatchMode>('ffa');
  const [teams, setTeams] = useState(['Harbour', 'Ridge']);
  const [difficulty, setDifficulty] = useState<Difficulty>('realistic');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ msg: string; setup?: boolean } | null>(null);

  const nameOk = name.trim().length >= 2;
  const fail = (e: unknown) => setErr({ msg: (e as Error).message, setup: (e as MatchError).setup });
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(null); try { await fn(); } catch (e) { fail(e); } finally { setBusy(false); } };

  const lookUp = () => run(async () => {
    const v = await callMatch<RoomView>({ action: 'view', code });
    setFound(v);
    if (v.room.mode === 'teams') {
      // suggest the smaller team
      const sizes = v.room.teams.map((t) => [t, v.players.filter((p) => p.team === t).length] as const).sort((a, b) => a[1] - b[1]);
      setTeam(sizes[0][0]);
    }
  });
  const join = () => run(async () => {
    const j = await callMatch<Joined>({ action: 'join', code, name: name.trim(), team });
    rememberToken(j.room.code, j.me.id, j.me.token);
    onReady({ view: j, me: j.me, name: name.trim(), team: j.players.find((p) => p.id === j.me.id)?.team ?? null });
  });
  const create = () => run(async () => {
    const j = await callMatch<Joined>({ action: 'create', name: name.trim(), roomName: roomName.trim(), endDay, mode, teams, team: teams[0], difficulty });
    rememberToken(j.room.code, j.me.id, j.me.token);
    onReady({ view: j, me: j.me, name: name.trim(), team: j.players.find((p) => p.id === j.me.id)?.team ?? null });
  });

  const room = found?.room;
  return (
    <div className="os-ui absolute inset-0 z-50 flex items-center justify-center bg-black/45 anim-fade" data-theme="daylight" data-accent="blue" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Online match" className="anim-pop flex max-h-[94vh] w-[min(620px,96vw)] flex-col overflow-hidden bg-base text-fg" style={{ borderRadius: 'var(--win-radius)', border: '1px solid rgba(30,40,60,0.45)', boxShadow: '0 24px 70px rgba(0,0,0,0.5)' }} onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex h-[32px] shrink-0 items-center gap-2 border-b border-line pl-3 pr-1 text-[12px]" style={{ background: 'linear-gradient(#f7f9fc, #e4e9f0)' }}>
          <Glossy name="network" size={16} />
          <span className="flex-1">Online match</span>
          <button className="flex h-[24px] w-[32px] items-center justify-center hover:bg-[#e81123] hover:text-white" style={{ borderRadius: 2 }} onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="flex items-center gap-3 border-b border-line px-5 py-3" style={{ background: 'linear-gradient(#eef3f9, #e2e9f2)' }}>
          <Glossy name="goals" size={40} />
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-bold">Race other players to the biggest fortune</div>
            <div className="text-[11.5px] text-muted">Same city, same start. Highest earned net worth on the last day wins. 2 to 12 players.</div>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <div className="mb-4 flex items-center justify-between">
            <Tabs tabs={[{ id: 'join', label: 'Join with a code' }, { id: 'create', label: 'Start a new match' }]} value={tab} onChange={(t) => { setTab(t); setErr(null); }} />
          </div>
          <label className="mb-3 block">
            <Label>Display name <span className="font-normal text-muted">(other players see this, not your character)</span></Label>
            <input className="input w-full !h-8 !text-[13px]" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="e.g. Kenji, or a nickname" autoFocus />
          </label>

          {tab === 'join' ? (
            <div>
              <Label>Match code</Label>
              <div className="flex gap-2">
                <input className="input w-40 !h-8 !font-mono !text-[15px] tracking-[0.25em]" value={code} onChange={(e) => { setCode(matchCode(e.target.value)); setFound(null); }} placeholder="ABC234" onKeyDown={(e) => e.key === 'Enter' && code.length === 6 && lookUp()} />
                <button className="btn" disabled={code.length !== 6 || busy} onClick={lookUp}>Look up</button>
              </div>
              {room && found && (
                <div className="mt-3 border border-line" style={{ borderRadius: 4 }}>
                  <div className="flex items-center gap-2 border-b border-line bg-surface px-3 py-2">
                    <span className="flex-1 text-[13px] font-bold">{room.name}</span>
                    <span className="text-[11px] text-muted">{found.players.length}/12 players</span>
                  </div>
                  <div className="grid grid-cols-3 gap-px bg-[var(--line)] text-[11.5px]">
                    {[['Race to', `Day ${room.endDay}`], ['Difficulty', DIFFICULTY[room.difficulty].name], ['Mode', room.mode === 'teams' ? 'Teams' : 'Everyone for themselves']].map(([k, v]) => (
                      <div key={k} className="bg-base px-3 py-1.5"><div className="text-muted">{k}</div><div className="font-bold">{v}</div></div>
                    ))}
                  </div>
                  <div className="px-3 py-2 text-[11.5px] text-muted">Playing: {found.players.map((p) => p.name).join(', ') || 'nobody yet'}</div>
                  {room.mode === 'teams' && (
                    <div className="border-t border-line px-3 py-2">
                      <Label>Your team</Label>
                      <div className="grid grid-cols-2 gap-1.5" role="radiogroup">
                        {room.teams.map((t) => <Choice key={t} on={team === t} icon="people" title={t} desc={((n) => `${n} ${n === 1 ? "player" : "players"}`)(found.players.filter((p) => p.team === t).length)} onClick={() => setTeam(t)} />)}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <label className="block">
                <Label>Match name <span className="font-normal text-muted">(optional)</span></Label>
                <input className="input w-full !h-8 !text-[13px]" value={roomName} maxLength={40} onChange={(e) => setRoomName(e.target.value)} placeholder={nameOk ? `${name.trim()}'s match` : 'Friday flat race'} />
              </label>
              <div>
                <Label>Length</Label>
                <div className="grid grid-cols-4 gap-1.5" role="radiogroup">
                  {DAY_CHOICES.map((d) => <Choice key={d} on={endDay === d} icon="calendar" title={`${d} days`} desc={d === 60 ? 'About 8 hours' : d === 90 ? 'About 12 hours' : d === 180 ? 'About a day' : 'A long season'} onClick={() => setEndDay(d)} />)}
                </div>
              </div>
              <div>
                <Label>Mode</Label>
                <div className="grid grid-cols-2 gap-1.5" role="radiogroup">
                  <Choice on={mode === 'ffa'} icon="user" title="Everyone for themselves" desc="One ranking. Referrals and chat still work." onClick={() => setMode('ffa')} />
                  <Choice on={mode === 'teams'} icon="people" title="Teams" desc="Teams add up their scores and can send each other money." onClick={() => setMode('teams')} />
                </div>
                {mode === 'teams' && (
                  <div className="mt-2 flex items-center gap-2 text-[12px]">
                    <span className="text-muted">Team names</span>
                    {teams.map((t, i) => <input key={i} className="input !h-7 w-32" maxLength={18} value={t} onChange={(e) => setTeams(teams.map((x, j) => (j === i ? e.target.value : x)))} />)}
                    <span className="text-[11px] text-muted">You join {teams[0] || 'the first'}.</span>
                  </div>
                )}
              </div>
              <div>
                <Label>Difficulty <span className="font-normal text-muted">(the same for everyone)</span></Label>
                <div className="grid grid-cols-3 gap-1.5" role="radiogroup">
                  {(Object.keys(DIFFICULTY) as Difficulty[]).map((k) => <Choice key={k} on={difficulty === k} icon={DIFF_ICON[k]} title={DIFFICULTY[k].name} desc={DIFFICULTY[k].desc} onClick={() => setDifficulty(k)} />)}
                </div>
              </div>
            </div>
          )}

          {err && (
            <div className="mt-3 flex items-start gap-2 border border-[#f3b4b6] bg-[#fdecec] px-3 py-2 text-[12px] text-[#8a1c1c]" style={{ borderRadius: 4 }}>
              <Glossy name="warning" size={18} />
              <div>
                {err.msg}
                {err.setup && <div className="mt-1 text-[11.5px]">{SUPABASE ? 'In the Supabase dashboard: SQL Editor, New query, paste supabase/ladder_online.sql from the game folder, then Run.' : 'In the Vercel dashboard: Storage, then Create, then Upstash for Redis, and connect it to this project. Redeploy, and matches work.'}</div>}
              </div>
            </div>
          )}
          <div className="mt-4 flex items-start gap-2 text-[11px] leading-snug text-muted">
            <Glossy name="privacy" size={16} />
            <span>Only your display name and in-game numbers are sent to the match server. No account, email or real money. Matches are deleted 45 days after the last move.</span>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-line px-4 py-2.5" style={{ background: 'linear-gradient(#f4f7fa, #e8edf3)' }}>
          <button className="btn" onClick={onClose}>Cancel</button>
          {tab === 'join'
            ? <button className="btn btn-primary min-w-[120px]" disabled={!nameOk || !found || busy} onClick={join}>{busy ? 'Joining…' : 'Join and set up'}</button>
            : <button className="btn btn-primary min-w-[120px]" disabled={!nameOk || busy || (mode === 'teams' && teams.some((t) => !t.trim()))} onClick={create}>{busy ? 'Creating…' : 'Create and set up'}</button>}
        </div>
      </div>
    </div>
  );
}
