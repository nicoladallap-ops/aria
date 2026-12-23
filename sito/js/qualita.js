// Controllo qualità delle stazioni sulla loro storia: si accumula a ogni giro su GitHub e le letture vecchie contano sempre meno.
// Per ogni stazione: t1 prima lettura, t ultima; d[16] quante volte ha segnato ogni direzione, n quante in tutto, ex ey ne direzioni attese;
// m letture del vento, c quante a zero, ve vento atteso, ra e rm vento atteso e misurato quando dovrebbe soffiare (somme); T e U: [valore, da quando è fermo, minimo e massimo attesi da allora];
// z: anemometro a zero adesso: [da quando, km di vento che intanto sarebbero dovuti passare]; esp: stazione esposta (cima o cresta).
// bT e bq: [letture, somma degli scarti dalle vicine, somma dei quadrati, somma dei valori]. bP: lo stesso per il barometro, rispetto al modello.
const ORA = 36e5, VITA = 8 * 24 * ORA, tondo = x => Math.round(x * 1000) / 1000;
/** grezze: letture così come arrivano. st: le stesse stazioni con i valori attesi (um, vm, Tm, urm) e lo scarto a stazione nascosta (eT, eq_). */
export function impara(Q, grezze, st, semi = null) {
  Q ??= { v: 2, st: {} }; const M = new Map(st.map(s => [s.id, s]));
  for (const g of grezze) {
    const s = M.get(g.id); if (!s || g.t == null) continue; const o = Q.st[g.id] ??= { t1: g.t, t: 0, d: Array(16).fill(0), n: 0, ex: 0, ey: 0, ne: 0, c: 0, m: 0, ve: 0, ra: 0, rm: 0, T: null, U: null, bT: [0, 0, 0], bq: [0, 0, 0, 0] }; o.nome = g.nome; if (g.t <= o.t + 8 * 6e4) continue;
    const dt = o.t ? (g.t - o.t) / ORA : 0, k = o.t ? Math.exp(-(g.t - o.t) / VITA) : 1, cala = a => a.map(x => tondo(x * k)); o.t = g.t; delete o.vo; for (const c of ['n', 'ex', 'ey', 'ne', 'c', 'm', 've', 'ra', 'rm']) o[c] = tondo((o[c] || 0) * k); o.uff = g.uff ? 1 : 0; o.d = cala(o.d); o.bT = cala(o.bT); o.bq = cala(o.bq); o.bP = cala(o.bP ??= semi?.[g.id] ?? [0, 0, 0]);
    if (s.esposta != null) o.esp = s.esposta ? 1 : 0; if (g.W != null) { const Vm = Math.hypot(s.um, s.vm); if (g.W >= .5) o.z = null; else { o.z ??= [g.t, 0]; o.z[1] = tondo(o.z[1] + 3.6 * Vm * Math.min(1.5, dt)); } if (g.W / 3.6 > 3 * Vm + IMPOSSIBILE) o.gu = [(o.gu?.[0] || 0) + 1, g.t, Math.round(g.W), Math.round(3.6 * Vm)]; o.m++; o.ve = tondo(o.ve + Vm); if (Vm >= 1.8) { o.ra = tondo(o.ra + Vm); o.rm = tondo(o.rm + Math.min(g.W / 3.6, 2 * Vm)); }   // rapporto misurato/atteso solo quando dovrebbe esserci vento
      if (g.W < .5) o.c++; else if (g.W >= 2 && g.gr != null) { o.d[Math.round(g.gr / 22.5) % 16]++; o.n++; if (Vm > .6) { o.ex = tondo(o.ex + s.um / Vm); o.ey = tondo(o.ey + s.vm / Vm); o.ne++; } } }
    for (const [c, x, a] of [['T', g.T, s.Tm], ['U', g.UR, s.urm]]) if (x != null && a != null) { if (!o[c] || o[c][0] !== x) o[c] = [x, g.t, tondo(a), tondo(a)]; else { o[c][2] = Math.min(o[c][2], tondo(a)); o[c][3] = Math.max(o[c][3], tondo(a)); } }
    if (s.eP != null && (o.bP[0] < 6 || Math.abs(s.eP - o.bP[1] / o.bP[0]) < 4)) o.bP = [o.bP[0] + 1, o.bP[1] + s.eP, o.bP[2] + s.eP ** 2].map(tondo);
    if (s.eT != null) o.bT = [o.bT[0] + 1, o.bT[1] + s.eT, o.bT[2] + s.eT ** 2].map(tondo); if (s.eq_ != null && s.q != null) o.bq = [o.bq[0] + 1, o.bq[1] + s.eq_, o.bq[2] + s.eq_ ** 2, o.bq[3] + s.q].map(tondo);
  }
  const nuovo = Math.max(0, ...Object.values(Q.st).map(o => o.t)); for (const id in Q.st) if (nuovo - Q.st[id].t > 20 * 24 * ORA) delete Q.st[id]; return Q;
}
/** Quanto vento segna ogni anemometro rispetto a quello atteso all'aperto: { id: rapporto }. Si parte da 0,45 per gli amatoriali e 1 per gli ufficiali. */
export function rapporti(Q) { const out = {}; for (const [id, o] of Object.entries(Q?.st || {})) if (o.ra > 0) out[id] = Math.round(100 * ((o.uff ? 30 : 18) + o.rm) / (30 + o.ra)) / 100; return out; }
/** Errore fisso di ogni barometro (hPa), solo per quelli che sbagliano davvero sempre uguale. */
export function barometri(Q) { const out = {}; for (const [id, o] of Object.entries(Q?.st || {})) { const [n, a, b] = o.bP || [0]; if (!(n >= 6)) continue; const m = a / n; if (Math.abs(m) <= 10 && Math.sqrt(Math.max(0, b / n - m * m)) <= 1.3) out[id] = Math.round(m * 100) / 100; } return out; }
/** Fattore che riporta la misura all'aperto. */
export const fattore = (s, R) => Math.max(1, Math.min(s.uff ? 1.6 : 2.2, 1 / (R?.[s.id] ?? (s.uff ? 1 : .6))));
const km_ = (a, b) => Math.hypot((a.lat - b.lat) * 111.2, (a.lon - b.lon) * 77.4), IMPOSSIBILE = 50 / 3.6;
/** Velocità fuori misura. La direzione si tiene sempre; la velocità che supera di molto quella attesa conta solo per un quarto. Attesa: il modello o, se segnano di più,
    le vicine entro 12 km a quota simile, che così confermano un vento locale vero. Se è impossibile (138 km/h con 4 attorno) l'anemometro è guasto e non si usa.
    st: stazioni con um, vm (vento atteso dal modello, m/s) e fat; cambia fat. Nascondendo le stazioni l'errore altrove non peggiora (notte del 23 dicembre 2026). */
