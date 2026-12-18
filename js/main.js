// Screens and game flow: menu, options, help, tutorial, difficulty, stage list, play, stage cleared,
// solutions, hints and the back button. Follows the original web version's flow and timings;
// texts and tutorial animations switch between mouse and touch wording by the input in use.

import * as prefs from './storage.js';
import { game, initCanvas, computeCalib, layout, loadStage, showSolution, clearBoard, hasStage, hasSolution,
  flashHint, startAnim, stopAnim, moveStats, resetMoveStats, topPiece, topPiecePos } from './game.js';
import * as T from './track.js';

const EASY = 60, MEDIUM = 240, HARD = 335;   // last stage of each difficulty
const HINT_MS = 3000, DAY_MS = 24 * 60 * 60 * 1000;
const $ = id => document.getElementById(id);

let glasses = '';            // which screen is up (the original's name for it)
let events = true;           // short lock after each navigation, as in the original
let gameNumber = 1;
let fromTutorial = false;
let checker = null;          // tutorial step watcher
let struggleTaps = 0;
let lastPointer = matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse';
game.pointerType = lastPointer;
const touchy = () => lastPointer !== 'mouse';

// ---------- sound ----------
const loop = new Audio('res/loop.mp3'); loop.loop = true;
const clickAudio = [new Audio('res/click.mp3'), new Audio('res/click.mp3')];
let clickToggle = 0;
const succ = [new Audio('res/succ1.mp3'), new Audio('res/succ2.mp3')];

function playLoop() {
  if (!prefs.isOn('sound')) return;
  if (['ingameplay', 'intutorial', 'congo'].includes(glasses) || document.hidden) return;
  loop.play().catch(() => {});
}
const pauseLoop = () => loop.pause();
function playSound(type) {   // the "haptics" option controls these, as in the original
  if (!prefs.isOn('haptics')) return;
  const a = type === 'click' ? clickAudio[clickToggle ^= 1] : succ[Math.random() * 2 > 1 ? 0 : 1];
  a.currentTime = 0; a.play().catch(() => {});
}

// ---------- helpers ----------
const show = id => $(id).classList.add('show');
const hide = id => $(id).classList.remove('show');
const later = (fn, ms) => setTimeout(fn, ms);
function lockEvents() { events = false; later(() => { events = true; }, 600); }
function setBackground(play) { document.body.classList.toggle('play', play); }
function lastPlayed() { return prefs.getInt('lastPlayedGame') || 1; }
function setLastPlayed(n) { prefs.set('lastPlayedGame', n); }

function bind(id, fn) {
  const el = $(id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); el.classList.add('pressed'); playSound('click'); });
  el.addEventListener('pointerup', e => { if (!el.classList.contains('pressed')) return; el.classList.remove('pressed'); fn(e); });
  el.addEventListener('pointerleave', () => el.classList.remove('pressed'));
  el.addEventListener('contextmenu', e => e.preventDefault());
}

function message(text) { const m = $('mbdiv'); m.textContent = text; show('mbdiv'); }
function info(text) {
  const p = topPiecePos(); if (!p) return;
  const d = $('infodiv'); d.textContent = text;
  d.style.top = p.y + 'px'; d.style.left = (p.x - 4.5 * game.calib) + 'px';
  show('infodiv'); later(() => hide('infodiv'), 2000);
}
function banner(n) { if (n > 0) { $('banner').textContent = n; show('banner'); } }

// ---------- main menu ----------
function showMainMenu() {
  glasses = 'mainmenu';
  show('mainmenu'); hide('backContainer'); hideHint();
  showInstallButtons();
}

function newGame() {
  if (!events) return;
  lockEvents(); stopAnim();
  glasses = '';
  hide('mainmenu');
  later(hideInstallButtons, 400);
  if (prefs.get('skipTutorial') === 'true') later(showEMH, 400);
  else later(() => playTutorial('first_game'), 200);
  later(() => show('backContainer'), 500);
}

// ---------- options ----------
function options() {
  if (!events) return;
  lockEvents(); glasses = '';
  hide('mainmenu');
  later(() => { glasses = 'settingmenu'; paintToggles(); show('settingmenu'); }, 300);
  later(() => show('backContainer'), 400);
}
function paintToggles() {
  for (const k of ['sound', 'haptics']) {
    $(k).classList.toggle('isOn', prefs.isOn(k));
    $(k).classList.toggle('isOff', !prefs.isOn(k));
  }
}
function toggle(k) {
  const on = !prefs.isOn(k);
  prefs.set(k, on);
  paintToggles();
  if (k === 'sound') on ? playLoop() : pauseLoop();
  if (k === 'haptics' && on) playSound('click');
}

