// Short skills tests that some applications include. Answers are plain multiple choice.
import type { CareerPath } from '../types';
import type { Rng } from '../rng';

export interface TestQuestion {
  q: string;
  options: string[];
  correct: number;
}

type Gen = (r: Rng) => TestQuestion;

const shuffleQ = (r: Rng, q: string, right: string, wrong: string[]): TestQuestion => {
  const options = r.shuffle([right, ...wrong]);
  return { q, options, correct: options.indexOf(right) };
};

const num = (r: Rng, right: number, spread: number, fmt = (n: number) => String(n)) => {
  const wrong = new Set<number>();
  while (wrong.size < 3) {
    const w = right + r.int(-spread, spread);
    if (w !== right && w >= 0) wrong.add(w);
  }
  return { right: fmt(right), wrong: [...wrong].map(fmt) };
};

const GENS: Record<CareerPath, Gen[]> = {
  service: [
    (r) => { const a = r.int(3, 9), p = r.pick([2.5, 3, 4.5]); const n = num(r, Math.round(a * p * 100) / 100 * 100, 300, (x) => `$${(x / 100).toFixed(2)}`); return shuffleQ(r, `A customer buys ${a} items at $${p.toFixed(2)} each. What is the total?`, n.right, n.wrong); },
    (r) => { const total = r.int(6, 18) + 0.5, paid = 20; const n = num(r, Math.round((paid - total) * 100), 200, (x) => `$${(x / 100).toFixed(2)}`); return shuffleQ(r, `The bill is $${total.toFixed(2)} and the customer pays with $${paid}. How much change?`, n.right, n.wrong); },
    (r) => shuffleQ(r, 'A customer is angry about a wrong order. First step?', 'Apologise, listen, and offer to fix it', ['Explain it was not your fault', 'Call the manager immediately', 'Ignore them until they calm down']),
    (r) => shuffleQ(r, 'Which item should go out first from the storeroom?', 'The one with the earliest expiry date', ['The one at the front', 'The newest delivery', 'Whatever is easiest to reach']),
  ],
  tech: [
    (r) => shuffleQ(r, 'A user cannot reach any website, but can ping the router. Most likely cause?', 'DNS problem', ['Broken monitor', 'Full hard drive', 'Wrong keyboard layout']),
    (r) => { const a = r.int(2, 9), b = r.int(2, 9); const n = num(r, a * b + a, 8); return shuffleQ(r, `What does this print?  x = ${a}; y = ${b}; print(x * y + x)`, n.right, n.wrong); },
    (r) => shuffleQ(r, 'What does HTTP status 404 mean?', 'The page was not found', ['The server crashed', 'You are not logged in', 'The request was successful']),
    (r) => shuffleQ(r, 'Best first step when a laptop suddenly gets slow?', 'Check running processes in the task monitor', ['Buy more memory', 'Reinstall everything', 'Turn the brightness down']),
    (r) => shuffleQ(r, 'Which password is strongest?', 'harbour-Kettle-41-Maple', ['Password123', 'qwertyuiop', 'abc12345']),
  ],
  finance: [
    (r) => { const p = r.int(200, 900) * 10, rate = r.pick([5, 8, 10, 12]); const n = num(r, p * rate / 100, 60); return shuffleQ(r, `What is ${rate}% of $${p}?`, `$${n.right}`, n.wrong.map((x) => '$' + x)); },
    (r) => shuffleQ(r, 'The bank statement shows $40 less than your ledger. What do you check first?', 'Bank fees and uncleared items', ['Retype the whole ledger', 'Change the ledger to match', 'Ignore differences under $50']),
    (r) => { const a = r.int(120, 480), b = r.int(60, 300), c = r.int(30, 150); const n = num(r, a - b - c, 40); return shuffleQ(r, `Opening balance $${a}, payments out $${b} and $${c}. Closing balance?`, `$${n.right}`, n.wrong.map((x) => '$' + x)); },
    (r) => shuffleQ(r, 'A debit to an expense account…', 'increases the expense', ['decreases the expense', 'has no effect', 'closes the account']),
  ],
  health: [
    (r) => shuffleQ(r, 'Three patients arrive. Who is seen first?', 'Chest pain and shortness of breath', ['Sprained ankle', 'Mild headache', 'Prescription refill']),
    (r) => shuffleQ(r, 'When should you wash your hands?', 'Before and after every patient contact', ['Only when visibly dirty', 'At the start of a shift', 'After lunch']),
    (r) => { const dose = r.pick([5, 10, 15]), kg = r.int(40, 90); const n = num(r, dose * kg, 80); return shuffleQ(r, `Dose is ${dose} mg per kg. The patient weighs ${kg} kg. Total dose (mg)?`, n.right, n.wrong); },
    (r) => shuffleQ(r, 'Normal resting heart rate for an adult?', '60–100 beats per minute', ['20–40 beats per minute', '120–160 beats per minute', '200 beats per minute']),
  ],
  creative: [
    (r) => shuffleQ(r, 'Which colour pair has the strongest contrast for body text?', 'Dark grey on white', ['Yellow on white', 'Light blue on grey', 'Red on green']),
    (r) => shuffleQ(r, 'Fix the headline: "Their going to love it"', "They're going to love it", ['There going to love it', 'Theyr going to love it', 'Their going too love it']),
    (r) => shuffleQ(r, 'A client says the logo "needs more pop". Best response?', 'Ask what they want people to feel, then show two options', ['Make it bright red', 'Add more fonts', 'Tell them it is already perfect']),
    (r) => shuffleQ(r, 'What is the main job of white space in a layout?', 'Guide the eye and group related things', ['Save ink', 'Fill time', 'Make the page longer']),
  ],
  engineering: [
    (r) => { const v = r.pick([12, 24, 230]), i = r.int(2, 9); const n = num(r, v * i, Math.max(10, v)); return shuffleQ(r, `Power = voltage × current. ${v} V at ${i} A is how many watts?`, n.right, n.wrong); },
    (r) => shuffleQ(r, 'Before working on a circuit you must…', 'Isolate it and confirm it is dead', ['Wear gloves and carry on', 'Work quickly', 'Ask someone to watch the switch']),
    (r) => { const l = r.int(3, 12), w = r.int(2, 9); const n = num(r, l * w, 12); return shuffleQ(r, `A roof section is ${l} m by ${w} m. Area in m²?`, n.right, n.wrong); },
    (r) => shuffleQ(r, 'A bearing is running hot. Most likely cause?', 'Lack of lubrication', ['Too much paint', 'Low room humidity', 'The wrong colour bolt']),
  ],
};

