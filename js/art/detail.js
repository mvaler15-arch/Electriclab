/**
 * Il·lustracions de l'interior dels components (vista seccionada), en un llenç de 320 × 240.
 * Reaccionen a l'estat del component i al resultat del motor (intensitat, lluminositat, gir...).
 * Els dibuixos són models didàctics simplificats de l'estructura real.
 */
import { screw } from './parts.js';
import { LED_COLORS } from '../engine/models.js';

const VB = '0 0 320 240';
export const DETAIL_VIEWBOX = VB;

const lbl = (x, y, t, tx, ty, anchor = 'start') => `<g class="dlabel"><line x1="${x}" y1="${y}" x2="${tx}" y2="${ty}" stroke="var(--text-3)" stroke-width="1"/><circle cx="${x}" cy="${y}" r="2.2" fill="var(--text-3)"/><text x="${tx + (anchor === 'end' ? -3 : anchor === 'middle' ? 0 : 3)}" y="${ty + 4}" class="xsvg-text" text-anchor="${anchor}">${t}</text></g>`;
const num = (x, y, t) => `<g><circle cx="${x}" cy="${y}" r="9" fill="var(--surface)" stroke="var(--accent)" stroke-width="1.5"/><text x="${x}" y="${y + 4}" text-anchor="middle" class="xsvg-num">${t}</text></g>`;
const spark = (x, y, on) => (on ? `<circle cx="${x}" cy="${y}" r="9" fill="url(#g-spark)" class="part-hl"/>` : '');
function spring(x, y1, y2, w = 16, turns = 7) {
  const step = (y2 - y1) / (turns * 2);
  let d = `M${x} ${y1}`;
  for (let i = 0; i < turns * 2; i++) d += ` L${x + (i % 2 ? -w / 2 : w / 2)} ${y1 + step * (i + 0.5)}`;
  d += ` L${x} ${y2}`;
  return `<path d="${d}" fill="none" stroke="url(#g-spring)" stroke-width="3" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#5f6773" stroke-width=".7" opacity=".6"/>`;
}
/** Marcadors de corrent sobre un camí (sentit convencional; animació CSS). */
function flow(d, I, opts = {}) {
  if (!I || Math.abs(I) < 1e-6) return '';
  const dur = (16 / (18 + 46 * Math.log10(1 + Math.abs(I) * 1000))).toFixed(3);
  return `<path d="${d}" class="flow conv" style="animation-duration:${dur}s;animation-direction:${I > 0 ? 'normal' : 'reverse'}"/>`
    + (opts.electrons ? `<path d="${d}" class="flow elec" style="display:inline;animation-duration:${(dur * 1.6).toFixed(3)}s;animation-direction:${I > 0 ? 'reverse' : 'normal'}"/>` : '');
}
const housing = (x, y, w, hh) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="6" fill="url(#p-hatch)" stroke="#6b7380" stroke-width="1.2"/><rect x="${x + 10}" y="${y + 10}" width="${w - 20}" height="${hh - 20}" rx="3" fill="#f3f5f8" stroke="#9aa2ad"/>`;
const terminalOut = (x, y, side) => `<rect x="${side < 0 ? x - 26 : x}" y="${y - 4}" width="26" height="8" fill="url(#g-copper)"/>${screw(side < 0 ? x - 30 : x + 30, y, 8)}`;

export const DETAIL = {
  /* ---------- Polsadors ---------- */
  pushNO(c, r, o = {}) {
    const p = c.state.pressed;
    const dy = p ? 26 : 0;
    const closed = p && c.props.fault !== 'stuckOpen';
    const I = r?.I || 0;
    const by = 122 + dy; // pont mòbil
    return `${housing(70, 60, 180, 160)}
      <rect x="140" y="${18 + dy}" width="40" height="${p ? 16 : 26}" rx="6" fill="#2fbf55" stroke="#1d7a33"/><rect x="136" y="${40 + (p ? 10 : 0) + dy * 0}" width="48" height="6" rx="2" fill="#1d7a33"/>
      <rect x="153" y="${44 + dy * 0.6}" width="14" height="${by - 44 - dy * 0.6}" fill="#cfd4db" stroke="#8d96a3"/>
      ${spring(160, by + 6, 208, 22, 6)}
      <rect x="92" y="150" width="46" height="9" fill="url(#g-copper)" stroke="#8a4b12" stroke-width=".6"/><rect x="182" y="150" width="46" height="9" fill="url(#g-copper)" stroke="#8a4b12" stroke-width=".6"/>
      <rect x="98" y="141" width="12" height="9" rx="2" fill="#b0b8c2"/><rect x="210" y="141" width="12" height="9" rx="2" fill="#b0b8c2"/>
      <rect x="96" y="${by}" width="128" height="10" rx="2" fill="url(#g-copper)" stroke="#8a4b12" stroke-width=".7"/>
      <rect x="98" y="${by + 10}" width="12" height="7" rx="2" fill="#b0b8c2"/><rect x="210" y="${by + 10}" width="12" height="7" rx="2" fill="#b0b8c2"/>
      ${terminalOut(92, 154.5, -1)}${terminalOut(228, 154.5, 1)}
      ${spark(104, 147, closed && Math.abs(I) > 1e-4)}${spark(216, 147, closed && Math.abs(I) > 1e-4)}
      ${closed ? flow('M40 154.5 L104 154.5 L104 ' + (by + 5) + ' L216 ' + (by + 5) + ' L216 154.5 L280 154.5', I, o) : ''}
      ${o.labels !== false ? `${lbl(160, 28 + dy, 'Polsador', 230, 28, 'start')}${lbl(150, 196, 'Molla de retrocés', 300, 230, 'end')}${lbl(104, 145, 'Contactes', 64, 112, 'end')}${lbl(160, by + 5, 'Pont mòbil', 64, 84, 'end')}` : ''}
      ${num(10, 154, 1)}${num(310, 154, 2)}`;
  },
  pushNC(c, r, o = {}) {
    const p = c.state.pressed;
    const dy = p ? 26 : 0;
    const closed = !p && c.props.fault !== 'stuckOpen';
    const I = r?.I || 0;
    const by = 159 + dy;
    return `${housing(70, 60, 180, 160)}
      <rect x="140" y="${18 + dy}" width="40" height="${p ? 16 : 26}" rx="6" fill="#e03131" stroke="#9b1c1c"/><rect x="136" y="44" width="48" height="6" rx="2" fill="#9b1c1c"/>
      <rect x="153" y="${46 + dy * 0.5}" width="14" height="${by - 46 - dy * 0.5}" fill="#cfd4db" stroke="#8d96a3"/>
      ${spring(160, by + 10, 210, 22, 4)}
      <rect x="92" y="140" width="46" height="9" fill="url(#g-copper)" stroke="#8a4b12" stroke-width=".6"/><rect x="182" y="140" width="46" height="9" fill="url(#g-copper)" stroke="#8a4b12" stroke-width=".6"/>
      <rect x="98" y="149" width="12" height="8" rx="2" fill="#b0b8c2"/><rect x="210" y="149" width="12" height="8" rx="2" fill="#b0b8c2"/>
      <rect x="96" y="${by}" width="128" height="10" rx="2" fill="url(#g-copper)" stroke="#8a4b12" stroke-width=".7"/>
      ${terminalOut(92, 144.5, -1)}${terminalOut(228, 144.5, 1)}
      ${closed ? flow(`M40 144.5 L104 144.5 L104 ${by + 5} L216 ${by + 5} L216 144.5 L280 144.5`, I, o) : ''}
      ${spark(104, 157, closed && Math.abs(I) > 1e-4)}${spark(216, 157, closed && Math.abs(I) > 1e-4)}
      ${o.labels !== false ? `${lbl(160, 28 + dy, 'Polsador', 230, 28)}${lbl(160, 196, 'Molla', 240, 206)}${lbl(104, 151, 'Contactes', 64, 112, 'end')}${lbl(150, by + 5, 'Pont (empès cap amunt)', 64, 214, 'end')}` : ''}
      ${num(10, 144, 1)}${num(310, 144, 2)}`;
  },
  /* ---------- Interruptor ---------- */
  switch(c, r, o = {}) {
    const on = c.props.fault === 'stuckOpen' ? false : c.state.closed;
    const ang = c.state.closed ? 24 : -24; // la palanca es queda en la posició
    const I = r?.I || 0;
    const bladeEnd = on ? [214, 166] : [210, 140];
    // La molla de la palanca empeny la làmina: a ON la baixa fins al contacte fix; a OFF l'aixeca.
    const reach = c.state.closed ? 72 : 56;
    return `${housing(70, 74, 180, 146)}
      <rect x="132" y="62" width="56" height="16" rx="3" fill="url(#g-steel)" stroke="#6f7782"/><rect x="146" y="52" width="28" height="12" fill="url(#g-steel-h)"/>
      <g transform="rotate(${ang} 160 92)"><rect x="154" y="14" width="12" height="80" rx="6" fill="url(#g-steel-h)" stroke="#6f7782"/><circle cx="160" cy="92" r="9" fill="#9aa2ad" stroke="#5f6773"/>
        ${spring(160, 98, 92 + reach - 6, 12, 4)}<circle cx="160" cy="${92 + reach}" r="5" fill="#5f6773"/></g>
      <rect x="92" y="170" width="44" height="9" fill="url(#g-copper)"/><rect x="184" y="170" width="44" height="9" fill="url(#g-copper)"/>
      <rect x="208" y="162" width="12" height="8" rx="2" fill="#b0b8c2"/>
      <path d="M110 166 L${bladeEnd[0]} ${bladeEnd[1]}" stroke="#d4874f" stroke-width="7" stroke-linecap="round"/><circle cx="110" cy="166" r="6" fill="#8a4b12"/>
      ${terminalOut(92, 174.5, -1)}${terminalOut(228, 174.5, 1)}
      ${on ? flow(`M40 174.5 L110 174.5 L110 166 L214 166 L214 174.5 L280 174.5`, I, o) : ''}
      ${spark(214, 164, on && Math.abs(I) > 1e-4)}
      ${o.labels !== false ? `${lbl(160, 30, 'Palanca', 226, 26)}${lbl(160, 70, 'Femella', 80, 40, 'end')}${lbl(163, 118, 'Molla d\'acció', 252, 96)}${lbl(214, 166, 'Contacte', 250, 136)}${lbl(70, 140, 'Carcassa', 30, 110, 'middle')}` : ''}
      ${num(10, 174, 1)}${num(310, 174, 2)}
      <text x="214" y="${c.state.closed ? 56 : 16}" class="xsvg-num" text-anchor="middle">${c.state.closed ? 'ON' : ''}</text><text x="106" y="${c.state.closed ? 16 : 56}" class="xsvg-num" text-anchor="middle">${c.state.closed ? '' : 'OFF'}</text>`;
  },
  /* ---------- Commutador ---------- */
  changeover(c, r, o = {}) {
    const pos = c.state.pos;
    const ang = pos ? 22 : -22;
    const k = (r?.contacts || [])[0];
    const I = k ? k.I : 0;
    const tip = pos ? [214, 178] : [214, 122];
    return `${housing(70, 60, 180, 160)}
      <rect x="132" y="48" width="56" height="16" rx="3" fill="url(#g-steel)" stroke="#6f7782"/>
      <g transform="rotate(${-ang} 160 80)"><rect x="152" y="8" width="16" height="76" rx="7" fill="#5b4bc4"/><circle cx="160" cy="80" r="9" fill="#9aa2ad"/>${spring(160, 86, 138, 12, 4)}</g>
      <rect x="92" y="146" width="40" height="9" fill="url(#g-copper)"/>
      <rect x="190" y="112" width="38" height="9" fill="url(#g-copper)"/><rect x="190" y="182" width="38" height="9" fill="url(#g-copper)"/>
      <rect x="206" y="121" width="12" height="6" rx="2" fill="#b0b8c2"/><rect x="206" y="176" width="12" height="6" rx="2" fill="#b0b8c2"/>
      <path d="M112 150 L${tip[0]} ${tip[1]}" stroke="#d4874f" stroke-width="7" stroke-linecap="round"/><circle cx="112" cy="150" r="7" fill="#8a4b12"/>
      ${terminalOut(92, 150.5, -1)}${terminalOut(228, 116.5, 1)}${terminalOut(228, 186.5, 1)}
      ${flow(pos ? `M40 150.5 L112 150 L214 178 L214 186.5 L280 186.5` : `M40 150.5 L112 150 L214 122 L214 116.5 L280 116.5`, I, o)}
      ${spark(tip[0], tip[1], Math.abs(I) > 1e-4)}
      ${o.labels !== false ? `${lbl(112, 150, 'Born comú', 70, 228, 'middle')}${lbl(214, 117, 'Sortida 2', 252, 94)}${lbl(214, 187, 'Sortida 3', 254, 214)}${lbl(165, 136, 'Làmina basculant', 236, 54)}` : ''}
      ${num(10, 150, 1)}${num(310, 116, 2)}${num(310, 186, 3)}`;
  },
  /* ---------- Commutador de creuament ---------- */
  crossover(c, r, o = {}) {
    const pos = c.state.pos;
    const ks = r?.contacts || [];
    const I1 = ks[0]?.I || 0; const I2 = ks[1]?.I || 0;
    const rot = pos ? 90 : 0;
    // Tambor giratori amb dos conductors: paral·lels (1-3, 2-4) o creuats (1-4, 2-3)
    const conductors = pos
      ? '<path d="M-40 -32 L40 32" stroke="#d4874f" stroke-width="9" stroke-linecap="round"/><path d="M-40 32 L40 -32" stroke="#e8590c" stroke-width="9" stroke-linecap="round"/>'
      : '<path d="M-40 -32 L40 -32" stroke="#d4874f" stroke-width="9" stroke-linecap="round"/><path d="M-40 32 L40 32" stroke="#e8590c" stroke-width="9" stroke-linecap="round"/>';
    return `${housing(60, 40, 200, 180)}
      <circle cx="160" cy="130" r="64" fill="#e9ecf2" stroke="#8d96a3" stroke-width="2"/><circle cx="160" cy="130" r="58" fill="none" stroke="#c4cad3" stroke-dasharray="4 4"/>
      <g transform="translate(160 130)">${conductors}</g>
      <circle cx="160" cy="130" r="9" fill="#5b4bc4"/><path d="M160 130 L160 ${pos ? 112 : 112}" stroke="#fff" stroke-width="3" transform="rotate(${rot} 160 130)"/>
      ${['M120 98 L82 98', 'M120 162 L82 162', 'M200 98 L238 98', 'M200 162 L238 162'].map((d) => `<path d="${d}" stroke="#d4874f" stroke-width="8"/>`).join('')}
      ${screw(52, 98, 8)}${screw(52, 162, 8)}${screw(268, 98, 8)}${screw(268, 162, 8)}
      ${pos ? flow('M44 98 L120 98 L200 162 L276 162', I1, o) + flow('M44 162 L120 162 L200 98 L276 98', I2, o)
    : flow('M44 98 L276 98', I1, o) + flow('M44 162 L276 162', I2, o)}
      ${o.labels !== false ? `${lbl(160, 72, pos ? 'Posició creuada: 1-4 i 2-3' : 'Posició directa: 1-3 i 2-4', 160, 24, 'middle')}` : ''}
      ${num(24, 98, 1)}${num(24, 162, 2)}${num(296, 98, 3)}${num(296, 162, 4)}`;
  },
  /* ---------- Fusible ---------- */
  fuse(c, r, o = {}) {
    const blown = c.state.blown;
    const heat = Math.min(1, c.state.heat || 0);
    const I = blown ? 0 : (r?.I || 0);
    const over = r?.over || 0;
    const glow = blown ? 0 : Math.max(heat, Math.min(1, Math.max(0, over - 1)));
    return `<rect x="40" y="100" width="40" height="40" rx="4" fill="url(#g-steel)" stroke="#6f7782"/><rect x="240" y="100" width="40" height="40" rx="4" fill="url(#g-steel)" stroke="#6f7782"/>
      <rect x="76" y="94" width="168" height="52" rx="10" fill="url(#g-glass)" stroke="#9fb2c8" stroke-width="1.5"/>
      ${glow > 0.05 ? `<rect x="84" y="112" width="152" height="16" rx="8" fill="url(#g-heat)" opacity="${glow}"/>` : ''}
      ${blown ? '<path d="M80 120 Q110 112 140 121" stroke="#555" stroke-width="2.4" fill="none"/><path d="M180 121 Q210 128 240 120" stroke="#555" stroke-width="2.4" fill="none"/><ellipse cx="160" cy="119" rx="18" ry="9" fill="#3a3a3a" opacity=".35"/><circle cx="141" cy="124" r="3" fill="#777"/><circle cx="179" cy="117" r="3" fill="#777"/>'
    : `<path d="M80 120 Q120 108 160 120 T240 120" stroke="${glow > 0.4 ? '#ff7a1a' : '#8a8f97'}" stroke-width="${glow > 0.4 ? 3 : 2.2}" fill="none"/>`}
      <rect x="10" y="114" width="32" height="12" fill="url(#g-copper)"/><rect x="278" y="114" width="32" height="12" fill="url(#g-copper)"/>
      ${flow('M10 120 L80 120 Q120 108 160 120 T240 120 L310 120', I, o)}
      <text x="160" y="170" class="xsvg-num" text-anchor="middle">${String(c.props.In).replace('.', ',')} A</text>
      ${o.labels !== false ? `${lbl(160, 112, blown ? 'Filament fos: circuit obert' : 'Filament calibrat', 160, 56, 'middle')}${lbl(60, 104, 'Càpsula metàl·lica', 40, 200, 'start')}${lbl(200, 96, 'Tub de vidre', 230, 66)}` : ''}
      ${num(14, 96, 1)}${num(306, 96, 2)}`;
  },
  /* ---------- Interruptor automàtic (PIA) ---------- */
  breaker(c, r, o = {}) {
    const on = c.state.on;
    const heat = Math.min(1, c.state.heat || 0);
    const I = on ? (r?.I || 0) : 0;
    const over = r?.over || 0;
    const bend = heat * 14;
    const magnetic = over >= 5 || c.state.trip === 'magnetic';
    return `<rect x="70" y="20" width="180" height="210" rx="8" fill="#f3f5f8" stroke="#8d96a3" stroke-width="1.5"/>
      <rect x="140" y="${on ? 24 : 50}" width="40" height="34" rx="4" fill="#2b2f36"/><text x="160" y="${on ? 46 : 72}" text-anchor="middle" class="xsvg-num" style="fill:#fff">${on ? 'ON' : 'OFF'}</text>
      <path d="M95 82 L95 150" stroke="#d4874f" stroke-width="6"/>
      <path d="M95 150 Q${118 + bend} 165 ${118 + bend} 192" stroke="#c0392b" stroke-width="6" fill="none"/><path d="M101 150 Q${124 + bend} 165 ${124 + bend} 192" stroke="#7f8c8d" stroke-width="5" fill="none"/>
      ${heat > 0.05 ? `<ellipse cx="${118 + bend}" cy="172" rx="22" ry="26" fill="url(#g-heat)" opacity="${heat}"/>` : ''}
      <rect x="186" y="128" width="40" height="64" rx="4" fill="none" stroke="#8a4b12" stroke-width="2"/>
      ${Array.from({ length: 7 }, (_, i) => `<ellipse cx="206" cy="${134 + i * 8}" rx="20" ry="4" fill="none" stroke="#d4874f" stroke-width="3"/>`).join('')}
      <rect x="200" y="${magnetic && !on ? 102 : 116}" width="12" height="70" fill="#7c8491"/>
      <path d="M140 95 L${on ? 196 : 186} ${on ? 95 : 74}" stroke="#d4874f" stroke-width="6" stroke-linecap="round"/><rect x="194" y="92" width="22" height="7" fill="url(#g-copper)"/>
      <path d="M95 82 L140 95" stroke="#d4874f" stroke-width="5"/>
      ${terminalOut(70, 214, -1)}${terminalOut(250, 214, 1)}
      <path d="M70 214 L95 214 L95 192" stroke="#d4874f" stroke-width="5" fill="none"/><path d="M216 99 L236 99 L236 214 L250 214" stroke="#d4874f" stroke-width="5" fill="none"/>
      ${on ? flow(`M40 214 L95 214 L95 82 L140 95 L196 95 L236 99 L236 214 L280 214`, I, o) : ''}
      ${o.labels !== false ? `${lbl(118 + bend, 180, 'Bimetall (tèrmic)', 40, 120, 'end')}${lbl(206, 160, 'Bobina (magnètic)', 286, 150)}${lbl(170, 88, 'Contactes', 260, 60)}${lbl(160, 40, 'Palanca de rearmament', 260, 24)}` : ''}
      ${num(12, 214, 1)}${num(308, 214, 2)}`;
  },
  /* ---------- Bombeta ---------- */
  lamp(c, r, o = {}) {
    const b = Math.min(1.4, r?.brightness || 0);
    const burnt = c.state.burnt || c.props.fault === 'open';
    const I = r?.I || 0;
    return `${b > 0.03 ? `<circle cx="160" cy="92" r="${60 + 50 * Math.min(1, b)}" fill="url(#g-glow)" opacity="${Math.min(1, 0.3 + b)}"/>` : ''}
      <path d="M134 150 L134 136 Q96 116 96 86 A64 64 0 1 1 224 86 Q224 116 186 136 L186 150 Z" fill="${b > 0.03 ? `rgba(255,236,150,${0.25 + 0.4 * Math.min(1, b)})` : 'url(#g-glass)'}" stroke="#9fb2c8" stroke-width="1.5"/>
      <path d="M150 150 L150 116 M170 150 L170 116" stroke="#9aa2ad" stroke-width="1.6"/>
      <path d="M150 116 L146 92 M170 116 L174 92" stroke="#9aa2ad" stroke-width="1.4"/>
      ${burnt ? '<path d="M146 92 Q152 80 156 88" stroke="#666" stroke-width="2" fill="none"/><path d="M164 86 Q170 80 174 92" stroke="#666" stroke-width="2" fill="none"/>'
    : `<path d="M146 92 Q149 80 152 92 Q155 80 158 92 Q161 80 164 92 Q167 80 170 92 Q172 84 174 92" stroke="${b > 0.03 ? '#fff6c8' : '#6b6b6b'}" stroke-width="${b > 0.03 ? 3 : 2}" fill="none"/>`}
      <rect x="132" y="150" width="56" height="40" fill="url(#g-steel-h)" stroke="#6f7782"/>
      ${[0, 1, 2, 3].map((i) => `<path d="M132 ${156 + i * 9} L188 ${160 + i * 9}" stroke="#7f8793" stroke-width="2"/>`).join('')}
      <path d="M140 190 L180 190 L170 204 L150 204 Z" fill="#2b2f36"/><circle cx="160" cy="208" r="6" fill="url(#g-brass)"/>
      ${flow('M160 208 L150 150 L150 116 L146 92 Q149 80 152 92 Q155 80 158 92 Q161 80 164 92 Q167 80 170 92 Q172 84 174 92 L170 116 L170 150 L186 168', I, o)}
      ${o.labels !== false ? `${lbl(160, 86, burnt ? 'Filament trencat' : 'Filament de tungstè', 250, 40)}${lbl(110, 70, 'Ampolla de vidre (gas inert)', 70, 20, 'start')}${lbl(152, 132, 'Fils de suport', 70, 132, 'end')}${lbl(186, 165, 'Rosca (contacte)', 250, 168)}${lbl(160, 208, 'Contacte central', 250, 214)}` : ''}`;
  },
  /* ---------- LED ---------- */
  led(c, r, o = {}) {
    const col = (LED_COLORS[c.props.color] || LED_COLORS.vermell).hex;
    const b = c.state.burnt ? 0 : Math.min(1.2, r?.brightness || 0);
    const I = r?.I || 0;
    return `${b > 0.01 ? `<circle cx="160" cy="80" r="${40 + 50 * Math.min(1, b)}" fill="${col}" opacity="${0.15 + 0.35 * Math.min(1, b)}" filter="url(#f-soft)"/>` : ''}
      <path d="M118 150 L118 70 A42 42 0 0 1 202 70 L202 150 Z" fill="${col}" fill-opacity="${b > 0.01 ? 0.5 : 0.25}" stroke="${col}" stroke-width="1.5"/>
      <rect x="112" y="150" width="96" height="10" fill="${col}" fill-opacity=".5"/>
      <path d="M134 230 L134 132 L140 132 L140 118 L150 118" stroke="#9aa2ad" stroke-width="6" fill="none"/>
      <path d="M186 214 L186 128 L176 128 L168 100 L196 100 L190 128" stroke="#9aa2ad" stroke-width="6" fill="#c5cbd3"/>
      <rect x="176" y="92" width="10" height="9" fill="#2a2a2a"/>
      <path d="M150 118 Q160 82 180 92" stroke="#d4a53a" stroke-width="1.6" fill="none"/>
      ${b > 0.01 ? `<circle cx="181" cy="92" r="12" fill="url(#g-spark)"/>` : ''}
      ${c.state.burnt ? '<circle cx="181" cy="94" r="10" fill="#222" opacity=".6"/>' : ''}
      ${flow('M134 230 L134 132 L140 132 L140 118 L150 118 Q160 82 180 92 L186 128 L186 214', I, o)}
      <text x="134" y="244" class="xsvg-num" text-anchor="middle" style="fill:var(--c-voltage)">+</text><text x="186" y="228" class="xsvg-num" text-anchor="middle">−</text>
      ${o.labels !== false ? `${lbl(181, 92, 'Xip semiconductor', 250, 70)}${lbl(160, 40, 'Encapsulat d\'epoxi (lent)', 70, 22, 'start')}${lbl(134, 190, 'Ànode (+): pota llarga', 40, 196, 'end')}${lbl(186, 180, 'Càtode (−): pota curta', 250, 186)}${lbl(160, 96, 'Fil d\'unió', 60, 96, 'end')}` : ''}`;
  },
  /* ---------- Pila ---------- */
  battery(c, r, o = {}) {
    const I = r?.I || 0;
    return `<rect x="70" y="70" width="180" height="100" rx="12" fill="#1c2650" stroke="#0f1736"/>
      <rect x="80" y="80" width="160" height="80" rx="6" fill="#9aa2ad"/><rect x="88" y="88" width="144" height="64" rx="4" fill="#3b3b3b"/>
      <rect x="96" y="96" width="128" height="48" rx="3" fill="#1f1f1f"/>
      ${Array.from({ length: 14 }, (_, i) => `<circle cx="${104 + (i % 7) * 18}" cy="${108 + Math.floor(i / 7) * 22}" r="4" fill="#b7bcc4"/>`).join('')}
      <rect x="100" y="117" width="120" height="6" fill="#e8e3d0"/>
      <rect x="250" y="106" width="16" height="28" rx="3" fill="url(#g-brass)"/><path d="M80 120 L54 120" stroke="#a7aeb8" stroke-width="10"/>
      ${flow('M40 120 L80 120 L250 120 L280 120', I, o)}
      <text x="276" y="100" class="xsvg-num" style="fill:var(--c-voltage)">+</text><text x="40" y="100" class="xsvg-num">−</text>
      ${o.labels !== false ? `${lbl(140, 108, 'Zinc (pol −): perd electrons', 150, 40, 'middle')}${lbl(150, 120, 'Separador amb electròlit', 150, 200, 'middle')}${lbl(200, 130, 'Diòxid de manganès (pol +)', 250, 222, 'middle')}` : ''}
      <text x="160" y="235" class="xsvg-text" text-anchor="middle">Energia química → energia elèctrica</text>`;
  },
  /* ---------- Motor ---------- */
  motor(c, r, o = {}) {
    const spin = r?.on ? r.dir : 0;
    const I = r?.I || 0;
    return `<circle cx="160" cy="118" r="96" fill="url(#g-steel)" stroke="#6f7782" stroke-width="2"/><circle cx="160" cy="118" r="84" fill="#eef0f3"/>
      <path d="M86 70 A84 84 0 0 0 86 166 L106 150 A60 60 0 0 1 106 86 Z" fill="#d6336c"/><text x="98" y="122" class="xsvg-num" style="fill:#fff">N</text>
      <path d="M234 70 A84 84 0 0 1 234 166 L214 150 A60 60 0 0 0 214 86 Z" fill="#1f6feb"/><text x="216" y="122" class="xsvg-num" style="fill:#fff">S</text>
      <g class="rotor" data-spin="${spin}" data-speed="${r?.speed || 0}" style="transform-origin:160px 118px">
        <rect x="118" y="108" width="84" height="20" rx="4" fill="#9aa2ad"/>${Array.from({ length: 6 }, (_, i) => `<line x1="${124 + i * 14}" y1="106" x2="${124 + i * 14}" y2="130" stroke="#d4874f" stroke-width="5"/>`).join('')}
        <circle cx="160" cy="118" r="8" fill="#5f6773"/></g>
      ${spin ? `<path d="M120 40 A60 60 0 0 1 200 40" fill="none" stroke="var(--c-current)" stroke-width="3" marker-${spin > 0 ? 'end' : 'start'}="url(#m-arrow)"/>` : ''}
      <rect x="140" y="214" width="40" height="12" rx="2" fill="#2b2f36"/>
      ${o.labels !== false ? `${lbl(96, 90, 'Imant (estator)', 30, 30, 'start')}${lbl(150, 112, 'Bobina (rotor)', 240, 20)}${lbl(160, 118, 'Eix', 270, 200)}` : ''}
      <text x="160" y="238" class="xsvg-text" text-anchor="middle">${spin ? (spin > 0 ? 'Gira en sentit horari' : 'Gira en sentit antihorari') : 'Aturat'} · ${Math.abs(I) > 1e-4 ? 'energia elèctrica → mecànica' : 'sense corrent'}</text>`;
  },
  /* ---------- Brunzidor ---------- */
  buzzer(c, r, o = {}) {
    const on = r?.on;
    return `<rect x="80" y="90" width="160" height="90" rx="10" fill="url(#g-black)"/>
      <ellipse cx="160" cy="100" rx="70" ry="10" fill="#c9ced6" class="${on ? 'part-hl' : ''}"/><ellipse cx="160" cy="100" rx="40" ry="6" fill="#d4a53a"/>
      <rect x="120" y="120" width="80" height="34" rx="4" fill="#2f9e44"/><text x="160" y="142" class="xsvg-text" text-anchor="middle" style="fill:#fff">oscil·lador</text>
      ${on ? '<g class="waves" stroke="var(--c-energy)" fill="none" stroke-width="3" stroke-linecap="round"><path d="M110 70 q50 -30 100 0"/><path d="M95 50 q65 -40 130 0"/><path d="M80 30 q80 -45 160 0"/></g>' : ''}
      ${o.labels !== false ? `${lbl(200, 100, 'Disc piezoelèctric (vibra)', 250, 196)}${lbl(160, 137, 'Circuit oscil·lador', 60, 210, 'start')}` : ''}
      <text x="160" y="232" class="xsvg-text" text-anchor="middle">${on ? 'Energia elèctrica → energia sonora' : 'En silenci'}</text>`;
  },
  /* ---------- Resistor ---------- */
  resistor(c, r, o = {}) {
    const heat = Math.min(1.4, r?.heat || 0);
    const I = r?.I || 0;
    return `${heat > 0.05 ? `<ellipse cx="160" cy="120" rx="${110 + heat * 20}" ry="${50 + heat * 15}" fill="url(#g-heat)" opacity="${Math.min(1, heat)}"/>` : ''}
      <rect x="20" y="116" width="60" height="8" fill="#b8bec7"/><rect x="240" y="116" width="60" height="8" fill="#b8bec7"/>
      <rect x="80" y="92" width="160" height="56" rx="20" fill="#f1e3c3" stroke="#9d8452"/>
      <rect x="100" y="100" width="120" height="40" fill="#5b3a1e"/>
      ${Array.from({ length: 9 }, (_, i) => `<path d="M${104 + i * 13} 100 L${112 + i * 13} 140" stroke="#e9d2a3" stroke-width="3"/>`).join('')}
      ${flow('M20 120 L300 120', I, o)}
      ${o.labels !== false ? `${lbl(160, 120, 'Pel·lícula de carboni en espiral', 160, 60, 'middle')}${lbl(90, 130, 'Nucli ceràmic', 70, 190, 'middle')}${lbl(260, 120, 'Terminal', 270, 170)}` : ''}
      <text x="160" y="226" class="xsvg-text" text-anchor="middle">${heat > 0.05 ? 'S\'escalfa: energia elèctrica → calor' : 'Dificulta el pas del corrent'}</text>`;
  },
};
