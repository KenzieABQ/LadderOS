import { backroomLogin } from '../../engine/forum';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Win } from '../../store/os';
import { useOS } from '../../store/os';
import { useGame } from '../../store/game';
import type { GameState } from '../../engine/types';
import { childrenOf, trashFile, restoreFile, makeFolder, addFile, pathOf } from '../../engine/files';
import { cashTotal, transfer } from '../../engine/bank';
import { BANKS } from '../../config/economy';
import { SKILLS } from '../../config/skills';
import { JOB_BY_ID, STAGES } from '../../config/careers';
import { SOFTWARE } from '../../config/catalog';
import { openListings, titleOf, company, skillMatch, apply, currentStage } from '../../engine/jobs';
import { sleep, planSleep } from '../../engine/time';
import { fmtDate, fmtTime, money } from '../../engine/calendar';
import { installSoftware, cleanComputer, computerSpeed } from '../../engine/shop';
import { netWorth } from '../../engine/progression';
import { unreadCount } from '../../engine/mail';
import { buyAsset, sellAsset } from '../../engine/market';
import { appRegistry } from '../registry';
import { evalExpr } from '../calculator/expr';
import { sfx } from '../../os/sound';

type Line = { id: number; node: ReactNode };

const COMMANDS = ['help', 'ls', 'cd', 'pwd', 'cat', 'rm', 'restore', 'mkdir', 'touch', 'echo', 'clear', 'whoami', 'date', 'uptime', 'neofetch', 'history', 'jobs', 'apply', 'bank', 'balance', 'skills', 'status', 'energy', 'sleep', 'mail', 'news', 'stocks', 'buy', 'sell', 'open', 'install', 'apt', 'top', 'ps', 'kill', 'clean', 'scan', 'calc', 'fortune', 'cowsay', 'man', 'exit', 'sudo', 'ssh', 'rot13', 'weather'];

const HELP: [string, string][] = [
  ['ls [-a] [dir]', 'list files (‑a shows hidden ones)'],
  ['cd <dir>', 'change directory (~, .., Documents, Trash…)'],
  ['cat <file>', 'print a file'],
  ['rm <file> / restore <file>', 'move to trash / bring back from trash'],
  ['jobs / apply <n>', 'list matching jobs / apply with your first resume'],
  ['bank [transfer <from> <to> <amt>]', 'balances and transfers (use account numbers 1, 2…)'],
  ['skills / status / energy', 'your character'],
  ['stocks [SYM] / buy SYM $ / sell SYM', 'markets (needs a Tickerly account)'],
  ['mail / news', 'unread mail and headlines'],
  ['open <app|url>', 'open an app or a website'],
  ['install <app>', 'install from the Software Center'],
  ['top / kill <pid> / clean', 'processes, stop one, clean junk files'],
  ['neofetch / date / uptime / whoami', 'system info'],
  ['calc <expr>', 'calculator'],
  ['sleep', 'end the day'],
  ['history / clear / exit', 'shell basics'],
];

