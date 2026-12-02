/** Accessibilitat, preferències i gestió de les dades locals. */
import { h, toast } from '../ui/dom.js';
import { intro, panel, modelNote } from './common.js';
import { store, setSetting, resetProgress, exportAll, importAll } from '../state.js';
import { seg } from '../ui/controls.js';
import { downloadText } from '../ui/files.js';

export function settingsView(main) {
  const s = store.settings;
  const row = (label, el, help) => h('div', { class: 'set-row' }, h('div', {}, h('b', {}, label), help ? h('small', {}, help) : null), el);
  const sg = (k, opts) => seg({ options: opts.map(([value, label]) => ({ value, label })), value: s[k], onchange: (v) => setSetting(k, v) }).el;
  const vol = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: s.volume, 'aria-label': 'Volum' });
  vol.addEventListener('change', () => setSetting('volume', +vol.value));
  main.append(h('div', { class: 'lesson view-enter' }, intro('Accessibilitat i dades', 'Ajusta l\'aplicació a les teves necessitats.'),
    h('div', { class: 'settings-grid' },
      panel('Visualització',
        row('Tema', sg('theme', [[null, 'Automàtic'], ['light', 'Clar'], ['dark', 'Fosc']])),
        row('Mida del text', sg('textScale', [[0.9, 'Petita'], [1, 'Normal'], [1.15, 'Gran'], [1.3, 'Molt gran']])),
        row('Contrast', sg('contrast', [['normal', 'Normal'], ['high', 'Alt']])),
        row('Animacions', sg('motion', [['auto', 'Automàtic'], ['reduced', 'Reduïdes'], ['full', 'Completes']]), 'Amb animacions reduïdes, el corrent es mostra amb fletxes fixes.'),
        row('Símbols', sg('alt', [[false, 'Normalitzats'], [true, 'Dels apunts (no normalitzats)']]), 'Afecta els interruptors, polsadors i commutadors.')),
      panel('Nivell', row('Nivell de dificultat', sg('level', [['visual', 'Visual'], ['eso', 'ESO'], ['avancat', 'Avançat']]), 'Visual: textos breus i circuits senzills. ESO: tots els continguts. Avançat: ampliacions.')),
      panel('So', row('So del brunzidor i del polímetre', sg('sound', [[true, 'Activat'], [false, 'Silenciat']])), row('Volum', vol)),
      panel('Les meves dades',
        h('p', {}, 'El progrés, els circuits desats i el quadern es guarden només en aquest navegador. No hi ha comptes ni s\'envia res a cap servidor.'),
        h('div', { class: 'act-actions' },
          h('button', { class: 'btn', onclick: () => downloadText('electrolab-copia.json', JSON.stringify(exportAll()), 'application/json') }, 'Descarrega una còpia'),
          h('button', { class: 'btn', onclick: () => { const i = h('input', { type: 'file', accept: '.json' }); i.addEventListener('change', async () => { try { importAll(JSON.parse(await i.files[0].text())); toast('Dades recuperades'); } catch (e) { toast(e.message); } }); i.click(); } }, 'Recupera una còpia'),
          h('button', { class: 'btn', onclick: () => { if (confirm('Segur que vols esborrar tot el progrés de les activitats?')) { resetProgress(); toast('Progrés esborrat'); } } }, 'Esborra el progrés'))),
      modelNote('ElectroLab · Tecnologia i Digitalització, 2n d\'ESO. Sense publicitat ni rastrejadors. Funciona sense connexió un cop carregat.'))));
}
