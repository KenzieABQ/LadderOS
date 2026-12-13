import type { GameState, Npc, Thread } from './types';
import { notify, useRng, clamp, log } from './util';
import { deposit, charge, cashTotal } from './bank';
import { currentStage, playerStage, company, makeListing } from './jobs';
import { netWorth } from './progression';
import { JOB_BY_ID, JOB_TITLES } from '../config/careers';
import { addXp } from './skills';
import { sendMail } from './mail';

export interface Choice {
  id: string;
  label: string;
  reply?: string;
  effect?: (s: GameState) => void;
}

export interface Beat {
  when: (s: GameState) => boolean;
  text: (s: GameState) => string;
  choices?: Choice[];
  gap?: number; // days to wait after this beat
}

const fname = (s: GameState) => s.character.name.split(' ')[0];
const stage = (s: GameState) => Math.max(currentStage(s), playerStage(s));
const npc = (s: GameState, role: Npc['role']) => s.npcs.find((n) => n.role === role)!;

export const STORIES: Record<string, Beat[]> = {
  friend: [
    { when: () => true, gap: 0, text: (s) => `hey ${fname(s)}!! you're in the room now right? 🎉 check your mail, I sent you the job stuff` },
    { when: (s) => !!s.job, gap: 3, text: (s) => `WAIT you got a job already?? ${JOB_BY_ID[s.job!.titleId].title}! proud of you. first paycheck = dumplings on me`, choices: [
      { id: 'thanks', label: 'Thanks Sam, couldn’t have done it without you', reply: 'stop it 🥹', effect: (s) => { npc(s, 'friend').relationship += 5; } },
      { id: 'cool', label: 'It’s just a start', reply: 'every ladder starts at the bottom rung', effect: () => {} },
    ] },
    { when: (s) => s.time.day >= 12, gap: 6, text: () => `ok random but my band needs $40 for a rehearsal room this week. I'll pay you back next payday I promise`, choices: [
      { id: 'lend', label: 'Lend Sam $40', reply: 'LEGEND. paying you back for sure', effect: (s) => { charge(s, 40, 'Loan to Sam', 'other'); s.flags.samOwes = 1; npc(s, 'friend').relationship += 10; } },
      { id: 'no', label: 'Sorry, money is tight right now', reply: 'totally get it, no stress!', effect: (s) => { npc(s, 'friend').relationship -= 2; } },
    ] },
    { when: (s) => s.time.day >= 21, gap: 8, text: (s) => (s.flags.samOwes ? `sent you the $40 back + $10 for being a legend 💸 the gig went great` : `the gig went great btw! you should come to the next one`), choices: [
      { id: 'ok', label: '🎸', reply: '🤘', effect: (s) => { if (s.flags.samOwes) { deposit(s, 50, 'Sam paid you back', 'other'); delete s.flags.samOwes; } } },
    ] },
    { when: (s) => stage(s) >= 2, gap: 10, text: () => `tip from someone who learned the hard way: the Learnloft courses are cheap and the certificates on Apex are what recruiters actually filter for` },
    { when: (s) => s.time.day >= 45, gap: 12, text: () => `heard on the forum that some coin is going to "10x". my cousin lost his deposit on that stuff. just saying 👀` },
    { when: (s) => stage(s) >= 3, gap: 15, text: (s) => `${fname(s)}!! look at you, ${s.job ? JOB_BY_ID[s.job.titleId].title.toLowerCase() : 'climbing'} 😎 I'm thinking of opening a little record shop. would you ever invest?`, choices: [
      { id: 'invest', label: 'Invest $500 in Sam’s shop', reply: 'you’re officially a shareholder lol. I’ll make it worth it', effect: (s) => { charge(s, 500, 'Investment: Sam’s record shop', 'investing'); s.flags.samShop = s.time.day; npc(s, 'friend').relationship += 15; } },
      { id: 'advice', label: 'Not money, but I’ll help with the business plan', reply: 'honestly that might be worth more', effect: (s) => { addXp(s, 'management', 600); npc(s, 'friend').relationship += 6; } },
    ] },
    { when: (s) => s.time.day >= ((s.flags.samShop as number) || 0) + 60 && !!s.flags.samShop, gap: 20, text: () => `the shop made a profit this quarter!! here's your share 🎶`, choices: [{ id: 'yay', label: 'Amazing!', reply: '❤️', effect: (s) => deposit(s, 850, 'Dividend: Sam’s record shop', 'investing') }] },
    { when: (s) => stage(s) >= 4, gap: 30, text: () => `remember when we split one bag of noodles for a week? and now you're senior something. don't forget us little people 😂` },
    { when: (s) => stage(s) >= 5, gap: 30, text: () => `I'm getting married!! you're invited obviously. no gifts. ok small gifts.`, choices: [
      { id: 'gift', label: 'Send a $300 gift', reply: 'you didn’t have to 😭 thank you', effect: (s) => { charge(s, 300, 'Wedding gift for Sam', 'other'); npc(s, 'friend').relationship += 10; s.character.happiness = clamp(s.character.happiness + 8, 0, 100); } },
      { id: 'card', label: 'Send a heartfelt card', reply: 'the card made me cry. perfect', effect: (s) => { s.character.happiness = clamp(s.character.happiness + 4, 0, 100); } },
    ] },
  ],
  boss: [
    { when: (s) => !!s.job, gap: 2, text: (s) => `Welcome aboard, ${fname(s)}. Shifts are in the Work app. Show up, do it well, and we'll get along fine.` },
    { when: (s) => !!s.job && s.job.reviews.length >= 2, gap: 10, text: (s) => (s.job!.performance >= 0.7 ? `Quick note: your ratings are strong. Keep it up and I'll put you forward in the promotion round.` : `Your ratings are a bit low. Take the work tasks seriously, it shows.`) },
    { when: (s) => !!s.job && s.job.reviews.length >= 5 && stage(s) >= 2, gap: 14, text: () => `I presented your report in the leadership meeting today. They loved "my" analysis. Anyway, good job.`, choices: [
      { id: 'confront', label: 'Politely point out it was your work', reply: '...Fair. I should have credited you. It won’t happen again.', effect: (s) => { s.character.reputation = clamp(s.character.reputation + 0.04, 0, 1); npc(s, 'boss').relationship -= 5; addXp(s, 'communication', 500); } },
      { id: 'hr', label: 'Report it to HR', reply: 'HR told me you went to them. Noted.', effect: (s) => { npc(s, 'boss').relationship -= 20; s.flags.bossTension = 1; s.character.reputation = clamp(s.character.reputation + 0.02, 0, 1); } },
      { id: 'let', label: 'Let it go this time', reply: 'Great. Keep the reports coming.', effect: (s) => { npc(s, 'boss').relationship += 4; } },
    ] },
    { when: (s) => !!s.job && !!s.flags.bossTension, gap: 20, text: () => `I've been moved to another team. Your new manager starts Monday. For what it's worth, you were right.`, choices: [{ id: 'ok', label: 'Thanks for saying that', effect: (s) => { delete s.flags.bossTension; s.character.reputation = clamp(s.character.reputation + 0.03, 0, 1); } }] },
  ],
  mentor: [
    { when: (s) => stage(s) >= 3, gap: 4, text: (s) => `Hello ${fname(s)}, I'm Ines Albescu. A friend of your old manager pointed me your way. I mentor people who are climbing fast. Coffee sometime?`, choices: [
      { id: 'yes', label: 'I’d love that', reply: 'Good. First lesson: write down where you want to be in two years. Then reverse-engineer it.', effect: (s) => { npc(s, 'mentor').relationship += 10; addXp(s, 'management', 800); } },
      { id: 'busy', label: 'Maybe later, I’m swamped', reply: 'Understood. The offer stands.', effect: () => {} },
    ] },
    { when: (s) => stage(s) >= 3, gap: 14, text: () => `Senior roles want proof: a certificate or a portfolio project. Pick the one closest to your path and finish it. Half-finished counts for nothing.` },
    { when: (s) => stage(s) >= 4, gap: 14, text: (s) => `I put in a word for you at a firm I advise. They'll post a role on Linkwell that you'll see as a referral. Don't waste it.`, choices: [{ id: 'thanks', label: 'Thank you, Ines', effect: (s) => {
      const path = s.job ? JOB_BY_ID[s.job.titleId].path : 'service';
      const t = JOB_TITLES.find((x) => x.path === path && x.stage === Math.min(6, stage(s) + 1) && !x.legacy) ?? JOB_TITLES.find((x) => x.path === path && x.stage === stage(s))!;
      const c = useRng(s, (r) => r.pick(s.companies.filter((x) => x.path === path)));
      s.listings.push(makeListing(s, t, c, { board: 'linkwell', referral: true, expiresDay: s.time.day + 14 }));
    } }] },
    { when: (s) => stage(s) >= 5, gap: 20, text: () => `You manage people now. Your job is to make them better than you. The money follows.`, choices: [{ id: 'ok', label: 'Noted.', effect: (s) => addXp(s, 'management', 2000) }] },
    { when: (s) => netWorth(s) >= 120000, gap: 20, text: () => `If you ever want to found something: register the company on the Civic Portal, keep six months of runway, and hire slower than you think.` },
  ],
  rival: [
    { when: (s) => s.time.day >= 4, gap: 6, text: (s) => `${fname(s)}? Jonah Thorne from school. Saw your profile. Still looking for work? I just started at Vantor Dynamics 😉` },
    { when: (s) => s.time.day >= 30, gap: 20, text: (s) => `Net worth check: I just passed ${'$'}${Math.round((npc(s, 'rival').netWorth ?? 0) / 100) * 100}. How about you? Leaderboard's on Linkwell.` },
    { when: (s) => stage(s) >= 3, gap: 25, text: () => `Heard you made it to mid-level. Not bad. I'm interviewing for a senior role already.` },
    { when: (s) => stage(s) >= 4 && netWorth(s) > (s.npcs.find((n) => n.role === 'rival')?.netWorth ?? 0), gap: 30, text: () => `Okay, you passed me on the leaderboard. Respect. Doesn't mean I'm done.` },
    { when: (s) => s.businesses.length > 0, gap: 30, text: () => `A founder now? Vantor is looking at your market too. May the better company win.` },
  ],
  landlord: [
    { when: (s) => s.time.day >= 60 && !s.housing.owned, gap: 30, text: (s) => `Hello, this is Mr. Pemberton. Heads-up: rents in the building go up $${s.housing.id === 'room' ? 6 : 12}/week from next season. Nothing personal, the market.`, choices: [
      { id: 'ok', label: 'Understood', effect: (s) => { s.housing.rent += s.housing.id === 'room' ? 6 : 12; } },
      { id: 'negotiate', label: 'I’ve always paid on time. Can we meet halfway?', reply: 'Hm. Fair point. Half then.', effect: (s) => { const ok = s.skills.negotiation.level >= 6 || s.creditScore >= 660; s.housing.rent += ok ? (s.housing.id === 'room' ? 3 : 6) : (s.housing.id === 'room' ? 6 : 12); addXp(s, 'negotiation', 400); } },
    ] },
    { when: (s) => s.time.day >= 120 && !s.housing.owned, gap: 60, text: () => `The boiler is being serviced Thursday morning. Sorry for the cold shower.` },
  ],
};

