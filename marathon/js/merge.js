// Күн/жаттау құжаттарын өріс бойынша біріктіру (екі құрылғы бір күнге жазғанда ештеңе жоғалмауы үшін).

/**
 * Құжат: { v: {өріс: сан}, ft: {өріс: мс}, t: мс }. ft жоқ өріс — құжаттың t мезетінде жазылған деп саналады.
 * @param {{v?:object, ft?:object, t?:number}|null} doc
 * @returns {{v:object, ft:object, t:number}}
 */
export function normDoc(doc) {
  const t = Number(doc && doc.t) || 0;
  const v = { ...((doc && doc.v) || {}) };
  const ft = {};
  for (const k of Object.keys(v)) ft[k] = Number(doc.ft && doc.ft[k]) || t;
  if (doc && doc.ft) for (const k of Object.keys(doc.ft)) if (!(k in v)) { v[k] = 0; ft[k] = Number(doc.ft[k]) || t; }
  return { v, ft, t };
}

/** Өріс бойынша үлкен ft жеңеді (тең болса — remote). t = max. */
export function mergeDoc(local, remote) {
  const l = normDoc(local);
  const r = normDoc(remote);
  const v = {}, ft = {};
  for (const k of new Set([...Object.keys(l.v), ...Object.keys(r.v)])) {
    const inL = k in l.v, inR = k in r.v;
    if (inR && (!inL || r.ft[k] >= l.ft[k])) { v[k] = r.v[k]; ft[k] = r.ft[k]; }
    else { v[k] = l.v[k]; ft[k] = l.ft[k]; }
  }
  return { v, ft, t: Math.max(l.t, r.t) };
}

const sorted = (o) => Object.keys(o).sort().map((k) => [k, o[k]]);
/** v және ft бірдей ме. */
export function sameBody(a, b) {
  const x = normDoc(a), y = normDoc(b);
  return JSON.stringify([sorted(x.v), sorted(x.ft)]) === JSON.stringify([sorted(y.v), sorted(y.ft)]);
}
