/**
 * Validació funcional de muntatges: comprova el COMPORTAMENT elèctric (no la posició a la pantalla).
 * Prova totes les combinacions rellevants dels elements de control sobre una còpia del circuit.
 */
import { solve } from './solver.js';

const clone = (c) => JSON.parse(JSON.stringify(c));
const comp = (c, id) => c.components.find((x) => x.id === id);

function setControl(c, id, v) {
  const k = comp(c, id); if (!k) return;
  if (k.type === 'switch') k.state.closed = !!v;
  else if (k.type === 'pushNO' || k.type === 'pushNC') k.state.pressed = !!v;
  else if (k.type === 'changeover' || k.type === 'crossover') k.state.pos = v ? 1 : 0;
}
function* combos(ids) {
  const n = ids.length;
  for (let m = 0; m < (1 << n); m++) yield Object.fromEntries(ids.map((id, i) => [id, (m >> i) & 1]));
}
function run(circuit, st) {
  const c = clone(circuit);
  for (const [id, v] of Object.entries(st)) setControl(c, id, v);
  return solve(c);
}
const on = (r, id) => !!r.comp[id]?.on;
const isShort = (r) => r.status === 'short' || r.status === 'conflict';

export function missing(circuit, ids) { return ids.filter((id) => !comp(circuit, id)); }

/**
 * Regles disponibles (spec.kind):
 *  follows  · el receptor «out» està encès quan el control «ctl» està en l'estat «when» (1 o 0), i apagat en l'altre
 *  toggles  · accionar qualsevol dels «ctls» inverteix l'estat de «out» (en totes les combinacions)
 *  alternate· amb el commutador «ctl», «outs[0]» i «outs[1]» s'encenen alternativament
 *  reverse  · el motor «out» gira en sentits oposats en les dues posicions de «ctl» (amb «enable» tancat si n'hi ha)
 *  series   · tots els «outs» encesos amb la mateixa intensitat; si se\'n fon un, s\'apaguen tots
 *  parallel · tots els «outs» encesos; si se\'n fon un, els altres continuen encesos
 *  mixed    · tots encesos; per «main» hi passa la suma de les intensitats de «branches»
 *  meter    · l\'instrument «meter» marca «value» (± tol) i, si cal, el receptor «out» està encès
 *  fuse     · el fusible «fuse» porta tota la intensitat de la font i el receptor «out» està encès
 */
