import type { GameState } from '../../engine/types';
import { infect } from '../../engine/shop';
import { notify, setFlag } from '../../engine/util';
import { useGame } from '../../store/game';
import { useOS } from '../../store/os';

const storeRefs = { useGame, useOS };

/** Running a downloaded .exe: official installers install apps, shady ones bring malware. */
export function runDownloadedFile(s: GameState, fileId: string) {
  const f = s.files.find((x) => x.id === fileId);
  if (!f) return;
  const install = f.meta?.installs as string | undefined;
  if (install) {
    if (!s.computer.installed.includes(install)) s.computer.installed.push(install);
    notify(s, 'Installed', `${f.name} finished installing.`, 'good', 'software');
    return;
  }
  const bad = Number(f.meta?.malware ?? 25);
  infect(s, bad, 900);
  setFlag(s, 'gotMalware');
  notify(s, 'Something is wrong…', `${f.name} did nothing visible, but your computer feels slower. Check System Monitor or Control Panel › Performance.`, 'bad', 'monitor');
}

/** Open any file with the right app (used by Files, Mail attachments, Browser downloads, desktop). */
export function openFileById(fileId: string) {
  const { useGame } = storeRefs;
  const { useOS } = storeRefs;
  const g = useGame.getState().game;
  const f = g?.files.find((x) => x.id === fileId);
  if (!f) return;
  const open = useOS.getState().open;
  if (f.kind === 'folder') open('files', f.id);
  else if (f.kind === 'image') open(f.content?.startsWith('drawing:') && g!.computer.installed.includes('canvas') ? 'canvas' : 'photos', f.id);
  else if (f.kind === 'audio') open('music', f.id);
  else if (f.kind === 'sheet') open(g!.computer.installed.includes('spreadsheet') ? 'spreadsheet' : 'software', g!.computer.installed.includes('spreadsheet') ? f.id : 'spreadsheet');
  else if (f.kind === 'resume') open('resume', f.meta?.resumeId as string);
  else if (f.kind === 'exe') useGame.getState().act((s) => runDownloadedFile(s, f.id));
  else if (/\.(js|ts|py|html|css|json|sql|sh)$/i.test(f.name) && g!.computer.installed.includes('devkit')) open('forge', f.id);
  else open('textview', f.id, { single: false });
}
