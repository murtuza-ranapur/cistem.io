/**
 * Bundles the app's code the server runs (src/server) into one script, where the server's build picks it up as a
 * resource. Run before the server is built or tested: `bun run build:server`.
 */
import { mkdirSync } from 'node:fs';

const out = new URL('../backend/src/main/resources/app-code/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const built = await Bun.build({ entrypoints: [new URL('../src/server/index.ts', import.meta.url).pathname], target: 'browser', format: 'iife', minify: false, outdir: out, naming: 'cistem.js' });
if (!built.success) { for (const log of built.logs) console.error(log); process.exit(1); }
console.log(`backend/src/main/resources/app-code/cistem.js  ${(built.outputs[0].size / 1024).toFixed(0)} KB`);
