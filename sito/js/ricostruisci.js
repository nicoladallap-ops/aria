// Ricostruzione dell'aria in tre dimensioni: modello + stazioni + rilievo.
import { colonna, aQuota } from './sfondo.js';
import { nelModello, interp, risolvi, SALITE } from './analisi.js';
import { theta, virtuale, umidita, mediana, saturo, vapore } from './fisica.js';

// Somma di due portate (vicina e lontana) più tendenze comuni a tutta la zona. Numeri scelti nascondendo le stazioni su ore vere (prove/).
export const FORMA = {
  T: { sc: [[1.15, 10, 500, 7, 1280], [.8, 52, 480, 3, 4000]], so: .9, c0: .3, cz: .4, cd: .6, fz: { s: .5, c: .4, L: 40 }, molt: s => s.locale ? 16 : 1 },
  q: { sc: [[.45, 10, 600, 5, 1280], [.35, 42, 480, 6, 2000]], so: .3, c0: .3, cz: .2, cd: .1, molt: s => s.locale ? 16 : 1 },
  // vento: una portata larga che corregge il modello e una di pochi km che fa passare l'aria per quello che misurano le stazioni.
  // La seconda fa passare la mappa a meno di 1 km/h da ogni misura; nascondendo le stazioni l'errore altrove resta uguale (22 dicembre 2026).
  // Ogni anemometro e' prima riportato all'aperto con il suo rapporto (fat): quelli riparati misurano meno della meta'.
  V: { sc: [[.72, 28.8, 270, 8, 350], [1.3, 3.5, 200, 6, 250]], so: .5, cb: .5, molt: s => { const manca = Math.max(0, Math.hypot(s.um, s.vm) - Math.hypot(s.u, s.v) * (s.fat || 1) - (s.uff ? 3 : .5)); return (s.uff ? 1 : 3) + (s.uff ? .3 : .8) * manca * manca; } },
};
const T0 = 1.4;                       // scarto tipico per cui i numeri sopra sono stati scelti (°C)
const barriere = (o, su, Hb) => { let m = o[0]; const a = o[1] * Math.exp(-Math.max(0, SALITE[1] - su) / Hb), b = o[2] * Math.exp(-Math.max(0, SALITE[2] - su) / Hb); if (a > m) m = a; return b > m ? b : m; };

const legame = (f, a, b) => f.s * f.s * (f.c + (1 - f.c) * Math.exp(-Math.hypot((a.lat - b.lat) * 111.2, (a.lon - b.lon) * 77.4) / f.L));
/** Quanto sono accese adesso le zone fredde in un punto: 0 = per niente, 1 = come in una notte serena e calma tipica. */
export function accese(Y, p) { if (!Y.F.fz) return 0; let a = 0; for (let i = 0; i < Y.n; i++) if (Y.st[i].zf) a += legame(Y.F.fz, p, Y.st[i]) * Y.st[i].zf * Y.r[0].x[i]; return a; }

