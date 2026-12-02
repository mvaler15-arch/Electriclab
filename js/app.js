/**
 * ElectroLab — punt d'entrada.
 * Encaminador per hash (#/ruta) compatible amb GitHub Pages; les vistes es carreguen a demanda.
 */
import { h, icon, clear, toast } from './ui/dom.js';
import { store, applySettings, setSetting, onSettings, mark } from './state.js';
import { BLOCKS, SPACES } from './data/blocks.js';
import { installDefs } from './art/parts.js';
import { stopAllSound } from './ui/sound.js';

applySettings();
installDefs();
window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', applySettings);

const LEVELS = [['visual', 'Visual'], ['eso', 'ESO'], ['avancat', 'Avançat']];

export const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="1.5" y="1.5" width="29" height="29" rx="7" fill="var(--accent)"/><path d="M17.5 5 L9 18 h6 l-1.5 9 L23 13.5 h-6.2 z" fill="#ffd43b" stroke="#3b2f8f" stroke-width="1.1" stroke-linejoin="round"/></svg>`;

const ROUTES = {
  '': () => import('./views/home.js').then((m) => m.homeView),
  laboratori: () => import('./views/lab.js').then((m) => m.labView),
  simbols: () => import('./views/library.js').then((m) => m.libraryView),
  polimetre: () => import('./views/multimeter.js').then((m) => m.multimeterView),
  demostracions: () => import('./views/demos.js').then((m) => m.demosView),
  taller: () => import('./views/workshop.js').then((m) => m.workshopView),
  avaria: () => import('./views/faults.js').then((m) => m.faultsView),
  reptes: () => import('./views/challenges.js').then((m) => m.challengesView),
  activitats: () => import('./views/activities.js').then((m) => m.activitiesView),
  quadern: () => import('./views/notebook.js').then((m) => m.notebookView),
  formulari: () => import('./views/formulari.js').then((m) => m.formulariView),
  ajustos: () => import('./views/settings.js').then((m) => m.settingsView),
};
for (const b of BLOCKS) ROUTES[b.id] = () => import(`./views/${b.id}.js`).then((m) => m.default);

/* ---------- Capçalera ---------- */
const crumb = h('div', { class: 'crumb', 'aria-live': 'polite' });
const sidebar = h('nav', { class: 'sidebar', id: 'sidebar', 'aria-label': 'Continguts de la unitat' });

function buildSidebar() {
  const items = [h('h4', {}, 'Unitat'), h('a', { href: '#/', 'data-route': '' }, icon('house'), 'Inici')];
  for (const b of BLOCKS) {
    items.push(h('a', { href: `#/${b.id}`, 'data-route': b.id, title: b.title }, h('span', { class: 'n' }, b.n), b.short));
  }
  items.push(h('h4', {}, 'Espais'));
  for (const s of SPACES) items.push(h('a', { href: `#/${s.id}`, 'data-route': s.id }, icon(s.icon), s.title));
  items.push(h('h4', {}, 'Ajustos'));
  items.push(h('a', { href: '#/ajustos', 'data-route': 'ajustos' }, icon('gear'), 'Accessibilitat i dades'));
  sidebar.replaceChildren(...items);
}

function header() {
  const levelBtns = LEVELS.map(([v, t]) => h('button', {
    type: 'button', 'aria-pressed': String(store.settings.level === v), title: `Nivell ${t}`,
    onclick: () => setSetting('level', v),
  }, t));
  const themeBtn = h('button', { class: 'icon-btn', 'aria-label': 'Canvia entre tema clar i fosc', title: 'Tema clar / fosc' });
  const paintTheme = () => themeBtn.replaceChildren(icon(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon'));
  themeBtn.addEventListener('click', () => { setSetting('theme', document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); paintTheme(); });
  paintTheme();
  const soundBtn = h('button', { class: 'icon-btn', 'aria-label': 'Activa o silencia el so', title: 'So del brunzidor' });
  const paintSound = () => soundBtn.replaceChildren(icon(store.settings.sound ? 'sound' : 'mute'));
  soundBtn.addEventListener('click', () => { setSetting('sound', !store.settings.sound); if (!store.settings.sound) stopAllSound(); paintSound(); toast(store.settings.sound ? 'So activat' : 'So silenciat'); });
  paintSound();
  const resetBtn = h('button', { class: 'icon-btn', 'aria-label': 'Reinicia aquesta pàgina', title: 'Reinicia aquesta pàgina (torna a començar les simulacions i l\'activitat)' }, icon('reset'));
  resetBtn.addEventListener('click', () => { reloadView(); toast('Pàgina reiniciada'); });
  const fsBtn = h('button', { class: 'icon-btn', 'aria-label': 'Pantalla completa (pissarra digital)', title: 'Pantalla completa' }, icon('expand'));
  fsBtn.addEventListener('click', togglePresent);
  const menuBtn = h('button', { class: 'icon-btn menu-btn', 'aria-label': 'Menú', 'aria-expanded': 'false', 'aria-controls': 'sidebar' }, icon('menu'));
  menuBtn.addEventListener('click', () => { const open = sidebar.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', String(open)); });
  sidebar.addEventListener('click', (e) => { if (e.target.closest('a')) { sidebar.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); } });
  onSettings((k, v) => {
    if (k === 'level') levelBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(LEVELS[i][0] === v)));
    if (k === 'theme') paintTheme();
  });
  return h('header', { class: 'app-header' },
    menuBtn,
    h('a', { class: 'brand', href: '#/', 'aria-label': 'ElectroLab, inici' }, h('span', { html: LOGO, style: { display: 'inline-flex', width: '30px', height: '30px' } }), h('span', { class: 'name' }, 'ElectroLab')),
    crumb,
    h('div', { class: 'header-tools' },
      h('div', { class: 'level-switch', role: 'group', 'aria-label': 'Nivell de dificultat' }, levelBtns),
      resetBtn, soundBtn, themeBtn, fsBtn));
}

/** Torna a construir la pàgina actual des de zero (sense perdre el progrés desat). */
export function reloadView() { route(true); }

export function togglePresent() {
  const on = !document.body.classList.contains('presenting');
  document.body.classList.toggle('presenting', on);
  if (on) document.documentElement.requestFullscreen?.().catch(() => {});
  else if (document.fullscreenElement) document.exitFullscreen?.();
  if (on) toast('Mode pissarra: prem Esc per sortir');
  window.dispatchEvent(new Event('resize'));
}
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement) document.body.classList.remove('presenting');
  window.dispatchEvent(new Event('resize'));
});