export function thread(s: GameState, npcId: string): Thread {
  let t = s.threads.find((x) => x.npcId === npcId);
  if (!t) {
    t = { npcId, messages: [], unread: 0 };
    s.threads.push(t);
  }
  return t;
}

/** Advance storylines: called daily and after major actions. */
export function advanceStories(s: GameState) {
  for (const n of s.npcs) {
    const beats = STORIES[n.role];
    if (!beats || n.story >= beats.length) continue;
    if (s.time.day < n.nextBeatDay) continue;
    const t = thread(s, n.id);
    const last = t.messages[t.messages.length - 1];
    if (last && last.choices && !last.chosen) continue; // waiting for the player
    const b = beats[n.story];
    if (!b.when(s)) continue;
    t.messages.push({ from: n.id, text: b.text(s), day: s.time.day, minute: s.time.minute, choices: b.choices?.map((c) => ({ id: c.id, label: c.label })) });
    t.unread++;
    n.story++;
    n.nextBeatDay = s.time.day + (b.gap ?? 5);
    n.lastBeat = n.story - 1;
    notify(s, n.name, t.messages[t.messages.length - 1].text.slice(0, 90), 'info', 'messages', n.id);
  }
}

export function chooseReply(s: GameState, npcId: string, choiceId: string) {
  const n = s.npcs.find((x) => x.id === npcId);
  if (!n) return;
  const t = thread(s, npcId);
  const msg = [...t.messages].reverse().find((m) => m.choices && !m.chosen);
  if (!msg) return;
  const beat = STORIES[n.role]?.[(n.lastBeat as number) ?? n.story - 1];
  const choice = beat?.choices?.find((c) => c.id === choiceId);
  msg.chosen = choiceId;
  t.messages.push({ from: 'me', text: choice?.label ?? msg.choices!.find((c) => c.id === choiceId)?.label ?? '', day: s.time.day, minute: s.time.minute });
  choice?.effect?.(s);
  if (choice?.reply) t.messages.push({ from: n.id, text: choice.reply, day: s.time.day, minute: s.time.minute });
  n.relationship = clamp(n.relationship, -100, 100);
}

