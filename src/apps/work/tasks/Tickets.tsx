// Tech path: work through a support/bug queue by choosing the right fix for each ticket.
import { useMemo, useState } from 'react';
import { Bug, Wifi, KeyRound, HardDrive, Monitor, ShieldAlert } from 'lucide-react';
import { seeded } from '../../../engine/rng';
import { personName } from '../../../engine/generators/names';
import { TaskFrame, useCountdown, clamp01, type TaskProps } from './common';

interface Ticket { text: string; right: string; wrong: string[]; icon: typeof Bug }

const BANK: Ticket[] = [
  { text: 'I forgot my password and now my account is locked.', right: 'Verify identity, reset password, unlock account', wrong: ['Reinstall the operating system', 'Replace the keyboard'], icon: KeyRound },
  { text: 'No websites load, but the Wi-Fi icon says connected.', right: 'Check DNS settings and flush the DNS cache', wrong: ['Buy a new laptop', 'Turn the screen brightness up'], icon: Wifi },
  { text: 'My laptop got really slow after installing a "free" toolbar.', right: 'Remove the toolbar and scan for malware', wrong: ['Add more RAM', 'Defragment the printer'], icon: ShieldAlert },
  { text: 'The second monitor shows nothing.', right: 'Check the cable and display settings', wrong: ['Reset the user’s password', 'Restart the email server'], icon: Monitor },
  { text: 'Disk is full and I can’t save files.', right: 'Clear temp files and move old data to storage', wrong: ['Change the wallpaper', 'Update the mouse driver'], icon: HardDrive },
  { text: 'Checkout page crashes when the cart is empty.', right: 'Handle the empty-cart case before reading item 0', wrong: ['Make the button bigger', 'Delete the checkout page'], icon: Bug },
  { text: 'Totals are off by one cent on some orders.', right: 'Use integer cents instead of floating point', wrong: ['Round everything up to the dollar', 'Hide the cents'], icon: Bug },
  { text: 'Login works on staging but not in production.', right: 'Compare environment config and secrets', wrong: ['Tell the user to try again tomorrow', 'Rename the login button'], icon: Bug },
  { text: 'Got an email asking me to "confirm my password" at a weird link.', right: 'Report it as phishing and block the sender', wrong: ['Reply with the password', 'Forward it to everyone'], icon: ShieldAlert },
  { text: 'Printer prints garbage characters.', right: 'Reinstall the correct printer driver', wrong: ['Shake the printer', 'Reset the Wi-Fi password'], icon: Monitor },
  { text: 'The nightly report job didn’t run.', right: 'Check the scheduler logs and job status', wrong: ['Run it by hand forever', 'Ignore it, it will fix itself'], icon: Bug },
  { text: 'Users see an old version of the site after a release.', right: 'Clear the CDN cache / bump asset versions', wrong: ['Ask users to buy new computers', 'Roll back every server'], icon: Wifi },
];

export function TicketsTask({ rank, seed, onDone }: TaskProps) {
  const target = 6 + rank * 2;
  const total = 55 + rank * 10;
  const list = useMemo(() => {
    const r = seeded(seed, 'tickets');
    return Array.from({ length: target }, () => {
      const t = r.pick(BANK);
      const opts = r.shuffle([t.right, ...t.wrong.slice(0, rank >= 2 ? 2 : 1)]);
      return { ...t, opts, from: personName(r), id: r.int(1000, 9999) };
    });
  }, [seed, rank, target]);
  const [i, setI] = useState(0);
  const [right, setRight] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const finish = (n = right) => onDone(clamp01(n / target));
  const left = useCountdown(total, () => finish());
  const t = list[i];
  const choose = (o: string) => {
    if (picked) return;
    setPicked(o);
    const n = right + (o === t.right ? 1 : 0);
    setRight(n);
    setTimeout(() => {
      setPicked(null);
      if (i + 1 >= list.length) finish(n);
      else setI(i + 1);
    }, 550);
  };
  return (
    <TaskFrame title="Ticket queue" left={left} total={total} progress={`Ticket ${i + 1}/${target} · ${right} solved`} hint="Pick the fix that actually solves the problem.">
      <div className="mx-auto max-w-[640px]">
        <div className="rounded-xl border border-line bg-surface p-4">
          <div className="flex items-center gap-2 text-[12px] text-muted"><t.icon size={14} /> #{t.id} · from {t.from}</div>
          <div className="mt-1.5 text-[16px] font-medium">“{t.text}”</div>
        </div>
        <div className="mt-3 space-y-2">
          {t.opts.map((o) => (
            <button key={o} onClick={() => choose(o)} className={`w-full rounded-xl border px-4 py-3 text-left text-[13.5px] transition ${picked ? (o === t.right ? 'border-success bg-success/15' : o === picked ? 'border-danger bg-danger/15' : 'border-line opacity-50') : 'border-line bg-surface hover:bg-hover'}`}>{o}</button>
          ))}
        </div>
        <div className="mt-4 flex gap-1">{list.map((_, k) => <div key={k} className="h-1 flex-1 rounded-full" style={{ background: k < i ? 'var(--accent)' : 'var(--surface-2)' }} />)}</div>
      </div>
    </TaskFrame>
  );
}