const app = document.getElementById('app');
buildSidebar();
app.replaceChildren(
  h('a', { class: 'skip-link', href: '#main' }, 'Salta al contingut'),
  header(),
  h('div', { class: 'shell' }, sidebar, h('main', { id: 'main', tabindex: '-1' })),
);
const main = document.getElementById('main');
let cleanup = null;
let lastKey = null;
let seq = 0;

function parse() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, qs] = raw.split('?');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  const query = Object.fromEntries(new URLSearchParams(qs || ''));
  return { parts, query, key: raw };
}

export function setCrumb(...items) {
  crumb.replaceChildren(...items.flatMap((t, i) => [i ? h('span', { 'aria-hidden': 'true' }, '›') : null, i === items.length - 1 ? h('b', {}, t) : h('span', {}, t)]).filter(Boolean));
}

async function route(force = false) {
  const { parts, query, key } = parse();
  if (!force && key === lastKey) return;
  const samePage = lastKey != null && lastKey.split('/')[0] === key.split('/')[0] && !force;
  lastKey = key;
  const my = ++seq;
  const [first = '', ...rest] = parts;
  sidebar.querySelectorAll('a').forEach((a) => a.setAttribute('aria-current', a.dataset.route === first ? 'page' : 'false'));
  const loader = ROUTES[first];
  document.querySelector('.shell')?.classList.toggle('wide', first === 'laboratori' || (['taller', 'avaria', 'demostracions', 'reptes'].includes(first) && rest.length > 0));
  try { cleanup?.(); } catch (e) { console.error(e); }
  cleanup = null;
  stopAllSound();
  if (!loader) {
    clear(main).append(h('div', { class: 'lesson' }, h('h1', {}, 'Pàgina no trobada'), h('a', { class: 'btn', href: '#/' }, 'Torna a l\'inici')));
    return;
  }
  let view;
  try { view = await loader(); } catch (e) {
    console.error(e);
    clear(main).append(h('div', { class: 'lesson' }, h('h1', {}, 'No s\'ha pogut carregar aquesta pàgina'), h('p', {}, 'Comprova la connexió i torna-ho a provar.')));
    return;
  }
  if (my !== seq) return;
  clear(main);
  const titles = Object.fromEntries([...BLOCKS.map((b) => [b.id, b.short]), ...SPACES.map((s) => [s.id, s.title]), ['ajustos', 'Ajustos']]);
  document.title = first ? `${titles[first] || 'ElectroLab'} · ElectroLab` : 'ElectroLab — Laboratori interactiu d\'electricitat';
  setCrumb(first ? titles[first] : 'Inici');
  mark('visited', first || 'inici');
  try {
    const r = view(main, rest, query);
    cleanup = typeof r === 'function' ? r : null;
  } catch (e) {
    console.error(e);
    main.append(h('div', { class: 'lesson' }, h('p', { class: 'issue' }, 'S\'ha produït un error en aquesta pàgina.')));
  }
  if (!samePage) window.scrollTo(0, 0);
  main.querySelector('.view-enter')?.classList.add('view-enter');
}

window.addEventListener('hashchange', () => route());
onSettings((k) => { if (k === 'level' || k === 'alt') route(true); });
route(true);

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
