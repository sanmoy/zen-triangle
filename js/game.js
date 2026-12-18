// The puzzle board: pieces, drawing, and pointer input (mouse, touch and pen in one path).
//
// Positions are kept in units of one ball (`calib`) from the board origin (W/2, H/2), so the
// board can be resized without losing anything. Piece 0 is the topmost piece; picking a piece
// brings it to the top, as in the original.
//
// Controls, as in the two original versions:
//   drag                        move a piece; on release its anchor ball snaps to the nearest hole
//   quick click / quick tap     rotate 90 degrees (under 500 ms without moving)
//   right click                 flip (mouse)
//   press and hold for 1 s      flip (touch and pen), if the finger has not moved

import { cellOffsets, flipMode, boardLayout, drawBoard, holeAt, ROWS } from './geometry.js';
import { STAGES, SOLUTIONS, PIECES } from './levels.js';

const COLORS = {
  Red: 'red', DarkGreen: 'dark_green', Yellow: 'yellow', DeepBlue: 'blue', Pink: 'pink', Grey: 'grey',
  Coral: 'coral', Violet: 'violet', LightGreen: 'light_green', Orange: 'orange', LightBlue: 'light_blue', Olive: 'olive',
};
const balls = {};
for (const [k, f] of Object.entries(COLORS)) { balls[k] = new Image(); balls[k].src = `img/${f}.png`; }
const animImages = {};
for (const f of ['cursor', 'hand', 'hold', 'hold1', 'hold2']) { animImages[f] = new Image(); animImages[f].src = `img/${f}.png`; }

export const game = {
  canvas: null, ctx: null,
  W: 0, H: 0, calib: 0, dpr: 1, lineWidth: 1, holes: [],
  pieces: [],          // { key, angle, flip, u, v, fixed }
  showBoard: false,
  inputEnabled: false,
  hintSaved: null,     // pieces saved while a hint is on screen
  anim: null,          // tutorial overlay animation { kind, count, timer }
  hooks: { onWin: () => {}, onTouchSelect: () => {} },
  moves: 0,                 // drags, rotations and flips on this stage (for analytics)
  sel: null,           // { piece, dx, dy, start, moved, firstMove, holdTimer, x0, y0, x, y, button }
  pointerType: 'mouse',
};

// ---------- layout ----------

export function initCanvas(canvas) {
  game.canvas = canvas;
  game.ctx = canvas.getContext('2d');
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
}

// calib: one ball, in CSS pixels. The original web version used min(W/16, H/10).
export function computeCalib(w, h) {
  return Math.round(w / h > 1.8 ? h * 1.8 / 18 : w / 16);
}

export function layout(w, h, calib) {
  game.calib = calib;
  game.W = w;
  game.H = h + calib;            // the original centres the board on (window height + one ball)
  game.lineWidth = w / h;        // the original drew the board with lineWidth = width / height
  game.dpr = window.devicePixelRatio || 1;
  game.canvas.width = Math.round(w * game.dpr);
  game.canvas.height = Math.round(h * game.dpr);
  game.canvas.style.width = w + 'px';
  game.canvas.style.height = h + 'px';
  game.holes = boardLayout(game.W, game.H, calib);
  render();
}

const toX = u => game.W / 2 + u * game.calib;
const toY = v => game.H / 2 + v * game.calib;
const toU = x => (x - game.W / 2) / game.calib;
const toV = y => (y - game.H / 2) / game.calib;

function ballsOf(p) {
  const x = toX(p.u), y = toY(p.v);
  const balls = cellOffsets(p.key, p.angle, p.flip, game.calib).map(o => ({ x: x + o.x, y: y + o.y }));
  if (!p.spin) return balls;
  // Mid-spin (symmetric pieces only): turn the balls about the piece's own centre.
  const cx = balls.reduce((s, b) => s + b.x, 0) / balls.length;
  const cy = balls.reduce((s, b) => s + b.y, 0) / balls.length;
  const c = Math.cos(p.spin * Math.PI / 180), sn = Math.sin(p.spin * Math.PI / 180);
  return balls.map(b => {
    const dx = b.x - cx, dy = b.y - cy;   // counter-clockwise on screen, like a normal rotation
    return { x: cx + dx * c + dy * sn, y: cy - dx * sn + dy * c };
  });
}

// ---------- loading ----------

function fromSlot([key, angle, flip, type, a, b, fixed]) {
  let u, v;
  if (type === 'h') {
    const h = game.holes[a][b];
    u = toU(h.x - game.calib / 2); v = toV(h.y - game.calib / 2);
  } else { u = a; v = b; }
  return { key, angle, flip, u, v, fixed: !!fixed };
}

export function loadStage(n) {
  game.pieces = STAGES[String(n)].map(fromSlot);
  for (const p of game.pieces) if (!p.fixed) keepInView(p);
  game.showBoard = true;
  game.inputEnabled = true;
  game.hintSaved = null;
  render();
}

