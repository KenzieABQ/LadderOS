// When Ladderbound runs inside a host page that mediates downloads (an embedded viewer that blocks
// <a download>), files are saved through the host instead. Everywhere else this stays null and the
// normal download link is used.
interface HostDownloads {
  save: (r: { filename: string; data: string }) => Promise<{ status: string }>;
}

let ready: HostDownloads | null = null;

/** Ask the host once, early, so the answer is ready by the time the player clicks Export. */
export function probeHostDownloads() {
  const host = (window as unknown as { claude?: { use?: (name: string) => Promise<unknown> } }).claude;
  if (typeof host?.use !== 'function') return;
  host.use('downloads').then((d) => { ready = (d as HostDownloads | null) ?? null; }, () => { ready = null; });
}

export const hostDownloads = () => ready;