// ---------- help ----------
function help() {
  if (!events) return;
  lockEvents(); stopAnim(); glasses = '';
  hide('mainmenu');
  later(hideInstallButtons, 400);
  later(showHelp, 400);
  later(() => show('backContainer'), 400);
}
function showHelp() { glasses = 'helpmenu'; show('helpmenu'); }

function solutions() {
  if (!events) return;
  lockEvents(); glasses = '';
  hide('helpmenu');
  later(() => setBackground(true), 300);
  later(() => {
    glasses = 'solutionpanel';
    const n = lastPlayed();
    $('solInput').value = n;
    show('solutioncontainer');
    drawSolution(n);
  }, 400);
}
function drawSolution(n) {
  n = parseInt(n, 10);
  if (!(n >= 1)) n = 1;
  if (n > lastPlayed()) return;          // only stages you have reached
  if (hasSolution(n)) showSolution(n);
}

// ---------- tutorial ----------
function playTutorial(source) {
  T.tutorialStarted(source);
  hide('helpmenu');
  prefs.set('skipTutorial', 'true');
  pauseLoop();
  later(startTutorial, 400);
}

function startTutorial() {
  fromTutorial = true;
  setBackground(true);
  message(touchy() ? 'Touch the Element and drag..' : 'Click on the Element and drag..');
  init(-1);
  watchStep('moved', 'drag');
}

// Shows a hint animation until the player has done the step (dragged, rotated or flipped).
function watchStep(stat, anim) {
  clearInterval(checker);
  resetMoveStats();
  startAnim(anim);
  checker = setInterval(() => {
    if (moveStats[stat]) { clearInterval(checker); checker = null; stopAnim(); hide('mbdiv'); }
  }, 300);
}

// ---------- difficulty and stage list ----------
function showEMH() { glasses = 'EMH'; show('EMH'); }

function pickDifficulty(level) {
  if (!events) return;
  lockEvents(); glasses = '';
  later(() => hide('EMH'), 400);
  later(() => showStages(level), 600);
}

function levelOf(n) { return n <= EASY ? 'easy' : n <= MEDIUM ? 'medium' : 'hard'; }

function showStages(level) {
  glasses = 'gamestage';
  const [from, to] = level === 'easy' ? [1, EASY] : level === 'medium' ? [EASY + 1, MEDIUM] : [MEDIUM + 1, HARD];
  const img = level === 'easy' ? 'easy_sc' : level === 'medium' ? 'medium_sc' : 'hard_sc';
  const grid = $('stageGrid');
  grid.textContent = '';
  const last = lastPlayed();
  for (let n = from; n <= to; n++) {
    const t = document.createElement('div');
    t.className = 'game'; t.id = 'game' + n;
    t.innerHTML = `<div class="boxcutter cut5">${n}</div><div class="img tileImg" style="background-image:url('img/${img}.png')"></div>`;
    if (n > last) t.insertAdjacentHTML('afterbegin', '<div class="lock"><div class="img"></div></div>');
    t.addEventListener('click', () => startStage(n));
    grid.appendChild(t);
  }
  show('stages');
  const target = $('game' + last);
  if (target) target.scrollIntoView({ block: 'start' });
}
function hideStages() { hide('stages'); $('stageGrid').textContent = ''; }

function startStage(n) {
  if (n > lastPlayed()) return;
  hideStages();
  setBackground(true);
  glasses = '';
  playSound('click');
  pauseLoop();
  later(() => init(n), 200);
}

// ---------- play ----------
function init(n) {
  glasses = 'ingameplay';
  gameNumber = n;
  game.moves = 0;
  T.stageStarted(n, (fromTutorial && T.TUTORIAL_STEP[n]) || 0, lastPlayed(), () => game.moves);
  growHints();
  hide('banner');
  banner(n);
  if (n > 0 && !fromTutorial) showHint(); else hideHint();
  struggleTaps = 0;
  if ([41, 61, 70, 80, 90].includes(n) && prefs.get('promptRate') !== 'false') show('promptratedialog');
  loadStage(n);
}

game.hooks.onWin = () => {
  if (gameNumber === lastPlayed()) setLastPlayed(gameNumber + 1);
  T.stageCompleted(lastPlayed());
  glasses = 'congo';
  $('congoheader').textContent = cheer();
  show('congo');
  playSound('success');
};

