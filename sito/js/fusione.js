// Quota neve dalla colonna d'aria che c'è davvero sopra ogni punto. Un fiocco che scende sotto lo zero termico fonde in proporzione al calore che attraversa:
// conta quanto l'aria è sopra zero e per quanti metri, non la temperatura a una quota sola. L'energia è quella di Bourgouin (2000), sul bulbo umido come in Birk e altri (2021).
import { bulboUmido, umidita } from './fisica.js';
const K = 9.81 / 273.15;                               // J/kg per ogni °C·m di bulbo umido sopra zero
/** Energia (J/kg) che fonde metà della neve: tra i 2,2 trovati da Shi e Liu (2024) e i 5,6 di Bourgouin. Con il gradiente normale, 5,5 °C per km, vuol dire +1,1 °C di bulbo umido al suolo; in una colonna quasi isoterma basta mezzo grado per 220 m.
    La mattina del 31 dicembre 2026, in 10 stazioni su 11 dove cambia di almeno 1 cm rispetto alla soglia fissa di +1,3 °C, è più vicina alla neve cresciuta al suolo. */
export const META = 4;
/** Parte di neve già fusa dopo aver attraversato l'energia e. */
export const fuso = e => { if (!(e > 0)) return 0; const x = (e / META) ** 2.2; return x / (1 + x); };
/** Quote cercate: dove è fuso il 20, il 50 e l'80 %. In mezzo è mista. Qui l'errore della colonna non entra: allargava la fascia fino al doppio (31 dicembre 2026: 290 m invece di 180) e il rosa finiva per dire "non so" invece di "mista". */
const PARTI = [.2, .5, .8];
/** Parte fusa a ogni livello, dall'alto in giù. z crescente, tw = bulbo umido (°C) dei primi n livelli. */
export function fusa(z, tw, n = z.length, f = new Float32Array(n), da = 0) {
  let e = 0; f[da + n - 1] = 0; for (let k = n - 2; k >= 0; k--) { const a = tw[k + 1], b = tw[k]; if (a > 0 || b > 0) e += K * (z[k + 1] - z[k]) * (a > 0 && b > 0 ? a + b : a > 0 ? a * a / (a - b) : b * b / (b - a)) / 2; f[da + k] = fuso(e); } return f;
}
/** Quote (m) sopra cui è fuso meno del 20, 50 e 80 %: sopra la prima è neve, sotto l'ultima pioggia, in mezzo mista. Quella che manca è 0 (nevica fino al mare). */
export function trovaQuote(z, f, n = z.length, da = 0, o = [0, 0, 0]) {
  o[0] = o[1] = o[2] = 0; for (let k = n - 2, j = 0; k >= 0 && j < 3; k--) { const a = f[da + k + 1], b = f[da + k]; while (j < 3 && b >= PARTI[j]) { o[j] = z[k + 1] - (z[k + 1] - z[k]) * (b > a ? Math.max(0, PARTI[j] - a) / (b - a) : 0); j++; } } return o;
}
/** Per ogni cella 50 m sotto il punto più basso del terreno vero: da lì in giù è roccia. Si calcola una volta sola. */
const FONDI = new WeakMap(); function fondi(G, R) {
  const v = FONDI.get(R); if (v?.length === G.nx * G.ny) return v; const f = new Float32Array(G.nx * G.ny); for (let j = 0, c = 0; j < G.ny; j++) for (let i = 0; i < G.nx; i++, c++) { let m = 9e3; for (const b of [-.35, 0, .35]) for (const a of [-.35, 0, .35]) m = Math.min(m, R.h(G.lat0 + (j + b) * G.dlat, G.lon0 + (i + a) * G.dlon)); f[c] = m - 50; } FONDI.set(R, f); return f;
}
/** Le tre quote per ogni colonna di una griglia dell'aria (T, q, p per colonna): tre numeri per colonna. Il fiocco ci mette una decina di minuti a fondere e intanto il vento lo porta qualche chilometro più in là: la parte fusa si media sulle colonne attorno, ma solo dove lì c'è aria: sotto il terreno la griglia continua con valori inventati, e in una valle stretta quelli dei monti accanto abbassavano la quota.
    R: il terreno, con h(lat, lon). */