export function sendChat(s: GameState, npcId: string, text: string) {
  const t = thread(s, npcId);
  t.messages.push({ from: 'me', text, day: s.time.day, minute: s.time.minute });
  const n = s.npcs.find((x) => x.id === npcId);
  if (!n) return;
  const replies: Record<string, string[]> = {
    friend: ['haha yes', 'omg same', 'tell me everything later', 'you got this 💪', 'lol', 'can’t talk, at rehearsal!'],
    boss: ['Noted.', 'Let’s discuss at the next check-in.', 'Thanks for the update.', 'Please send that in writing.'],
    mentor: ['Good question. What do you think the answer is?', 'Keep going.', 'Let’s talk over coffee.', 'Focus on what compounds.'],
    rival: ['Cute.', 'We’ll see.', '😏', 'Busy winning, talk later.'],
    landlord: ['I will look into it.', 'Thank you for letting me know.', 'Rent is due on the usual day.'],
  };
  const r = useRng(s, (rr) => rr.pick(replies[n.role] ?? ['👍']));
  t.messages.push({ from: n.id, text: r, day: s.time.day, minute: s.time.minute + 1 });
}

/** Rival and leaderboard characters grow their net worth over time. */
export function updateRivals(s: GameState) {
  useRng(s, (r) => {
    for (const x of s.rivals) {
      const g = x.growth * (1 + r.normal(0, 0.25));
      x.netWorth = Math.round(x.netWorth + Math.max(-x.netWorth * 0.02, g * (1 + s.time.day / 120)));
    }
  });
  const rv = s.npcs.find((n) => n.role === 'rival');
  const jonah = s.rivals.find((x) => x.id === 'rival');
  if (rv && jonah) rv.netWorth = jonah.netWorth;
}

