// Quanto è incerta la traiettoria: tanti percorsi, ognuno con un vento sbagliato quanto sbaglia quello calcolato, e la zona da cui arrivano due su tre.
import { KM_LAT, kmLon } from './rilievo.js';
import { segui } from './dinamica.js';
/** Errore tipico del vento (m/s) dove non c'è una stazione, secondo il vento calcolato lì. Misurato nascondendo una alla volta le stazioni ufficiali, il 23 e il 27 dicembre 2026: 1,3 m/s con aria quasi ferma, 2 con 1,5 m/s; sopra i 1500 m due volte su tre sta sotto 2,5. */
export const erroreVento = v => Math.min(2.5, .7 + .9 * v);
/** L'errore cambia da un posto all'altro (tra stazioni vicine non si somiglia) e nello stesso posto dura qualche ora. */
const LARGO = 4, DURA = 3 * 36e5, ONDE = 14;
function dado(seme) { let s = seme >>> 0; const c = () => { s = (s * 1664525 + 1013904223) >>> 0; return (s + .5) / 4294967296; }; for (let i = 0; i < 9; i++) c(); return { c, g: () => Math.sqrt(-2 * Math.log(c())) * Math.cos(6.283185 * c()) }; }
/** Un errore possibile: u e v casuali, lisci nello spazio e nel tempo, con ampiezza media 1 sul vettore. */
function disturbo(seme) {
  const { c, g } = dado(seme), n = ONDE, a = new Float64Array(8 * n), k = Math.SQRT1_2 * Math.sqrt(2 / n); for (let i = 0; i < 2 * n; i++) { a[4 * i] = g() / LARGO; a[4 * i + 1] = g() / LARGO; a[4 * i + 2] = g() / DURA; a[4 * i + 3] = 6.283185 * c(); }
  return (x, y, t, m) => { let r = 0; for (let i = m * n, e = i + n; i < e; i++) r += Math.cos(a[4 * i] * x + a[4 * i + 1] * y + a[4 * i + 2] * t + a[4 * i + 3]); return r * k; };
}
/** Uno dei percorsi possibili. k: quale; a due a due hanno l'errore opposto, così ne bastano meno. Sempre gli stessi errori: se il vento non cambia, non cambia nemmeno la fascia. */
export function unPercorso(T, R, limiti, p, ore, k, peso = 1) {
  const q = k >> 1, segno = k & 1 ? -1 : 1, d = disturbo(977 * q + 31), { g } = dado(5003 * q + 7), la = p.lat + segno * .004 * g(), lo = p.lon + segno * .006 * g(), kx = kmLon(p.lat);
  const V = { th: (t, lat, lon, z) => T.th(t, lat, lon, z), in(t, lat, lon, z, o) { const r = T.in(t, lat, lon, z, o), e = segno * peso * erroreVento(Math.hypot(r.u, r.v)), x = lon * kx, y = lat * KM_LAT; r.u += e * d(x, y, t - p.t, 0); r.v += e * d(x, y, t - p.t, 1); return r; } }; return segui(V, R, limiti, la, lo, p.z ?? R.h(la, lo) + p.alt, p.t, ore, 150);
}
const quanto = (l, f) => { const s = Float64Array.from(l).sort(), i = f * (s.length - 1), j = Math.floor(i); return s[j] + (i - j) * ((s[j + 1] ?? s[j]) - s[j]); }, DUE_SU_TRE = [1 / 6, 5 / 6];
const al = (l, i) => l[Math.min(l.length - 1, i)];
/** Fascia di quota a ogni passo di 5 minuti: [t, da, a]. Contiene sempre la linea disegnata. */
export function fasciaQuote(linea, tanti) { return linea.map((q, i) => { const z = tanti.map(l => al(l, i)[3]); return [q[0], Math.min(q[3], quanto(z, DUE_SU_TRE[0])), Math.max(q[3], quanto(z, DUE_SU_TRE[1]))]; }); }
/** Di quanto è scesa (o salita) l'aria, da … a …; f legge il numero da un percorso. */
export function tra(linea, tanti, f) { const l = tanti.map(f), q = f(linea); return [Math.min(q, quanto(l, DUE_SU_TRE[0])), Math.max(q, quanto(l, DUE_SU_TRE[1]))]; }
/** A quanti km dalla linea stanno due percorsi su tre, al passo i. */
export function raggio(linea, tanti, i) { const c = al(linea, i), kx = kmLon(c[1]); return quanto(tanti.map(l => { const q = al(l, i); return Math.hypot((q[1] - c[1]) * KM_LAT, (q[2] - c[2]) * kx); }), 2 / 3); }
/** Tutto quello che serve a mostrare l'incertezza di una traiettoria: zona sulla mappa, fascia di quota, discesa, salita e km. */
export function incerta(T, R, limiti, p, indietro, avanti, ore, quanti = 96, peso = 1) {
  const l = [], a = []; for (let k = 0; k < quanti; k++) l.push(unPercorso(T, R, limiti, p, ore, k, peso)); for (let k = 0; k < quanti; k += 2) a.push(unPercorso(T, R, limiti, p, 1, k + (k >> 1 & 1), peso));
  return { mappa: fasciaMappa(indietro, l), quote: fasciaQuote(indietro, l), dopo: fasciaQuote(avanti, a), scesa: tra(indietro, l, q => q.reduce((m, x) => Math.max(m, x[3]), -1e9) - q[0][3]), salita: tra(indietro, l, q => q[0][3] - q.reduce((m, x) => Math.min(m, x[3]), 1e9)), km: raggio(indietro, l, indietro.length - 1) };
}
/** La zona da cui arriva l'aria in due casi su tre, unendo tutti i momenti fino a 1, 3 e 6 ore prima. Per ogni casella tre numeri: sopra zero è dentro.
    A ogni momento si guarda dove i percorsi sono fitti e si tiene la parte più fitta che ne contiene due su tre: la forma segue le valli, non è un cerchio. */
