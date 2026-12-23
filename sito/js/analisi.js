// Unisce stazioni e modello. Ogni stazione dice di quanto il modello sbaglia lì; la correzione si propaga
// dove c'è la stessa aria: lungo la valle o oltre il valico solo se l'aria può arrivarci, a quote simili e senza uno strato stabile in mezzo.
import { KM_LAT, kmLon } from './rilievo.js';
import { aQuota, colonna } from './sfondo.js';
import { vapore, theta, umidita, mediana } from './fisica.js';

const SALITE = [0, 300, 900];                     // m: quanto si accetta di salire sopra la stazione lungo il cammino
export class Percorsi {
  /** Distanze lungo il terreno sulla griglia grossa: per ogni stazione, tre cammini (in piano, su di 300 m, su di 900 m). */
  constructor(G, raggio = 64) { this.G = G; this.rx = Math.ceil(raggio / (G.dx[G.ny >> 1] / 1000)); this.ry = Math.ceil(raggio / (G.dy / 1000)); this.memo = new Map(); }
  di(s) {
    const G = this.G, [x, y] = G.xy(s.lat, s.lon), ci = Math.round(x), cj = Math.round(y); const chi = `${s.lat},${s.lon},${s.z}`; let P = this.memo.get(chi); if (P) return P;
    const i0 = Math.max(0, ci - this.rx), i1 = Math.min(G.nx - 1, ci + this.rx), j0 = Math.max(0, cj - this.ry), j1 = Math.min(G.ny - 1, cj + this.ry), nx = i1 - i0 + 1, ny = j1 - j0 + 1, n = nx * ny, l = [];
    if (ci < 0 || cj < 0 || ci >= G.nx || cj >= G.ny) return null;
    const a = Math.round(G.dx[cj] / 100), b = Math.round(G.dy / 100), d = Math.round(Math.hypot(G.dx[cj], G.dy) / 100), PX = [1, -1, 0, 0, 1, 1, -1, -1], PY = [0, 0, 1, -1, 1, -1, 1, -1], PW = [a, a, b, b, d, d, d, d], NB = d + 1, MAX = 660, H = new Float32Array(n), chiuso = new Uint8Array(n); for (let j = 0, p = 0; j < ny; j++) for (let i = 0, o = (j + j0) * G.nx + i0; i < nx; i++) H[p++] = G.hbassa[o++];
    const partenza = (cj - j0) * nx + ci - i0;
    for (const su of SALITE) {   // coda a secchielli: i costi sono interi piccoli (ettometri)
      const tetto = Math.max(s.z, G.hbassa[cj * G.nx + ci]) + 150 + su, D = new Uint16Array(n).fill(65535), B = Array.from({ length: NB }, () => []); for (let p = 0; p < n; p++) chiuso[p] = H[p] > tetto ? 1 : 0; D[partenza] = 0; B[0].push(partenza); let vivi = 1;
      for (let c = 0; vivi > 0 && c <= MAX; c++) { const S = B[c % NB]; while (S.length) { const p = S.pop(); vivi--; if (D[p] !== c) continue; const i = p % nx, j = (p - i) / nx; for (let m = 0; m < 8; m++) { const u = i + PX[m], v = j + PY[m]; if (u < 0 || v < 0 || u >= nx || v >= ny) continue; const q = v * nx + u; if (chiuso[q]) continue; const t = c + PW[m]; if (t < D[q]) { D[q] = t; B[t % NB].push(q); vivi++; } } } }
      l.push(D);
    }
    P = { i0, j0, nx, ny, l, x, y, z: s.z, E: new Map() }; this.memo.set(chi, P); return P;
  }
  /** exp(−distanza/L) sui tre cammini, nella finestra attorno alla stazione. */
  peso(P, L) {
    let E = P.E.get(L); if (E) return E; const G = this.G, kx = G.dx[Math.round(P.y)] / 1000, ky = G.dy / 1000; const n = P.nx * P.ny, R = new Float64Array(n), tab = new Float64Array(800); for (let j = 0, p = 0; j < P.ny; j++) { const b = (j + P.j0 - P.y) * ky; for (let i = 0; i < P.nx; i++, p++) { const a = (i + P.i0 - P.x) * kx; R[p] = a * a + b * b; } } for (let d = 0; d < 800; d++) tab[d] = 255 * Math.exp(-(d * .096 - 1.5) / L) + .5;
    E = P.l.map(D => { const e = new Uint8Array(n); for (let p = 0; p < n; p++) { const c = D[p]; if (c === 65535) continue; const d = c * .096 - 1.5; e[p] = d > 0 && d * d >= R[p] ? tab[c] : 255 * Math.exp(-Math.sqrt(R[p]) / L) + .5; } return e; });
    if (P.E.size > 4) P.E.clear(); P.E.set(L, E); return E;
  }
}
const interp = (P, E, x, y, o) => { const a = x - P.i0, b = y - P.j0; if (a < 0 || b < 0 || a > P.nx - 1 || b > P.ny - 1) { o[0] = o[1] = o[2] = 0; return false; } const i = Math.min(P.nx - 2, a | 0), j = Math.min(P.ny - 2, b | 0), u = a - i, v = b - j, k = j * P.nx + i; for (let m = 0; m < 3; m++) { const e = E[m]; o[m] = ((e[k] * (1 - u) + e[k + 1] * u) * (1 - v) + (e[k + P.nx] * (1 - u) + e[k + P.nx + 1] * u) * v) / 255; } return o[2] > 0; };

