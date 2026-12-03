/**
 * Writing results: a table on the screen, a JSON file in bench/results, and the change against the last
 * run saved as the baseline (bench/baseline-<suite>.json). `--save` makes this run the new baseline.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

export interface Row { name: string; ms: number; n?: number; note?: string }

export function median(xs: number[]): number { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; }

/** How a cost grows with size: 1 is linear; well above 1 is worth a look (a quadratic algorithm is 2). */
export function growth(a: Row, b: Row): number { return Math.log(b.ms / a.ms) / Math.log((b.n ?? 1) / (a.n ?? 1)); }

export function report(suite: string, rows: Row[], extra: Record<string, unknown> = {}) {
  const dir = new URL('.', import.meta.url).pathname, base = `${dir}baseline-${suite}.json`;
  const before: Record<string, number> = existsSync(base) ? JSON.parse(readFileSync(base, 'utf8')).byName : {};
  const fmt = (ms: number) => ms >= 100 ? ms.toFixed(0) : ms >= 1 ? ms.toFixed(1) : ms.toFixed(3);
  console.log(`\n${suite}`);
  console.log('  ' + 'what'.padEnd(52) + 'ms'.padStart(10) + '   vs baseline');
  for (const r of rows) {
    const was = before[r.name], delta = was ? ((r.ms - was) / was) * 100 : undefined;
    const flag = delta === undefined ? '' : `${delta >= 0 ? '+' : ''}${delta.toFixed(0)}%${delta > 25 ? '  ⚠ slower' : ''}`;
    console.log('  ' + r.name.padEnd(52) + fmt(r.ms).padStart(10) + '   ' + flag + (r.note ? `  ${r.note}` : ''));
  }
  const sha = (() => { try { return execSync('git rev-parse --short HEAD').toString().trim(); } catch { return 'unknown'; } })();
  const result = { suite, sha, at: new Date().toISOString(), byName: Object.fromEntries(rows.map(r => [r.name, +r.ms.toFixed(3)])), rows, ...extra };
  mkdirSync(`${dir}results`, { recursive: true });
  writeFileSync(`${dir}results/${suite}-${result.at.slice(0, 16).replace(/[:T]/g, '-')}-${sha}.json`, JSON.stringify(result, null, 2));
  if (process.argv.includes('--save')) { writeFileSync(base, JSON.stringify(result, null, 2)); console.log(`  saved as the ${suite} baseline`); }
}