export function fasciaMappa(linea, tanti, ore = [1, 3, 6], n = 96) {
  const la0 = linea[0][1], lo0 = linea[0][2], kx = kmLon(la0), xy = q => [(q[2] - lo0) * kx, (q[1] - la0) * KM_LAT], N = linea.length - 1, passi = []; for (let i = 1; i <= N; i += i < 12 ? 1 : 3) passi.push(i); if (passi.at(-1) !== N) passi.push(N);
  const nubi = passi.map(i => { const l = [...tanti.map(p => xy(al(p, i))), xy(linea[i])], mx = quanto(l.map(q => q[0]), .5), my = quanto(l.map(q => q[1]), .5); return { i, l, w: Math.max(.9, .55 * quanto(l.map(q => Math.hypot(q[0] - mx, q[1] - my)), .5)) }; });
  let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const { l, w } of nubi) { const X = l.map(q => q[0]), Y = l.map(q => q[1]); a = Math.min(a, quanto(X, .06) - 2 * w); b = Math.max(b, quanto(X, .94) + 2 * w); c = Math.min(c, quanto(Y, .06) - 2 * w); d = Math.max(d, quanto(Y, .94) + 2 * w); }
  const dx = (b - a) / (n - 1), dy = (d - c) / (n - 1), S = new Float32Array(3 * n * n).fill(-9), M = new Float32Array(n * n).fill(-9), D = new Float32Array(n * n), gx = new Float32Array(n), gy = new Float32Array(n); let o = 0; const chiudi = () => { for (let k = 0; k < n * n; k++) S[3 * k + o] = M[k]; o++; };
  for (const { i, l, w } of nubi) {
    while (o < 2 && i > ore[o] * 12) chiudi(); const f = 1 / (2 * w * w), dens = l.map(p => { let s = 0; for (const q of l) s += Math.exp(-((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2) * f); return s; }), soglia = quanto(dens, 1 / 3); D.fill(0);
    for (const q of l) { for (let k = 0; k < n; k++) { gx[k] = Math.exp(-((a + k * dx - q[0]) ** 2) * f); gy[k] = Math.exp(-((c + k * dy - q[1]) ** 2) * f); } for (let j = 0; j < n; j++) { const y = gy[j]; if (y < 1e-6) continue; for (let k = 0, r = j * n; k < n; k++) D[r + k] += y * gx[k]; } }
    for (let k = 0; k < n * n; k++) { const s = Math.log(Math.max(1e-4, D[k] / soglia)); if (s > M[k]) M[k] = s; }
  }
  while (o < 3) chiudi(); return { lon0: lo0 + a / kx, lat0: la0 + c / KM_LAT, dlon: dx / kx, dlat: dy / KM_LAT, n, S };
}
