// Turns dist-single/ (built with SINGLE=1) into one self-contained index.html: script, stylesheet,
// fonts and icon inlined, so it opens straight from disk or from a host that serves a single file.
//   npm run build:single   ->  dist-single/index.html
const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '..', 'dist-single');
const file = path.join(dir, 'index.html');
let html = fs.readFileSync(file, 'utf8');
const used = [];

html = html.replace(/<script type="module" crossorigin src="\.\/([^"]+)"><\/script>/g, (_, src) => {
  used.push(src);
  const js = fs.readFileSync(path.join(dir, src), 'utf8').replace(/<\/script/gi, '<\\/script');
  return `<script type="module">${js}</script>`;
});
html = html.replace(/<link rel="stylesheet" crossorigin href="\.\/([^"]+)">/g, (_, href) => {
  used.push(href);
  const css = fs
    .readFileSync(path.join(dir, href), 'utf8')
    // drop the .woff fallback next to each inlined .woff2 (see vite.config.ts): it would double the file size
    .replace(/,\s*url\([^)]*?\.woff\)\s*format\(["']woff["']\)/g, '')
    .replace(/<\/style/gi, '<\\/style');
  const left = css.match(/url\((?!data:|#)[^)]*\)/g);
  if (left) {
    console.error('Stylesheet still points at files:', left.slice(0, 5));
    process.exit(1);
  }
  return `<style>${css}</style>`;
});
html = html.replace(/<link rel="icon" type="image\/svg\+xml" href="\.\/favicon\.svg" \/>/, () => {
  const svg = fs.readFileSync(path.join(dir, 'favicon.svg'));
  return `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${svg.toString('base64')}" />`;
});
html = html.replace(
  '<title>Ladderbound</title>',
  () =>
    '<title>Ladderbound</title>\n    <meta name="claude:search" content="Ladderbound is a long-term career and money simulator played inside a fictional desktop operating system called Windoes 12. You start with little money, work shifts, apply for jobs, take courses, rent, invest and climb seven career stages, using in-game apps such as Mail, a web browser with fictional sites, a bank and a terminal. It resembles a life sim or idle tycoon game with a realistic desktop look." />',
);

if (/src="\.\/assets|href="\.\/assets/.test(html)) {
  console.error('Some assets were not inlined:', html.match(/(src|href)="\.\/assets[^"]+"/g));
  process.exit(1);
}
fs.writeFileSync(file, html);
for (const f of used) fs.rmSync(path.join(dir, f));
fs.rmSync(path.join(dir, 'assets'), { recursive: true, force: true });
fs.rmSync(path.join(dir, 'favicon.svg'), { force: true });
console.log(`dist-single/index.html: ${(html.length / 1024 / 1024).toFixed(2)} MB, self-contained.`);