export function misura(st) {
  const V = st.filter(s => s.vento), W = new Map(V.map(s => [s, Math.hypot(s.u, s.v)]));
  for (const s of V) { const w = W.get(s); if (w < 2) continue; let k = 0, q = 0; for (const a of V) { if (a === s || Math.abs(a.z - s.z) > 400) continue; const d = km_(a, s); if (d < 12) { const p = 1 / (d * d + 4); k += p; q += p * W.get(a); } }
    const atteso = Math.max(Math.hypot(s.um, s.vm), k ? q / k : 0), tetto = 1.5 * atteso + 2, x = w * (s.fat || 1);
    if (w > 3 * atteso + IMPOSSIBILE) { s.guasto = `${(w * 3.6).toFixed(0)} km/h con ${(atteso * 3.6).toFixed(0)} attorno`; s.vento = false; s.u = s.v = undefined; continue; }
    if (x > tetto) { s.fat = (w <= tetto ? tetto : tetto + .25 * (w - tetto)) / w; if (3.6 * w * (1 - s.fat) >= 5) s.ridotta = `${(w * 3.6).toFixed(0)} km/h con ${(atteso * 3.6).toFixed(0)} attorno: vale ${(w * s.fat * 3.6).toFixed(0)}`; } }
  return st;
}
const ROSA = ['nord', 'nord-nord-est', 'nord-est', 'est-nord-est', 'est', 'est-sud-est', 'sud-est', 'sud-sud-est', 'sud', 'sud-sud-ovest', 'sud-ovest', 'ovest-sud-ovest', 'ovest', 'ovest-nord-ovest', 'nord-ovest', 'nord-nord-ovest'];
/** Uno scarto è colpa del sensore se è grande e sempre uguale, di giorno e di notte: una conca che tiene il freddo invece va e viene. */
const costante = ([n, s, s2], minimo) => { if (n < 60) return null; const m = s / n; return Math.abs(m) >= minimo && Math.sqrt(Math.max(0, s2 / n - m * m)) <= .45 * Math.abs(m) ? m : null; };
/** Cosa non usare di ogni stazione: { id: { direzione | vento | T | UR | tutto: motivo } }. Le scelte scritte a mano valgono sempre; "tieni" ferma il controllo automatico. */
export function giudica(Q, aMano = {}) {
  const out = {}, dai = (id, che, perche) => { (out[id] ??= {})[che] = perche; }, v = x => x.toFixed(1).replace('.', ',').replace('-', '−');
  for (const [id, o] of Object.entries(Q?.st || {})) { if (aMano[id]?.tieni) continue; const eta = (o.t - o.t1) / ORA;
    if (o.n >= 24 && eta >= 36 && o.ne >= 12) { const i = o.d.indexOf(Math.max(...o.d)); if (o.d[i] / o.n >= .95 && Math.hypot(o.ex, o.ey) / o.ne < .8) dai(id, 'direzione', `segna sempre ${ROSA[i]}`); }
    // su una cima il vento non si ferma: a zero mentre dovrebbero passarne 60 km vuol dire ghiacciato o rotto. In valle la calma può essere vera, si aspetta molto di più
    if (o.esp && o.z && o.z[1] >= 60) dai(id, 'vento', `a zero da ${Math.round((o.t - o.z[0]) / ORA)} ore`); else if (o.m >= 60 && eta >= 48 && o.c / o.m >= .985 && o.ve / o.m >= 1.3) dai(id, 'vento', 'sempre a zero');
    if (o.gu && o.gu[0] >= 2 && o.t - o.gu[1] < 36 * ORA) dai(id, 'vento', `segnava ${o.gu[2]} km/h con ${o.gu[3]} attorno`);
    if (o.T && o.t - o.T[1] >= 5 * ORA && o.T[3] - o.T[2] >= 2) dai(id, 'T', `ferma a ${v(o.T[0])} °C`);
    if (o.U && o.U[0] < 95 && o.t - o.U[1] >= 8 * ORA && o.U[3] - o.U[2] >= 20) dai(id, 'UR', `ferma al ${Math.round(o.U[0])} %`);
    if (eta >= 96) { const a = costante(o.bT, 3), b = costante(o.bq, .8); if (a != null) dai(id, 'T', `sempre ${a > 0 ? '+' : ''}${v(a)} °C dalle vicine`); if (b != null && Math.abs(o.bq[1] / o.bq[3]) >= .22) dai(id, 'UR', `sempre troppo ${b > 0 ? 'umida' : 'secca'}`); } }
  for (const [id, m] of Object.entries(aMano)) for (const che of ['direzione', 'vento', 'T', 'UR', 'tutto']) if (m[che]) dai(id, che, m[che]); for (const id in out) out[id].nome = Q?.st?.[id]?.nome || aMano[id]?.nome || id; return out;
}
/** Nel file scritto a mano le stazioni si indicano con il nome (come appare nella pagina) o con il numero. nomi: [[id, nome], ...]. */
export function conNumero(aMano, nomi) { const pulito = x => String(x).toLowerCase().replace(/\s+/g, ' ').trim(), out = {}; for (const [k, m] of Object.entries(aMano || {})) { const id = nomi.filter(([i, n]) => i === k || pulito(n) === pulito(k)).map(([i]) => i); for (const i of id.length ? id : [k]) out[i] = { nome: k, ...m }; } return out; }
/** Toglie da una lettura quello che non va usato. */
export function togli(s, e) { if (!e) return s; if (e.tutto) s.scarto = e.tutto; if (e.vento || e.tutto) { s.W = s.G = s.gr = null; } else if (e.direzione) s.gr = null; if (e.T) s.T = null; if (e.UR) s.UR = null; s.tolto = e; return s; }
