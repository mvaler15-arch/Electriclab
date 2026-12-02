/**
 * ElectroLab — biblioteca gràfica dels components (SVG propi).
 *
 * Per a cada tipus de component:
 *  - terminals: posició de cada born (px, rotació 0). Coincideix en la vista realista i en l'esquema,
 *    de manera que el mateix circuit es pot dibuixar de les dues maneres.
 *  - symbol(c, r, o): símbol normalitzat (UNE-EN 60617) o, amb o.alt, la variant no normalitzada dels apunts.
 *  - real(c, r): representació realista del component muntat sobre una base de taller.
 *  - flow: camí intern del corrent entre borns (per animar-lo també dins del símbol).
 * c = component { type, props, state }, r = resultat del motor per al component (pot faltar).
 */
import { LED_COLORS } from '../engine/models.js';
import { fmt, fmtU } from '../engine/format.js';

/* ---------- Definicions SVG compartides (s'insereixen un sol cop al document) ---------- */
export const DEFS = `
<linearGradient id="g-brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbe7a6"/><stop offset=".5" stop-color="#d4a53a"/><stop offset="1" stop-color="#8f6716"/></linearGradient>
<linearGradient id="g-steel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f5f7"/><stop offset=".45" stop-color="#c3c8d0"/><stop offset="1" stop-color="#7c8491"/></linearGradient>
<linearGradient id="g-steel-h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a929e"/><stop offset=".35" stop-color="#eef0f3"/><stop offset=".7" stop-color="#b9bfc8"/><stop offset="1" stop-color="#737b88"/></linearGradient>
<linearGradient id="g-base" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7f3ea"/><stop offset="1" stop-color="#e2dac9"/></linearGradient>
<linearGradient id="g-base-side" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9bfa9"/><stop offset="1" stop-color="#a99d84"/></linearGradient>
<linearGradient id="g-batt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a4d86"/><stop offset="1" stop-color="#1c2650"/></linearGradient>
<linearGradient id="g-black" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4f58"/><stop offset="1" stop-color="#16181c"/></linearGradient>
<linearGradient id="g-white" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dfe3e8"/></linearGradient>
<linearGradient id="g-copper" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c4682a"/><stop offset=".5" stop-color="#f6b17a"/><stop offset="1" stop-color="#a9541b"/></linearGradient>
<linearGradient id="g-res" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1dcb0"/><stop offset=".5" stop-color="#d9bd85"/><stop offset="1" stop-color="#b59a63"/></linearGradient>
<linearGradient id="g-solar" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2c4b8f"/><stop offset="1" stop-color="#14254f"/></linearGradient>
<linearGradient id="g-lemon" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff39a"/><stop offset="1" stop-color="#f0c419"/></linearGradient>
<radialGradient id="g-glass" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".55" stop-color="#e9f2fb" stop-opacity=".55"/><stop offset="1" stop-color="#b7c9dd" stop-opacity=".55"/></radialGradient>
<radialGradient id="g-glow"><stop offset="0" stop-color="#fffbe0" stop-opacity="1"/><stop offset=".35" stop-color="#ffe066" stop-opacity=".85"/><stop offset="1" stop-color="#ffc400" stop-opacity="0"/></radialGradient>
<radialGradient id="g-heat"><stop offset="0" stop-color="#ff7a1a" stop-opacity=".9"/><stop offset="1" stop-color="#ff7a1a" stop-opacity="0"/></radialGradient>
<radialGradient id="g-spark"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset=".4" stop-color="#ffe26b" stop-opacity=".9"/><stop offset="1" stop-color="#ff9d00" stop-opacity="0"/></radialGradient>
<pattern id="p-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#c9ced6"/><line x1="0" y1="0" x2="0" y2="7" stroke="#9aa2ad" stroke-width="2"/></pattern>
<linearGradient id="g-spring" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8d96a3"/><stop offset=".5" stop-color="#e9ecf0"/><stop offset="1" stop-color="#7c8491"/></linearGradient>
<filter id="f-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
<filter id="f-shadow" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="2" stdDeviation="1.6" flood-color="#000" flood-opacity=".22"/></filter>
<marker id="m-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="context-stroke"/></marker>
`;

export function installDefs() {
  if (document.getElementById('el-defs')) return;
  const holder = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  holder.setAttribute('id', 'el-defs');
  holder.setAttribute('aria-hidden', 'true');
  holder.setAttribute('width', '0'); holder.setAttribute('height', '0');
  holder.style.position = 'absolute';
  holder.innerHTML = `<defs>${DEFS}</defs>`;
  document.body.prepend(holder);
}

/* ---------- Peces de dibuix ---------- */
export const screw = (x, y, r = 6.5) => `<g class="screw"><circle cx="${x}" cy="${y}" r="${r + 1.2}" fill="#6b5420" opacity=".35"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#g-brass)" stroke="#7a5a12" stroke-width=".8"/><path d="M${x - r * 0.62} ${y + r * 0.35} L${x + r * 0.62} ${y - r * 0.35}" stroke="#6b4e10" stroke-width="1.6" stroke-linecap="round"/></g>`;

const base = (x1 = -50, x2 = 50, y1 = -14, y2 = 14) => `<g filter="url(#f-shadow)"><rect x="${x1}" y="${y1 + 3}" width="${x2 - x1}" height="${y2 - y1}" rx="6" fill="url(#g-base-side)"/><rect x="${x1}" y="${y1}" width="${x2 - x1}" height="${y2 - y1}" rx="6" fill="url(#g-base)" stroke="#b9ae96" stroke-width=".8"/></g>`;

