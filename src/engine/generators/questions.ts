import type { CareerPath } from '../types';
import type { Rng } from '../rng';

export interface ScreenQuestion {
  id: string;
  q: string;
  answers: [string, string, string]; // index 2 is the weak answer
}

export const SCREEN_QUESTIONS: ScreenQuestion[] = [
  { id: 'avail', q: 'When could you start?', answers: ['Immediately', 'Within two weeks', "Not sure, depends on my mood"] },
  { id: 'shifts', q: 'Are you available for weekend shifts?', answers: ['Yes, any weekend', 'Some weekends', 'Never, weekends are mine'] },
  { id: 'why', q: 'Why do you want to work with us?', answers: ['I like what you build and want to grow here', 'The role matches my skills', 'I need any job right now'] },
  { id: 'team', q: 'How do you prefer to work?', answers: ['Comfortable both alone and in a team', 'Mostly in a team', 'Alone. People slow me down'] },
  { id: 'learn', q: 'Tell us about something you learned recently.', answers: ['I took a course and applied it the same week', 'I read up on our industry', "I don't really learn outside work"] },
  { id: 'pressure', q: 'How do you handle a busy day?', answers: ['Prioritise, communicate, keep calm', 'I work faster', 'I usually panic a bit'] },
  { id: 'relocate', q: 'Would you commute to our main site?', answers: ['Yes, it is easy for me', 'Yes, with a flexible start time', 'Only if you pay for a taxi'] },
  { id: 'salary', q: 'Is the posted pay acceptable?', answers: ['Yes, it matches my expectations', 'Yes, with room to grow', 'No, I expect double'] },
  { id: 'cert', q: 'Do you hold the certificates listed?', answers: ['Yes, I can share copies', 'Working toward them', 'What certificates?'] },
  { id: 'remote', q: 'Can you work on site at least three days a week?', answers: ['Yes', 'Yes, with notice', 'No, only from bed'] },
];

export function questionsFor(path: CareerPath, stage: number, r: Rng): string[] {
  const n = stage <= 1 ? 2 : stage <= 3 ? 3 : 4;
  return r.sample(SCREEN_QUESTIONS, n).map((q) => q.id);
}

export const SCREEN_BY_ID = Object.fromEntries(SCREEN_QUESTIONS.map((q) => [q.id, q]));

export interface InterviewQuestion {
  q: string;
  options: { text: string; score: number }[];
}

const GENERAL: InterviewQuestion[] = [
  { q: 'Tell me a little about yourself.', options: [
    { text: 'Short story of what I do, what I am good at, and why this role.', score: 1 },
    { text: 'A full timeline of my life since school.', score: 0.4 },
    { text: "Well... what do you want to know?", score: 0.1 },
  ] },
  { q: 'What is your biggest weakness?', options: [
    { text: 'I over-prepare, so I now time-box my work and ask earlier.', score: 1 },
    { text: "I'm a perfectionist.", score: 0.45 },
    { text: "I don't have any weaknesses.", score: 0.05 },
  ] },
  { q: 'Describe a time you disagreed with someone at work.', options: [
    { text: 'I asked questions, shared data, and we agreed on a test.', score: 1 },
    { text: 'I let them have their way to avoid drama.', score: 0.4 },
    { text: 'I went over their head to their manager.', score: 0.15 },
  ] },
  { q: 'Where do you see yourself in three years?', options: [
    { text: 'Owning bigger problems here and mentoring others.', score: 1 },
    { text: 'Hopefully promoted.', score: 0.55 },
    { text: 'Running my own company, probably competing with you.', score: 0.2 },
  ] },
  { q: 'Why should we hire you over other candidates?', options: [
    { text: 'I match the core skills, learn fast, and I have results to show.', score: 1 },
    { text: 'I really need this job.', score: 0.2 },
    { text: 'I am available right away.', score: 0.5 },
  ] },
  { q: 'Do you have any questions for us?', options: [
    { text: 'What does success look like in the first 90 days?', score: 1 },
    { text: 'How much holiday do I get?', score: 0.45 },
    { text: 'No, I think that is everything.', score: 0.25 },
  ] },
];