// Loose pieces start beside the board; on narrow screens the original put some off screen.
// Nudge such a piece just enough to be fully visible.
function keepInView(p) {
  const c = game.calib, b = ballsOf(p), vh = game.H - c;
  const minX = Math.min(...b.map(q => q.x)), maxX = Math.max(...b.map(q => q.x)) + c;
  const minY = Math.min(...b.map(q => q.y)), maxY = Math.max(...b.map(q => q.y)) + c;
  let dx = 0, dy = 0;
  if (maxX > game.W) dx = game.W - maxX; if (minX + dx < 0) dx = -minX;
  if (maxY > vh) dy = vh - maxY; if (minY + dy < 0) dy = -minY;
  p.u += dx / c; p.v += dy / c;
}

export function showSolution(n) {
  game.pieces = SOLUTIONS[String(n)].map(fromSlot);
  game.showBoard = true;
  game.inputEnabled = false;
  render();
}

export function clearBoard() {
  stopAnim();
  game.pieces = [];
  game.showBoard = false;
  game.inputEnabled = false;
  game.hintSaved = null;
  game.sel = null;
  render();
}

export const hasStage = n => STAGES[String(n)] != null;
export const hasSolution = n => SOLUTIONS[String(n)] != null;

// Show the stage's solution for `ms`, then put the player's pieces back.
export function flashHint(n, ms, done) {
  if (!hasSolution(n) || game.hintSaved) return;
  game.hintSaved = game.pieces.map(p => ({ ...p }));
  game.inputEnabled = false;
  game.pieces = SOLUTIONS[String(n)].map(fromSlot);
  render();
  setTimeout(() => {
    game.pieces = game.hintSaved;
    game.hintSaved = null;
    game.inputEnabled = true;
    render();
    done && done();
  }, ms);
}

// ---------- drawing ----------

export function render() {
  const { ctx, dpr } = game;
  if (!ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, game.canvas.width, game.canvas.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!game.showBoard) return;
  drawBoard(ctx, game.W, game.H, game.calib, game.holes, game.lineWidth);
  for (let i = game.pieces.length - 1; i >= 0; i--) {
    const p = game.pieces[i];
    const held = i === 0 && game.sel && game.sel.piece === p;
    ctx.globalAlpha = held ? 0.5 : p.fixed ? 0.8 : 1;
    for (const b of ballsOf(p)) ctx.drawImage(balls[p.key], Math.round(b.x), Math.round(b.y), game.calib, game.calib);
  }
  ctx.globalAlpha = 1;
  drawAnim();
}

// ---------- input ----------

function pieceAt(x, y) {
  const c = game.calib;
  for (const p of game.pieces) {
    if (ballsOf(p).some(b => x >= b.x && x <= b.x + c && y >= b.y && y <= b.y + c)) return p.fixed ? null : p;
  }
  return null;
}

function bringToTop(p) {
  game.pieces.splice(game.pieces.indexOf(p), 1);
  game.pieces.unshift(p);
}