export function validate(circuit, spec) {
  const need = missing(circuit, spec.need || []);
  if (need.length) return { ok: false, msg: `Falten components: ${need.join(', ')}.` };
  const fail = (msg) => ({ ok: false, msg });
  const ctls = spec.ctls || (spec.ctl ? [spec.ctl] : []);
  for (const st of combos(ctls)) {
    if (isShort(run(circuit, st))) return fail('En alguna posició dels controls hi ha un curtcircuit. Revisa les connexions.');
  }
  switch (spec.kind) {
    case 'follows': {
      const a = run(circuit, { [spec.ctl]: spec.when }); const b = run(circuit, { [spec.ctl]: spec.when ? 0 : 1 });
      if (!on(a, spec.out)) return fail(`Quan ${spec.when ? 'actives' : 'deixes en repòs'} ${spec.ctl}, ${spec.out} hauria de funcionar.`);
      if (on(b, spec.out)) return fail(`${spec.out} hauria d'estar aturat en l'altra posició de ${spec.ctl}.`);
      return { ok: true };
    }
    case 'toggles': {
      let any = false;
      for (const st of combos(ctls)) {
        const r0 = on(run(circuit, st), spec.out); any ||= r0;
        for (const id of ctls) if (on(run(circuit, { ...st, [id]: st[id] ? 0 : 1 }), spec.out) === r0) return fail(`Accionar ${id} no sempre canvia l'estat de ${spec.out}.`);
      }
      if (!any) return fail(`${spec.out} no s'encén mai.`);
      return { ok: true };
    }
    case 'alternate': {
      const a = run(circuit, { [spec.ctl]: 0 }); const b = run(circuit, { [spec.ctl]: 1 });
      const [x, y] = spec.outs;
      const okA = on(a, x) !== on(a, y); const okB = on(b, x) !== on(b, y);
      if (!okA || !okB || on(a, x) === on(b, x)) return fail('En cada posició del commutador ha d\'estar encesa una sola bombeta, i han d\'anar canviant.');
      return { ok: true };
    }
    case 'reverse': {
      const base = spec.enable ? { [spec.enable]: 1 } : {};
      const a = run(circuit, { ...base, [spec.ctl]: 0 }).comp[spec.out]; const b = run(circuit, { ...base, [spec.ctl]: 1 }).comp[spec.out];
      if (!a?.on || !b?.on) return fail('El motor ha de girar en les dues posicions del commutador.');
      if (a.dir === b.dir) return fail('El motor gira sempre en el mateix sentit: el commutador no inverteix la polaritat.');
      if (spec.enable && run(circuit, { [spec.enable]: 0, [spec.ctl]: 0 }).comp[spec.out]?.on) return fail(`Amb ${spec.enable} obert, el motor s'hauria d'aturar.`);
      return { ok: true };
    }
    case 'series': case 'parallel': {
      const st = spec.closeAll ? Object.fromEntries(ctls.map((x) => [x, 1])) : {};
      const r = run(circuit, st);
      for (const id of spec.outs) if (!on(r, id)) return fail(`${id} no s'encén.`);
      const Is = spec.outs.map((id) => Math.abs(r.comp[id].I));
      const c2 = clone(circuit); for (const [id, v] of Object.entries(st)) setControl(c2, id, v);
      comp(c2, spec.outs[0]).props.fault = 'open';
      const r2 = solve(c2);
      const othersOn = spec.outs.slice(1).every((id) => on(r2, id));
      if (spec.kind === 'series') {
        if (Math.max(...Is) - Math.min(...Is) > 1e-3 * Math.max(...Is) || othersOn) return fail('Les bombetes no estan en sèrie: haurien de formar un sol camí.');
      } else if (!othersOn) return fail('Les bombetes no estan en paral·lel: si se\'n fon una, les altres haurien de continuar enceses.');
      return { ok: true };
    }
    case 'mixed': {
      const r = run(circuit, {});
      for (const id of [spec.main, ...spec.branches]) if (!on(r, id)) return fail(`${id} no s'encén.`);
      const Im = Math.abs(r.comp[spec.main].I); const Ib = spec.branches.reduce((s, id) => s + Math.abs(r.comp[id].I), 0);
      if (Math.abs(Im - Ib) > 0.02 * Im) return fail(`Per ${spec.main} hauria de passar la suma de les intensitats de les branques en paral·lel.`);
      return { ok: true };
    }
    case 'meter': {
      const r = run(circuit, spec.state || {});
      const m = r.meters[spec.meter];
      if (!m) return fail('Falta l\'instrument de mesura.');
      if (m.error === 'powered') return fail('L\'ohmímetre està connectat a un circuit alimentat: desconnecta el component.');
      if (r.issues.some((i) => i.type === 'ammeterShort')) return fail('L\'amperímetre està en paral·lel amb la font: curtcircuit! Connecta\'l en sèrie.');
      if (spec.out && !on(r, spec.out)) return fail(`${spec.out} hauria d'estar funcionant mentre mesures.`);
      if (m.value == null || !Number.isFinite(m.value) || Math.abs(Math.abs(m.value) - spec.value) > (spec.tol ?? 0.05) * spec.value) return fail(`L'instrument no mesura el que es demana (marca ${m.value === Infinity ? 'OL' : m.value?.toFixed?.(3) ?? '—'}).`);
      return { ok: true };
    }
    case 'fuse': {
      const r = run(circuit, Object.fromEntries(ctls.map((x) => [x, 1])));
      if (!on(r, spec.out)) return fail(`${spec.out} no s'encén.`);
      const If = Math.abs(r.comp[spec.fuse].I); const Is = Math.abs(r.comp[spec.source].I);
      if (Math.abs(If - Is) > 1e-3 * Is) return fail('El fusible ha d\'estar en sèrie, al principi del circuit: hi ha de passar tota la intensitat.');
      return { ok: true };
    }
    case 'independent': {
      // cada receptor outs[i] el controla (només) el control ctls[i]
      for (let i = 0; i < spec.outs.length; i++) {
        for (const st of combos(ctls)) {
          if (on(run(circuit, st), spec.outs[i]) !== !!st[ctls[i]]) return fail(`${spec.outs[i]} ha d'estar encès només quan ${ctls[i]} està tancat, independentment dels altres.`);
        }
      }
      return { ok: true };
    }
    case 'protect': {
      const r = run(circuit, Object.fromEntries(ctls.map((x) => [x, 1])));
      const f = comp(circuit, spec.fuse);
      if (!f) return fail('Falta l\'element de protecció.');
      const If = Math.abs(r.comp[spec.fuse]?.I || 0); const Is = Math.abs(r.comp[spec.source].I);
      if (f.state.blown || (f.state.on === false)) return fail('La protecció ha saltat: la seva intensitat nominal és massa petita.');
      if (Is < 1e-6 || Math.abs(If - Is) > 1e-3 * Is) return fail('La protecció ha d\'estar en sèrie amb la font, perquè hi passi tota la intensitat.');
      if (f.props.In > Is * 2.5) return fail(`La protecció de ${f.props.In} A és massa gran per a un circuit de ${Is.toFixed(2)} A: no protegiria res.`);
      for (const id of spec.outs || []) if (!on(r, id)) return fail(`${id} no funciona.`);
      return { ok: true };
    }
    default: return fail('Regla desconeguda.');
  }
}