/** Signes de polaritat ben visibles al costat dels borns (− a l'esquerra, + a la dreta). */
const polBadges = () => `<g class="pol"><circle cx="-40" cy="19" r="8.5" fill="#2b2f36" stroke="#fff" stroke-width="1.5"/><text x="-40" y="23.5" text-anchor="middle" class="pol-t">−</text><circle cx="40" cy="19" r="8.5" fill="#d62828" stroke="#fff" stroke-width="1.5"/><text x="40" y="23.5" text-anchor="middle" class="pol-t">+</text></g>`;
const lead = (pts, w = 1.8, col = '#9aa2ad') => `<polyline points="${pts}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const strip = (x1, y1, x2, y2) => `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="url(#g-brass)" stroke-width="4.5" stroke-linecap="round"/><path d="M${x1} ${y1} L${x2} ${y2}" stroke="#8f6716" stroke-width=".7" stroke-linecap="round" opacity=".6"/>`;
const tlabel = (x, y, t, cls = 'rl', extra = '') => `<text x="${x}" y="${y}" class="${cls}" text-anchor="middle" ${extra}>${t}</text>`;

/* Colors de les bandes d'un resistor (codi de 4 bandes, tolerància daurada) */
const BAND = ['#111', '#7a4a1e', '#d32f2f', '#f57c00', '#fdd835', '#2e9d43', '#1e5bd6', '#7b3fbf', '#8e8e8e', '#f5f5f5'];
export function resistorBands(R) {
  if (!(R > 0)) return [BAND[0], BAND[0], BAND[0]];
  let exp = Math.floor(Math.log10(R)) - 1;
  let sig = Math.round(R / 10 ** exp);
  if (sig >= 100) { sig = Math.round(sig / 10); exp += 1; }
  if (exp < 0) exp = 0;
  const d1 = Math.floor(sig / 10) % 10; const d2 = sig % 10;
  return [BAND[d1], BAND[d2], BAND[Math.min(9, exp)]];
}

/* ---------- Símbols: peces ---------- */
const L = (x1, y1, x2, y2, w = 2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${w}"/>`;
const leads2 = (inner = 14) => L(-40, 0, -inner, 0) + L(inner, 0, 40, 0);
const dot = (x, y, r = 2.8) => `<circle cx="${x}" cy="${y}" r="${r}" class="fillc"/>`;
const odot = (x, y, r = 2.8) => `<circle cx="${x}" cy="${y}" r="${r}" class="ofill"/>`;

/** Accionador mecànic (línia discontínua + capçal). kind: 'push' (T) o 'latch' (interruptor) */
function actuator(x, yFrom, kind) {
  const top = yFrom - 14;
  let head = '';
  if (kind === 'push') head = L(x - 7, top, x + 7, top) + L(x - 7, top, x - 7, top + 4) + L(x + 7, top, x + 7, top + 4);
  else head = `<polyline points="${x - 7},${top + 4} ${x - 7},${top} ${x + 7},${top}" fill="none" stroke-width="2"/>`;
  return `<line x1="${x}" y1="${yFrom}" x2="${x}" y2="${top}" stroke-width="1.6" stroke-dasharray="3 2.4"/>${head}`;
}

/* ---------- Catàleg ---------- */
const T2 = { a: [-40, 0], b: [40, 0] };
const TPOL = { neg: [-40, 0], pos: [40, 0] };

