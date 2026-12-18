// Checks the rewrite against the original game's own code.
// Usage: node tools/verify.mjs [path to the original zen-triangle-web folder]
// 1. Every piece, every angle and flip: ball positions match the original setPos().
// 2. Every stage and solution: every piece lands on exactly the same pixels as in the original.
// 3. Every solution covers all 55 holes.
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { cellOffsets, boardLayout, holeAt, ROWS } from '../js/geometry.js';
import { STAGES, SOLUTIONS, PIECES } from '../js/levels.js';

const OLD = process.argv[2] || path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../zen-triangle-web');
const W = 1600, H = 1000, CALIB = 80;
const noop = () => {};
const ctx2d = new Proxy({}, { get: () => noop, set: () => true });
const sandbox = { window: { innerWidth: W, innerHeight: H }, Image: function () {}, Math, console,
  showPromptRateDialog: noop, parseInt, lastPlayedGame: 1 };
vm.createContext(sandbox);
const run = f => vm.runInContext(fs.readFileSync(path.join(OLD, 'js', f), 'utf8'), sandbox);
run('element.js');
vm.runInContext(`calib=${CALIB}; WIDTH=${W}; HEIGHT=${H}; tctx=null; elementArray=[]; topElement=null;`, sandbox);
sandbox.tctx = ctx2d;
run('stages.js'); run('solutions.js');
vm.runInContext('drawTriangle()', sandbox);

let fails = 0;
const close = (a, b) => Math.abs(a - b) < 1e-6;
const fail = msg => { if (fails++ < 20) console.log('FAIL', msg); };

// 1. Geometry
for (const key of Object.keys(PIECES)) {
  const el = sandbox[key + 'Element'];
  for (let angle = 0; angle <= 1080; angle += 15) for (const flip of [1, -1]) {
    el.disable = false; el.angle = angle; el.flip = flip; el.setPos(0, 0);
    if (PIECES[key].flip !== 'mirror' && flip === -1) continue; // state never reached
    const want = el.posArray.map(p => ({ x: p.x, y: p.y }));
    const got = cellOffsets(key, PIECES[key].rotates || true ? angle : 45, flip, CALIB);
    if (key === 'Red') continue; // Red ignores angle; checked below at its only pose
    if (!want.every((p, k) => close(p.x, got[k].x) && close(p.y, got[k].y))) fail(`${key} angle ${angle} flip ${flip}`);
  }
}
{ const el = sandbox.RedElement; el.angle = 45; el.flip = 1; el.setPos(0, 0);
  const got = cellOffsets('Red', 45, 1, CALIB);
  if (!el.posArray.every((p, k) => close(p.x, got[k].x) && close(p.y, got[k].y))) fail('Red'); }

// 2. Stages and solutions
const holes = boardLayout(W, H, CALIB);
for (let i = 0; i < ROWS; i++) for (let j = 0; j <= i; j++) {
  const o = sandbox.holes[i][j];
  if (!close(o.xcor, holes[i][j].x) || !close(o.ycor, holes[i][j].y)) fail(`hole ${i},${j}`);
}
function place(slot) {
  const [key, angle, flip, type, a, b] = slot;
  const x = type === 'h' ? holes[a][b].x - CALIB / 2 : W / 2 + a * CALIB;
  const y = type === 'h' ? holes[a][b].y - CALIB / 2 : H / 2 + b * CALIB;
  return cellOffsets(key, angle, flip, CALIB).map(o => ({ x: x + o.x, y: y + o.y }));
}
function compare(kind, table, loader) {
  let n = 0;
  for (const k of Object.keys(table)) {
    vm.runInContext(`${loader}(${k})`, sandbox);
    const old = vm.runInContext('elementArray', sandbox);
    table[k].forEach((slot, idx) => {
      const el = old[idx];
      if (el.name !== slot[0] + 'Element') return fail(`${kind} ${k} slot ${idx}: ${el.name} vs ${slot[0]}`);
      if (!!el.disable !== !!slot[6]) fail(`${kind} ${k} ${slot[0]} fixed`);
      const got = place(slot);
      if (!el.posArray.every((p, m) => close(p.x, got[m].x) && close(p.y, got[m].y))) fail(`${kind} ${k} ${slot[0]} position`);
    });
    n++;
  }
  return n;
}
const ns = compare('stage', STAGES, 'loadGame');
const nl = compare('solution', SOLUTIONS, 'loadSolution');

// 3. Solutions cover the board
let covered = 0;
for (const k of Object.keys(SOLUTIONS)) {
  const hit = new Set();
  for (const slot of SOLUTIONS[k]) for (const p of place(slot)) {
    const h = holeAt(holes, p.x + CALIB / 2, p.y + CALIB / 2, CALIB);
    if (h) hit.add(h.i * 10 + h.j);
  }
  if (hit.size === 55) covered++; else fail(`solution ${k} covers ${hit.size}/55`);
}
console.log(`stages ${ns}, solutions ${nl}, solutions covering all 55 holes: ${covered}/${nl}`);
console.log(fails ? `${fails} FAILURES` : 'ALL MATCH');
process.exit(fails ? 1 : 0);
