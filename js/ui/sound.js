/** So opcional del brunzidor (WebAudio). Es pot silenciar i regular des dels ajustos. */
import { store } from '../state.js';

let ctx = null; let osc = null; let gain = null; let lfo = null;
const owners = new Set();

function start() {
  if (!store.settings.sound || store.settings.volume <= 0) return;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    if (osc) return;
    osc = ctx.createOscillator(); osc.type = 'square'; osc.frequency.value = 2300;
    gain = ctx.createGain(); gain.gain.value = 0;
    lfo = ctx.createOscillator(); lfo.frequency.value = 6; // lleuger trèmolo, com un timbre
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.25;
    lfo.connect(lfoGain).connect(gain.gain);
    osc.connect(gain).connect(ctx.destination);
    osc.start(); lfo.start();
    gain.gain.setTargetAtTime(store.settings.volume * 0.12, ctx.currentTime, 0.02);
  } catch { /* sense àudio */ }
}

function stop() {
  if (!osc) return;
  try {
    gain.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    const o = osc; const l = lfo;
    setTimeout(() => { try { o.stop(); l.stop(); } catch { /* */ } }, 120);
  } catch { /* */ }
  osc = null; lfo = null;
}

/** Cada vista indica si vol so; sona mentre almenys una ho demani. */
export function buzz(owner, on) {
  if (on) owners.add(owner); else owners.delete(owner);
  if (owners.size) start(); else stop();
}

export function stopAllSound() { owners.clear(); stop(); }

/** Petit «bip» de continuïtat del polímetre. */
export function beep(ms = 160) {
  if (!store.settings.sound) return;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.frequency.value = 2700; g.gain.value = store.settings.volume * 0.1;
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + ms / 1000);
  } catch { /* */ }
}
