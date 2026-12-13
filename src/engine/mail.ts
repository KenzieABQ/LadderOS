import type { GameState, Mail, MailAction, MailAttachment } from './types';
import { uid, notify, useRng } from './util';
import type { ActionResult, FileKind } from './types';
import { ok, fail } from './types';
import { addFile } from './files';
import { charge } from './bank';
import { log } from './util';

export interface MailInput {
  from: string;
  fromName: string;
  subject: string;
  body: string;
  category?: Mail['category'];
  actions?: MailAction[];
  attachments?: MailAttachment[];
  meta?: Mail['meta'];
  scam?: boolean;
  spamScore?: number; // 0..1; >= 0.6 usually lands in spam
  minute?: number;
  folder?: Mail['folder'];
  silent?: boolean;
}

/** Deliver a mail into the inbox (or spam, depending on the filter). */
export function sendMail(s: GameState, m: MailInput): Mail {
  let folder = m.folder ?? 'inbox';
  const score = m.spamScore ?? (m.scam ? 0.7 : 0);
  if (!m.folder && score > 0) {
    // the spam filter catches most but not all junk; scams sometimes slip through
    const caught = useRng(s, (r) => r.chance(Math.min(0.95, score + (s.flags.spamStrict ? 0.15 : 0))));
    if (caught) folder = 'spam';
  }
  if (!m.folder && m.category === 'bill') folder = 'inbox';
  const mail: Mail = {
    id: uid(s, 'm'),
    from: m.from,
    fromName: m.fromName,
    subject: m.subject,
    body: m.body,
    day: s.time.day,
    minute: m.minute ?? s.time.minute,
    folder,
    read: false,
    starred: false,
    attachments: m.attachments,
    actions: m.actions,
    scam: m.scam,
    spamScore: score,
    meta: m.meta,
    category: m.category ?? 'system',
  };
  s.mail.push(mail);
  if (s.mail.length > 600) {
    // drop the oldest read, non-starred mails
    const idx = s.mail.findIndex((x) => x.read && !x.starred);
    if (idx >= 0) s.mail.splice(idx, 1);
  }
  if (folder === 'inbox' && !m.silent) notify(s, m.fromName, m.subject, 'mail', 'mail', mail.id);
  return mail;
}

export const unreadCount = (s: GameState) => s.mail.filter((m) => !m.read && m.folder === 'inbox').length;

export function mailById(s: GameState, id: string) {
  return s.mail.find((m) => m.id === id);
}

// ---------------------------------------------------------------- actions, attachments, compose

const ATTACHMENT_FOLDER: Partial<Record<FileKind, string>> = { payslip: 'payslips', cert: 'certificates', resume: 'resumes', receipt: 'documents', pdf: 'documents', image: 'pictures', audio: 'music' };

/** Save an attachment into the right folder. Returns the new file id in data.fileId. */
export function saveAttachment(s: GameState, mailId: string, index: number): ActionResult {
  const m = mailById(s, mailId);
  const a = m?.attachments?.[index];
  if (!m || !a) return fail('Attachment not found.');
  if (a.saved && a.content.startsWith('file:')) return ok('Already saved.', { fileId: a.content.slice(5) });
  const folder = ATTACHMENT_FOLDER[a.kind] ?? 'downloads';
  const f = addFile(s, a.name, folder, a.kind, a.content, { fromMail: m.id });
  a.saved = true;
  return ok(`Saved to ${folder[0].toUpperCase() + folder.slice(1)}.`, { fileId: f.id, folder });
}

/**
 * Engine side of mail buttons that change the game (scams, reports, replies).
 * Navigation buttons (open_url, open_app, join_interview) are handled by the UI.
 */
export function mailReply(s: GameState, mailId: string, payload: string): ActionResult {
  const m = mailById(s, mailId);
  if (!m) return fail('Mail not found.');
  if (m.meta?.done) return fail('You already answered this one.');
  if (payload === 'report_phish') {
    m.folder = 'spam';
    m.meta = { ...(m.meta ?? {}), done: 'reported' };
    if (m.scam) {
      s.stats.scamsAvoided++;
      s.flags.spamStrict = true;
      log(s, `Reported a scam from ${m.from}.`, 'good');
      return ok('Reported. The spam filter learned from it and will be stricter from now on.');
    }
    return ok('Moved to Spam.');
  }
  if (payload === 'pay_fee') {
    m.meta = { ...(m.meta ?? {}), done: 'paid' };
    charge(s, 250, `Direct transfer to ${m.from}`, 'fees');
    s.stats.scamsLost++;
    log(s, 'Sent $250 to an "inheritance lawyer". The money is gone.', 'bad');
    sendMail(s, {
      from: m.from,
      fromName: m.fromName,
      subject: 'RE: ' + m.subject.replace(/^RE: /, ''),
      body: 'Thank you for the fee. Due to new regulations a second fee of $900 is now required to release your funds. Please send it today.\n\nBlessings.',
      scam: true,
      folder: 'inbox',
      category: m.category,
    });
    s.mail.push({ id: uid(s, 'm'), from: 'me', fromName: 'Me', subject: 'RE: ' + m.subject, body: 'Sent the $250 fee by direct transfer.', day: s.time.day, minute: s.time.minute, folder: 'sent', read: true, starred: false, category: m.category });
    return fail('$250 sent by direct transfer. Direct transfers cannot be reversed. That was a scam.');
  }
  // plain canned reply
  m.repliedWith = payload;
  m.meta = { ...(m.meta ?? {}), done: 'replied' };
  s.mail.push({ id: uid(s, 'm'), from: 'me', fromName: 'Me', subject: 'RE: ' + m.subject, body: payload, day: s.time.day, minute: s.time.minute, folder: 'sent', read: true, starred: false, category: m.category });
  return ok('Reply sent.');
}

