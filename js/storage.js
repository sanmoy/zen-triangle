// Saved preferences and progress. Same keys and string values as the original game,
// so players keep their progress: lastPlayedGame, skipTutorial, sound, haptics,
// promptRate, hintCount, hintTime. In a Chrome extension the values live in
// chrome.storage.local (as the original extension did); elsewhere in localStorage.

const DEFAULTS = {
  lastPlayedGame: '1',
  skipTutorial: 'false',
  sound: 'true',
  haptics: 'true',
  promptRate: 'true',
  hintCount: '2',
  hintTime: '',
};

const chromeStore = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local ? chrome.storage.local : null;
const cache = {};

export async function loadPrefs() {
  const keys = Object.keys(DEFAULTS);
  if (chromeStore) {
    const got = await new Promise(res => chromeStore.get(keys, res));
    for (const k of keys) cache[k] = got[k] != null ? String(got[k]) : null;
  } else {
    for (const k of keys) {
      try { cache[k] = localStorage.getItem(k); } catch { cache[k] = null; }
    }
  }
  if (!cache.hintTime) set('hintTime', new Date().toISOString());
}

export function get(key) {
  const v = cache[key];
  return v == null || v === '' ? DEFAULTS[key] : v;
}

export function set(key, value) {
  value = String(value);
  cache[key] = value;
  if (chromeStore) chromeStore.set({ [key]: value });
  else { try { localStorage.setItem(key, value); } catch { /* private mode */ } }
}

export const getInt = key => parseInt(get(key), 10) || 0;
export const isOn = key => get(key) === 'true';