/** Prepara il sistema per una grandezza: matrice tra stazioni, pesi, errore a stazione nascosta. */
export function sistema(st, perc, F, D, prima = null) {
  const n = st.length, P = st.map(s => perc.di(s)), o = [0, 0, 0]; let K = prima && ridotta(prima, st); const pronta = !!K; K ??= new Float64Array(n * n);
  for (const [sg, L, Zc, Th, Hb] of pronta ? [] : F.sc) { const E = P.map(p => p && perc.peso(p, L)), iz = 1 / (2 * Zc * Zc), it = 1 / (2 * Th * Th), s2 = sg * sg;
    for (let i = 0; i < n; i++) { K[i * n + i] += s2; if (!P[i]) continue; for (let j = 0; j < n; j++) { if (i === j || !P[j]) continue; const dz = st[j].z - st[i].z; if (Math.abs(dz) > 3.2 * Zc || !interp(P[i], E[i], P[j].x, P[j].y, o)) continue; const dt = st[j].thm - st[i].thm, v = .5 * s2 * barriere(o, Math.max(0, dz), Hb) * Math.exp(-dz * dz * iz - dt * dt * it); K[i * n + j] += v; K[j * n + i] += v; } } }
  const a = st.map(s => s.z / 1000 - .8), b = st.map(s => (s.z - s.hm) / 300), c0 = (F.c0 || 0) ** 2, cz = (F.cz || 0) ** 2, cd = (F.cd || 0) ** 2, cb = (F.cb || 0) ** 2;
  if (!pronta && (c0 || cz || cd)) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) K[i * n + j] += c0 + cz * a[i] * a[j] + cd * b[i] * b[j];
  if (!pronta && cb) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) K[i * n + j] += cb * (st[i].um * st[j].um + st[i].vm * st[j].vm);
  // zone fredde: la mappa teorica moltiplicata per quanto è accesa adesso, che lo dicono le stazioni e può cambiare da zona a zona
  if (!pronta && F.fz) for (let i = 0; i < n; i++) if (st[i].zf) for (let j = 0; j < n; j++) K[i * n + j] += st[i].zf * st[j].zf * legame(F.fz, st[i], st[j]);
  const so2 = st.map(s => F.so * F.so * (F.molt ? F.molt(s) : 1)), r = risolvi(K, n, so2, D);
  // somme pronte per le tendenze
  const tend = r.map(({ x }) => { let s0 = 0, sz = 0, sd = 0, su = 0, sv = 0; for (let i = 0; i < n; i++) { s0 += x[i]; sz += x[i] * a[i]; sd += x[i] * b[i]; su += x[i] * (st[i].um || 0); sv += x[i] * (st[i].vm || 0); } return { c0: c0 * s0, cz: cz * sz, cd: cd * sd, bu: cb * su, bv: cb * sv }; });
  return { st, P, F, r, tend, n, K };
}
/** Tolte alcune stazioni, i legami tra quelle rimaste sono gli stessi: si tengono solo le loro righe e colonne. */
function ridotta(Y, st) {
  const dove = new Map(Y.st.map((s, i) => [s, i])), v = st.map(s => dove.get(s)); if (!Y.K || v.includes(undefined)) return null; const n = st.length, K = new Float64Array(n * n); for (let i = 0; i < n; i++) { const a = v[i] * Y.n; for (let j = 0; j < n; j++) K[i * n + j] = Y.K[a + v[j]]; } return K;
}
/** Quello che dipende solo dalla stazione e dalla quota, uguale per tutte le colonne: quanto pesa il dislivello e quanto costa salire. */
function perQuota(Y, m, zc, Zc, Hb) {
  const nz = zc.length, chi = `${m},${nz},${zc[0]},${zc[nz - 1]}`, C = Y.pq ??= new Map(); let T = C.get(chi); if (T) return T; const iz = 1 / (2 * Zc * Zc), lim = 3.2 * Zc, n = Y.n * nz; T = { nz, ez: new Float64Array(n), f1: new Float64Array(n), f2: new Float64Array(n), k0: new Int32Array(Y.n), k1: new Int32Array(Y.n) };
  for (let i = 0; i < Y.n; i++) { let a = nz, b = 0; for (let k = 0; k < nz; k++) { const dz = zc[k] - Y.st[i].z; if (dz > lim) break; if (dz < -lim) continue; if (k < a) a = k; b = k + 1; const q = i * nz + k, su = dz > 0 ? dz : 0; T.ez[q] = dz * dz * iz; T.f1[q] = Math.exp(-Math.max(0, SALITE[1] - su) / Hb); T.f2[q] = Math.exp(-Math.max(0, SALITE[2] - su) / Hb); } T.k0[i] = a; T.k1[i] = b; }
  C.set(chi, T); return T;
}

