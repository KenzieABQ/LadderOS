/** Simple checks: unbalanced brackets and leftover TODOs. */
export function lint(code: string) {
  const issues: string[] = [];
  const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
  const stack: { c: string; line: number }[] = [];
  let inStr: string | null = null;
  code.split('\n').forEach((line, li) => {
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inStr) { if (ch === inStr && line[i - 1] !== '\\') inStr = null; continue; }
      if (ch === '"' || ch === "'" || ch === '`') { inStr = ch; continue; }
      if ((ch === '/' && line[i + 1] === '/') || ch === '#') break;
      if ('([{'.includes(ch)) stack.push({ c: ch, line: li + 1 });
      else if (pairs[ch]) {
        const top = stack.pop();
        if (!top || top.c !== pairs[ch]) issues.push(`Line ${li + 1}: unexpected "${ch}"`);
      }
    }
    if (inStr && inStr !== '`') inStr = null;
    if (/\bTODO\b/.test(line)) issues.push(`Line ${li + 1}: TODO left in the code`);
  });
  for (const s of stack) issues.push(`Line ${s.line}: "${s.c}" is never closed`);
  return issues;
}
