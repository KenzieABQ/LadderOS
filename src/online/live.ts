// Live match data for the open save: standings, chat and the upload loop.
import { create } from 'zustand';
import { useGame } from '../store/game';
import { callMatch, matchToken, MatchError, type ChatMsg, type RoomView, type Synced } from './api';
import { matchScore, unsentDays, currentEmployer, receiveFromPlayer, matchOver } from '../engine/online';
import { netWorth } from '../engine/progression';
import { currentStage } from '../engine/jobs';
import { JOB_BY_ID } from '../config/careers';
import { notify } from '../engine/util';
import type { GameState } from '../engine/types';

type Status = 'idle' | 'syncing' | 'ok' | 'offline' | 'lost';
interface Live {
  code: string | null;
  view: RoomView | null;
  chat: ChatMsg[];
  seq: number;
  status: Status;
  error: string | null;
  lastSync: number;
  /** Chat messages from others since the match page was last looked at. */
  unread: number;
  sync: () => Promise<void>;
  markRead: () => void;
  reset: () => void;
}

const empty = { code: null, view: null, chat: [], seq: 0, status: 'idle' as Status, error: null, lastSync: 0, unread: 0 };
let inflight: Promise<void> | null = null;

function titleOf(g: GameState): string {
  if (g.job) return JOB_BY_ID[g.job.titleId].title;
  if (g.businesses.length) return `Founder, ${g.businesses[0].name}`;
  return 'Looking for work';
}

export const useLive = create<Live>((set, get) => ({
  ...empty,
  reset: () => set({ ...empty }),
  markRead: () => set({ unread: 0 }),
  sync: () => {
    if (inflight) return inflight;
    inflight = (async () => {
      const game = useGame.getState().game;
      const o = game?.online;
      if (!game || !o) return;
      if (get().code !== o.code) set({ ...empty, code: o.code });
      const token = matchToken(o.code, o.playerId);
      if (!token) {
        set({ status: 'lost', error: 'This browser does not hold your seat in this match (the save was moved or imported). Your game still works offline.' });
        return;
      }
      set({ status: get().status === 'ok' ? 'ok' : 'syncing' });
      // fill in today's score and collect the days the server has not stored yet
      const days = useGame.getState().act((s) => unsentDays(s), { quiet: true });
      const g = useGame.getState().game!;
      const emp = currentEmployer(g);
      const day = g.time.day;
      try {
        const res = await callMatch<Synced>({
          action: 'sync', code: o.code, id: o.playerId, token, since: get().seq,
          stats: { day, score: matchScore(g), netWorth: netWorth(g), stage: currentStage(g), title: titleOf(g), company: emp?.name ?? '', companyId: emp?.id ?? '', days },
        });
        const others = res.chat.filter((m) => m.kind === 'chat' && m.from !== o.playerId);
        const fresh = res.inbox.filter((i) => !(useGame.getState().game?.online?.applied ?? []).includes(i.id));
        useGame.getState().act((s) => {
          if (!s.online) return;
          s.online.sent = Math.max(s.online.sent, Math.min(day, s.online.endDay));
          for (const item of fresh) receiveFromPlayer(s, item);
          if (others.length && get().seq > 0) notify(s, 'Match chat', others.length === 1 ? `${others[0].name}: ${others[0].text.slice(0, 80)}` : `${others.length} new messages from ${[...new Set(others.map((m) => m.name))].join(', ')}`, 'mail', 'browser', 'ladderleague.live/match');
        }, { quiet: true });
        if (res.inbox.length) await callMatch({ action: 'ack', code: o.code, id: o.playerId, token, n: res.inbox.length }).catch(() => undefined);
        set({
          view: res, chat: [...get().chat, ...res.chat].slice(-200), seq: res.seq, status: 'ok', error: null, lastSync: Date.now(),
          unread: get().unread + (get().seq > 0 ? others.length : 0),
        });
      } catch (e) {
        const err = e as MatchError;
        set({ status: err.status === 403 || err.status === 404 ? 'lost' : 'offline', error: err.message });
      }
    })().finally(() => { inflight = null; });
    return inflight;
  },
}));

/** Polls while a match save is open and the tab is visible. */
export function startMatchLoop(): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let lastDay = useGame.getState().game?.time.day ?? 0;
  let stopped = false;
  const run = async () => {
    timer = null;
    if (stopped) return;
    const g = useGame.getState().game;
    if (!g?.online) return;
    if (document.visibilityState === 'visible') await useLive.getState().sync();
    const st = useLive.getState().status;
    if (st === 'lost' || stopped) return;
    // a finished race still shows other players' progress, just less often
    const wait = st === 'offline' ? 30000 : matchOver(useGame.getState().game!) ? 45000 : 15000;
    timer = setTimeout(run, wait);
  };
  const unsub = useGame.subscribe((s) => {
    const d = s.game?.time.day ?? 0;
    if (d !== lastDay) {
      lastDay = d;
      if (timer) { clearTimeout(timer); timer = setTimeout(run, 1500); }
    }
  });
  const onVis = () => { if (document.visibilityState === 'visible' && timer) { clearTimeout(timer); timer = setTimeout(run, 300); } };
  document.addEventListener('visibilitychange', onVis);
  void run();
  return () => { stopped = true; if (timer) clearTimeout(timer); unsub(); document.removeEventListener('visibilitychange', onVis); };
}