// Touch players stuck on stage 1 get nudges, as in the original touch version.
game.hooks.onTouchSelect = () => {
  if (gameNumber !== 1 || fromTutorial || glasses !== 'ingameplay') return;
  const p = topPiece();
  if (!p || p.flip !== 1) return;
  struggleTaps++;
  if (struggleTaps === 4 || struggleTaps === 10) info('longpress to flip');
  if (struggleTaps === 7) info('use your fingertip');
};

function cheer() {
  const words = ['well done', 'Congrats..', 'Good Job', 'Great...', 'Bingo..', 'awesome...', 'Nice...', 'Cool...', 'Bravo...',
    'Superb...', 'well done', 'wonderful', 'fantastic', 'fabulous', 'terrific..', 'Kudos..', 'Good Job', 'Good Job', 'Good Job', 'Good Job'];
  return words[Math.floor(Math.random() * words.length)];
}

function nextGame() {
  if (!events) return;
  lockEvents();
  const n = gameNumber + 1;
  hide('congo');
  glasses = 'ingameplay';
  if (n > HARD || !hasStage(n)) { events = true; back(); return; }
  init(n);
  if (!fromTutorial) return;
  if (n === 0) {
    message(touchy() ? 'Tap on the Element to rotate..' : 'Left click on the Element to rotate..');
    watchStep('rotated', 'tap');
  } else if (n === 1) {
    message(touchy() ? 'Tap and hold the element to flip..' : 'Right click on the Element to flip.');
    hide('banner');
    watchStep('flipped', 'hold');
  } else if (n === 2) {
    message("Let's start with a simple game");
    hide('banner');
  } else if (n === 3) {
    message('You are ready now ..');
    hide('banner');
    fromTutorial = false;
    later(() => hide('mbdiv'), 3000);
    later(() => { if (glasses === 'ingameplay' && gameNumber === 3) { banner(3); showHint(); } }, 3500);
  }
}

function congoMenu() {
  if (!events) return;
  fromTutorial = false;
  lockEvents();
  hide('banner'); hide('mbdiv'); hide('congo');
  clearBoard();
  showMainMenu();
  setBackground(false);
  playLoop();
}

// ---------- hints ----------
function showHint() { show('hintContainer'); $('hintCounter').textContent = prefs.get('hintCount'); show('hintCounter'); }
function hideHint() { hide('hintContainer'); hide('hintCounter'); }

// One free hint a day, up to 3 (the original's intent).
function growHints() {
  const count = prefs.getInt('hintCount');
  const t = prefs.get('hintTime');
  const then = /^\d+$/.test(t) ? Number(t) : Date.parse(t);
  if (count <= 2 && Date.now() - then > DAY_MS) {
    prefs.set('hintCount', count + 1);
    prefs.set('hintTime', new Date().toISOString());
  }
  $('hintCounter').textContent = prefs.get('hintCount');
}

function useHint() {
  if (!events || glasses !== 'ingameplay') return;
  const count = prefs.getInt('hintCount');
  if (count <= 0 || !hasSolution(gameNumber)) return;
  events = false;
  prefs.set('hintCount', count - 1);
  $('hintCounter').textContent = count - 1;
  T.hintUsed(count - 1);
  flashHint(gameNumber, HINT_MS, () => { events = true; });
}

// ---------- back ----------
function back() {
  if (!events) return;
  switch (glasses) {
    case 'settingmenu': hide('settingmenu'); showMainMenu(); break;
    case 'helpmenu': hide('helpmenu'); showMainMenu(); break;
    case 'EMH': backFromEMH(); return;
    case 'gamestage': hideStages(); showEMH(); break;
    case 'ingameplay':
      T.stageAbandoned('back');
      fromTutorial = false;
      clearInterval(checker); stopAnim();
      hideHint(); hide('mbdiv'); hide('banner'); hide('infodiv');
      glasses = 'gamestage';
      clearBoard();
      setBackground(false);
      playLoop();
      later(() => showStages(levelOf(Math.max(gameNumber, 1))), 200);
      break;
    case 'congo': hide('congo'); glasses = 'ingameplay'; break;
    case 'solutionpanel':
      setBackground(false);
      hide('solutioncontainer');
      clearBoard();
      showHelp();
      break;
  }
  easterEgg = 0;
}

// Pressing back five times on the difficulty screen unlocks the rest of a level (an original easter egg).
let easterEgg = 0;
function backFromEMH() {
  lockEvents();
  hide('EMH');
  showMainMenu();
  if (++easterEgg === 5) {
    const n = lastPlayed();
    setLastPlayed(n < EASY ? EASY - 1 : n > MEDIUM ? HARD - 1 : MEDIUM - 1);
  }
}

