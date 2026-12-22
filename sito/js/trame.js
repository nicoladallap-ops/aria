// Dai campi 3D alle "trame" per la scheda grafica: strati ogni 100 m da 0 a 4700 m, un byte per valore.
import { umidita, G as g0 } from './fisica.js';
export const NZ = 48, DZ = 100;
export function scale(A) {
  const G = A.G, th = [], T = [], q = []; for (let c = 0; c < G.nx * G.ny; c += 3) { if (G.hbassa[c] > 2600) continue; const e = c * G.nz + Math.min(G.nz - 1, G.k0[c] + 1); th.push(A.th[e] - 273.15); T.push(A.T[e]); q.push(A.q[e]); }
  const p = (a, f) => { a.sort((x, y) => x - y); return a[Math.floor(f * (a.length - 1))]; }, giro = (a, b, m) => { const c = (a + b) / 2, d = Math.max(m, b - a) / 2; return [c - d, c + d]; };
  return { th: giro(p(th, .02), p(th, .98), 6), T: giro(p(T, .02), p(T, .98), 8), q: giro(p(q, .02), p(q, .98), 2), ur: [40, 100], w: 1.2, V: 25 };
}
export function trame(A, s) {
  const G = A.G, { nx, ny, nz } = G, n = nx * ny * NZ, a = new Uint8Array(n * 4), b = new Uint8Array(n * 4), sc = (v, [x, y]) => Math.max(0, Math.min(255, 255 * (v - x) / (y - x)));
  const kk = new Uint8Array(NZ), ff = new Float32Array(NZ); for (let m = 0; m < NZ; m++) { const z = m * DZ; let k = 0; while (k < nz - 2 && G.zc[k + 1] <= z) k++; kk[m] = k; ff[m] = Math.max(0, Math.min(1, (z - G.zc[k]) / (G.zc[k + 1] - G.zc[k]))); }
  for (let c = 0; c < nx * ny; c++) { const q0 = c * nz, k0 = G.k0[c];
    for (let m = 0; m < NZ; m++) { const k = kk[m], f = ff[m], e = q0 + k, o = (m * nx * ny + c) * 4, T = A.T[e] + f * (A.T[e + 1] - A.T[e]), q = A.q[e] + f * (A.q[e + 1] - A.q[e]), p = A.p[e] + f * (A.p[e + 1] - A.p[e]), th = A.th[e] + f * (A.th[e + 1] - A.th[e]);
      const x = q0 + Math.max(k0, k), y = q0 + Math.max(k0, Math.min(nz - 1, k + 1)), w = A.w[x] + f * (A.w[y] - A.w[x]), U = Math.hypot(A.u[x] + f * (A.u[y] - A.u[x]), A.v[x] + f * (A.v[y] - A.v[x]));
      const lo = Math.max(k0, k), hi = Math.min(nz - 1, lo + 1), dz = G.zc[hi] - G.zc[lo] || 100, sh = ((A.u[q0 + hi] - A.u[q0 + lo]) ** 2 + (A.v[q0 + hi] - A.v[q0 + lo]) ** 2) / (dz * dz), ri = g0 / th * (A.th[q0 + hi] - A.th[q0 + lo]) / dz / Math.max(sh, 1e-6), mesc = sh > 6e-5 ? Math.max(0, Math.min(1, 1.5 - 2 * ri)) : 0;
      a[o] = sc(th - 273.15, s.th); a[o + 1] = sc(q, s.q); a[o + 2] = sc(umidita(T, q, p), s.ur); a[o + 3] = 255 * Math.max(0, Math.min(1, A.conta[e] + f * (A.conta[e + 1] - A.conta[e])));
      b[o] = 127.5 + 127.5 * Math.sign(w) * Math.sqrt(Math.min(1, Math.abs(w) / s.w)); b[o + 1] = 255 * Math.sqrt(Math.min(1, U / s.V)); b[o + 2] = sc(T, s.T); b[o + 3] = 255 * mesc; } }
  return { nx, ny, nz: NZ, lon0: G.lon0, lat0: G.lat0, dlon: G.dlon, dlat: G.dlat, a, b };
}