function onDown(e) {
  game.pointerType = e.pointerType || 'mouse';
  if (!game.inputEnabled || (game.sel && game.sel.id !== e.pointerId)) return;
  e.preventDefault();
  const x = e.offsetX, y = e.offsetY;
  if (game.pointerType === 'touch') game.hooks.onTouchSelect();
  const p = pieceAt(x, y);
  if (e.pointerType === 'mouse' && e.button === 2) {   // right click: flip
    if (p) { bringToTop(p); flip(p); game.sel = { id: e.pointerId, piece: p, button: 2, start: Date.now(), moved: false, firstMove: true, dx: x - toX(p.u), dy: y - toY(p.v) }; }
    render();
    return;
  }
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (!p) { game.sel = null; return; }
  bringToTop(p);
  try { game.canvas.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
  const sel = game.sel = { id: e.pointerId, piece: p, button: 0, start: Date.now(), moved: false, firstMove: true,
    dx: x - toX(p.u), dy: y - toY(p.v), x0: x, y0: y, x, y, holdTimer: null };
  if (game.pointerType !== 'mouse') {
    sel.holdTimer = setTimeout(() => {
      if (game.sel === sel && Math.hypot(sel.x - sel.x0, sel.y - sel.y0) < game.calib / 10) { flip(p); render(); }
    }, 1000);
  }
  render();
}

function onMove(e) {
  const sel = game.sel;
  if (!sel || sel.id !== e.pointerId) return;
  e.preventDefault();
  const x = e.offsetX, y = e.offsetY;
  sel.x = x; sel.y = y;
  if (sel.firstMove) { sel.firstMove = false; return; }   // the original ignored the first move event
  sel.moved = true;
  moveStats.moved = true;
  const nx = x - sel.dx, ny = y - sel.dy;
  if (nx > 0 && nx < game.W - game.calib && ny > 0 && ny < game.H - game.calib) {
    sel.piece.u = toU(nx); sel.piece.v = toV(ny);
    render();
  }
}

function onUp(e) {
  const sel = game.sel;
  if (!sel || sel.id !== e.pointerId) return;
  clearTimeout(sel.holdTimer);
  game.sel = null;
  const p = sel.piece;
  const quick = Date.now() - sel.start < 500 && !sel.moved && sel.button === 0;
  if (sel.moved) game.moves++;
  snap(p);
  render();
  if (quick) rotate(p);
  setTimeout(checkWin, 100);
}

function snap(p) {
  const c = game.calib;
  const h = holeAt(game.holes, toX(p.u) + c / 2, toY(p.v) + c / 2, c);
  if (h) { p.u = toU(h.x - c / 2); p.v = toV(h.y - c / 2); }
}

// ---------- moves ----------

export const moveStats = { moved: false, rotated: false, flipped: false };
export function resetMoveStats() { moveStats.moved = moveStats.rotated = moveStats.flipped = false; }

function rotate(p) {
  moveStats.rotated = true;
  game.moves++;
  if (symmetric90(p.key)) return spin(p);
  let frame = 0;
  const step = () => {          // 6 steps of 15 degrees, 10 ms apart, like the original
    if (frame++ > 5) return;
    p.angle += 15;
    render();
    setTimeout(step, 10);
  };
  step();
}

// Red (plus) and Yellow (square) look the same after a quarter turn. Turning them about their
// anchor ball would make the square jump, and the original Red did not move at all, so instead
// they spin 90 degrees about their own centre and end exactly where they started.
const symCache = {};
function symmetric90(key) {
  if (key in symCache) return symCache[key];
  const norm = cells => {
    const mx = Math.min(...cells.map(c => c[0])), my = Math.min(...cells.map(c => c[1]));
    return cells.map(([x, y]) => `${x - mx},${y - my}`).sort().join(' ');
  };
  const cells = PIECES[key].cells;
  return (symCache[key] = norm(cells) === norm(cells.map(([x, y]) => [-y, x])));
}

function spin(p) {
  let frame = 0;
  const step = () => {          // same pace as a normal rotation: 6 x 15 degrees, 10 ms apart
    if (frame++ > 5) { p.spin = 0; render(); return; }
    p.spin = frame * 15;
    render();
    setTimeout(step, 10);
  };
  step();
}

function flip(p) {
  const m = flipMode(p.key);
  if (m === 'mirror') p.flip = -p.flip;
  else if (m === 'rot180') p.angle += 180;
  moveStats.flipped = true;
  game.moves++;
}

// The original's win test: every hole has some ball over it.
function checkWin() {
  if (!game.inputEnabled || game.hintSaved || !game.pieces.length) return;
  const c = game.calib, hit = new Set();
  for (const p of game.pieces) for (const b of ballsOf(p)) {
    const h = holeAt(game.holes, b.x + c / 2, b.y + c / 2, c);
    if (h) hit.add(h.i * ROWS + h.j);
  }
  if (hit.size === 55) { game.inputEnabled = false; game.hooks.onWin(); }
}

// Anchor of the top piece in screen pixels (used to place the tutorial info bubble).
export function topPiecePos() {
  const p = game.pieces[0];
  return p ? { x: toX(p.u), y: toY(p.v) } : null;
}
export const topPiece = () => game.pieces[0];

// ---------- tutorial animations (drawn over the top piece) ----------
// mouse: a small cursor; touch: a hand (as in the two original versions)

export function startAnim(kind) {
  stopAnim();
  const touch = game.pointerType !== 'mouse';
  const a = game.anim = { kind, touch, count: 0, timer: null };
  const period = kind === 'drag' ? 25 : 250;
  const tick = () => {
    if (game.anim !== a) return;
    a.count = kind === 'drag' ? (a.count + 1) % 31 : a.count + 1;
    render();
    a.timer = setTimeout(tick, period);
  };
  a.timer = setTimeout(tick, period);
  render();
}

export function stopAnim() {
  if (game.anim) clearTimeout(game.anim.timer);
  game.anim = null;
  render();
}

function drawAnim() {
  const a = game.anim, p = game.pieces[0];
  if (!a || !p) return;
  const c = game.calib, x = toX(p.u), y = toY(p.v), ctx = game.ctx;
  if (a.kind === 'drag') {
    const inc = a.count * c / 15;
    if (a.touch) ctx.drawImage(animImages.hand, x - inc, y + c / 2 + inc, 2 * c, 5 * c);
    else ctx.drawImage(animImages.cursor, x - inc, y + c + inc, c / 2, c / 2);
  } else if (a.kind === 'tap') {
    if (a.count % 4 === 0) {
      if (a.touch) ctx.drawImage(animImages.hand, x, y, 2 * c, 5 * c);
      else ctx.drawImage(animImages.cursor, x + c / 2, y + c / 2, c / 2, c / 2);
    }
  } else if (a.kind === 'hold') {
    if (a.touch) ctx.drawImage(a.count % 2 === 0 ? animImages.hold1 : animImages.hold2, x, y, 2 * c, 5 * c);
    else if (a.count % 4 === 0) ctx.drawImage(animImages.hold, x + c / 2, y + c / 2, c / 2, c / 2);
  }
}
