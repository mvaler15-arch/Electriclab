/** Textos de l'estat del circuit i de les incidències detectades pel motor. */
import { PARTS } from '../art/parts.js';

export function statusOf(res) {
  switch (res?.status) {
    case 'closed': return ['Circuit tancat: circula corrent', 'ok'];
    case 'open': return ['Circuit obert: no circula corrent', 'off'];
    case 'short': return ['Curtcircuit!', 'bad'];
    case 'conflict': return ['Fonts incompatibles', 'bad'];
    case 'empty': return ['Falta un generador', 'off'];
    default: return ['—', 'off'];
  }
}

const name = (model, id) => { const c = model.comp(id); return c ? `${PARTS[c.type].name.toLowerCase()} ${c.id}` : id; };

export function issueText(model, i) {
  const n = name(model, i.ids[0]);
  switch (i.type) {
    case 'short': return ['Curtcircuit: hi ha un camí sense cap receptor entre els borns de la font. La intensitat es dispara (a la realitat, només la limita la resistència interna de la pila i dels cables): la pila s\'escalfa i es descarrega. Obre aquest camí.', 'bad'];
    case 'ammeterShort': return ['L\'amperímetre està connectat en paral·lel amb la font. Un amperímetre gairebé no té resistència: es comporta com un cable i provoca un curtcircuit. Connecta\'l en sèrie, obrint el circuit i intercalant-lo.', 'bad'];
    case 'sourceConflict': return ['Hi ha fonts de tensions diferents connectades en paral·lel: una força corrent cap a l\'altra. Això no s\'ha de fer amb piles reals.', 'bad'];
    case 'highCurrent': return [`La ${n} subministra més de 3 A: és massa per a una pila petita. Augmenta la resistència del circuit.`, 'warn'];
    case 'reverseCharge': return [`El corrent entra per al born + de la ${n}: una altra font la força en sentit contrari.`, 'warn'];
    case 'overvoltage': return [`La ${n} rep més tensió de la nominal: brilla massa i es pot fondre.`, 'warn'];
    case 'ledOvercurrent': return [`El ${n} supera la seva intensitat màxima. Posa-hi una resistència en sèrie.`, 'warn'];
    case 'resistorHot': return [`El ${n} dissipa més potència de la que admet i s'escalfa massa.`, 'warn'];
    default: return ['Situació no prevista pel model.', 'warn'];
  }
}

export function eventText(model, e) {
  const n = name(model, e.id);
  switch (e.type) {
    case 'burnt': return e.ctype === 'led' ? `El LED ${e.id} s'ha cremat per excés d'intensitat.` : `La bombeta ${e.id} s'ha fos per excés de tensió.`;
    case 'fuseBlown': return `El fusible ${e.id} s'ha fos i ha obert el circuit. Cal substituir-lo.`;
    case 'breakerTrip': return e.cause === 'magnetic' ? `El PIA ${e.id} ha saltat a l'instant (disparament magnètic per curtcircuit).` : `El PIA ${e.id} ha saltat per sobrecàrrega (disparament tèrmic).`;
    default: return n;
  }
}