/** Known people the player can write to. Address → npc id. */
export function contactAddresses(s: GameState): { address: string; name: string; npc?: string }[] {
  const sam = s.npcs.find((n) => n.id === 'npc_sam');
  const list: { address: string; name: string; npc?: string }[] = [];
  if (sam) list.push({ address: `${sam.name.split(' ')[0].toLowerCase()}@chirpmail.com`, name: sam.name, npc: sam.id });
  list.push({ address: 'ines.albescu@linkwell.net', name: 'Ines Albescu', npc: 'npc_mentor' });
  list.push({ address: 'support@harborline.bank', name: 'Harborline Support' });
  list.push({ address: 'support@fernleaf.money', name: 'Fernleaf Support' });
  list.push({ address: 'help@granitepeak.coop', name: 'Granite Peak Member Help' });
  list.push({ address: 'support@crateful.shop', name: 'Crateful Support' });
  list.push({ address: 'help@civic.gov.ph', name: 'Civic Portal Help' });
  return list;
}

/** Write a new mail. Known contacts answer later; unknown addresses bounce. */
export function composeMail(s: GameState, to: string, subject: string, body: string): ActionResult {
  const addr = to.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(addr)) return fail('That is not a valid address.');
  if (!subject.trim() && !body.trim()) return fail('Write something first.');
  s.mail.push({ id: uid(s, 'm'), from: 'me', fromName: 'Me', subject: subject.trim() || '(no subject)', body, day: s.time.day, minute: s.time.minute, folder: 'sent', read: true, starred: false, meta: { to: addr } });
  const contact = contactAddresses(s).find((c) => c.address === addr);
  const kind = contact?.npc ? 'npc' : contact ? 'support' : 'bounce';
  const delay = kind === 'bounce' ? 2 : kind === 'support' ? 25 : useRng(s, (r) => r.int(40, 240));
  let day = s.time.day;
  let minute = s.time.minute + delay;
  if (minute >= 23 * 60) { day++; minute = 8 * 60 + (minute % 60); }
  s.scheduled.push({ id: uid(s, 'ev'), day, minute, type: 'mail_reply', payload: { kind, to: addr, subject: subject.trim() || '(no subject)', npc: contact?.npc ?? '', name: contact?.name ?? '' } });
  return ok('Sent.');
}

export function deliverReply(s: GameState, p: Record<string, string | number>) {
  const subject = 'RE: ' + String(p.subject);
  if (p.kind === 'bounce') {
    sendMail(s, { from: 'mailer-daemon@windoesmail.com', fromName: 'Mail Delivery System', subject: 'Undeliverable: ' + String(p.subject), body: `Your message to ${p.to} could not be delivered.\n\nThe address was not found. Check the spelling and try again.`, category: 'system', folder: 'inbox' });
    return;
  }
  if (p.kind === 'support') {
    sendMail(s, { from: String(p.to), fromName: String(p.name), subject, body: `Thanks for contacting us. Your ticket #${100000 + Math.floor((s.time.day * 997 + s.time.minute) % 899999)} has been created.\n\nMost questions are answered faster on our website's Help pages. For account problems, sign in and use the support chat.\n\nThis is an automated reply.`, category: 'system', folder: 'inbox' });
    return;
  }
  const npc = s.npcs.find((n) => n.id === p.npc);
  if (!npc) return;
  const first = s.character.name.split(' ')[0];
  const lines = npc.role === 'mentor'
    ? [`Good to hear from you, ${first}. My advice hasn't changed: get one certificate that the jobs above you ask for, and keep a portfolio. Ping me when you're interviewing.`, `${first}, thanks for writing. Read the job ads two levels above you and work backwards from what they ask for.`]
    : [`haha love getting actual emails from you. All good here! Don't forget rent on Sunday 😅`, `Got it! Let's grab food this week. Also, have you applied to that place I mentioned?`, `Ha, you're becoming a real professional. Proud of you!`];
  npc.relationship = Math.min(100, npc.relationship + 2);
  sendMail(s, { from: String(p.to), fromName: npc.name, subject, body: lines[useRng(s, (r) => r.int(0, lines.length - 1))] + `\n\n${npc.name.split(' ')[0]}`, category: npc.role === 'mentor' ? 'job' : 'social', folder: 'inbox' });
}