export const PARTS = {
  battery: {
    name: 'Pila', family: 'generador', terminals: TPOL,
    hit: [-48, -26, 96, 52],
    symbol(c) {
      return `${L(-40, 0, -5, 0)}${L(5, 0, 40, 0)}${L(-5, -8, -5, 8, 5)}${L(5, -16, 5, 16, 2)}`
        + `<text x="16" y="-12" class="sl">+</text><text x="-19" y="-11" class="sl">−</text>`;
    },
    label: (c) => `${fmt(c.props.V, 1)} V`,
    real(c) {
      const dep = c.props.fault === 'depleted';
      return `<g filter="url(#f-shadow)"><rect x="-34" y="-30" width="68" height="44" rx="4" fill="url(#g-batt)"/>
        <rect x="-34" y="-12" width="68" height="12" fill="#f2c230"/><rect x="-34" y="-30" width="68" height="6" rx="3" fill="#56679f" opacity=".7"/></g>
        ${strip(-22, -26, -40, 0)}${strip(22, -26, 40, 0)}
        ${tlabel(0, -2.5, `${fmt(c.props.V, 1)} V`, 'rl rl-dark')}
        <text x="27" y="10" class="rl" fill="#ff7a7a">+</text><text x="-29" y="10" class="rl" fill="#c9d2f0">−</text>
        ${dep ? '<rect x="-30" y="2" width="14" height="8" rx="1.5" fill="#fff" opacity=".9"/><rect x="-29" y="3.5" width="3" height="5" fill="#d62828"/>' : ''}
        ${screw(-40, 0, 5)}${screw(40, 0, 5)}${polBadges()}`;
    },
  },
  supply: {
    name: 'Font d\'alimentació', family: 'generador', terminals: TPOL,
    hit: [-52, -56, 104, 70],
    symbol() {
      return `${L(-40, 0, -16, 0)}${L(16, 0, 40, 0)}<circle cx="0" cy="0" r="16" stroke-width="2" class="nofill"/>${L(-8, -3, 8, -3)}<line x1="-8" y1="3" x2="8" y2="3" stroke-width="2" stroke-dasharray="4 2"/>`
        + `<text x="21" y="-12" class="sl">+</text><text x="-25" y="-11" class="sl">−</text>`;
    },
    label: (c) => `${fmt(c.props.V, 1)} V`,
    real(c) {
      return `<g filter="url(#f-shadow)"><rect x="-50" y="-54" width="100" height="66" rx="6" fill="#d9dde3" stroke="#a7aeb8"/><rect x="-50" y="-54" width="100" height="10" rx="5" fill="#eef0f3"/></g>
        <rect x="-38" y="-40" width="44" height="20" rx="3" fill="#10261c" stroke="#2c3a33"/>
        <text x="-16" y="-25.5" class="lcd" text-anchor="middle">${fmt(c.props.V, 1)}V</text>
        <circle cx="26" cy="-30" r="10" fill="url(#g-black)" stroke="#000" stroke-width=".6"/><line x1="26" y1="-30" x2="${26 + 7 * Math.cos(-2.4 + c.props.V / 12 * 4.8)}" y2="${-30 + 7 * Math.sin(-2.4 + c.props.V / 12 * 4.8)}" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>
        <text x="0" y="-7" class="rl" text-anchor="middle" fill="#59616c">CC 0–12 V</text>
        <circle cx="-40" cy="0" r="7.5" fill="#222"/><circle cx="-40" cy="0" r="4" fill="url(#g-brass)"/>
        <circle cx="40" cy="0" r="7.5" fill="#c62828"/><circle cx="40" cy="0" r="4" fill="url(#g-brass)"/>
        <text x="40" y="-11" class="rl" text-anchor="middle" fill="#c62828">+</text><text x="-40" y="-11" class="rl" text-anchor="middle" fill="#222">−</text>`;
    },
  },
  solar: {
    name: 'Placa fotovoltaica', family: 'generador', terminals: TPOL,
    hit: [-50, -62, 100, 76],
    symbol() {
      return `${L(-40, 0, -5, 0)}${L(5, 0, 40, 0)}${L(-5, -8, -5, 8, 5)}${L(5, -16, 5, 16, 2)}<rect x="-14" y="-22" width="28" height="44" stroke-width="1.6" class="nofill"/>`
        + `<line x1="-30" y1="-34" x2="-16" y2="-22" stroke-width="1.6" marker-end="url(#m-arrow)"/><line x1="-22" y1="-38" x2="-8" y2="-26" stroke-width="1.6" marker-end="url(#m-arrow)"/>`
        + `<text x="19" y="-12" class="sl">+</text>`;
    },
    label: (c) => `${Math.round(c.props.light * 100)} % llum`,
    real(c) {
      const L0 = c.props.light;
      let cells = '';
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) cells += `<rect x="${-40 + i * 20 + 1}" y="${-58 + j * 20 + 1}" width="18" height="18" fill="url(#g-solar)" stroke="#8fa6d8" stroke-width=".5"/><line x1="${-40 + i * 20 + 10}" y1="${-58 + j * 20 + 2}" x2="${-40 + i * 20 + 10}" y2="${-58 + j * 20 + 18}" stroke="#9fb3e0" stroke-width=".4"/>`;
      return `${base(-50, 50, -12, 12)}<g filter="url(#f-shadow)"><rect x="-42" y="-60" width="84" height="44" fill="#c9ced6" rx="2"/>${cells}</g>
        <rect x="-42" y="-60" width="84" height="44" fill="#fff" opacity="${0.25 * L0}"/>
        ${lead('-30,-16 -30,-6 -40,-2')}${lead('30,-16 30,-6 40,-2')}${screw(-40, 0)}${screw(40, 0)}${polBadges()}`;
    },
  },
  lemon: {
    name: 'Cel·la de llimona', family: 'generador', terminals: TPOL,
    hit: [-48, -50, 96, 64],
    symbol() {
      return `${L(-40, 0, -5, 0)}${L(5, 0, 40, 0)}${L(-5, -8, -5, 8, 5)}${L(5, -16, 5, 16, 2)}<text x="16" y="-12" class="sl">+</text><text x="-19" y="-11" class="sl">−</text>`;
    },
    label: (c) => `≈ ${fmt(c.props.V, 1)} V`,
    real() {
      return `<g filter="url(#f-shadow)"><ellipse cx="0" cy="-22" rx="34" ry="24" fill="url(#g-lemon)" stroke="#c9a10e"/><ellipse cx="0" cy="-22" rx="27" ry="18" fill="#fff6b8" stroke="#f3d34a" stroke-width="2"/>
        ${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<line x1="0" y1="-22" x2="${27 * Math.cos(i * Math.PI / 4)}" y2="${-22 + 18 * Math.sin(i * Math.PI / 4)}" stroke="#f3d34a" stroke-width="1.2"/>`).join('')}</g>
        <rect x="10" y="-46" width="7" height="22" fill="url(#g-copper)" rx="1"/><rect x="-17" y="-48" width="5" height="26" fill="url(#g-steel-h)" rx="1"/><circle cx="-14.5" cy="-48" r="4" fill="#b4bac3"/>
        ${lead('13,-46 13,-52 30,-52 40,0', 2, '#c62828')}${lead('-14.5,-50 -14.5,-55 -34,-55 -40,0', 2, '#333')}
        <text x="22" y="-36" class="rl" fill="#8a4b12">Cu</text><text x="-27" y="-36" class="rl" fill="#555">Zn</text>
        ${screw(-40, 0, 5)}${screw(40, 0, 5)}${polBadges()}`;
    },
  },
  resistor: {
    name: 'Resistor', family: 'receptor', terminals: T2,
    hit: [-48, -20, 96, 40],
    symbol() { return `${leads2(18)}<rect x="-18" y="-7" width="36" height="14" stroke-width="2" class="nofill"/>`; },
    label: (c) => fmtU(c.props.R, 'Ω'),
    real(c, r) {
      const [b1, b2, b3] = resistorBands(c.props.R);
      const heat = Math.max(0, Math.min(1.5, r?.heat || 0));
      return `${base()}${lead('-40,0 -24,0', 2.2)}${lead('24,0 40,0', 2.2)}
        ${heat > 0.05 ? `<ellipse cx="0" cy="0" rx="${26 + heat * 6}" ry="${12 + heat * 4}" fill="url(#g-heat)" opacity="${Math.min(1, heat)}"/>` : ''}
        <g filter="url(#f-shadow)"><path d="M-24 -6 Q-24 -9 -20 -9 L-15 -9 Q-12 -7 -9 -7 L9 -7 Q12 -7 15 -9 L20 -9 Q24 -9 24 -6 L24 6 Q24 9 20 9 L15 9 Q12 7 9 7 L-9 7 Q-12 7 -15 9 L-20 9 Q-24 9 -24 6 Z" fill="url(#g-res)" stroke="#9d8452" stroke-width=".7"/></g>
        <rect x="-18" y="-8.6" width="3.4" height="17.2" fill="${b1}"/><rect x="-9" y="-7" width="3.4" height="14" fill="${b2}"/><rect x="-2" y="-7" width="3.4" height="14" fill="${b3}"/><rect x="14" y="-8.6" width="3.4" height="17.2" fill="#c9a227"/>
        ${screw(-40, 0)}${screw(40, 0)}`;
    },
  },
  lamp: {
    name: 'Bombeta', family: 'receptor', terminals: T2, interactive: 'screw',
    hit: [-50, -64, 100, 80],
    symbol(c, r) {
      const b = r?.brightness || 0;
      if (c.state.unscrewed) return `${leads2(14)}<g opacity=".55" transform="translate(0 -9)"><circle cx="0" cy="0" r="14" stroke-width="2" stroke-dasharray="4 3" class="nofill"/>${L(-9.9, -9.9, 9.9, 9.9)}${L(-9.9, 9.9, 9.9, -9.9)}</g><path d="M0 12 v-4 M-3 10 l3 -3 l3 3" stroke-width="1.4" class="nofill"/>`;
      return `${leads2(14)}${b > 0.03 ? `<circle cx="0" cy="0" r="${16 + 10 * Math.min(1, b)}" fill="url(#g-glow)" stroke="none" opacity="${Math.min(1, 0.25 + b)}"/>` : ''}<circle cx="0" cy="0" r="14" stroke-width="2" class="${b > 0.03 ? 'lit' : 'nofill'}"/>${L(-9.9, -9.9, 9.9, 9.9)}${L(-9.9, 9.9, 9.9, -9.9)}`
        + (c.state.burnt || c.props.fault === 'open' ? '<path d="M-6 -20 l4 5 -3 2 5 6" stroke="var(--danger)" stroke-width="1.8" fill="none"/>' : '');
    },
    label: (c) => `${fmt(c.props.Vn, 1)} V · ${fmtU(c.props.R, 'Ω')}`,
    real(c, r) {
      const b = r?.brightness || 0;
      const burnt = c.state.burnt || c.props.fault === 'open';
      const fil = burnt
        ? '<path d="M-5 -30 Q-3 -36 -1 -33" stroke="#555" stroke-width="1.2" fill="none"/><path d="M2 -33 Q4 -36 5 -30" stroke="#555" stroke-width="1.2" fill="none"/>'
        : `<path d="M-5 -24 L-5 -30 Q-4 -36 -2 -32 Q0 -36 2 -32 Q4 -36 5 -30 L5 -24" stroke="${b > 0.03 ? '#fff4c2' : '#6d6d6d'}" stroke-width="${b > 0.03 ? 1.8 : 1.1}" fill="none"/>`;
      return `${base(-50, 50, -14, 14)}${lead('-40,0 -20,0 -14,-6', 2.2)}${lead('40,0 20,0 14,-6', 2.2)}
        <g filter="url(#f-shadow)"><rect x="-18" y="-12" width="36" height="14" rx="3" fill="url(#g-black)"/><rect x="-11" y="-20" width="22" height="10" fill="url(#g-steel-h)"/>
        ${[0, 1, 2].map((i) => `<line x1="-11" y1="${-18 + i * 3}" x2="11" y2="${-17 + i * 3}" stroke="#7f8793" stroke-width=".8"/>`).join('')}</g>
        <g ${c.state.unscrewed ? 'transform="translate(0 -16) rotate(-12 0 -20)"' : ''}>
        ${b > 0.03 ? `<circle cx="0" cy="-36" r="${26 + 26 * Math.min(1, b)}" fill="url(#g-glow)" opacity="${Math.min(1, 0.3 + b * 0.8)}"/>` : ''}
        <path d="M-7 -20 L-7 -24 Q-17 -31 -17 -40 A17 17 0 1 1 17 -40 Q17 -31 7 -24 L7 -20 Z" fill="${b > 0.03 ? `rgba(255,236,150,${0.35 + 0.5 * Math.min(1, b)})` : 'url(#g-glass)'}" stroke="${burnt ? '#6b6b6b' : '#9fb2c8'}" stroke-width="1"/>
        ${burnt ? '<ellipse cx="0" cy="-44" rx="9" ry="6" fill="#3a3a3a" opacity=".35"/>' : ''}
        <line x1="-3" y1="-21" x2="-5" y2="-30" stroke="#888" stroke-width=".8"/><line x1="3" y1="-21" x2="5" y2="-30" stroke="#888" stroke-width=".8"/>${fil}
        <path d="M-10 -49 A12 12 0 0 1 -2 -55" stroke="#fff" stroke-width="2" fill="none" opacity=".8" stroke-linecap="round"/>
        ${c.state.unscrewed ? `<g transform="translate(0 -11)"><rect x="-8" y="-4" width="16" height="8" fill="url(#g-steel-h)"/>${[0, 1].map((i) => `<line x1="-8" y1="${-2 + i * 3}" x2="8" y2="${-1 + i * 3}" stroke="#7f8793" stroke-width=".8"/>`).join('')}</g>` : ''}
        </g>
        ${c.state.unscrewed ? '<path d="M22 -56 a10 10 0 1 1 -4 -8" stroke="var(--accent)" stroke-width="2" fill="none" marker-end="url(#m-arrow)"/>' : ''}
        ${screw(-40, 0)}${screw(40, 0)}`;
    },
  },
  motor: {
    name: 'Motor', family: 'receptor', terminals: T2,
    hit: [-50, -62, 100, 78],
    symbol(c, r) {
      const arr = r?.on ? `<path d="M-11 -22 A20 20 0 0 1 11 -22" fill="none" stroke-width="1.6" marker-${r.dir > 0 ? 'end' : 'start'}="url(#m-arrow)" class="flowc"/>` : '';
      return `${leads2(15)}<circle cx="0" cy="0" r="15" stroke-width="2" class="nofill"/><text x="0" y="5.5" class="sl" text-anchor="middle" font-size="15">M</text>${arr}`;
    },
    label: (c) => `${fmt(c.props.Vn, 1)} V`,
    real(c, r) {
      const spin = r?.on ? r.dir : 0;
      return `${base(-50, 50, -14, 14)}${lead('-40,0 -24,0 -18,-12', 2.2, '#c62828')}${lead('40,0 24,0 18,-12', 2.2, '#222')}
        <g filter="url(#f-shadow)"><rect x="-24" y="-12" width="48" height="8" rx="2" fill="#8b929c"/>
        <circle cx="0" cy="-30" r="23" fill="url(#g-steel)" stroke="#6f7782"/><circle cx="0" cy="-30" r="16" fill="none" stroke="#8a929d" stroke-width="1"/>
        <circle cx="-9" cy="-20" r="2" fill="#555"/><circle cx="9" cy="-20" r="2" fill="#555"/></g>
        <g class="rotor" data-spin="${spin}" data-speed="${r?.speed || 0}" style="transform-origin:0px -30px">
          <g transform="translate(0 -30)">${[0, 120, 240].map((a) => `<path d="M0 0 Q 8 -6 4 -21 Q -3 -21 -4 -8 Z" fill="#1e88e5" stroke="#0d5aa8" stroke-width=".7" transform="rotate(${a})"/>`).join('')}<circle r="4.5" fill="#f2f4f7" stroke="#6f7782"/></g>
        </g>
        ${spin ? `<path d="M-15 -58 A30 30 0 0 1 15 -58" fill="none" stroke="var(--c-current)" stroke-width="2.2" marker-${spin > 0 ? 'end' : 'start'}="url(#m-arrow)"/>` : ''}
        ${screw(-40, 0)}${screw(40, 0)}`;
    },
  },
  buzzer: {
    name: 'Brunzidor', family: 'receptor', terminals: TPOL,
    hit: [-50, -44, 100, 60],
    symbol(c, r) {
      const waves = r?.on ? '<path d="M15 -24 q5 -5 0 -10 M20 -21 q8 -8 0 -16" fill="none" stroke-width="1.5" class="flowc"/>' : '';
      return `${L(-40, 0, -8, 0)}${L(8, 0, 40, 0)}${L(-8, 0, -8, -6)}${L(8, 0, 8, -6)}${L(-13, -6, 13, -6)}<path d="M-11 -6 A11 11 0 0 1 11 -6" stroke-width="2" class="nofill"/>${waves}`
        + `<text x="14" y="12" class="sl">+</text><text x="-19" y="12" class="sl">−</text>`;
    },
    real(c, r) {
      const on = r?.on;
      return `${base(-50, 50, -14, 14)}${lead('-40,0 -16,0 -10,-10', 2.2, '#222')}${lead('40,0 16,0 10,-10', 2.2, '#c62828')}
        <g filter="url(#f-shadow)"><circle cx="0" cy="-20" r="19" fill="url(#g-black)" stroke="#000"/><circle cx="0" cy="-20" r="14" fill="none" stroke="#3a3f47" stroke-width="1.2"/><circle cx="0" cy="-20" r="3" fill="#0b0c0e"/></g>
        <text x="11" y="-29" class="rl" fill="#ddd">+</text>
        ${on ? '<g class="waves" stroke="var(--c-energy)" fill="none" stroke-width="2" stroke-linecap="round"><path d="M24 -32 q7 12 0 24"/><path d="M31 -38 q11 18 0 36"/><path d="M-24 -32 q-7 12 0 24"/><path d="M-31 -38 q-11 18 0 36"/></g>' : ''}
        ${screw(-40, 0)}${screw(40, 0)}`;
    },
  },
  led: {
    name: 'Díode LED', family: 'receptor', terminals: { a: [-40, 0], k: [40, 0] },
    hit: [-50, -62, 100, 78],
    symbol(c, r) {
      const col = (LED_COLORS[c.props.color] || LED_COLORS.vermell).hex;
      const on = r?.on && !c.state.burnt;
      return `${L(-40, 0, -10, 0)}${L(10, 0, 40, 0)}<path d="M-10 -11 L-10 11 L10 0 Z" stroke-width="2" class="nofill" ${on ? `style="fill:${col};fill-opacity:.55"` : ''}/>${L(10, -11, 10, 11)}`
        + `<line x1="0" y1="-12" x2="9" y2="-24" stroke-width="1.5" marker-end="url(#m-arrow)"/><line x1="7" y1="-9" x2="16" y2="-21" stroke-width="1.5" marker-end="url(#m-arrow)"/>`
        + (c.state.burnt ? '<path d="M-4 -20 l4 5 -3 2 5 6" stroke="var(--danger)" stroke-width="1.8" fill="none"/>' : '');
    },
    label: (c) => `LED ${(LED_COLORS[c.props.color] || LED_COLORS.vermell).name}`,
    real(c, r) {
      const col = (LED_COLORS[c.props.color] || LED_COLORS.vermell).hex;
      const b = c.state.burnt ? 0 : Math.min(1.2, r?.brightness || 0);
      const on = b > 0.01;
      return `${base(-50, 50, -14, 14)}${lead('-40,0 -14,0 -4,-6 -4,-20', 2, '#b8bec7')}${lead('40,0 14,0 4,-12 4,-20', 2, '#b8bec7')}
        ${on ? `<circle cx="0" cy="-36" r="${16 + 24 * Math.min(1, b)}" fill="${col}" opacity="${0.18 + 0.4 * Math.min(1, b)}" filter="url(#f-soft)"/>` : ''}
        <g filter="url(#f-shadow)"><rect x="-10" y="-22" width="20" height="3" fill="${col}" opacity=".9"/><path d="M-8 -22 L-8 -40 A8 8 0 0 1 8 -40 L8 -22 Z" fill="${col}" fill-opacity="${on ? 0.95 : 0.55}" stroke="${on ? '#fff' : 'rgba(0,0,0,.25)'}" stroke-width=".8"/></g>
        <path d="M-3 -24 L-3 -33 L1 -33" stroke="#9aa2ad" stroke-width="1.3" fill="none"/><path d="M3 -24 L3 -30 L-1 -31" stroke="#9aa2ad" stroke-width="1.3" fill="none"/>
        <path d="M-5 -42 A5 5 0 0 1 -1 -46" stroke="#fff" stroke-width="1.6" fill="none" opacity=".8"/>
        ${c.state.burnt ? '<circle cx="0" cy="-38" r="5" fill="#2b2b2b" opacity=".6"/>' : ''}
        <text x="-26" y="-6" class="rl" fill="#c62828">+</text><text x="26" y="-6" class="rl">−</text>
        ${screw(-40, 0)}${screw(40, 0)}`;
    },
  },
  switch: {
    name: 'Interruptor', family: 'control', terminals: T2, interactive: 'toggle',
    hit: [-50, -50, 100, 66],
    symbol(c, r, o = {}) {
      const closed = c.state.closed;
      if (o.alt) return `${leads2(14)}${dot(-14, 0)}${dot(14, 0)}${closed ? L(-14, 0, 14, 0, 2.4) : L(-14, 0, 12, -13, 2.4)}`;
      return `${leads2(14)}${closed ? L(-14, 0, 14, 0, 2.2) : L(-14, 0, 13, -12, 2.2)}${L(14, 0, 14, -5)}${actuator(0, closed ? 0 : -6, 'latch')}`;
    },
    real(c) {
      const on = c.state.closed;
      return `${base(-50, 50, -14, 14)}${lead('-40,0 -18,0 -12,-10', 2.2)}${lead('40,0 18,0 12,-10', 2.2)}
        <g filter="url(#f-shadow)"><rect x="-20" y="-44" width="40" height="36" rx="5" fill="url(#g-white)" stroke="#b5bcc6"/></g>
        <rect x="-15" y="-40" width="30" height="28" rx="3" fill="#eef1f4" stroke="#cfd4db"/>
        <rect x="-11" y="${on ? -38 : -27}" width="22" height="13" rx="2.5" fill="${on ? '#2e9d43' : '#9aa1ab'}"/>
        <text x="0" y="${on ? -28.5 : -17.5}" class="rl" text-anchor="middle" fill="#fff">${on ? 'I' : 'O'}</text>
        ${screw(-40, 0)}${screw(40, 0)}`;
    },
  },
  pushNO: {
    name: 'Polsador NO', family: 'control', terminals: T2, interactive: 'momentary',
    hit: [-50, -52, 100, 68],
    symbol(c, r, o = {}) {
      const p = c.state.pressed;
      if (o.alt) return `${leads2(14)}${dot(-14, 0)}${dot(14, 0)}${L(-17, p ? -2 : -9, 17, p ? -2 : -9, 2.6)}${L(0, p ? -2 : -9, 0, p ? -16 : -23, 2)}`;
      return `${leads2(14)}${p ? L(-14, 0, 14, -1, 2.2) : L(-14, 0, 13, -12, 2.2)}${L(14, 0, 14, -5)}${actuator(0, p ? 0 : -6, 'push')}`;
    },
    real(c) {
      const p = c.state.pressed;
      return `${base(-50, 50, -14, 14)}${lead('-40,0 -18,0 -12,-10', 2.2)}${lead('40,0 18,0 12,-10', 2.2)}
        <g filter="url(#f-shadow)"><rect x="-20" y="-46" width="40" height="38" rx="4" fill="#2b2f36"/></g>
        <circle cx="0" cy="-27" r="14" fill="#15171b"/>
        <circle cx="0" cy="-27" r="${p ? 10 : 12}" fill="${p ? '#1d7a33' : '#2fbf55'}" stroke="${p ? '#145c26' : '#7fe39a'}" stroke-width="1.2"/>
        ${p ? '' : '<path d="M-6 -33 A8 8 0 0 1 2 -36" stroke="#c8f5d4" stroke-width="2" fill="none" stroke-linecap="round"/>'}
        <text x="0" y="-23" class="rl" text-anchor="middle" fill="#fff">NO</text>
        ${screw(-40, 0)}${screw(40, 0)}`;
    },
  },
  pushNC: {
    name: 'Polsador NT', family: 'control', terminals: T2, interactive: 'momentary',
    hit: [-50, -52, 100, 68],
    symbol(c, r, o = {}) {
      const p = c.state.pressed;
      if (o.alt) return `${leads2(14)}${dot(-14, 0)}${dot(14, 0)}${L(-17, p ? 8 : 0, 17, p ? 8 : 0, 2.6)}${L(0, p ? 8 : 0, 0, p ? -8 : -16, 2)}`;
      // Contacte normalment tancat: la làmina passa per sota del contacte fix
      return `${leads2(14)}${L(14, 0, 14, 8)}${L(14, 8, 8, 8)}${p ? L(-14, 0, 10, 14, 2.2) : L(-14, 0, 16, 10, 2.2)}${actuator(-1, p ? 6 : 3, 'push')}`;
    },
    real(c) {
      const p = c.state.pressed;
      return `${base(-50, 50, -14, 14)}${lead('-40,0 -18,0 -12,-10', 2.2)}${lead('40,0 18,0 12,-10', 2.2)}
        <g filter="url(#f-shadow)"><rect x="-20" y="-46" width="40" height="38" rx="4" fill="#2b2f36"/></g>
        <circle cx="0" cy="-27" r="14" fill="#15171b"/>
        <circle cx="0" cy="-27" r="${p ? 10 : 12}" fill="${p ? '#9b1c1c' : '#e03131'}" stroke="${p ? '#741515' : '#ff9a9a'}" stroke-width="1.2"/>
        ${p ? '' : '<path d="M-6 -33 A8 8 0 0 1 2 -36" stroke="#ffd0d0" stroke-width="2" fill="none" stroke-linecap="round"/>'}
        <text x="0" y="-23" class="rl" text-anchor="middle" fill="#fff">NT</text>
        ${screw(-40, 0)}${screw(40, 0)}`;
    },
  },
  changeover: {
    name: 'Commutador', family: 'control', terminals: { 1: [-40, 0], 2: [40, -20], 3: [40, 20] }, interactive: 'toggle',
    hit: [-50, -50, 100, 84],
    symbol(c, r, o = {}) {
      const p = c.state.pos;
      const fixed = L(-40, 0, -14, 0) + L(14, -20, 40, -20) + L(14, 20, 40, 20);
      if (o.alt) return `${fixed}${dot(-14, 0)}${dot(14, -20)}${dot(14, 20)}${p ? L(-14, 0, 14, 20, 2.4) : L(-14, 0, 14, -20, 2.4)}<line x1="-14" y1="0" x2="14" y2="${p ? -20 : 20}" stroke-width="1.2" stroke-dasharray="2 3" opacity=".6"/>`;
      return `${fixed}${L(14, -20, 14, -15)}${L(14, 20, 14, 15)}${p ? L(-14, 0, 15, 16, 2.2) : L(-14, 0, 15, -16, 2.2)}${dot(-14, 0, 2.2)}`;
    },
    real(c) {
      const p = c.state.pos;
      return `${base(-50, 50, -34, 34)}${lead('-40,0 -22,0', 2.2)}${lead('40,-20 22,-20', 2.2)}${lead('40,20 22,20', 2.2)}
        <g filter="url(#f-shadow)"><rect x="-22" y="-30" width="44" height="60" rx="5" fill="url(#g-white)" stroke="#b5bcc6"/></g>
        <rect x="-15" y="-24" width="30" height="48" rx="3" fill="#eef1f4" stroke="#cfd4db"/>
        <rect x="-11" y="${p ? 2 : -22}" width="22" height="20" rx="3" fill="#5b4bc4"/>
        <path d="M-5 ${p ? 14 : -10} l5 ${p ? 5 : -5} l5 ${p ? -5 : 5}" stroke="#fff" stroke-width="1.6" fill="none"/>
        <text x="-30" y="-6" class="rl" text-anchor="middle">1</text><text x="30" y="-26" class="rl" text-anchor="middle">2</text><text x="30" y="34" class="rl" text-anchor="middle">3</text>
        ${screw(-40, 0)}${screw(40, -20)}${screw(40, 20)}`;
    },
  },
  crossover: {
    name: 'Commutador de creuament', family: 'control', terminals: { 1: [-40, -20], 2: [-40, 20], 3: [40, -20], 4: [40, 20] }, interactive: 'toggle',
    hit: [-50, -50, 100, 84],
    symbol(c, r, o = {}) {
      const p = c.state.pos;
      const fixed = L(-40, -20, -14, -20) + L(-40, 20, -14, 20) + L(14, -20, 40, -20) + L(14, 20, 40, 20);
      const dots = dot(-14, -20) + dot(-14, 20) + dot(14, -20) + dot(14, 20);
      const con = p ? L(-14, -20, 14, 20, 2.4) + L(-14, 20, 14, -20, 2.4) : L(-14, -20, 14, -20, 2.4) + L(-14, 20, 14, 20, 2.4);
      return `${fixed}${dots}${con}`;
    },
    real(c) {
      const p = c.state.pos;
      return `${base(-50, 50, -34, 34)}${lead('-40,-20 -22,-20', 2.2)}${lead('-40,20 -22,20', 2.2)}${lead('40,-20 22,-20', 2.2)}${lead('40,20 22,20', 2.2)}
        <g filter="url(#f-shadow)"><rect x="-22" y="-30" width="44" height="60" rx="5" fill="url(#g-white)" stroke="#b5bcc6"/></g>
        <rect x="-15" y="-24" width="30" height="48" rx="3" fill="#eef1f4" stroke="#cfd4db"/>
        <rect x="-11" y="${p ? 2 : -22}" width="22" height="20" rx="3" fill="#7a6be0"/>
        ${p ? '<path d="M-5 7 l10 10 M5 7 l-10 10" stroke="#fff" stroke-width="1.8"/>' : '<path d="M-6 -15 h12 M-6 -9 h12" stroke="#fff" stroke-width="1.8"/>'}
        <text x="-31" y="-26" class="rl" text-anchor="middle">1</text><text x="-31" y="34" class="rl" text-anchor="middle">2</text><text x="31" y="-26" class="rl" text-anchor="middle">3</text><text x="31" y="34" class="rl" text-anchor="middle">4</text>
        ${screw(-40, -20)}${screw(-40, 20)}${screw(40, -20)}${screw(40, 20)}`;
    },
  },
  fuse: {
    name: 'Fusible', family: 'proteccio', terminals: T2, interactive: 'replace',
    hit: [-50, -32, 100, 48],
    symbol(c) {
      const blown = c.state.blown;
      return `${leads2(18)}<rect x="-18" y="-7" width="36" height="14" stroke-width="2" class="nofill"/>${blown ? L(-18, 0, -5, 0, 1.6) + L(5, 0, 18, 0, 1.6) + '<path d="M-3 -4 l3 4 -3 4" stroke="var(--danger)" stroke-width="1.4" fill="none"/>' : L(-18, 0, 18, 0, 1.6)}`;
    },
    label: (c) => `${fmt(c.props.In, 2)} A`,
    real(c, r) {
      const blown = c.state.blown;
      const heat = Math.min(1, c.state.heat || 0);
      return `${base(-50, 50, -14, 14)}${lead('-40,0 -30,0', 3)}${lead('40,0 30,0', 3)}
        <g filter="url(#f-shadow)"><rect x="-32" y="-22" width="10" height="20" rx="1" fill="url(#g-steel-h)"/><rect x="22" y="-22" width="10" height="20" rx="1" fill="url(#g-steel-h)"/></g>
        <rect x="-26" y="-20" width="9" height="16" rx="1.5" fill="url(#g-steel)"/><rect x="17" y="-20" width="9" height="16" rx="1.5" fill="url(#g-steel)"/>
        <rect x="-17" y="-19" width="34" height="14" rx="2" fill="url(#g-glass)" stroke="#9fb2c8"/>
        ${heat > 0.05 && !blown ? `<rect x="-15" y="-15" width="30" height="6" fill="url(#g-heat)" opacity="${heat}"/>` : ''}
        ${blown ? '<path d="M-17 -12 L-4 -12 M4 -12 L17 -12" stroke="#555" stroke-width="1.2"/><ellipse cx="0" cy="-12" rx="7" ry="4" fill="#4a4a4a" opacity=".45"/>' : `<path d="M-17 -12 L17 -12" stroke="${heat > 0.3 ? '#ff8a3d' : '#8a8f97'}" stroke-width="1.2"/>`}
        <text x="0" y="9" class="rl" text-anchor="middle">${fmt(c.props.In, 2)} A</text>
        ${screw(-40, 0)}${screw(40, 0)}`;
    },
  },
  breaker: {
    name: 'Interruptor automàtic (PIA)', family: 'proteccio', terminals: T2, interactive: 'reset',
    hit: [-50, -62, 100, 78],
    symbol(c) {
      const on = c.state.on;
      return `${leads2(14)}${on ? L(-14, 0, 14, 0, 2.2) : L(-14, 0, 12, -13, 2.2)}${L(10, -4, 18, 4, 1.6)}${L(10, 4, 18, -4, 1.6)}${actuator(0, on ? 0 : -6, 'latch')}<rect x="-6" y="${on ? -22 : -28}" width="12" height="6" stroke-width="1.2" class="nofill"/>`;
    },
    label: (c) => `${fmt(c.props.In, 1)} A`,
    real(c) {
      const on = c.state.on;
      return `${base(-50, 50, -14, 14)}${lead('-40,0 -22,0', 2.4)}${lead('40,0 22,0', 2.4)}
        <g filter="url(#f-shadow)"><rect x="-22" y="-58" width="44" height="54" rx="3" fill="url(#g-white)" stroke="#b5bcc6"/></g>
        <rect x="-22" y="-36" width="44" height="12" fill="#e9ecef"/><rect x="-8" y="${on ? -54 : -42}" width="16" height="14" rx="2" fill="${on ? '#2b2f36' : '#5b616b'}"/>
        <rect x="-15" y="-31" width="7" height="5" fill="${on ? '#d62828' : '#2e9d43'}"/>
        <text x="6" y="-27" class="rl" text-anchor="middle">C${fmt(c.props.In, 0)}</text>
        <text x="0" y="-9" class="rl" text-anchor="middle" fill="#59616c">${on ? 'ON' : 'OFF'}</text>
        ${screw(-40, 0)}${screw(40, 0)}`;
    },
  },
  ammeter: meterPart('A', 'Amperímetre', '#f2c230'),
  voltmeter: meterPart('V', 'Voltímetre', '#e5383b'),
  ohmmeter: meterPart('Ω', 'Ohmímetre', '#5b4bc4'),
  junction: {
    name: 'Punt d\'unió', family: 'conductor', terminals: { n: [0, 0] },
    hit: [-12, -12, 24, 24],
    symbol() { return '<circle cx="0" cy="0" r="4" class="fillc"/>'; },
    real() { return `<rect x="-9" y="-9" width="18" height="18" rx="3" fill="#cfd5dd" stroke="#8d96a3"/>${screw(0, 0, 5.5)}`; },
  },
};

function meterPart(letter, name, accent) {
  return {
    name, family: 'mesura', terminals: { pos: [-40, 0], com: [40, 0] },
    hit: [-50, -60, 100, 74],
    symbol() {
      return `${leads2(15)}<circle cx="0" cy="0" r="15" stroke-width="2" class="nofill"/><text x="0" y="6" class="sl" text-anchor="middle" font-size="16">${letter}</text><text x="-24" y="-8" class="sl" font-size="12">+</text>`;
    },
    real(c, r, o = {}) {
      const m = o.meter;
      let txt = '----';
      if (m) {
        if (m.error === 'powered') txt = 'ERR';
        else if (m.value === Infinity) txt = '0.L';
        else if (m.value != null) {
          const v = m.value;
          if (m.unit === 'A') txt = Math.abs(v) < 1 ? `${(v * 1000).toFixed(Math.abs(v) < 0.1 ? 1 : 0)}mA` : `${v.toFixed(2)}A`;
          else if (m.unit === 'V') txt = `${v.toFixed(2)}V`;
          else txt = v >= 1000 ? `${(v / 1000).toFixed(2)}kΩ` : `${v.toFixed(1)}Ω`;
        }
      }
      return `${base(-50, 50, -14, 14)}
        <g filter="url(#f-shadow)"><rect x="-30" y="-58" width="60" height="52" rx="6" fill="${accent}"/></g>
        <g data-up="0 -32"><rect x="-26" y="-54" width="52" height="44" rx="4" fill="#2b2f36"/>
        <rect x="-21" y="-50" width="42" height="18" rx="2" fill="#c8d6b0"/>
        <text y="-37" x="0" class="lcd lcd-dark" text-anchor="middle">${txt.replace('.', ',')}</text>
        <text y="-17" x="0" class="rl" text-anchor="middle" fill="#fff" font-size="12">${letter}</text></g>
        ${lead('-40,0 -24,0 -18,-8', 2.4, '#d62828')}${lead('40,0 24,0 18,-8', 2.4, '#222')}
        <circle cx="-40" cy="0" r="7" fill="#d62828"/><circle cx="-40" cy="0" r="3.6" fill="url(#g-brass)"/>
        <circle cx="40" cy="0" r="7" fill="#222"/><circle cx="40" cy="0" r="3.6" fill="url(#g-brass)"/>
        <text x="-40" y="-10" class="rl" text-anchor="middle" fill="#d62828">+</text><text x="40" y="-10" class="rl" text-anchor="middle">COM</text>`;
    },
  };
}

/* ---------- Símbols addicionals per a la biblioteca (no s'usen al laboratori) ---------- */
export const EXTRA_SYMBOLS = {
  acgen: () => `${L(-40, 0, -16, 0)}${L(16, 0, 40, 0)}<circle cx="0" cy="0" r="16" stroke-width="2" class="nofill"/><path d="M-9 0 q4.5 -9 9 0 t9 0" fill="none" stroke-width="2"/>`,
  dcgen: () => `${L(-40, 0, -16, 0)}${L(16, 0, 40, 0)}<circle cx="0" cy="0" r="16" stroke-width="2" class="nofill"/><text x="0" y="-1" class="sl" text-anchor="middle" font-size="13">G</text>${L(-7, 6, 7, 6, 1.6)}`,
  gacgen: () => `${L(-40, 0, -16, 0)}${L(16, 0, 40, 0)}<circle cx="0" cy="0" r="16" stroke-width="2" class="nofill"/><text x="0" y="-1" class="sl" text-anchor="middle" font-size="13">G</text><path d="M-6 7 q3 -5 6 0 t6 0" fill="none" stroke-width="1.6"/>`,
  battery: () => `${L(-40, 0, -17, 0)}${L(17, 0, 40, 0)}${L(-17, -8, -17, 8, 5)}${L(-9, -16, -9, 16)}<line x1="-5" y1="0" x2="5" y2="0" stroke-width="1.6" stroke-dasharray="2 2.5"/>${L(9, -8, 9, 8, 5)}${L(17, -16, 17, 16)}<text x="24" y="-12" class="sl">+</text>`,
  wire: () => L(-40, 0, 40, 0),
  junction: () => `${L(-40, 0, 40, 0)}${L(0, 0, 0, 30)}<circle cx="0" cy="0" r="4" class="fillc"/>`,
  cross: () => `${L(-40, 0, 40, 0)}${L(0, -30, 0, 30)}`,
  crossjoin: () => `${L(-40, 0, 40, 0)}${L(0, -30, 0, 30)}<circle cx="0" cy="0" r="4" class="fillc"/>`,
  earth: () => `${L(0, -30, 0, 4)}${L(-16, 4, 16, 4, 2.4)}${L(-10, 10, 10, 10, 2.4)}${L(-4, 16, 4, 16, 2.4)}`,
  multimeter: () => `${L(-40, 0, -15, 0)}${L(15, 0, 40, 0)}<circle cx="0" cy="0" r="15" stroke-width="2" class="nofill"/><text x="0" y="-1" class="sl" text-anchor="middle" font-size="10">V A</text><text x="0" y="10" class="sl" text-anchor="middle" font-size="10">Ω</text>`,
};

/* ---------- Geometria ---------- */
export function rotPoint([x, y], rot) {
  switch (((rot % 360) + 360) % 360) {
    case 90: return [-y, x];
    case 180: return [-x, -y];
    case 270: return [y, -x];
    default: return [x, y];
  }
}

/** Posició absoluta d'un born. */
export function terminalPos(comp, t) {
  const p = PARTS[comp.type]?.terminals[t];
  if (!p) return [comp.x || 0, comp.y || 0];
  const [dx, dy] = rotPoint(p, comp.rot || 0);
  return [(comp.x || 0) + dx, (comp.y || 0) + dy];
}

/** Direcció cap enfora del born (per traçar cables ortogonals). */
export function terminalDir(comp, t) {
  const p = PARTS[comp.type]?.terminals[t] || [0, 0];
  let d = Math.abs(p[0]) >= Math.abs(p[1]) ? [Math.sign(p[0]) || 1, 0] : [0, Math.sign(p[1]) || 1];
  if (comp.type === 'junction') d = [0, 0];
  return rotPoint(d, comp.rot || 0);
}
