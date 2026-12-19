/**
 * The core on its own, without a browser: how long the model takes to work things out as a canvas grows.
 * Each step is run at 100, 1,000 and 5,000 shapes; "grows" says how its cost rises with size (1 = in step
 * with the shapes, 2 = with their square). Anything growing well above 1 is an algorithm to look at.
 *
 *   bun run bench:core            compare with the baseline
 *   bun run bench:core --save     make this run the baseline
 */
import { drawnBoxes } from '../src/core/box';
import { change, openEditor } from '../src/core/editor';
import { move } from '../src/core/edits';
import { load, save } from '../src/core/file';
import { route } from '../src/core/routing';
import { brokenRules } from '../src/core/rules';
import { drawnStyle } from '../src/core/style';
import { catalogueFor } from '../src/kinds';
const catalogue = catalogueFor({ kind: 'freeform' });
import { canvasOf } from './fixtures';
import { growth, median, report, type Row } from './report';

const SIZES = [100, 1000, 5000];
const measurer = () => ({ width: 60, height: 18 });

/** Runs `fn` until about 300ms have passed (at least 3 times) and gives the median time of one run. */
function time(fn: () => void): number {
  fn();                                                     // warm up
  const runs: number[] = [], until = performance.now() + 300;
  while (runs.length < 3 || (performance.now() < until && runs.length < 200)) { const t = performance.now(); fn(); runs.push(performance.now() - t); }
  return median(runs);
}

const steps: [string, (c: ReturnType<typeof canvasOf>) => () => void][] = [
  ['work out where everything is drawn (drawnBoxes)', c => () => drawnBoxes(c, catalogue, measurer)],
  ['check every rule (brokenRules)', c => () => brokenRules(c, { ...catalogue })],   // a new catalogue each time: no remembered answer
  ['move one shape (edit + rules)', c => { const e = openEditor(c), id = c.shapes.find(s => !s.parent && s.definition !== 'frame' && s.definition !== 'arrow')!.id; return () => change(e, move(id, 8, 8), catalogue); }],
  ['move a frame with what is inside', c => { const e = openEditor(c), id = c.shapes.find(s => s.definition === 'frame')?.id ?? c.shapes[0].id; return () => change(e, move(id, 8, 8), catalogue); }],
  ['work out every shape\'s style (drawnStyle)', c => () => { for (const s of c.shapes) drawnStyle(s, c, catalogue.definitions[s.definition], catalogue.styles!); }],
  ['find one line\'s way past its neighbours (route)', c => {
    const boxes = c.shapes.filter(s => s.definition !== 'arrow' && s.definition !== 'frame'), all = boxes.map(s => ({ ...s.location, ...s.size }));
    const a = all[Math.floor(all.length / 2)], b = all[Math.floor(all.length / 2) + 3];   // three along the same row: two shapes sit between
    return () => route({ at: { x: a.x + a.width, y: a.y + 30 }, side: 'right' }, { at: { x: b.x, y: b.y + 30 }, side: 'left' }, all);
  }],
  ['save', c => () => save(c, catalogue)],
  ['open a saved file (load, check, upgrade)', c => { const text = JSON.stringify(save(c, catalogue)); return () => load(text, catalogue); }],
];

const rows: Row[] = [];
for (const [name, make] of steps) {
  const at: Row[] = SIZES.map(n => { const c = canvasOf(n); return { name: `${name} · ${n}`, n, ms: time(make(c)) }; });
  at.forEach((r, i) => { if (i) r.note = `grows ${growth(at[i - 1], r).toFixed(2)}${growth(at[i - 1], r) > 1.4 ? '  ⚠ faster than the shapes' : ''}`; });
  rows.push(...at);
}
report('core', rows);
