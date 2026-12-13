import type { FileKind, FileNode, GameState } from './types';
import { uid } from './util';

export const FOLDERS: { id: string; name: string; parent: string }[] = [
  { id: 'home', name: 'Home', parent: 'root' },
  { id: 'documents', name: 'Documents', parent: 'home' },
  { id: 'resumes', name: 'Resumes', parent: 'home' },
  { id: 'payslips', name: 'Payslips', parent: 'home' },
  { id: 'certificates', name: 'Certificates', parent: 'home' },
  { id: 'downloads', name: 'Downloads', parent: 'home' },
  { id: 'pictures', name: 'Pictures', parent: 'home' },
  { id: 'music', name: 'Music', parent: 'home' },
  { id: 'trash', name: 'Trash', parent: 'root' },
];

export function defaultFiles(day: number): FileNode[] {
  const f: FileNode[] = FOLDERS.map((x) => ({ id: x.id, name: x.name, parent: x.parent, kind: 'folder', created: day, size: 0, system: true }));
  const add = (id: string, name: string, parent: string, kind: FileKind, content: string, size = 4) =>
    f.push({ id, name, parent, kind, content, created: day, size });
  add('f_welcome', 'Welcome to Windoes 12.txt', 'documents', 'text', `Welcome to Windoes 12!\n\nThis computer is yours. A few tips:\n• Click the Start button (bottom left) or press the Windoes key to find every app and recent file.\n• Task View (next to the search box, or Alt+Space) shows all your windows and four desktops.\n• Mail is pinned to the taskbar. Your friend Sam already wrote to you.\n• Drag a window to the left or right edge of the screen to snap it to half the screen.\n• The Terminal understands commands like help, ls, cat, jobs, bank and neofetch.\n• Everything you do is saved automatically.\n\nGood luck out there.`);
  add('f_budget', 'budget-notes.txt', 'documents', 'text', `Rent: $90 every week (shared room).\nFood: about $42/week if I'm careful.\nPhone: $15/week.\n\nGoal: don't miss rent. Then save $1,000.`);
  add('f_todo', 'todo.txt', 'documents', 'text', `[ ] make a resume\n[ ] apply for 3 jobs\n[ ] don't panic`);
  add('f_photo1', 'harbour-sunset.jpg', 'pictures', 'image', 'sunset', 820);
  add('f_photo2', 'graduation.jpg', 'pictures', 'image', 'graduation', 640);
  add('f_song1', 'lofi-morning.ogg', 'music', 'audio', 'track:0', 3200);
  add('f_song2', 'night-shift.ogg', 'music', 'audio', 'track:1', 2900);
  add('f_hidden', '.old_notes', 'home', 'text', `If you're reading this, you found the hidden file.\nThe old forum had a back room. Address was something like backroom.ladderboards.net\nPassword hint: the first thing every terminal says.`);
  add('f_trash1', 'old-cv-draft.txt', 'trash', 'text', `Draft CV (old)\n\nReference: Mrs. Okafor, former manager at the bakery.\nShe said to mention her name: referral code OKAFOR-22.`);
  const t = f.find((x) => x.id === 'f_trash1')!;
  t.trashedFrom = 'documents';
  return f;
}

export function addFile(s: GameState, name: string, parent: string, kind: FileKind, content: string, meta?: FileNode['meta'], size?: number): FileNode {
  let finalName = name;
  let n = 2;
  while (s.files.some((x) => x.parent === parent && x.name === finalName)) {
    const dot = name.lastIndexOf('.');
    finalName = dot > 0 ? `${name.slice(0, dot)} (${n})${name.slice(dot)}` : `${name} (${n})`;
    n++;
  }
  const node: FileNode = { id: uid(s, 'f'), name: finalName, parent, kind, content, created: s.time.day, size: size ?? Math.max(1, Math.round(content.length / 200)), meta };
  s.files.push(node);
  return node;
}

/** Replace a file's content (saving a spreadsheet or drawing again). */
export function writeFile(s: GameState, id: string, content: string): boolean {
  const f = s.files.find((x) => x.id === id);
  if (!f || f.parent === 'trash') return false;
  f.content = content;
  f.size = Math.max(1, Math.round(content.length / 200));
  return true;
}

export function trashFile(s: GameState, id: string): boolean {
  const f = s.files.find((x) => x.id === id);
  if (!f || f.system || f.parent === 'trash') return false;
  f.trashedFrom = f.parent;
  f.parent = 'trash';
  return true;
}

export function restoreFile(s: GameState, id: string): boolean {
  const f = s.files.find((x) => x.id === id);
  if (!f || f.parent !== 'trash') return false;
  f.parent = f.trashedFrom && s.files.some((x) => x.id === f.trashedFrom) ? f.trashedFrom : 'home';
  delete f.trashedFrom;
  if (f.id === 'f_trash1') s.flags.recoveredReferral = true;
  return true;
}

export function deleteForever(s: GameState, id: string) {
  const f = s.files.find((x) => x.id === id);
  if (!f || f.system) return;
  const ids = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const x of s.files) if (!ids.has(x.id) && ids.has(x.parent)) { ids.add(x.id); grew = true; }
  }
  s.files = s.files.filter((x) => !ids.has(x.id));
}

export function emptyTrash(s: GameState) {
  for (const f of s.files.filter((x) => x.parent === 'trash')) deleteForever(s, f.id);
}

export function makeFolder(s: GameState, name: string, parent: string): FileNode {
  return addFile(s, name, parent, 'folder', '', undefined, 0);
}

export function renameFile(s: GameState, id: string, name: string): boolean {
  const f = s.files.find((x) => x.id === id);
  if (!f || f.system || !name.trim()) return false;
  f.name = name.trim();
  return true;
}

export function pathOf(s: GameState, id: string): string {
  const parts: string[] = [];
  let cur = s.files.find((x) => x.id === id);
  while (cur && cur.parent !== 'root') {
    parts.unshift(cur.name);
    cur = s.files.find((x) => x.id === cur!.parent);
  }
  if (cur) parts.unshift(cur.name === 'Home' ? '~' : cur.name);
  return parts.join('/') || '/';
}

export const childrenOf = (s: GameState, id: string) => s.files.filter((x) => x.parent === id);

/** A browser download: lands in Downloads and in the browser's download list. */
export function downloadFile(s: GameState, name: string, url: string, kind: FileKind, content: string, meta?: FileNode['meta'], size?: number, bad = false): FileNode {
  const f = addFile(s, name, 'downloads', kind, content, meta, size);
  s.browser.downloads.unshift({ name: f.name, url, day: s.time.day, fileId: f.id, bad });
  if (s.browser.downloads.length > 60) s.browser.downloads.length = 60;
  return f;
}