function resolve(g: GameState, cwd: string, arg: string): string | null {
  if (!arg || arg === '~' || arg === '~/') return 'home';
  if (arg === '/') return 'home';
  let cur = arg.startsWith('~/') ? 'home' : arg.startsWith('/') ? 'home' : cwd;
  const parts = arg.replace(/^~\/?/, '').replace(/^\//, '').split('/').filter(Boolean);
  for (const p of parts) {
    if (p === '.') continue;
    if (p === '..') {
      const f = g.files.find((x) => x.id === cur);
      cur = f && f.parent !== 'root' ? f.parent : 'home';
      continue;
    }
    if (p.toLowerCase() === 'trash' && cur === 'home') { cur = 'trash'; continue; }
    const c = childrenOf(g, cur).find((x) => x.name.toLowerCase() === p.toLowerCase());
    if (!c) return null;
    cur = c.id;
  }
  return cur;
}

const PROCS = (g: GameState) => {
  const base = [
    { pid: 1, name: 'w12-session', cpu: 0.1, mem: 12 },
    { pid: 214, name: 'w12-shell', cpu: 1.2, mem: 180 },
    { pid: 377, name: 'mail-sync', cpu: 0.4, mem: 64 },
    { pid: 402, name: 'browser', cpu: 3.1, mem: 420 },
    { pid: 455, name: 'sound-server', cpu: 0.3, mem: 28 },
  ];
  if (g.computer.malware > 0) {
    base.push({ pid: 6660, name: 'cryptominer.bin', cpu: Math.round(g.computer.malware * 0.6), mem: 300 });
    if (g.computer.malware > 30) base.push({ pid: 6661, name: 'adpopper-helper', cpu: 8, mem: 140 });
  }
  return base;
};

export function TerminalApp({ win }: { win: Win }) {
  const act = useGame((s) => s.act);
  const game = useGame((s) => s.game)!;
  const open = useOS((s) => s.open);
  const close = useOS((s) => s.close);
  const [lines, setLines] = useState<Line[]>(() => [{ id: -1, node: <span className="text-[#9aa3b5]">Windoes 12 Terminal. Type <span className="text-white">help</span> to see commands.</span> }]);
  const [input, setInput] = useState('');
  const [cwd, setCwd] = useState('home');
  const [hist, setHist] = useState<string[]>([]);
  const [hi, setHi] = useState(-1);
  const [lastJobs, setLastJobs] = useState<string[]>([]);
  const [sshStage, setSshStage] = useState<null | 'password'>(null);
  const idRef = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);
  const inRef = useRef<HTMLInputElement>(null);
  const user = game.character.name.split(' ')[0].toLowerCase().replace(/[^a-z]/g, '') || 'user';
  const prompt = <><span className="text-[#5af78e]">{user}@windoes</span>:<span className="text-[#57c7ff]">{pathOf(game, cwd).replace('Home', '~')}</span>$ </>;

  const print = (...nodes: ReactNode[]) => setLines((l) => [...l, ...nodes.map((node) => ({ id: idRef.current++, node }))].slice(-400));

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [lines]);

  const run = (raw: string) => {
    const g = useGame.getState().game!;
    print(<span>{sshStage ? 'password: ' : prompt}{sshStage ? '•'.repeat(raw.length) : raw}</span>);
    if (sshStage === 'password') {
      setSshStage(null);
      if (act((s) => backroomLogin(s, raw), { quiet: true }).ok) {
        print(<span className="text-[#5af78e]">Access granted. The back room is open: backroom.ladderboards.net</span>, 'Tip: run `open backroom.ladderboards.net`');
      } else print(<span className="text-[#ff5c57]">Permission denied.</span>);
      return;
    }
    const cmdline = raw.trim();
    if (!cmdline) return;
    setHist((h) => [...h.filter((x) => x !== cmdline), cmdline].slice(-100));
    const [cmd, ...args] = cmdline.split(/\s+/);
    const a = args.join(' ');
    switch (cmd.toLowerCase()) {
      case 'help':
        print(<div className="grid grid-cols-[260px_1fr] gap-x-3">{HELP.map(([c, d]) => <><span className="text-[#57c7ff]">{c}</span><span className="text-[#9aa3b5]">{d}</span></>)}</div>, <span className="text-[#9aa3b5]">Tab completes commands and file names. ↑/↓ browse history. Every command also has a mouse route in the apps.</span>);
        break;
      case 'ls': {
        const showAll = args.includes('-a') || args.includes('-la');
        const target = args.filter((x) => !x.startsWith('-'))[0];
        const dir = target ? resolve(g, cwd, target) : cwd;
        if (!dir) return print(`ls: cannot access '${target}': No such file or directory`);
        const items = childrenOf(g, dir).filter((f) => showAll || !f.name.startsWith('.'));
        if (!items.length) return print(<span className="text-[#9aa3b5]">(empty)</span>);
        print(<div className="flex flex-wrap gap-x-5">{items.map((f) => <span key={f.id} className={f.kind === 'folder' ? 'font-bold text-[#57c7ff]' : f.kind === 'exe' ? 'text-[#5af78e]' : f.name.startsWith('.') ? 'text-[#9aa3b5]' : ''}>{f.name.includes(' ') ? `'${f.name}'` : f.name}{f.kind === 'folder' ? '/' : ''}</span>)}</div>);
        break;
      }
      case 'cd': {
        const d = resolve(g, cwd, a.replace(/^'|'$/g, ''));
        if (!d) return print(`cd: ${a}: No such file or directory`);
        const f = g.files.find((x) => x.id === d);
        if (f && f.kind !== 'folder') return print(`cd: ${a}: Not a directory`);
        setCwd(d);
        break;
      }
      case 'pwd':
        print('/home/' + user + pathOf(g, cwd).replace(/^~|^Home/, ''));
        break;
      case 'cat': {
        const id = resolve(g, cwd, a.replace(/^'|'$/g, ''));
        const f = g.files.find((x) => x.id === id);
        if (!f) return print(`cat: ${a}: No such file or directory`);
        if (f.kind === 'folder') return print(`cat: ${a}: Is a directory`);
        if (['image', 'audio', 'exe', 'zip'].includes(f.kind)) return print(<span className="text-[#9aa3b5]">{`[binary file: ${f.size} KB]`}</span>);
        print(<pre className="whitespace-pre-wrap">{f.content}</pre>);
        break;
      }
      case 'rm': {
        const id = resolve(g, cwd, a.replace(/^'|'$/g, '').replace(/^-rf?\s*/, ''));
        if (!id) return print(`rm: cannot remove '${a}': No such file`);
        const ok = act((s) => trashFile(s, id), { quiet: true });
        print(ok ? `moved '${a}' to Trash (restore with: restore ${a})` : `rm: cannot remove '${a}': Permission denied`);
        break;
      }
      case 'restore': {
        const f = g.files.find((x) => x.parent === 'trash' && x.name.toLowerCase() === a.replace(/^'|'$/g, '').toLowerCase());
        if (!f) return print(`restore: '${a}' is not in the Trash. Try: ls ~/Trash`);
        act((s) => restoreFile(s, f.id));
        print(<span className="text-[#5af78e]">restored '{f.name}'</span>);
        break;
      }
      case 'mkdir':
        if (!a) return print('mkdir: missing operand');
        act((s) => makeFolder(s, a, cwd), { quiet: true });
        break;
      case 'touch':
        if (!a) return print('touch: missing file operand');
        act((s) => addFile(s, a, cwd, 'text', ''), { quiet: true });
        break;
      case 'echo':
        print(a.replace(/^["']|["']$/g, ''));
        break;
      case 'clear':
        setLines([]);
        break;
      case 'whoami':
        print(user);
        break;
      case 'date':
        print(`${fmtDate(g.time.day, true)} ${fmtTime(g.time.minute)} PHT`);
        break;
      case 'uptime':
        print(`up ${g.time.day - 1} days, ${fmtTime(g.time.minute)}, 1 user, load average: ${(1 - computerSpeed(g) + 0.2).toFixed(2)}`);
        break;
      case 'neofetch': {
        const j = g.job ? JOB_BY_ID[g.job.titleId] : null;
        const tiers = ['Corelite 2-core', 'Vantis 4-core', 'Vantis 8-core', 'Vantis Titan 16-core', 'Halden Server 32-core', 'Quantum? 64-core'];
        const ram = ['4 GiB', '8 GiB', '16 GiB', '32 GiB', '64 GiB', '128 GiB'];
        print(
          <div className="flex gap-6">
            <pre className="text-[#4aa8ff] leading-tight">{`        ▄▄▄
    ▄▄▄ ███
▄▄▄ ███ ███
███ ███ ███
███ ███ ███
 Windoes 12`}</pre>
            <div className="leading-snug">
              <div><span className="font-bold text-[#4aa8ff]">{user}</span>@<span className="font-bold text-[#4aa8ff]">windoes</span></div>
              <div>-----------------</div>
              {[
                ['OS', 'Windoes 12 Home (build 12.4)'],
                ['Kernel', 'wk 12.4.2210'],
                ['Uptime', `${g.time.day - 1} days`],
                ['Shell', 'wsh 2.1'],
                ['Desktop', 'Windoes Explorer'],
                ['CPU', tiers[g.computer.cpu] ?? tiers[0]],
                ['Memory', ram[g.computer.ram] ?? ram[0]],
                ['Health', `${100 - g.computer.malware}% clean, ${g.computer.junk} MB junk`],
                ['Career', j ? `${j.title} (stage ${j.stage})` : 'Looking for work'],
                ['Net worth', money(netWorth(g))],
              ].map(([k, v]) => <div key={k}><span className="font-bold text-[#4aa8ff]">{k}</span>: {v}</div>)}
              <div className="mt-1 flex">{['#000', '#ff5c57', '#5af78e', '#f3f99d', '#57c7ff', '#ff6ac1', '#9aedfe', '#f1f1f0'].map((c) => <span key={c} className="inline-block h-3 w-5" style={{ background: c }} />)}</div>
            </div>
          </div>,
        );
        break;
      }
      case 'history':
        print(<div>{hist.map((h, i) => <div key={i}><span className="text-[#9aa3b5]">{String(i + 1).padStart(4)}</span>  {h}</div>)}</div>);
        break;
      case 'jobs': {
        const list = openListings(g).map((l) => ({ l, t: titleOf(l.titleId), m: skillMatch(g, titleOf(l.titleId)) })).filter((x) => x.t.stage <= currentStage(g) + 1).sort((a, b) => b.m - a.m || b.l.pay - a.l.pay).slice(0, 10);
        setLastJobs(list.map((x) => x.l.id));
        if (!list.length) return print('No open listings match you right now.');
        print(<div>{list.map((x, i) => <div key={x.l.id}><span className="text-[#f3f99d]">[{i + 1}]</span> {x.t.title.padEnd(28)} <span className="text-[#57c7ff]">{company(g, x.l.companyId).name.padEnd(26)}</span> ${x.l.pay}/day  <span className={x.m >= 0.9 ? 'text-[#5af78e]' : x.m >= 0.6 ? 'text-[#f3f99d]' : 'text-[#ff5c57]'}>{Math.round(x.m * 100)}% match</span></div>)}</div>, <span className="text-[#9aa3b5]">apply &lt;n&gt; to send your first resume · full details on rungs.jobs</span>);
        break;
      }
      case 'apply': {
        const n = parseInt(a, 10);
        const id = lastJobs[n - 1];
        if (!id) return print('apply: run `jobs` first, then `apply <number>`');
        const res = g.resumes[0];
        if (!res) return print('apply: you have no resume. Open Resume Builder first.');
        const r = act((s) => apply(s, id, { resumeId: res.id }));
        print(<span className={r.ok ? 'text-[#5af78e]' : 'text-[#ff5c57]'}>{r.message}</span>);
        break;
      }
      case 'bank':
      case 'balance': {
        if (args[0] === 'transfer') {
          const [, f, t, amt] = args;
          const from = g.accounts[Number(f) - 1];
          const to = g.accounts[Number(t) - 1];
          if (!from || !to) return print('usage: bank transfer <from#> <to#> <amount>   (see numbers with `bank`)');
          const r = act((s) => transfer(s, from.id, to.id, Number(amt)));
          return print(<span className={r.ok ? 'text-[#5af78e]' : 'text-[#ff5c57]'}>{r.message}</span>);
        }
        print(<div>{g.accounts.map((x, i) => <div key={x.id}>[{i + 1}] {BANKS[x.bank].name.padEnd(28)} {x.type.padEnd(9)} <span className={x.balance < 0 ? 'text-[#ff5c57]' : 'text-[#5af78e]'}>{money(x.balance, true)}</span></div>)}<div className="mt-1">Total: {money(cashTotal(g), true)} · Credit score {g.creditScore}{g.loans.length ? ` · Debt ${money(g.loans.reduce((t, l) => t + l.balance, 0))}` : ''}</div></div>);
        break;
      }
      case 'skills':
        print(<div className="grid grid-cols-2 gap-x-6">{Object.entries(g.skills).sort((x, y) => y[1].level - x[1].level).map(([k, v]) => <div key={k}>{SKILLS[k as keyof typeof SKILLS].name.padEnd(22)} <span className="text-[#f3f99d]">{String(v.level).padStart(3)}</span></div>)}</div>);
        break;
      case 'status':
      case 'energy': {
        const st = currentStage(g);
        print(<div>Day {g.time.day}, {fmtTime(g.time.minute)} · Energy <span className="text-[#5af78e]">{g.energy}</span>/100 · Health {Math.round(g.character.health)} · Stage {st} ({STAGES[st - 1].name}) · Net worth {money(netWorth(g))}</div>);
        break;
      }
      case 'sleep':
        if (args[0] !== '--now') {
          const p = planSleep(g);
          print(<span className="text-[#9aa3b5]">Bed now: {p.hours}h until the {fmtTime(p.alarm)} alarm, morning energy {p.energy}, sleep debt {p.debt}h.{p.warnings.length ? ' ' + p.warnings.join(' ') : ''} Type <span className="text-[#5af78e]">sleep --now</span> to go to bed.</span>);
          break;
        }
        act((s) => sleep(s));
        print(<span className="text-[#9aa3b5]">zzz… good morning. It is now {fmtDate(useGame.getState().game!.time.day)}, energy {useGame.getState().game!.energy}.</span>);
        break;
      case 'mail':
        print(`${unreadCount(g)} unread message(s) in your inbox. Opening Mail...`);
        open('mail');
        break;
      case 'news':
        print(<div>{g.news.slice(-6).reverse().map((n) => <div key={n.id}><span className="text-[#9aa3b5]">{fmtDate(n.day)}</span> {n.headline}</div>)}</div>);
        break;
      case 'stocks': {
        const list = a ? g.assets.filter((x) => x.symbol === a.toUpperCase()) : g.assets.filter((x) => x.kind !== 'coin').slice(0, 12);
        if (!list.length) return print(`stocks: unknown symbol ${a}`);
        print(<div>{list.map((x) => { const prev = x.history[x.history.length - 2] ?? x.price; const ch = (x.price / prev - 1) * 100; return <div key={x.symbol}><span className="text-[#57c7ff]">{x.symbol.padEnd(6)}</span> {x.name.slice(0, 34).padEnd(36)} {x.price.toFixed(2).padStart(9)} <span className={ch >= 0 ? 'text-[#5af78e]' : 'text-[#ff5c57]'}>{ch >= 0 ? '+' : ''}{ch.toFixed(2)}%</span></div>; })}</div>);
        break;
      }
      case 'buy': {
        const r = act((s) => buyAsset(s, (args[0] ?? '').toUpperCase(), Number((args[1] ?? '').replace('$', ''))));
        print(<span className={r.ok ? 'text-[#5af78e]' : 'text-[#ff5c57]'}>{r.message}</span>);
        break;
      }
      case 'sell': {
        const r = act((s) => sellAsset(s, (args[0] ?? '').toUpperCase(), 1));
        print(<span className={r.ok ? 'text-[#5af78e]' : 'text-[#ff5c57]'}>{r.message}</span>);
        break;
      }
      case 'open': {
        if (!a) return print('usage: open <app|website>');
        const app = Object.values(appRegistry).find((x) => x.id === a.toLowerCase() || x.name.toLowerCase() === a.toLowerCase());
        if (app && !app.hidden) open(app.id);
        else if (a.includes('.')) open('browser', a);
        else return print(`open: no app called '${a}'`);
        break;
      }
      case 'apt':
      case 'install': {
        const name = cmd === 'apt' ? args.slice(1).join(' ') : a;
        if (cmd === 'apt' && args[0] !== 'install') return print('usage: apt install <app>');
        const sw = SOFTWARE.find((x) => x.id === name.toLowerCase() || x.name.toLowerCase().includes(name.toLowerCase()));
        if (!sw) return print(`E: Unable to locate package ${name}. Available: ${SOFTWARE.map((x) => x.id).join(', ')}`);
        const r = act((s) => installSoftware(s, sw.id));
        print(<span className={r.ok ? 'text-[#5af78e]' : 'text-[#ff5c57]'}>{r.message}</span>);
        break;
      }
      case 'top':
      case 'ps':
        print(<div><div className="text-[#9aa3b5]">  PID  CPU%  MEM(MB)  COMMAND</div>{PROCS(g).map((p) => <div key={p.pid} className={p.pid >= 6660 ? 'text-[#ff5c57]' : ''}>{String(p.pid).padStart(5)}  {String(p.cpu).padStart(4)}  {String(p.mem).padStart(7)}  {p.name}</div>)}</div>);
        break;
      case 'kill': {
        const pid = Number(args[args.length - 1]);
        if (pid === 6660 || pid === 6661) {
          act((s) => { s.computer.malware = Math.max(0, s.computer.malware - (pid === 6660 ? 45 : 25)); if (s.computer.malware === 0) s.flags.cleanedMalware = true; });
          print(<span className="text-[#5af78e]">Killed {pid}. It may come back unless you clean the computer fully.</span>);
        } else if (PROCS(g).some((p) => p.pid === pid)) print(`kill: (${pid}) - Operation not permitted`);
        else print(`kill: (${pid}) - No such process`);
        break;
      }
      case 'clean':
      case 'scan': {
        const r = act((s) => cleanComputer(s, cmd === 'scan' && s.computer.installed.includes('cleaner')));
        if (useGame.getState().game!.computer.malware === 0) act((s) => { s.flags.cleanedMalware = true; }, { quiet: true });
        print(<span className="text-[#5af78e]">{r.message}</span>);
        break;
      }
      case 'calc':
        try { print(String(evalExpr(a))); } catch { print('calc: syntax error'); }
        break;
      case 'fortune': {
        const f = ['A certificate gets you past the filter. A good interview gets you the job.', 'Never send money to a stranger by direct transfer.', 'The terms of service are boring. That is where they hide things.', 'Compound interest is patient. Be patient too.', 'There is an old forum back room. The password is the first thing a terminal says.', 'Sleep is a stat.', 'Diversify, or prepare to explain to your landlord.'];
        print(f[Math.floor(Math.random() * f.length)]);
        break;
      }
      case 'cowsay': {
        const msg = a || 'moo';
        print(<pre>{` ${'_'.repeat(msg.length + 2)}\n< ${msg} >\n ${'-'.repeat(msg.length + 2)}\n        \\   ^__^\n         \\  (oo)\\_______\n            (__)\\       )\\/\\\n                ||----w |\n                ||     ||`}</pre>);
        break;
      }
      case 'man':
        print(HELP.find(([c]) => c.startsWith(a))?.join(' — ') ?? `No manual entry for ${a}`);
        break;
      case 'sudo':
        act((s) => { s.flags.triedSudo = true; });
        print(<span className="text-[#ff5c57]">{user} is not in the sudoers file. This incident will be reported.</span>);
        break;
      case 'ssh':
        if (a.includes('backroom')) {
          print(`Connecting to ${a}...`);
          setSshStage('password');
        } else print(`ssh: Could not resolve hostname ${a || '(none)'}`);
        break;
      case 'rot13':
        print(a.replace(/[a-z]/gi, (c) => String.fromCharCode(((c.toLowerCase().charCodeAt(0) - 97 + 13) % 26) + (c === c.toLowerCase() ? 97 : 65))));
        break;
      case 'weather':
        print(['☀  21°C, clear over the harbour', '🌧  14°C, light rain in Docklands', '⛅  17°C, breezy', '🌫  12°C, fog on the river'][g.time.day % 4]);
        break;
      case 'exit':
        close(win.id);
        break;
      default:
        print(`${cmd}: command not found. Type help.`);
    }
  };

  const complete = () => {
    const g = useGame.getState().game!;
    const parts = input.split(' ');
    if (parts.length === 1) {
      const m = COMMANDS.filter((c) => c.startsWith(parts[0]));
      if (m.length === 1) setInput(m[0] + ' ');
      else if (m.length) print(m.join('  '));
      return;
    }
    const last = parts[parts.length - 1];
    let pool: string[] = [];
    if (['open'].includes(parts[0])) pool = Object.values(appRegistry).filter((x) => !x.hidden).map((x) => x.id);
    else if (['install'].includes(parts[0])) pool = SOFTWARE.map((x) => x.id);
    else if (parts[0] === 'restore') pool = childrenOf(g, 'trash').map((f) => f.name);
    else pool = childrenOf(g, cwd).map((f) => f.name + (f.kind === 'folder' ? '/' : ''));
    const m = pool.filter((p) => p.toLowerCase().startsWith(last.toLowerCase()));
    if (m.length === 1) setInput([...parts.slice(0, -1), m[0]].join(' '));
    else if (m.length) print(m.join('  '));
  };

  return (
    <div className="h-full cursor-text overflow-y-auto bg-[#16171d] p-3 font-mono text-[13px] leading-[1.5] text-[#e6e6e6]" onClick={() => inRef.current?.focus()}>
      {lines.map((l) => <div key={l.id} className="selectable whitespace-pre-wrap break-words">{l.node}</div>)}
      <div className="flex">
        <span className="shrink-0 whitespace-pre">{sshStage ? 'password: ' : prompt}</span>
        <input
          ref={inRef}
          autoFocus
          value={input}
          type={sshStage ? 'password' : 'text'}
          spellCheck={false}
          autoComplete="off"
          onChange={(e) => { setInput(e.target.value); sfx('type'); }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { run(input); setInput(''); setHi(-1); }
            else if (e.key === 'Tab') { e.preventDefault(); complete(); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); const n = hi < 0 ? hist.length - 1 : Math.max(0, hi - 1); if (hist[n]) { setHi(n); setInput(hist[n]); } }
            else if (e.key === 'ArrowDown') { e.preventDefault(); if (hi < 0) return; const n = hi + 1; if (n >= hist.length) { setHi(-1); setInput(''); } else { setHi(n); setInput(hist[n]); } }
            else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); setLines([]); }
            else if (e.key === 'c' && e.ctrlKey) { e.preventDefault(); print(<span>{prompt}{input}^C</span>); setInput(''); setSshStage(null); }
          }}
          className="min-w-0 flex-1 bg-transparent text-[#e6e6e6] caret-[#4aa8ff] outline-none"
        />
      </div>
      <div ref={endRef} />
    </div>
  );
}