export function quotaNeve(A, R = null) {
  const { nx, ny, nz, zc } = A.G, n = nx * ny, g = R && fondi(A.G, R); let L = nz; while (L > 2 && zc[L - 1] > 4500) L--; let F = new Float32Array(n * L), B = new Float32Array(n * L); const tw = new Float32Array(L), r = new Float32Array(n * 3), o = [0, 0, 0];
  for (let c = 0; c < n; c++) { for (let k = 0; k < L; k++) { const q = c * nz + k, T = A.T[q]; tw[k] = T < -1 ? T : bulboUmido(T, Math.min(100, umidita(T, A.q[q], A.p[q])), A.p[q]); } fusa(zc, tw, L, F, c * L); }
  for (let giro = 0; giro < 2; giro++) for (const [m, fine, passo] of [[nx, ny, 1], [ny, nx, nx]]) { for (let b = 0; b < fine; b++) for (let a = 0; a < m; a++) { const c = passo === 1 ? b * nx + a : a * nx + b, p = a ? c - passo : c, d = a < m - 1 ? c + passo : c; for (let k = 0; k < L; k++) { const x = F[c * L + k]; B[c * L + k] = .25 * (g && zc[k] < g[p] ? x : F[p * L + k]) + .5 * x + .25 * (g && zc[k] < g[d] ? x : F[d * L + k]); } } [F, B] = [B, F]; }
  for (let c = 0; c < n; c++) { trovaQuote(zc, F, L, c * L, o); r[c * 3] = o[0]; r[c * 3 + 1] = o[1]; r[c * 3 + 2] = o[2]; } return r;
}
/** Per la scheda grafica e per le scritte: quota di mezzo ogni 20 m, un segno, e quanto è alta la fascia sopra e sotto, ogni 10 m. */
export function inImmagine(r, G) {
  const n = G.nx * G.ny, d = new Uint8Array(n * 4), b = x => Math.max(0, Math.min(255, Math.round(x))); for (let c = 0; c < n; c++) { const [a, m, z] = [r[c * 3], r[c * 3 + 1], r[c * 3 + 2]]; d[c * 4] = b(m / 20); d[c * 4 + 1] = 255; d[c * 4 + 2] = b((a - m) / 10); d[c * 4 + 3] = b((m - z) / 10); }
  return { nx: G.nx, ny: G.ny, r: [G.lon0 - G.dlon / 2, G.lat0 - G.dlat / 2, 1 / (G.nx * G.dlon), 1 / (G.ny * G.dlat)], d };
}
/** Le tre quote in un punto: [sopra è neve, metà, sotto è pioggia]. */
export function quoteIn(r, G, lat, lon) { const x = Math.max(0, Math.min(G.nx - 1.001, (lon - G.lon0) / G.dlon)), y = Math.max(0, Math.min(G.ny - 1.001, (lat - G.lat0) / G.dlat)), i = x | 0, j = y | 0, a = x - i, b = y - j, c = (j * G.nx + i) * 3, u = G.nx * 3; return [0, 1, 2].map(k => (r[c + k] * (1 - a) + r[c + 3 + k] * a) * (1 - b) + (r[c + u + k] * (1 - a) + r[c + u + 3 + k] * a) * b); }
/** Che parte arriva come neve alla quota h, da 0 a 1. q: le tre quote. */
export const quantaNeve = (h, q) => !q ? 0 : Math.max(0, Math.min(1, h >= q[1] ? .5 + .3 * (h - q[1]) / Math.max(20, q[0] - q[1]) : .5 - .3 * (q[1] - h) / Math.max(20, q[1] - q[2])));
/** Quello che è fuso gela toccando terra, anche se è solo una parte: vuole aria al suolo con il bulbo umido sotto zero, perché la goccia prende quella temperatura e non quella dell'aria. */
export const gela = (h, q, tw) => !!q && h <= q[0] && tw < -.15;
/** In parole. tw: bulbo umido al suolo. */
export const cheCade = (h, q, tw = 9) => !q ? 'Pioggia' : h > q[0] ? 'Neve' : h < q[2] ? gela(h, q, tw) ? 'Pioggia che gela' : 'Pioggia' : gela(h, q, tw) ? 'Mista che gela' : 'Pioggia mista a neve';
