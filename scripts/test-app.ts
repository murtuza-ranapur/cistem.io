/**
 * The app scenarios, four groups at a time (APP_WORKERS), each group in its own cucumber process with its
 * own browser. Cucumber's own --parallel needs Node's worker threads, which don't work under Bun.
 * Feature files are dealt out by how many scenarios they have, so the groups take about as long.
 *
 *   bun run test:app [-- cucumber options, e.g. --name "Swapping the ends"]
 */
import { readdirSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';

const workers = Number(process.env.APP_WORKERS || Math.min(4, cpus().length));
const dir = 'features/app';
const files = readdirSync(dir).filter(f => f.endsWith('.feature')).map(f => ({ path: `${dir}/${f}`, size: (readFileSync(`${dir}/${f}`, 'utf8').match(/^\s*Scenario/gm) ?? []).length }))
  .sort((a, b) => b.size - a.size);
const groups: { paths: string[]; size: number }[] = Array.from({ length: workers }, () => ({ paths: [], size: 0 }));
for (const f of files) { const g = groups.reduce((a, b) => (b.size < a.size ? b : a)); g.paths.push(f.path); g.size += f.size; }

const extra = process.argv.slice(2);
const runs = groups.filter(g => g.paths.length).map(g => new Promise<{ code: number; out: string }>(done => {
  const child = spawn('bun', ['--bun', 'x', 'cucumber-js', '-p', 'app', ...extra, ...g.paths], { env: process.env });
  let out = '';
  child.stdout.on('data', d => { out += d; }); child.stderr.on('data', d => { out += d; });
  child.on('close', code => done({ code: code ?? 1, out }));
}));
const results = await Promise.all(runs);
let scenarios = 0, passed = 0;
for (const r of results) {
  const m = /(\d+) scenarios? \(([^)]*)\)/.exec(r.out);
  if (m) { scenarios += +m[1]; passed += +(/(\d+) passed/.exec(m[2])?.[1] ?? 0); }
  if (r.code) process.stdout.write(r.out);                 // a group that failed shows everything it printed
}
console.log(`${scenarios} scenarios (${passed} passed) in ${results.length} groups`);
process.exit(results.some(r => r.code) ? 1 : 0);
