// Dai campi 3D alle "trame" per la scheda grafica: valori veri (non scalati) su 57 strati,
// ogni 100 m fino a 4000 m e ogni 500 m fino a 12 000.
import { umidita, G as g0 } from './fisica.js';
export const NZ = 57, SOTTO = 40, quotaStrato = m => m < SOTTO ? m * 100 : 4000 + (m - SOTTO) * 500;
/** Lo stesso in GLSL: quota in metri → coordinata nella trama. */
export const GLSL_Z = `float stratoDi(float z) { return ((z < 4000. ? z / 100. : 40. + (z - 4000.) / 500.) + .5) / ${NZ}.; }`;
// numeri a 16 bit con la virgola, il formato che la scheda grafica sa interpolare
const F = new Float32Array(1), I = new Uint32Array(F.buffer);
export function mezzo(v) { F[0] = v; const x = I[0], s = x >>> 16 & 0x8000, e = (x >>> 23 & 255) - 112, m = x & 0x7fffff; if (e <= 0) return s; if (e >= 31) return s | 0x7bff; return s | e << 10 | m >>> 13; }
/** Limiti tondi, larghi almeno m. */
const giro = (a, b, m, p = 1) => { const c = (a + b) / 2, d = Math.max(m, b - a) / 2, t = 1 / p; const lo = Math.floor((c - d) * t + .02), hi = Math.ceil((c + d) * t - .02); return [lo / t, (hi + (hi - lo & 1)) / t]; }, pct = (a, f) => a[Math.floor(f * (a.length - 1))];
const passi = [20, 40, 60, 80, 100, 120, 160, 200, 240, 300, 400], fondo = v => (passi.find(p => p >= 3.6 * v) || 400) / 3.6;          // km/h tondi
/** Limiti dei colori: vicino al suolo oppure a una quota. */
export function scale(A, quota = null) {
  const G = A.G, v = { th: [], T: [], q: [], V: [] }, k1 = quota == null ? 0 : G.strato(quota); for (let c = 0; c < G.nx * G.ny; c += 3) { if (quota == null ? G.hbassa[c] > 2600 : G.k0[c] > k1) continue; const e = c * G.nz + (quota == null ? Math.min(G.nz - 1, G.k0[c] + 1) : k1); v.th.push(A.th[e] - 273.15); v.T.push(A.T[e]); v.q.push(A.q[e]); v.V.push(Math.hypot(A.u[e], A.v[e])); }
  for (const k in v) v[k].sort((x, y) => x - y); if (!v.T.length) return scale(A); const al = quota != null;
  return { th: giro(pct(v.th, .02), pct(v.th, .98), 6), T: giro(pct(v.T, .02), pct(v.T, .98), al ? 6 : 8), q: giro(pct(v.q, .02), pct(v.q, .98), al ? .4 : 2, .1).map(x => Math.max(0, x)), ur: al ? [10, 100] : [40, 100], w: 1.2, V: fondo(pct(v.V, .99) * (al ? 1 : .8)) };
}
/** Limiti per una sezione, presi dai suoi stessi valori. */
export function scaleSezione(S) { const f = a => Float32Array.from(a).filter(Number.isFinite).sort(), T = f(S.T), th = f(S.th), q = f(S.q), V = f(S.s.map((s, i) => Math.hypot(s, S.n[i]))); return { T: giro(pct(T, .01), pct(T, .99), 6), th: giro(pct(th, .01) - 273.15, pct(th, .99) - 273.15, 6), q: giro(pct(q, .01), pct(q, .99), 1, .1).map(x => Math.max(0, x)), ur: [20, 100], w: 1.2, V: fondo(pct(V, .99)) }; }
/** a: T a parità di quota (°C), vapore (g/kg), umidità (%), peso delle stazioni (0-1). b: moto verticale (m/s), vento (m/s), temperatura (°C), mescolamento (0-1). */
export function trame(A) {
  const G = A.G, { nx, ny, nz } = G, n = nx * ny * NZ, a = new Uint16Array(n * 4), b = new Uint16Array(n * 4), kk = new Uint8Array(NZ), ff = new Float32Array(NZ);
  for (let m = 0; m < NZ; m++) { const z = quotaStrato(m); let k = 0; while (k < nz - 2 && G.zc[k + 1] <= z) k++; kk[m] = k; ff[m] = Math.max(0, Math.min(1, (z - G.zc[k]) / (G.zc[k + 1] - G.zc[k]))); }
  for (let c = 0; c < nx * ny; c++) { const q0 = c * nz, k0 = G.k0[c];
    for (let m = 0; m < NZ; m++) { const k = kk[m], f = ff[m], e = q0 + k, o = (m * nx * ny + c) * 4, T = A.T[e] + f * (A.T[e + 1] - A.T[e]), q = A.q[e] + f * (A.q[e + 1] - A.q[e]), p = A.p[e] + f * (A.p[e + 1] - A.p[e]), th = A.th[e] + f * (A.th[e + 1] - A.th[e]);
      const x = q0 + Math.max(k0, k), y = q0 + Math.max(k0, Math.min(nz - 1, k + 1)), w = A.w[x] + f * (A.w[y] - A.w[x]), U = Math.hypot(A.u[x] + f * (A.u[y] - A.u[x]), A.v[x] + f * (A.v[y] - A.v[x]));
      const lo = Math.max(k0, k), hi = Math.min(nz - 1, lo + 1), dz = G.zc[hi] - G.zc[lo] || 100, sh = ((A.u[q0 + hi] - A.u[q0 + lo]) ** 2 + (A.v[q0 + hi] - A.v[q0 + lo]) ** 2) / (dz * dz), ri = g0 / th * (A.th[q0 + hi] - A.th[q0 + lo]) / dz / Math.max(sh, 1e-6), mesc = sh > 6e-5 ? Math.max(0, Math.min(1, 1.5 - 2 * ri)) : 0;
      a[o] = mezzo(th - 273.15); a[o + 1] = mezzo(q); a[o + 2] = mezzo(Math.min(101, umidita(T, q, p))); a[o + 3] = mezzo(A.conta[e] + f * (A.conta[e + 1] - A.conta[e])); b[o] = mezzo(w); b[o + 1] = mezzo(U); b[o + 2] = mezzo(T); b[o + 3] = mezzo(mesc); } }
  return { nx, ny, nz: NZ, lon0: G.lon0, lat0: G.lat0, dlon: G.dlon, dlat: G.dlat, a, b };
}