const GENERAL: Gen[] = [
  (r) => shuffleQ(r, 'Two team members disagree about priorities. As their lead you first…', 'Hear both sides, then decide against the team goal', ['Pick the louder one', 'Let them fight it out', 'Escalate to your own boss']),
  (r) => shuffleQ(r, 'A project is slipping. The most useful update to your manager is…', 'What is late, why, and your plan to recover', ['Nothing until it is fixed', 'A long list of excuses', 'That everything is fine']),
  (r) => shuffleQ(r, 'In a negotiation, your BATNA is…', 'Your best alternative if no deal is reached', ['Your opening offer', 'The other side’s budget', 'A legal contract term']),
  (r) => shuffleQ(r, 'The strongest way to open a salary negotiation is…', 'Anchor with a researched number and your evidence', ['Ask what they think is fair', 'Accept and ask later', 'Threaten to leave']),
  (r) => shuffleQ(r, 'Good meeting notes contain…', 'Decisions, owners and deadlines', ['Everything everyone said', 'Only the agenda', 'Your personal opinions']),
  (r) => shuffleQ(r, 'You must give critical feedback. Best approach?', 'Specific, private, about the work, with a next step', ['Public, so others learn', 'Vague, to be kind', 'In writing only, no talk']),
  (r) => { const a = r.int(4, 9) * 10, b = r.int(2, 6); const n = num(r, a * b, 40); return shuffleQ(r, `A team of ${b} each handles ${a} cases a week. Weekly capacity?`, n.right, n.wrong); },
  (r) => shuffleQ(r, 'Which goal is written best?', 'Cut average reply time to under 4 hours by June', ['Be faster', 'Improve customer happiness', 'Work harder on replies']),
  (r) => shuffleQ(r, 'A new hire keeps making the same mistake. First you…', 'Check they were trained and have a checklist', ['Give a formal warning', 'Do the task yourself', 'Move them to another team']),
  (r) => { const cost = r.int(20, 80) * 10, gain = r.int(2, 5); const n = num(r, cost * gain - cost, 120); return shuffleQ(r, `A $${cost} tool saves work worth $${cost * gain}. Net benefit?`, `$${n.right}`, n.wrong.map((x) => '$' + x)); },
];

/** Exam paper for a course: path questions mixed with general workplace questions, no repeats. */
export function examTest(path: CareerPath | 'general', r: Rng, n = 8): TestQuestion[] {
  const pool = path === 'general' ? GENERAL : [...GENS[path], ...GENS[path], ...r.sample(GENERAL, 4)];
  const out: TestQuestion[] = [];
  const seen = new Set<string>();
  for (let tries = 0; out.length < n && tries < 80; tries++) {
    const q = r.pick(pool)(r);
    if (seen.has(q.q)) continue;
    seen.add(q.q);
    out.push(q);
  }
  return out;
}

export function skillsTest(path: CareerPath, r: Rng, n = 4): TestQuestion[] {
  const gens = r.sample(GENS[path], Math.min(n, GENS[path].length));
  return gens.map((g) => g(r));
}