export function headhunterCall(s: GameState) {
  if (stage(s) < 5 || !s.job) return;
  if (!useRng(s, (r) => r.chance(0.04))) return;
  const path = JOB_BY_ID[s.job.titleId].path;
  const target = Math.min(6, JOB_BY_ID[s.job.titleId].stage + (useRng(s, (r) => r.chance(0.5)) ? 1 : 0));
  const t = JOB_TITLES.find((x) => x.path === path && x.stage === target && !x.legacy);
  const pool = s.companies.filter((x) => x.path === path && x.size !== 'small');
  if (!t || !pool.length) return;
  const c = useRng(s, (r) => r.pick(pool));
  const l = makeListing(s, t, c, { board: 'linkwell', headhunter: true, expiresDay: s.time.day + 10 });
  l.pay = Math.round(l.pay * 1.12);
  s.listings.push(l);
  sendMail(s, { from: 'partners@meridianexec.com', fromName: 'Meridian Executive Search', subject: `Confidential: ${t.title} at ${c.name}`, body: `Hello ${s.character.name},\n\nI'm reaching out on behalf of ${c.name}, who are quietly looking for a ${t.title}. Your name came up more than once.\n\nThe package starts around $${l.pay}/day. If you're open to a conversation, apply through Linkwell: the listing is marked as headhunted and will fast-track you to interview.\n\nDiscretion assured.\n\nMeridian Executive Search`, category: 'job' });
  notify(s, 'Headhunter call', `A recruiter wants you for ${t.title} at ${c.name}.`, 'good', 'mail');
  log(s, `Headhunted for ${t.title} at ${c.name}.`, 'job');
  void company;
  void cashTotal;
}