/** exp(−e) per e tra 0 e 6, da una tabella: cento milioni di volte a ogni giro, con uno scarto di mezzo milionesimo. */
const ESP = Float64Array.from({ length: 6 * 512 + 2 }, (_, i) => Math.exp(-i / 512));
/** Correzioni in una colonna d'aria a tutte le quote della griglia. out[m][k] per ogni vettore di pesi m. sc: quali portate usare. */
function correggiColonna(Y, perc, x, y, nz, zc, th, out, o, vicino = null, sc = Y.F.sc) {
  const m = Y.r.length, X0 = Y.r[0].x, X1 = m > 1 ? Y.r[1].x : null, A = out[0], B = out[1]; for (const v of out) v.fill(0); if (vicino) vicino.fill(0); let primo = true;
  for (const f of sc) { const [sg, L, Zc, Th, Hb] = f, conta = vicino && primo, it = 1 / (2 * Th * Th), s2 = sg * sg, Q = perQuota(Y, Y.F.sc.indexOf(f), zc, Zc, Hb), { ez, f1, f2 } = Q; primo = false;
    for (let i = 0; i < Y.n; i++) { const P = Y.P[i]; if (!P) continue; if (x < P.i0 || y < P.j0 || x > P.i0 + P.nx - 1 || y > P.j0 + P.ny - 1) continue; if (!interp(P, perc.peso(P, L), x, y, o) || o[2] < .02) continue; const t = Y.st[i].thm, a = o[0], b = o[1], c = o[2], x0 = X0[i], x1 = X1 ? X1[i] : 0;
      for (let k = Q.k0[i], e1 = Math.min(nz, Q.k1[i]), q = i * Q.nz + k; k < e1; k++, q++) { const dt = th[k] - t, e = ez[q] + dt * dt * it; if (e > 6) continue; let h = a; const u = b * f1[q], w = c * f2[q]; if (u > h) h = u; if (w > h) h = w; const g = e * 512, i0 = g | 0, p0 = ESP[i0]; h *= p0 + (g - i0) * (ESP[i0 + 1] - p0); if (conta) vicino[k] += h; const v = s2 * h; A[k] += v * x0; if (X1) B[k] += v * x1; } } }
}
const sfuma = z => z < 1700 ? 1 : z > 3200 ? 0 : (3200 - z) / 1500, PASSO = 2;
/** Campo delle correzioni in 3D, un punto ogni due della griglia grossa (varia lentamente): serve sia per la regione sia per il dettaglio. */
export function correzioni(S, G0, perc, sis) {
  const nx = Math.ceil((G0.nx - 1) / PASSO) + 1, ny = Math.ceil((G0.ny - 1) / PASSO) + 1, nz = G0.nz, n = nx * ny * nz, C = { nx, ny, nz, G0, dT: new Float32Array(n), dq: new Float32Array(n), du: new Float32Array(n), dv: new Float32Array(n), conta: new Float32Array(n), tend: { T: sis.T.tend[0], q: sis.q.tend[0], u: sis.V.tend[0], v: sis.V.tend[1] } };
  let c; const th = new Float64Array(nz), a = [new Float64Array(nz)], vic = new Float64Array(nz), b = [new Float64Array(nz)], d = [new Float64Array(nz), new Float64Array(nz)], o = [0, 0, 0];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = Math.min(G0.nx - 1, i * PASSO), y = Math.min(G0.ny - 1, j * PASSO), q0 = (j * nx + i) * nz; c = colonna(S, G0.lat0 + y * G0.dlat, G0.lon0 + x * G0.dlon, c); for (let k = 0; k < nz; k++) th[k] = theta(aQuota(c, G0.zc[k], 'T'), aQuota(c, G0.zc[k], 'p'));
    correggiColonna(sis.T, perc, x, y, nz, G0.zc, th, a, o, vic); correggiColonna(sis.q, perc, x, y, nz, G0.zc, th, b, o); correggiColonna(sis.V, perc, x, y, nz, G0.zc, th, d, o, null, sis.V.F.sc.filter(s => s[1] >= 8));
    for (let k = 0; k < nz; k++) { C.dT[q0 + k] = a[0][k]; C.conta[q0 + k] = 1.6 * vic[k] / (1 + 1.6 * vic[k]); C.dq[q0 + k] = b[0][k]; C.du[q0 + k] = d[0][k]; C.dv[q0 + k] = d[1][k]; } }
  return C;
}
/** La parte del vento che segue le singole stazioni ha una portata di pochi km: si calcola cella per cella, solo vicino al suolo. */
function ventoFine(S, G, G0, perc, Y) {
  const { nx, ny, nz } = G, sc = Y.F.sc.filter(s => s[1] < 8), n = nx * ny * nz, F = { du: new Float32Array(n), dv: new Float32Array(n) }; if (!sc.length || !Y.n) return F; const p = G.dlat < .01 ? 2 : 1, zt = 3.2 * Math.max(...sc.map(s => s[2])), th = new Float64Array(nz).fill(1e6), d = [new Float64Array(nz), new Float64Array(nz)], o = [0, 0, 0]; let c;
  for (let j = 0; j < ny; j += p) for (let i = 0; i < nx; i += p) { const la = G.lat0 + j * G.dlat, lo = G.lon0 + i * G.dlon, [x, y] = G0.xy(la, lo), col = j * nx + i, h = G.hs[col]; if (x < 0 || y < 0 || x > G0.nx - 1 || y > G0.ny - 1) continue; c = colonna(S, la, lo, c); let k1 = 0; for (let k = 0; k < nz; k++) { if (G.zc[k] > h + zt) { th[k] = 1e6; continue; } th[k] = theta(aQuota(c, G.zc[k], 'T'), aQuota(c, G.zc[k], 'p')); k1 = k; }
    correggiColonna(Y, perc, x, y, k1 + 1, G.zc, th, d, o, null, sc); for (let k = 0; k <= k1; k++) { F.du[col * nz + k] = d[0][k]; F.dv[col * nz + k] = d[1][k]; } }
  if (p > 1) for (const v of [F.du, F.dv]) { for (let j = 0; j < ny; j += 2) for (let i = 1; i < nx; i += 2) { const a = (j * nx + i - 1) * nz, b = i + 1 < nx ? a + 2 * nz : a, q = a + nz; for (let k = 0; k < nz; k++) v[q + k] = (v[a + k] + v[b + k]) / 2; } for (let j = 1; j < ny; j += 2) for (let i = 0; i < nx; i++) { const a = ((j - 1) * nx + i) * nz, b = j + 1 < ny ? a + 2 * nx * nz : a, q = a + nx * nz; for (let k = 0; k < nz; k++) v[q + k] = (v[a + k] + v[b + k]) / 2; } }
  return F;
}
const FORTE = 4;                       // m/s: con vento più forte di così una stazione ferma è riparata, non dice che è calma
const TETTO = 60;                      // oltre questo costo, anche nell'aria stabile, impedire ogni salita peggiora il vento alle stazioni nascoste
/** Campi 3D sulla griglia G: T, q, u, v, w, p, th (θ virtuale), conta (peso delle stazioni, 0-1). Indice (j*nx+i)*nz+k. */
export function campi(S, G, C, flusso, { senzaFlusso = false, fine = null, fF = 1 } = {}) {
  const { nx, ny, nz } = G, n = nx * ny * nz, A = { G, T: new Float32Array(n), q: new Float32Array(n), u: new Float32Array(n), v: new Float32Array(n), p: new Float32Array(n), th: new Float32Array(n), conta: new Float32Array(n) }, w0 = new Float32Array(n), costo = new Float32Array(n).fill(1), G0 = C.G0, t = C.tend; let c; const M = S.lw.length;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const lat = G.lat0 + j * G.dlat, lon = G.lon0 + i * G.dlon, col = j * nx + i, q0 = col * nz, k0 = G.k0[col], h = G.hs[col]; c = colonna(S, lat, lon, c);
    let [x, y] = G0.xy(lat, lon); x = Math.max(0, Math.min(C.nx - 1.001, x / PASSO)); y = Math.max(0, Math.min(C.ny - 1.001, y / PASSO)); const a = x | 0, b = y | 0, fx = x - a, fy = y - b, r0 = (b * C.nx + a) * nz, r1 = r0 + nz, r2 = r0 + C.nx * nz, r3 = r2 + nz, p0 = (1 - fx) * (1 - fy), p1 = fx * (1 - fy), p2 = (1 - fx) * fy, p3 = fx * fy, mix = (v, k) => v[r0 + k] * p0 + v[r1 + k] * p1 + v[r2 + k] * p2 + v[r3 + k] * p3;
    for (let k = 0; k < nz; k++) { const q = q0 + k, zk = G.zc[k], z = zk, s = sfuma(z), e = z / 1000 - .8, dd = Math.max(-2.5, Math.min(2.5, (z - c.hs) / 300)) * Math.exp(-Math.max(0, z - Math.max(h, c.hs) - 300) / 400);
      const Tb = aQuota(c, z, 'T'), p = A.p[q] = aQuota(c, z, 'p'); A.T[q] = Tb + mix(C.dT, k) + s * (t.T.c0 + t.T.cz * e + t.T.cd * dd); const qs = vapore(A.T[q], 100, p); A.q[q] = Math.max(.02, Math.min(qs * 1.02, aQuota(c, z, 'q') + mix(C.dq, k) + s * (t.q.c0 + t.q.cz * e + t.q.cd * dd))); A.conta[q] = mix(C.conta, k); if (k < k0) continue;
      // vicino al suolo il vento segue il terreno: si prende in parte quello alla stessa altezza dal suolo del modello
      const alt = Math.max(5, z - h), f = Math.exp(-alt / 220) * .6, zt = c.hs + alt, g10 = Math.exp(-alt / 50), ub = (1 - g10) * ((1 - f) * aQuota(c, z, 'u') + f * aQuota(c, zt, 'u')) + g10 * c.u10 / .72, vb = (1 - g10) * ((1 - f) * aQuota(c, z, 'v') + f * aQuota(c, zt, 'v')) + g10 * c.v10 / .72, fu = fine ? fF * fine.du[q] : 0, fv = fine ? fF * fine.dv[q] : 0, giu = Math.exp(-Math.max(0, z - h) / 180) * .72;
      // il vento delle stazioni è a 10 m e frenato dal suolo: più in alto la correzione vale di più, la riduzione generale vale solo in basso
      A.u[q] = ub + (mix(C.du, k) + fu) / .72 + giu * (t.u.bu * ub + t.u.bv * vb); A.v[q] = vb + (mix(C.dv, k) + fv) / .72 + giu * (t.v.bu * ub + t.v.bv * vb);
      if (M && zk > c.zw[0]) { let w; if (zk >= c.zw[M - 1]) w = c.w[M - 1] * Math.exp((c.zw[M - 1] - zk) / 2500); else { let m = 0; while (c.zw[m + 1] < zk) m++; w = c.w[m] + (c.w[m + 1] - c.w[m]) * (zk - c.zw[m]) / (c.zw[m + 1] - c.zw[m]); } w0[q] = w * Math.min(1, Math.max(0, (zk - Math.max(h, c.hs) - 400) / 1200)); }
    }
    let ks = nz - 1; while (ks > 0 && G.zc[ks] > 4300) ks--; for (let k = ks; k >= 0; k--) { const q = q0 + k, tv = (virtuale(A.T[q] + 273.15, A.q[q]) + virtuale(A.T[q + 1] + 273.15, A.q[q + 1])) / 2; A.p[q] = A.p[q + 1] * Math.exp(9.80665 * (G.zc[k + 1] - G.zc[k]) / (287.05 * tv)); }
    for (let k = 0; k < nz; k++) A.th[q0 + k] = virtuale(theta(A.T[q0 + k], A.p[q0 + k]), A.q[q0 + k]); }
  if (senzaFlusso) { A.w = w0; return A; }
  for (let col = 0; col < nx * ny; col++) { const k0 = G.k0[col]; for (let k = k0; k < nz; k++) { const q = col * nz + k, a = Math.max(k0, k - 1), b = Math.min(nz - 1, k + 1), N2 = 9.81 / A.th[q] * (A.th[col * nz + b] - A.th[col * nz + a]) / Math.max(50, G.zc[b] - G.zc[a]), U = Math.max(1.5, Math.hypot(A.u[q], A.v[q])); costo[q] = Math.min(TETTO, 1 + Math.max(0, N2) * 6.25e6 / (U * U)); } }
  flusso.prepara(costo); const r = flusso.risolvi(A.u, A.v, w0, 3e-3); A.u = r.u; A.v = r.v; A.w = r.w; A.giri = r.giri; return A;
}
/** Vento a 10 m in un punto dai campi (media delle celle libere vicine alla quota giusta). */
export function ventoA10(A, G, lat, lon, z) {
  const [x, y] = G.xy(lat, lon), i = Math.floor(x), j = Math.floor(y); let u = 0, v = 0, w = 0;
  for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= G.nx || jj >= G.ny) continue; const col = jj * G.nx + ii, k = Math.max(G.k0[col], G.strato(Math.max(z + 30, G.hbassa[col] + 30))), q = col * G.nz + k; if (!(G.vol[q] > 0)) continue; const f = (a ? x - i : 1 - x + i) * (b ? y - j : 1 - y + j) * Math.exp(-Math.abs(G.zc[k] - z) / 250) + 1e-6; u += f * A.u[q]; v += f * A.v[q]; w += f; }
  return w ? [.72 * u / w, .72 * v / w] : [0, 0];
}
/** Ultimo ritocco: griglia e conservazione dell'aria smussano le misure isolate. Vicino al suolo, entro pochi km da ogni anemometro, si toglie lo scarto rimasto. */
export function ritocca(A, G, st, giri = 2, L = 2) {
  const { nx, ny, nz } = G, kx = G.dlon * 77.4, ky = G.dlat * 111.2, ri = Math.ceil(2.4 * L / kx), rj = Math.ceil(2.4 * L / ky), v = st.filter(s => G.dentro(s.lat, s.lon, 1)).map(s => { const [x, y] = G.xy(s.lat, s.lon); return { s, x, y }; });
  for (let g = 0; g < giri; g++) { const su = new Float32Array(nx * ny), sv = new Float32Array(nx * ny), sw = new Float32Array(nx * ny), sz = new Float32Array(nx * ny); for (const { s, x, y } of v) { const w = ventoA10(A, G, s.lat, s.lon, s.z), f = s.fat || 1, a = (s.u * f - w[0]) / .72, b = (s.v * f - w[1]) / .72; for (let j = Math.max(0, Math.round(y) - rj); j <= Math.min(ny - 1, Math.round(y) + rj); j++) for (let i = Math.max(0, Math.round(x) - ri); i <= Math.min(nx - 1, Math.round(x) + ri); i++) { const d2 = (((i - x) * kx) ** 2 + ((j - y) * ky) ** 2) / (L * L), c = j * nx + i, p = Math.exp(-d2 / 2 - ((G.hs[c] - s.z) / 180) ** 2 / 2); if (p < .03) continue; su[c] += p * a; sv[c] += p * b; sw[c] += p; sz[c] += p * s.z; } }
    for (let c = 0; c < nx * ny; c++) { if (!sw[c]) continue; const t = 1 / Math.max(1, sw[c]), a = su[c] * t, b = sv[c] * t, h = Math.max(G.hs[c], sz[c] / sw[c]); for (let k = G.k0[c]; k < nz && G.zc[k] < h + 320; k++) { const q = c * nz + k, f = Math.exp(-((Math.max(0, G.zc[k] - h - 40) / 90) ** 2) / 2); A.u[q] += a * f; A.v[q] += b * f; } } }
  return A;
}
/** Vento debole. Correggere u e v annulla il vento del modello dove una stazione è ferma, ma tra una stazione e l'altra ne resta un avanzo, con una direzione che nessuno misura: la sera del 25 dicembre 2026,
    a ovest di Castel d'Azzano, 2 km/h da est con le stazioni attorno a zero o con vento da ovest. Qui velocità e direzione si leggono a parte: la prima non supera quella delle stazioni vicine, zeri compresi;
    la seconda, in pianura, è quella degli anemometri che girano. Più il vento è forte meno conta. Nascondendo le stazioni l'errore altrove resta uguale. */
