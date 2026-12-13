import { useEffect, useRef, useState } from 'react';
import { Cpu, MemoryStick, AlertTriangle, XCircle, Sparkles } from 'lucide-react';
import { useOS } from '../../store/os';
import { useGame } from '../../store/game';
import { cleanComputer, computerSpeed } from '../../engine/shop';
import { appRegistry } from '../registry';
import { sfx } from '../../os/sound';

interface Proc { pid: number; name: string; cpu: number; mem: number; bad?: boolean; app?: string }

/** System Monitor: CPU/memory come from the computer tier, open windows and malware. */
export function MonitorApp() {
  const g = useGame((s) => s.game!);
  const act = useGame((s) => s.act);
  const wins = useOS((s) => s.wins);
  const close = useOS((s) => s.close);
  const [hist, setHist] = useState<{ cpu: number[]; mem: number[] }>({ cpu: [], mem: [] });
  const [msg, setMsg] = useState('');
  const seed = useRef(0);

  const capacity = 1 + g.computer.cpu * 0.6;
  const memCap = [4, 8, 16, 32, 64][g.computer.ram] * 1024;
  const procs: Proc[] = [
    { pid: 1, name: 'ladder-init', cpu: 0.1, mem: 12 },
    { pid: 214, name: 'ladder-shell', cpu: 2.2, mem: 380 },
    { pid: 377, name: 'mail-sync', cpu: 0.4, mem: 64 },
    { pid: 455, name: 'sound-server', cpu: 0.3, mem: 28 },
    ...wins.map((w, i) => ({ pid: 1000 + i * 7, name: appRegistry[w.app]?.name ?? w.app, cpu: w.app === 'browser' ? 6 : w.app === 'music' ? 2.5 : 1.2, mem: w.app === 'browser' ? 900 : 220, app: w.id })),
  ];
  if (g.computer.malware > 0) procs.push({ pid: 6660, name: 'cryptominer.bin', cpu: Math.round(g.computer.malware * 0.6), mem: 300, bad: true });
  if (g.computer.malware > 30) procs.push({ pid: 6661, name: 'adpopper-helper', cpu: 8, mem: 140, bad: true });
  const cpuUse = Math.min(100, procs.reduce((t, p) => t + p.cpu, 0) / capacity);
  const memUse = Math.min(100, ((procs.reduce((t, p) => t + p.mem, 0) + g.computer.junk * 0.6) / memCap) * 100);

  useEffect(() => {
    const t = setInterval(() => {
      seed.current++;
      const j = Math.sin(seed.current * 1.7) * 4 + Math.sin(seed.current * 0.6) * 3;
      setHist((h) => ({ cpu: [...h.cpu, Math.max(1, Math.min(100, cpuUse + j))].slice(-60), mem: [...h.mem, Math.max(1, Math.min(100, memUse + j * 0.2))].slice(-60) }));
    }, 1000);
    return () => clearInterval(t);
  }, [cpuUse, memUse]);

  const graph = (data: number[], color: string) => (
    <svg viewBox="0 0 240 70" className="h-[70px] w-full" preserveAspectRatio="none">
      {[0.25, 0.5, 0.75].map((y) => <line key={y} x1="0" x2="240" y1={70 * y} y2={70 * y} stroke="var(--line)" strokeWidth="0.6" />)}
      {data.length > 1 && <path d={`M0 70 ${data.map((v, i) => `L${(i / 59) * 240} ${70 - (v / 100) * 68}`).join(' ')} L${((data.length - 1) / 59) * 240} 70 Z`} fill={color} opacity="0.18" />}
      {data.length > 1 && <path d={data.map((v, i) => `${i ? 'L' : 'M'}${(i / 59) * 240} ${70 - (v / 100) * 68}`).join(' ')} fill="none" stroke={color} strokeWidth="1.5" />}
    </svg>
  );

  const endProcess = (p: Proc) => {
    if (p.bad) {
      act((s) => { s.computer.malware = Math.max(0, s.computer.malware - (p.pid === 6660 ? 45 : 25)); if (s.computer.malware === 0) s.flags.cleanedMalware = true; });
      setMsg(`Ended ${p.name}. Run a full clean so it does not come back.`);
      sfx('good');
    } else if (p.app) close(p.app);
    else { setMsg(`${p.name} is a system process and cannot be ended.`); sfx('bad'); }
  };

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto bg-base p-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="card">
          <div className="mb-1 flex items-center justify-between text-[12.5px]"><span className="flex items-center gap-1.5 font-semibold"><Cpu size={14} /> Processor</span><span className="tnum">{Math.round(cpuUse)}%</span></div>
          {graph(hist.cpu, cpuUse > 60 ? '#ef5a5a' : '#4a8bff')}
        </div>
        <div className="card">
          <div className="mb-1 flex items-center justify-between text-[12.5px]"><span className="flex items-center gap-1.5 font-semibold"><MemoryStick size={14} /> Memory</span><span className="tnum">{Math.round(memUse)}% of {memCap / 1024} GB</span></div>
          {graph(hist.mem, '#c074ff')}
        </div>
      </div>
      {g.computer.malware > 0 && (
        <div className="flex items-center gap-3 rounded-xl border border-[#ef5a5a55] bg-[#ef5a5a14] p-3 text-[12.5px]">
          <AlertTriangle size={18} className="shrink-0 text-[#ef5a5a]" />
          <div className="flex-1">Unknown programs are using your processor. Your computer runs at {Math.round(computerSpeed(g) * 100)}% speed. End them below or clean the system.</div>
          <button className="btn btn-sm" onClick={() => { const r = act((s) => { const res = cleanComputer(s, s.computer.installed.includes('cleaner')); if (s.computer.malware === 0) s.flags.cleanedMalware = true; return res; }); setMsg(r.message); sfx('good'); }}><Sparkles size={13} /> Clean</button>
        </div>
      )}
      {msg && <div className="text-[12px] text-accent">{msg}</div>}
      <div className="card flex-1 !p-0">
        <div className="grid grid-cols-[1fr_70px_90px_70px_32px] border-b border-line px-3 py-1.5 text-[11px] font-semibold text-muted"><span>Process</span><span className="text-right">PID</span><span className="text-right">CPU</span><span className="text-right">Memory</span><span /></div>
        {procs.map((p) => (
          <div key={p.pid} className={`group grid grid-cols-[1fr_70px_90px_70px_32px] items-center px-3 py-1 text-[12.5px] hover:bg-hover ${p.bad ? 'text-[#ef5a5a]' : ''}`}>
            <span className="truncate">{p.name}</span>
            <span className="text-right text-muted tnum">{p.pid}</span>
            <span className="text-right tnum">{(p.cpu / capacity).toFixed(1)}%</span>
            <span className="text-right tnum">{p.mem} MB</span>
            <button title="End process" className="justify-self-end rounded p-0.5 opacity-0 hover:bg-surface2 group-hover:opacity-100" onClick={() => endProcess(p)}><XCircle size={14} /></button>
          </div>
        ))}
      </div>
      <div className="text-[11px] text-muted">Junk files: {g.computer.junk} MB · Installed apps: {g.computer.installed.length}</div>
    </div>
  );
}
