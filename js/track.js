// Game events for GA4. Event and parameter list: docs/ANALYTICS.md; keep the two in sync.
// Every event carries game_name and player_id. Add ?analytics=debug to log events to the console.

const GAME_NAME = 'Zen Triangle';
const DEBUG = /[?&]analytics=debug/.test(location.search);
const EASY = 60, MEDIUM = 240;

export function track(name, params) {
  const p = Object.assign({ game_name: GAME_NAME, player_id: window.ZT_PLAYER_ID || 'unknown' }, params);
  try { if (typeof gtag === 'function') gtag('event', name, p); } catch (e) { /* analytics must never break the game */ }
  if (DEBUG) console.log('[analytics]', name, p);
}

// Tutorial steps: 1 drag (stage -1), 2 rotate (stage 0), 3 flip (stage 1), 4 first puzzle (stage 2).
const TUTORIAL_STEP = { '-1': 1, 0: 2, 1: 3, 2: 4 };

// The stage being played. Time counts only while the page is visible, so a player who switches away
// doesn't make a stage look hard. active_seconds is on completions and abandons (total play time);
// time_to_complete_seconds (the original game's parameter) is the same active time, on completions only.
let cur = null;

function level(n, tutorial) {
  if (tutorial) return 'tutorial';
  return n <= EASY ? 'easy' : n <= MEDIUM ? 'medium' : 'hard';
}

function activeMs(now = Date.now()) {
  return cur.activeMs + (cur.visibleSince ? now - cur.visibleSince : 0);
}

function stageParams() {
  const p = { stage_number: cur.n, level: cur.level, moves: cur.moves(), hints_used: cur.hints,
    active_seconds: Math.round(activeMs() / 1000) };
  if (cur.step) p.tutorial_step = cur.step;
  return p;
}

// step: tutorial step number, or 0 outside the tutorial. highest: highest stage unlocked.
export function stageStarted(n, step, highest, moves) {
  cur = { n, step, level: level(n, step > 0), hints: 0, moves, activeMs: 0,
    visibleSince: document.hidden ? 0 : Date.now(), reported: false };
  const p = { stage_number: n, level: cur.level, highest_stage: highest, stages_started: 1 };
  if (step) p.tutorial_step = step;
  track('stage_started', p);
}

export function stageCompleted(highest) {
  if (!cur || cur.reported) return;
  cur.reported = true;
  track('stage_completed', Object.assign(stageParams(), {
    time_to_complete_seconds: Math.round(activeMs() / 1000),
    highest_stage: highest, stages_completed: 1,
  }));
  if (cur.step === 4) track('tutorial_completed', { tutorials_completed: 1 });
}

// how: 'back' (back button) or 'page_closed' (tab closed, reloaded or navigated away).
export function stageAbandoned(how) {
  if (!cur || cur.reported) return;
  cur.reported = true;
  const p = Object.assign(stageParams(), { how, abandons: 1 });
  if (how === 'page_closed') p.transport_type = 'beacon';
  track('stage_abandoned', p);
}

export function hintUsed(left) {
  if (!cur) return;
  cur.hints++;
  const p = { stage_number: cur.n, level: cur.level, hints_left: left, hints: 1 };
  if (cur.step) p.tutorial_step = cur.step;
  track('hint_used', p);
}

// source: 'first_game' (New Game before the tutorial was seen) or 'help' (Help > Tutorial).
export function tutorialStarted(source) { track('tutorial_started', { source, tutorials_started: 1 }); }

export { TUTORIAL_STEP };

document.addEventListener('visibilitychange', () => {
  if (!cur || cur.reported) return;
  if (document.hidden) { if (cur.visibleSince) { cur.activeMs += Date.now() - cur.visibleSince; cur.visibleSince = 0; } }
  else cur.visibleSince = Date.now();
});
window.addEventListener('pagehide', () => stageAbandoned('page_closed'));