/** Risolve (K + R) x = d. Ritorna i pesi e l'errore che ogni stazione avrebbe se fosse nascosta (senza rifare i conti una per una). */
export function risolvi(K, n, so2, D) {
  const A = new Float64Array(K); for (let i = 0; i < n; i++) A[i * n + i] += so2[i];
  for (let j = 0; j < n; j++) { let s = A[j * n + j]; for (let k = 0; k < j; k++) { const v = A[j * n + k]; s -= v * v; } s = Math.sqrt(Math.max(s, .4 * so2[j])); A[j * n + j] = s; const f = 1 / s; for (let i = j + 1; i < n; i++) { let t = A[i * n + j]; const ri = i * n, rj = j * n; let k = 0; for (; k + 3 < j; k += 4) t -= A[ri + k] * A[rj + k] + A[ri + k + 1] * A[rj + k + 1] + A[ri + k + 2] * A[rj + k + 2] + A[ri + k + 3] * A[rj + k + 3]; for (; k < j; k++) t -= A[ri + k] * A[rj + k]; A[ri + j] = t * f; } }
  const I = new Float64Array(n * n), dg = new Float64Array(n);                                      // inversa della triangolare, per righe
  for (let i = 0; i < n; i++) { const ri = i * n; for (let k = 0; k < i; k++) { const a = A[ri + k]; if (a === 0) continue; const rk = k * n; let j = 0; for (; j + 3 <= k; j += 4) { I[ri + j] -= a * I[rk + j]; I[ri + j + 1] -= a * I[rk + j + 1]; I[ri + j + 2] -= a * I[rk + j + 2]; I[ri + j + 3] -= a * I[rk + j + 3]; } for (; j <= k; j++) I[ri + j] -= a * I[rk + j]; } const f = 1 / A[ri + i]; for (let j = 0; j < i; j++) I[ri + j] *= f; I[ri + i] = f; for (let j = 0; j <= i; j++) dg[j] += I[ri + j] * I[ri + j]; }
  return D.map(d => { const y = new Float64Array(n), x = new Float64Array(n); for (let i = 0; i < n; i++) { let s = 0; const r = i * n; for (let j = 0; j <= i; j++) s += I[r + j] * d[j]; y[i] = s; } for (let i = 0; i < n; i++) { const r = i * n, v = y[i]; for (let j = 0; j <= i; j++) x[j] += I[r + j] * v; } const loo = new Float64Array(n); for (let i = 0; i < n; i++) loo[i] = x[i] / dg[i]; return { x, loo, dg }; });
}

