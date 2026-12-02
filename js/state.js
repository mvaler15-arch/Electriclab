/**
 * Estat global d'ElectroLab: preferències, progrés, circuits desats i quadern de laboratori.
 * Tot es desa només al navegador (localStorage). No s'envia cap dada a cap servidor.
 * Les dades tenen versió (DATA_VERSION) i es migren si cal.
 */

const KEY = 'electrolab:v1';
export const DATA_VERSION = 1;

const DEFAULTS = {
  version: DATA_VERSION,
  settings: {
    theme: null, level: 'eso', textScale: 1, contrast: 'normal', motion: 'auto',
    sound: true, volume: 0.25, alt: false, // alt = símbols no normalitzats dels apunts
  },
  progress: { visited: {}, demos: {}, predictions: {}, activities: {}, practices: {}, faults: {}, challenges: {} },
  circuits: {},    // nom → circuit JSON
  notebook: { student: '', group: '', entries: [] },
};

function load() {
  let data = null;
  try { data = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { data = null; }
  const out = structuredClone(DEFAULTS);
  if (data && typeof data === 'object') {
    Object.assign(out.settings, data.settings || {});
    Object.assign(out.progress, data.progress || {});
    out.circuits = data.circuits || {};
    out.notebook = { ...out.notebook, ...(data.notebook || {}) };
    if (!Array.isArray(out.notebook.entries)) out.notebook.entries = [];
  }
  out.version = DATA_VERSION;
  return out;
}

export const store = load();
const listeners = new Set();

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(store)); return true; } catch { return false; }
}

export function setSetting(k, v) {
  store.settings[k] = v;
  save();
  applySettings();
  listeners.forEach((fn) => fn(k, v));
}
export function onSettings(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function applySettings() {
  const r = document.documentElement;
  const st = store.settings;
  const sysDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  r.dataset.theme = st.theme || (sysDark ? 'dark' : 'light');
  r.dataset.level = st.level;
  r.dataset.contrast = st.contrast;
  if (st.motion === 'auto') delete r.dataset.motion; else r.dataset.motion = st.motion;
  r.style.setProperty('--text-scale', st.textScale);
}

export function reducedMotion() {
  const st = store.settings.motion;
  if (st === 'reduced') return true;
  if (st === 'full') return false;
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export const level = () => store.settings.level;

export function mark(kind, id, value = true) {
  store.progress[kind] ||= {};
  store.progress[kind][id] = value === true ? { date: new Date().toISOString() } : value;
  save();
}

export function resetProgress() {
  store.progress = structuredClone(DEFAULTS.progress);
  save();
}

/** Lectura en veu alta (nivell visual). */
export function speak(text) {
  if (!('speechSynthesis' in window)) return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ca-ES';
  const voices = window.speechSynthesis.getVoices();
  const v = voices.find((x) => x.lang?.toLowerCase().startsWith('ca')) || voices.find((x) => x.lang?.toLowerCase().startsWith('es'));
  if (v) u.voice = v;
  u.rate = 0.95;
  window.speechSynthesis.speak(u);
  return true;
}

/** Còpia de seguretat de totes les dades (circuits, quadern i progrés). */
export function exportAll() {
  return { format: 'electrolab-backup', version: DATA_VERSION, date: new Date().toISOString(), progress: store.progress, circuits: store.circuits, notebook: store.notebook };
}
export function importAll(data) {
  if (!data || data.format !== 'electrolab-backup') throw new Error('Aquest fitxer no és una còpia d\'ElectroLab.');
  if (data.progress) Object.assign(store.progress, data.progress);
  if (data.circuits) Object.assign(store.circuits, data.circuits);
  if (data.notebook?.entries) store.notebook.entries.push(...data.notebook.entries.filter((e) => !store.notebook.entries.some((x) => x.id === e.id)));
  save();
}
