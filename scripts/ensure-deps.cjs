// Runs before `npm run dev` / `npm run build`: if any dependency in
// package.json is missing from node_modules (e.g. after switching branches),
// install it automatically instead of failing with "Can't resolve".
const { existsSync } = require('fs');
const { join } = require('path');
const { execSync } = require('child_process');
const pkg = require('../package.json');
const all = { ...pkg.dependencies, ...pkg.devDependencies };
const missing = Object.keys(all).filter((n) => !existsSync(join(__dirname, '..', 'node_modules', n, 'package.json')));
if (missing.length) {
  console.log(`Installing ${missing.length} missing package(s): ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? ', ...' : ''}`);
  execSync('npm install', { stdio: 'inherit', cwd: join(__dirname, '..') });
}