export const PAR = {
  T: { L: 32, Zc: 550, Th: 2.6, Hb: 550, sb: 1.35, so: .75 }, q: { L: 32, Zc: 700, Th: 4, Hb: 700, sb: .55, so: .3 }, V: { L: 13, Zc: 350, Th: 3, Hb: 350, sb: 1.9, so: 1.3 },
};
/** Quello che direbbe il modello nel punto della stazione. */
export function nelModello(S, s, c) {
  c = colonna(S, s.lat, s.lon, c); const dz = s.z - c.hs, d2 = c.t2 - c.T[0], f = Math.max(0, Math.min(1, (dz - 40) / 320));
  s.Tm = .6 * (aQuota(c, s.z, 'T') + d2) + .4 * (c.t2 - .0065 * dz); s.pm = aQuota(c, s.z, 'p');
  const q2 = vapore(c.td2, 100, c.p[0]); s.qm = Math.max(.05, .5 * (aQuota(c, s.z, 'q') + q2 - c.q[0]) + .5 * q2 * Math.exp(-dz / 2600));
  s.um = (1 - f) * c.u10 + f * .72 * aQuota(c, s.z + 30, 'u'); s.vm = (1 - f) * c.v10 + f * .72 * aQuota(c, s.z + 30, 'v'); s.thm = theta(aQuota(c, s.z, 'T'), s.pm); s.hm = c.hs; s.urm = Math.min(100, umidita(s.Tm, s.qm, s.pm)); return c;
}
/** Differenza tra l'aria a 2 m e quella del campo 3D alla stessa quota, nel modello: di notte il suolo è più freddo. z = quota del terreno vero. */
export function pelle(c, z) { const T = aQuota(c, z, 'T'); return .6 * (c.t2 - c.T[0]) + .4 * (c.t2 - .0065 * (z - c.hs) - T); }
/** Lo stesso per il vapore (g/kg). */
export function pelleQ(c, z) { const q2 = vapore(c.td2, 100, c.p[0]); return .5 * (q2 - c.q[0]) + .5 * (q2 * Math.exp(-(z - c.hs) / 2600) - aQuota(c, z, 'q')); }
/** Matrice delle somiglianze tra stazioni (0-1). */
export function somiglianza(st, perc, P, th) {
  const n = st.length, K = new Float64Array(n * n), o = [0, 0, 0], C = st.map(s => perc.di(s)), E = C.map(c => c && perc.peso(c, P.L)), iz = 1 / (2 * P.Zc * P.Zc), it = 1 / (2 * P.Th * P.Th);
  for (let i = 0; i < n; i++) { K[i * n + i] = 1; if (!C[i]) continue; for (let j = 0; j < n; j++) { if (i === j || !C[j]) continue; const dz = st[j].z - st[i].z; if (Math.abs(dz) > 3.2 * P.Zc) continue; if (!interp(C[i], E[i], C[j].x, C[j].y, o)) continue; const su = Math.max(0, dz), h = Math.max(o[0], o[1] * Math.exp(-Math.max(0, SALITE[1] - su) / P.Hb), o[2] * Math.exp(-Math.max(0, SALITE[2] - su) / P.Hb)), dt = th[j] - th[i], v = .5 * h * Math.exp(-dz * dz * iz - dt * dt * it); K[i * n + j] += v; K[j * n + i] += v; } }
  return K;
}
/** Correzione in un punto qualunque (x, y in celle della griglia grossa). */
export function correzione(st, perc, P, th, x, y, z, thp, X, out) {
  const o = [0, 0, 0], iz = 1 / (2 * P.Zc * P.Zc), it = 1 / (2 * P.Th * P.Th), m = X.length; out.fill(0);
  for (let i = 0; i < st.length; i++) { const dz = z - st[i].z; if (Math.abs(dz) > 3.2 * P.Zc) continue; const C = perc.di(st[i]); if (!C || !interp(C, perc.peso(C, P.L), x, y, o)) continue; const su = Math.max(0, dz), h = Math.max(o[0], o[1] * Math.exp(-Math.max(0, SALITE[1] - su) / P.Hb), o[2] * Math.exp(-Math.max(0, SALITE[2] - su) / P.Hb)), dt = thp - th[i], v = h * Math.exp(-dz * dz * iz - dt * dt * it); for (let k = 0; k < m; k++) out[k] += v * X[k][i]; }
  return out;
}
export { mediana, interp, SALITE, KM_LAT, kmLon };