// ---------- rate prompt ----------
function rate() {
  prefs.set('promptRate', 'false');
  window.open('https://chrome.google.com/webstore/detail/zen-triangle/mdcomemenjfgfkejfgghafldplfldeld/reviews');
  hide('promptratedialog');
}

// ---------- install ----------
let deferredPrompt = null;
const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
window.addEventListener('beforeinstallprompt', e => { deferredPrompt = e; if (glasses === 'mainmenu') showInstallButtons(); });
function showInstallButtons() {
  if (deferredPrompt) show('installContainer');
  if (isIOS && !standalone && window.AddToHomeScreen) show('addToHomeContainer');
}
function hideInstallButtons() { hide('installContainer'); hide('addToHomeContainer'); }
function install() {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  deferredPrompt.userChoice.finally(() => { deferredPrompt = null; hide('installContainer'); });
}
function addToHome() {
  if (!window.AddToHomeScreenInstance && window.AddToHomeScreen) {
    window.AddToHomeScreenInstance = window.AddToHomeScreen({
      appName: 'Zen Triangle', appNameDisplay: 'standalone', appIconUrl: 'img/icon_192.png',
      assetUrl: 'https://cdn.jsdelivr.net/gh/philfung/add-to-homescreen@3.3/dist/assets/img/',
      maxModalDisplayCount: -1, displayOptions: { showMobile: true, showDesktop: false }, allowClose: true, showArrow: true,
    });
  }
  window.AddToHomeScreenInstance && window.AddToHomeScreenInstance.show('en');
}

// ---------- sizing ----------
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  const c = computeCalib(w, h);
  document.documentElement.style.setProperty('--c', c + 'px');
  layout(w, h, c);
  // keep tutorial bubble and board in step; panels resize through --c
}

// ---------- start ----------
async function main() {
  await prefs.loadPrefs();
  initCanvas($('board'));
  resize();
  window.addEventListener('resize', resize);

  document.addEventListener('pointerdown', e => {
    lastPointer = e.pointerType || 'mouse';
    game.pointerType = lastPointer;
    document.body.classList.toggle('touch', lastPointer !== 'mouse');
    if (loop.paused) playLoop();      // browsers only allow sound after a first tap or click
  }, true);
  document.addEventListener('visibilitychange', () => (document.hidden ? pauseLoop() : playLoop()));
  window.addEventListener('blur', pauseLoop);
  window.addEventListener('focus', playLoop);

  bind('ngame', newGame); bind('settings', options); bind('help', help);
  bind('tut', () => { if (!events) return; lockEvents(); glasses = ''; playTutorial('help'); });
  bind('sol', solutions);
  bind('easy', () => pickDifficulty('easy')); bind('medium', () => pickDifficulty('medium')); bind('hard', () => pickDifficulty('hard'));
  bind('backButton', back); bind('hintButton', useHint);
  bind('nextGame', nextGame); bind('congomenu', congoMenu);
  bind('ratezen', rate); bind('remindme', () => hide('promptratedialog'));
  bind('nothanks', () => { prefs.set('promptRate', 'false'); hide('promptratedialog'); });
  bind('installButton', install); bind('addHomeButton', addToHome);
  bind('facebookButton', () => window.open('https://www.facebook.com/nascentsoftware'));
  bind('tweeterButton', () => window.open('https://twitter.com/nascentsoftware'));
  bind('wwwButton', () => window.open('https://www.nascentsoftware.com/'));
  $('soundChk').addEventListener('pointerdown', () => toggle('sound'));
  $('hapticsChk').addEventListener('pointerdown', () => toggle('haptics'));
  const input = $('solInput');
  input.addEventListener('input', () => { if (input.value !== '') drawSolution(input.value); });
  input.addEventListener('keydown', e => { if (e.key.length === 1 && !/\d/.test(e.key)) e.preventDefault(); });
  input.addEventListener('pointerdown', e => e.stopPropagation());

  later(showMainMenu, 300);
  playLoop();
}

if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js'));
}

// The iOS add-to-home-screen helper is optional; load it without blocking the game.
if (isIOS && !standalone) {
  const s = document.createElement('script'); s.src = 'js/add-to-homescreen.min.js'; document.head.appendChild(s);
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://cdn.jsdelivr.net/gh/philfung/add-to-homescreen@3.3/dist/add-to-homescreen.min.css'; document.head.appendChild(l);
}

// Test handle for automated checks on localhost only.
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
  import('./geometry.js').then(geo => { window.__zt = { game, geo, prefs, state: () => ({ glasses, gameNumber, fromTutorial, events }) }; });
}

main();