const BY_PATH: Record<CareerPath, InterviewQuestion[]> = {
  tech: [
    { q: 'A production service is slow. What do you check first?', options: [
      { text: 'Recent deploys, metrics and logs, then reproduce the slow path.', score: 1 },
      { text: 'Restart the server and see if it helps.', score: 0.4 },
      { text: 'Rewrite it in a faster language.', score: 0.1 },
    ] },
    { q: 'How do you make sure your code works?', options: [
      { text: 'Automated tests, code review, and small releases.', score: 1 },
      { text: 'I click around until it looks fine.', score: 0.3 },
      { text: 'Users will report bugs if there are any.', score: 0.05 },
    ] },
    { q: 'A user says "the internet is broken". Next step?', options: [
      { text: 'Ask what they see, check their connection, then the network.', score: 1 },
      { text: 'Tell them to turn it off and on.', score: 0.5 },
      { text: 'Close the ticket, it works for me.', score: 0.05 },
    ] },
  ],
  finance: [
    { q: 'The ledger is off by $1,240. How do you find it?', options: [
      { text: 'Reconcile account by account, check transposed digits and duplicates.', score: 1 },
      { text: 'Add an adjustment entry so it balances.', score: 0.1 },
      { text: 'Ask a colleague to look at it.', score: 0.4 },
    ] },
    { q: 'How would you explain a budget variance to a manager?', options: [
      { text: 'The number, the cause, and what we can do about it.', score: 1 },
      { text: 'Send them the full spreadsheet.', score: 0.35 },
      { text: 'Avoid the topic until next quarter.', score: 0.05 },
    ] },
    { q: 'What matters most when valuing a company?', options: [
      { text: 'Future cash flows, risk, and comparable businesses.', score: 1 },
      { text: 'How popular its brand is online.', score: 0.25 },
      { text: 'Its share price yesterday.', score: 0.35 },
    ] },
  ],
  health: [
    { q: 'Two patients arrive at once: chest pain and a sprained ankle. Who first?', options: [
      { text: 'Chest pain: assess and escalate, then the ankle.', score: 1 },
      { text: 'Whoever arrived first.', score: 0.25 },
      { text: 'The ankle, it is quicker.', score: 0.05 },
    ] },
    { q: 'A patient is anxious about a procedure. What do you do?', options: [
      { text: 'Listen, explain plainly, and check they understood.', score: 1 },
      { text: 'Tell them it is routine and move on.', score: 0.35 },
      { text: 'Ask the doctor to deal with it.', score: 0.3 },
    ] },
    { q: 'You notice a medication dose looks wrong.', options: [
      { text: 'Stop, double-check the chart, and confirm with the prescriber.', score: 1 },
      { text: 'Give it, the doctor knows best.', score: 0.05 },
      { text: 'Halve it to be safe.', score: 0.1 },
    ] },
  ],
  creative: [
    { q: 'A client hates your first concept. What now?', options: [
      { text: 'Ask what is not working and why, then iterate with options.', score: 1 },
      { text: 'Defend it until they come around.', score: 0.25 },
      { text: 'Start over from scratch without asking.', score: 0.35 },
    ] },
    { q: 'How do you handle a tight deadline?', options: [
      { text: 'Agree the must-haves, cut scope, show progress early.', score: 1 },
      { text: 'Pull an all-nighter.', score: 0.4 },
      { text: 'Ask for an extension on the day.', score: 0.15 },
    ] },
    { q: 'What makes a headline work?', options: [
      { text: 'Clear benefit, specific, and written for the reader.', score: 1 },
      { text: 'As many keywords as possible.', score: 0.3 },
      { text: 'Puns. Always puns.', score: 0.25 },
    ] },
  ],
  engineering: [
    { q: 'You find a safety issue on site near a deadline.', options: [
      { text: 'Stop work in that area, report it, and fix it properly.', score: 1 },
      { text: 'Finish first, report later.', score: 0.1 },
      { text: 'Put up a sign and continue.', score: 0.3 },
    ] },
    { q: 'How do you plan a maintenance job?', options: [
      { text: 'Scope, parts, isolation steps, risk check, then schedule.', score: 1 },
      { text: 'Show up and figure it out.', score: 0.2 },
      { text: 'Order everything just in case.', score: 0.4 },
    ] },
    { q: 'Demand on the grid spikes unexpectedly. First move?', options: [
      { text: 'Bring fast reserves online and rebalance, then find the cause.', score: 1 },
      { text: 'Wait to see if it settles.', score: 0.2 },
      { text: 'Shut down the biggest consumer.', score: 0.3 },
    ] },
  ],
  service: [
    { q: 'A customer is shouting about a wrong order.', options: [
      { text: 'Stay calm, apologise, fix it quickly, offer something small.', score: 1 },
      { text: 'Explain it was not your fault.', score: 0.25 },
      { text: 'Call the manager immediately.', score: 0.45 },
    ] },
    { q: 'The queue is out the door. What do you do?', options: [
      { text: 'Acknowledge waiting customers, speed up, ask for a hand.', score: 1 },
      { text: 'Work at the same pace, quality first.', score: 0.5 },
      { text: 'Take a break before it gets worse.', score: 0.05 },
    ] },
    { q: 'How would you sell a product you do not personally use?', options: [
      { text: 'Learn who it helps and ask what the customer needs.', score: 1 },
      { text: 'Read the label out loud.', score: 0.3 },
      { text: "Say it's the best thing ever.", score: 0.25 },
    ] },
  ],
};

export function interviewQuestions(path: CareerPath, stage: number, r: Rng): InterviewQuestion[] {
  const n = stage <= 1 ? 3 : stage <= 3 ? 4 : 5;
  const pool = r.sample(BY_PATH[path], Math.min(BY_PATH[path].length, Math.ceil(n / 2) + 1)).concat(r.sample(GENERAL, n));
  return pool.slice(0, n).map((q) => ({ q: q.q, options: r.shuffle(q.options.slice()) }));
}
