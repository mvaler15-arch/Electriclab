/**
 * Càlculs de xarxes de resistències per agrupacions sèrie/paral·lel (nivell ESO)
 * i fórmules bàsiques. Totes les funcions són pures.
 */

export const series = (...R) => R.reduce((a, b) => a + b, 0);
export const parallel = (...R) => (R.some((r) => r === 0) ? 0 : 1 / R.reduce((a, r) => a + 1 / r, 0));

export const ohm = {
  V: (R, I) => R * I,
  I: (V, R) => (R === 0 ? Infinity : V / R),
  R: (V, I) => (I === 0 ? Infinity : V / I),
};
export const power = (V, I) => V * I;

/** Energia en kWh a partir de la potència en W i el temps en hores. */
export const energyKWh = (P_W, hours) => (P_W / 1000) * hours;
export const cost = (kWh, price) => kWh * price;

/**
 * Arbre de circuit mixt:  { s: [ ...fills ] } sèrie · { p: [ ...fills ] } paral·lel · { r: 'R1', R: 6 } resistència
 * Retorna la resistència equivalent.
 */
export function reqTree(node) {
  if (node.r) return node.R;
  if (node.s) return series(...node.s.map(reqTree));
  if (node.p) return parallel(...node.p.map(reqTree));
  throw new Error('Node d\'arbre no vàlid');
}

/**
 * Resol un circuit mixt donat com a arbre amb una tensió total aplicada.
 * Retorna un mapa nom → { R, V, I, P } i el total.
 */
export function solveTree(node, V) {
  const out = {};
  const walk = (n, Vn) => {
    const R = reqTree(n);
    const I = R === 0 ? 0 : Vn / R;
    if (n.r) { out[n.r] = { R, V: Vn, I, P: Vn * I }; return; }
    if (n.s) n.s.forEach((ch) => walk(ch, reqTree(ch) * I));
    if (n.p) n.p.forEach((ch) => walk(ch, Vn));
  };
  walk(node, V);
  const Rt = reqTree(node);
  return { parts: out, Rt, It: V / Rt, Pt: (V * V) / Rt };
}
