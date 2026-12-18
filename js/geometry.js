// Board and piece geometry.
//
// The board is a square grid turned 45 degrees: a staircase triangle of 55 holes,
// 10 rows deep. Every piece is a set of cells on that grid. Cell offsets are whole
// numbers in the piece's own frame; on screen each step is one `calib` (one ball).
//
// A piece's state is an angle in degrees (45 is its starting pose) and a flip of
// 1 or -1. Rotating adds 90 (animated in 15-degree steps). How a piece flips
// depends on its shape, exactly as in the original game:
//   "mirror"  reflects it (flip becomes -flip)
//   "rot180"  turns it half way (angle + 180); used for shapes that look the same mirrored
//   "none"    does nothing (the shape is symmetric)
// Red never rotates: its rotate() was a no-op in the original.

import { PIECES } from './levels.js';

export const ROWS = 10;
const SQRT2 = Math.SQRT2;
const DEG = Math.PI / 180;

// Top-left offsets of every ball of a piece, relative to its anchor ball's top-left.
export function cellOffsets(key, angle, flip, calib) {
  const phi = angle * DEG;
  const c = Math.cos(phi), s = Math.sin(phi);
  return PIECES[key].cells.map(([x, y]) => {
    if (flip === -1) x = -x;
    return { x: calib * (x * c - y * s), y: -calib * (x * s + y * c) };
  });
}

export function rotates(key) { return PIECES[key].rotates; }
export function flipMode(key) { return PIECES[key].flip; }

// Board outline and hole centres for a canvas of W x H (H is the window height plus one calib,
// as in the original) and ball size `calib`. holes[i][j], 0 <= j <= i < 10.
export function boardLayout(W, H, calib) {
  const arm = 10 * calib;
  const x0 = W / 2 - arm / SQRT2 + calib / 1.4;
  const y0 = (H + arm / SQRT2) / 2 - calib / 5;
  const holes = [];
  for (let i = 0; i < ROWS; i++) holes.push([]);
  let x = x0;
  for (let i = 0; i < ROWS; i++) {
    for (let j = 0; j < ROWS - i; j++) {
      holes[9 - j][i] = { x: x + j * calib * Math.SQRT1_2, y: y0 - j * calib * Math.SQRT1_2 };
    }
    x += SQRT2 * calib;
  }
  return holes;
}

export function drawBoard(ctx, W, H, calib, holes, lineWidth) {
  const arm = 10 * calib, a = arm / SQRT2;
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = '#000';
  ctx.beginPath();
  ctx.moveTo(W / 2 + calib / 2, (H - a) / 2);
  ctx.lineTo(W / 2 + a - calib / 2, (H + a) / 2 - calib);
  ctx.bezierCurveTo(W / 2 + 7.7 * calib, (H + a) / 2, W / 2 + 6.6 * calib, (H + a) / 2 + calib / 2, W / 2 + a - calib / 2, (H + a) / 2 + calib / 2);
  ctx.lineTo(W / 2 - a + calib / 2, (H + a) / 2 + calib / 2);
  ctx.bezierCurveTo(W / 2 - 6.6 * calib, (H + a) / 2 + calib / 2, W / 2 - 7.7 * calib, (H + a) / 2, W / 2 - a + calib / 2, (H + a) / 2 - calib);
  ctx.lineTo(W / 2 - calib / 2, (H - a) / 2);
  ctx.bezierCurveTo(W / 2, H / 2 - 4 * calib, W / 2, H / 2 - 4 * calib, W / 2 + calib / 2, (H - a) / 2);
  ctx.stroke();
  for (let i = 0; i < ROWS; i++) {
    for (let j = 0; j <= i; j++) {
      ctx.beginPath();
      ctx.arc(holes[i][j].x, holes[i][j].y, calib / 2.5, 0, 2 * Math.PI);
      ctx.stroke();
    }
  }
}

// The original's snap window around a hole centre (slightly shorter below than above).
export function nearHole(x, y, hx, hy, calib) {
  return x >= hx - calib / 2 && x <= hx + calib / 2 && y >= hy - calib / 2 && y <= hy + calib / 2.5;
}

// First hole (row by row) whose snap window contains the point, or null.
export function holeAt(holes, x, y, calib) {
  for (let i = 0; i < ROWS; i++) {
    for (let j = 0; j <= i; j++) {
      if (nearHole(x, y, holes[i][j].x, holes[i][j].y, calib)) return { i, j, x: holes[i][j].x, y: holes[i][j].y };
    }
  }
  return null;
}