export function quiete(A, G, st, L = 4) {
  const { nx, ny, nz } = G, n = nx * ny, N = () => new Float32Array(n), kx = G.dlon * 77.4, ky = G.dlat * 111.2, ri = Math.ceil(2.6 * L / kx), rj = Math.ceil(2.6 * L / ky), P = N(), W = N(), V = N(), Z = N(), X = N(), Y = N(), Q = N();
  for (const s of st) { const [x, y] = G.xy(s.lat, s.lon), v = Math.hypot(s.u, s.v), m = 1 / FORMA.V.molt(s); for (let j = Math.max(0, Math.round(y) - rj); j <= Math.min(ny - 1, Math.round(y) + rj); j++) for (let i = Math.max(0, Math.round(x) - ri); i <= Math.min(nx - 1, Math.round(x) + ri); i++) {
    const c = j * nx + i, d2 = ((i - x) * kx) ** 2 + ((j - y) * ky) ** 2, g = m * Math.exp(-d2 / (2 * L * L) - ((G.hs[c] - s.z) / 150) ** 2 / 2); if (g < .03 * m) continue; const p = g / (d2 + .8); W[c] += g; P[c] += p; V[c] += p * v * (s.fat || 1); Z[c] += p * s.z; if (v > .27) { X[c] += p * s.u / v; Y[c] += p * s.v / v; Q[c] += p; } } }
  const pi = Math.max(1, Math.round(2.5 / kx)), pj = Math.max(1, Math.round(2.5 / ky)), piatto = (x, y) => { let a = 1e9, b = -1e9; for (const j of [-pj, 0, pj]) for (const i of [-pi, 0, pi]) { const h = G.hs[Math.max(0, Math.min(ny - 1, y + j)) * nx + Math.max(0, Math.min(nx - 1, x + i))]; a = Math.min(a, h); b = Math.max(b, h); } return Math.exp(-(((b - a) / 120) ** 2)); };
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const c = y * nx + x; if (!P[c]) continue; const v = V[c] / P[c] / .72, sa = W[c] / (W[c] + .05), h = Math.max(G.hs[c], Z[c] / P[c]), D = Math.hypot(X[c], Y[c]), gira = D > 0 ? sa * piatto(x, y) * D / Q[c] * Math.exp(-((v / 2) ** 2)) : 0;
    for (let k = G.k0[c]; k < nz && G.zc[k] < h + 320; k++) { const q = c * nz + k, f = Math.exp(-((Math.max(0, G.zc[k] - h - 40) / 90) ** 2) / 2), U = Math.hypot(A.u[q], A.v[q]); if (U < 1e-3) continue; const piano = Math.exp(-((U / FORTE) ** 2)), g = gira * f * piano; let a = A.u[q] / U, b = A.v[q] / U; if (g > .01) { a += g * (X[c] / D - a); b += g * (Y[c] / D - b); const m = Math.hypot(a, b) || 1; a /= m; b /= m; }
      const w = U - f * sa * piano * Math.max(0, U - v); A.u[q] = a * w; A.v[q] = b * w; } }
  return A;
}
/** prima: il conto già fatto con le stesse stazioni e qualcuna in più. */
export function prepara(st, S, perc, prima = null) {
  let c; for (const s of st) c = nelModello(S, s, c); const buone = st.filter(s => !s.scarto), T = buone.filter(s => s.T != null), q = buone.filter(s => s.q != null), V = buone.filter(s => s.vento && !s.conca);
  return { T: sistema(T, perc, FORMA.T, [T.map(s => s.T - s.Tm)], prima?.T), q: sistema(q, perc, FORMA.q, [q.map(s => s.q - s.qm)], prima?.q), V: sistema(V, perc, FORMA.V, [V.map(s => s.u * (s.fat || 1) - s.um), V.map(s => s.v * (s.fat || 1) - s.vm)], prima?.V) };
}
export { mediana, umidita, saturo, ventoFine };
