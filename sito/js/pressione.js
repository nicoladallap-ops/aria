// Pressione: quella del modello, corretta con i barometri delle stazioni. Un barometro sbaglia facilmente di mezzo hPa, e in montagna di più,
// ma quasi sempre uguale: tolto l'errore fisso di ciascuno (lo si impara a ogni giro su GitHub) quello che resta dice dove il modello sbaglia adesso.
// Provato nascondendo le stazioni a turno, 22-23 dicembre 2026: errore da 0,60 a 0,39 hPa.
import { G, RD, virtuale } from './fisica.js';
import { colonna, aQuota } from './sfondo.js';
const DZ = 50, N = 80, RAGGIO = 30, km = (a, b) => Math.hypot((a.lat - b.lat) * 111.2, (a.lon - b.lon) * 77.4);
/** Colonna d'aria media della regione. Porta la pressione di ogni posto al livello del mare nello stesso modo: le differenze che si vedono sono vere,
    non dipendono dall'aria immaginata sotto i monti. Ritorna il fattore per una quota. */
export function riferimento(S) {
  const tv = new Float64Array(N), w = new Float64Array(N), n = S.g.nx * S.g.ny; let c;
  for (let k = 0; k < n; k += 5) { const i = k % S.g.nx, j = (k - i) / S.g.nx; c = colonna(S, S.g.lat0 + j * S.g.dlat, S.g.lon0 + i * S.g.dlon, c); for (let m = Math.max(0, Math.ceil(c.z[0] / DZ)); m < N; m++) { tv[m] += virtuale(aQuota(c, m * DZ, 'T') + 273.15, aQuota(c, m * DZ, 'q')); w[m]++; } }
  for (let m = N - 1; m >= 0; m--) tv[m] = w[m] >= Math.min(20, n / 60) ? tv[m] / w[m] : tv[m + 1]; const I = new Float64Array(N); for (let m = 1; m < N; m++) I[m] = I[m - 1] + G * DZ / (RD * (tv[m] + tv[m - 1]) / 2);
  return h => { const x = Math.max(0, h / DZ), m = Math.min(N - 2, x | 0); return Math.exp(I[m] + (x - m) * (I[m + 1] - I[m])); };
}
/** Le centraline riducono al mare con la temperatura che misurano: per confrontarle si fa lo stesso con il modello. */
export const daCentralina = (p, z, T) => p * Math.exp(G * z / (RD * (T + 273.15 + .0065 * z / 2)));
/** Scarto di un barometro dal modello, in hPa al livello del mare; null se la lettura non ha senso. */
export function scarto(c, s) { if (!(s.PR > 700)) return null; const e = s.PR - daCentralina(aQuota(c, s.z, 'p'), s.z, s.T ?? aQuota(c, s.z, 'T')); return Math.abs(e) < 15 ? e : null; }
const peso = (a, b) => Math.exp(-km(a, b) / RAGGIO - Math.abs(a.z - b.z) / 800);
/** Quanto correggere il modello in un punto: media delle stazioni vicine, più prudente dove sono poche. */
export function corregge(B, lat, lon, z, tranne = null) { const q = { lat, lon, z }; let w = 0, r = 0; for (const b of B) { if (b === tranne) continue; const p = peso(q, b); if (p < .02) continue; w += p; r += p * b.e; } return r / (w + 2); }
/** Barometri da usare adesso. fissi: { id: errore di sempre }. Chi salta di colpo rispetto ai vicini non si usa. */
export function buoni(S, st, fissi) {
  let c; const B = []; for (const s of st) { if (fissi?.[s.id] == null) continue; c = colonna(S, s.lat, s.lon, c); const e = scarto(c, s); if (e != null) B.push({ id: s.id, lat: s.lat, lon: s.lon, z: s.z, e: e - fissi[s.id] }); }
  for (let giro = 0; giro < 2; giro++) { let k = -1, m = 2; for (let i = 0; i < B.length; i++) { const d = Math.abs(B[i].e - corregge(B, B[i].lat, B[i].lon, B[i].z, B[i])); if (d > m) { B[i].via = true; k = i; } } if (k < 0) break; for (let i = B.length - 1; i >= 0; i--) if (B[i].via) B.splice(i, 1); }
  return B;
}
/** Pressione al livello del mare su una griglia, lisciata su circa 5 km: le quote basse contano di più, lì c'è meno da ridurre.
    f: quanto conta ancora la correzione di adesso (1 = adesso, meno nelle ore dopo). */
export function alMare(S, g, B, rif, f = 1) {
  const { nx, ny } = g, n = nx * ny, L = 4, X = Math.ceil((nx - 1) / L) + 1, Y = Math.ceil((ny - 1) / L) + 1, D = new Float32Array(X * Y); const P = new Float32Array(n), W = new Float32Array(n); let c;
  if (B.length) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const a = Math.min(nx - 1, i * L), b = Math.min(ny - 1, j * L); D[j * X + i] = f * corregge(B, g.lat0 + b * g.dlat, g.lon0 + a * g.dlon, g.hs[b * nx + a]); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, h = g.hs[k], x = Math.min(X - 1.001, i / L), y = Math.min(Y - 1.001, j / L), a = x | 0, b = y | 0, u = x - a, v = y - b, q = b * X + a; c = colonna(S, g.lat0 + j * g.dlat, g.lon0 + i * g.dlon, c);
    W[k] = Math.exp(-h / 900) + .03; P[k] = W[k] * (aQuota(c, h, 'p') * rif(h) - 1000 + (D[q] * (1 - u) + D[q + 1] * u) * (1 - v) + (D[q + X] * (1 - u) + D[q + X + 1] * u) * v);
  }
  const passa = A => { const t = new Float32Array(n); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; t[k] = (A[i ? k - 1 : k] + 2 * A[k] + A[i < nx - 1 ? k + 1 : k]) / 4; } for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; A[k] = (t[j ? k - nx : k] + 2 * t[k] + t[j < ny - 1 ? k + nx : k]) / 4; } };
  for (let m = 0; m < 12; m++) { passa(P); passa(W); } return P.map((v, k) => v / W[k] + 1000);
}
