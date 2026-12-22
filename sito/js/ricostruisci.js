// Ricostruzione dell'aria in tre dimensioni: modello + stazioni + rilievo.
import { colonna, aQuota } from './sfondo.js';
import { nelModello, interp, risolvi, SALITE } from './analisi.js';
import { theta, virtuale, umidita, mediana, saturo, vapore } from './fisica.js';

// Somma di due portate (vicina e lontana) più tendenze comuni a tutta la zona. Numeri scelti nascondendo le stazioni su ore vere (prove/).
export const FORMA = {
  T: { sc: [[1.15, 10, 500, 7, 1280], [.8, 52, 480, 3, 4000]], so: .9, c0: .3, cz: .4, cd: .6, fz: { s: .5, c: .4, L: 40 }, molt: s => s.locale ? 16 : 1 },
  q: { sc: [[.45, 10, 600, 5, 1280], [.35, 42, 480, 6, 2000]], so: .3, c0: .3, cz: .2, cd: .1, molt: s => s.locale ? 16 : 1 },
  // vento: una portata larga che corregge il modello e una di pochi km che fa passare l'aria per quello che misurano le stazioni.
  // Nascondendo le stazioni la seconda non peggiora il vento altrove e migliora la direzione vicino a quelle amatoriali (22 dicembre 2026).
  // Ogni anemometro e' prima riportato all'aperto con il suo rapporto (fat): quelli riparati misurano meno della meta'.
  V: { sc: [[.72, 28.8, 270, 8, 350], [1.1, 5, 200, 6, 250]], so: .9, cb: .5, molt: s => { const manca = Math.max(0, Math.hypot(s.um, s.vm) - Math.hypot(s.u, s.v) * (s.fat || 1) - (s.uff ? 3 : .5)); return (s.uff ? 1 : 3) + (s.uff ? .3 : .8) * manca * manca; } },
};
const T0 = 1.4;                       // scarto tipico per cui i numeri sopra sono stati scelti (°C)
const barriere = (o, su, Hb) => { let m = o[0]; const a = o[1] * Math.exp(-Math.max(0, SALITE[1] - su) / Hb), b = o[2] * Math.exp(-Math.max(0, SALITE[2] - su) / Hb); if (a > m) m = a; return b > m ? b : m; };

const legame = (f, a, b) => f.s * f.s * (f.c + (1 - f.c) * Math.exp(-Math.hypot((a.lat - b.lat) * 111.2, (a.lon - b.lon) * 77.4) / f.L));
/** Quanto sono accese adesso le zone fredde in un punto: 0 = per niente, 1 = come in una notte serena e calma tipica. */
export function accese(Y, p) { if (!Y.F.fz) return 0; let a = 0; for (let i = 0; i < Y.n; i++) if (Y.st[i].zf) a += legame(Y.F.fz, p, Y.st[i]) * Y.st[i].zf * Y.r[0].x[i]; return a; }

/** Prepara il sistema per una grandezza: matrice tra stazioni, pesi, errore a stazione nascosta. */
export function sistema(st, perc, F, D, dir = null) {
  const n = st.length, K = new Float64Array(n * n), P = st.map(s => perc.di(s)), o = [0, 0, 0];
  for (const [sg, L, Zc, Th, Hb] of F.sc) { const E = P.map(p => p && perc.peso(p, L)), iz = 1 / (2 * Zc * Zc), it = 1 / (2 * Th * Th), s2 = sg * sg;
    for (let i = 0; i < n; i++) { K[i * n + i] += s2; if (!P[i]) continue; for (let j = 0; j < n; j++) { if (i === j || !P[j]) continue; const dz = st[j].z - st[i].z; if (Math.abs(dz) > 3.2 * Zc || !interp(P[i], E[i], P[j].x, P[j].y, o)) continue; const dt = st[j].thm - st[i].thm, v = .5 * s2 * barriere(o, Math.max(0, dz), Hb) * Math.exp(-dz * dz * iz - dt * dt * it); K[i * n + j] += v; K[j * n + i] += v; } } }
  const a = st.map(s => s.z / 1000 - .8), b = st.map(s => (s.z - s.hm) / 300), c0 = (F.c0 || 0) ** 2, cz = (F.cz || 0) ** 2, cd = (F.cd || 0) ** 2, cb = (F.cb || 0) ** 2;
  if (c0 || cz || cd) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) K[i * n + j] += c0 + cz * a[i] * a[j] + cd * b[i] * b[j];
  if (cb) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) K[i * n + j] += cb * (st[i].um * st[j].um + st[i].vm * st[j].vm);
  // zone fredde: la mappa teorica moltiplicata per quanto è accesa adesso, che lo dicono le stazioni e può cambiare da zona a zona
  if (F.fz) for (let i = 0; i < n; i++) if (st[i].zf) for (let j = 0; j < n; j++) K[i * n + j] += st[i].zf * st[j].zf * legame(F.fz, st[i], st[j]);
  const so2 = st.map(s => F.so * F.so * (F.molt ? F.molt(s) : 1)), r = risolvi(K, n, so2, D);
  // somme pronte per le tendenze
  const tend = r.map(({ x }) => { let s0 = 0, sz = 0, sd = 0, su = 0, sv = 0; for (let i = 0; i < n; i++) { s0 += x[i]; sz += x[i] * a[i]; sd += x[i] * b[i]; su += x[i] * (st[i].um || 0); sv += x[i] * (st[i].vm || 0); } return { c0: c0 * s0, cz: cz * sz, cd: cd * sd, bu: cb * su, bv: cb * sv }; });
  return { st, P, F, r, tend, n };
}

/** Correzioni in una colonna d'aria a tutte le quote della griglia. out[m][k] per ogni vettore di pesi m. */
function correggiColonna(Y, perc, x, y, nz, zc, th, out, o, vicino = null) {
  const m = Y.r.length; for (const v of out) v.fill(0); if (vicino) vicino.fill(0); let primo = true;
  for (const [sg, L, Zc, Th, Hb] of Y.F.sc) { const conta = vicino && primo; primo = false; const iz = 1 / (2 * Zc * Zc), it = 1 / (2 * Th * Th), s2 = sg * sg, lim = 3.2 * Zc;
    for (let i = 0; i < Y.n; i++) { const P = Y.P[i]; if (!P) continue; if (x < P.i0 || y < P.j0 || x > P.i0 + P.nx - 1 || y > P.j0 + P.ny - 1) continue; if (!interp(P, perc.peso(P, L), x, y, o) || o[2] < .02) continue; const s = Y.st[i];
      for (let k = 0; k < nz; k++) { const dz = zc[k] - s.z; if (dz > lim) break; if (dz < -lim) continue; const dt = th[k] - s.thm, e = dz * dz * iz + dt * dt * it; if (e > 6) continue; const h = barriere(o, dz > 0 ? dz : 0, Hb) * Math.exp(-e), v = s2 * h; if (conta) vicino[k] += h; for (let q = 0; q < m; q++) out[q][k] += v * Y.r[q].x[i]; } } }
}
const sfuma = z => z < 1700 ? 1 : z > 3200 ? 0 : (3200 - z) / 1500, PASSO = 2;
/** Campo delle correzioni in 3D, un punto ogni due della griglia grossa (varia lentamente): serve sia per la regione sia per il dettaglio. */
export function correzioni(S, G0, perc, sis) {
  const nx = Math.ceil((G0.nx - 1) / PASSO) + 1, ny = Math.ceil((G0.ny - 1) / PASSO) + 1, nz = G0.nz, n = nx * ny * nz, C = { nx, ny, nz, G0, dT: new Float32Array(n), dq: new Float32Array(n), du: new Float32Array(n), dv: new Float32Array(n), conta: new Float32Array(n), tend: { T: sis.T.tend[0], q: sis.q.tend[0], u: sis.V.tend[0], v: sis.V.tend[1] } };
  let c; const th = new Float64Array(nz), a = [new Float64Array(nz)], vic = new Float64Array(nz), b = [new Float64Array(nz)], d = [new Float64Array(nz), new Float64Array(nz)], o = [0, 0, 0];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = Math.min(G0.nx - 1, i * PASSO), y = Math.min(G0.ny - 1, j * PASSO), q0 = (j * nx + i) * nz; c = colonna(S, G0.lat0 + y * G0.dlat, G0.lon0 + x * G0.dlon, c); for (let k = 0; k < nz; k++) th[k] = theta(aQuota(c, G0.zc[k], 'T'), aQuota(c, G0.zc[k], 'p'));
    correggiColonna(sis.T, perc, x, y, nz, G0.zc, th, a, o, vic); correggiColonna(sis.q, perc, x, y, nz, G0.zc, th, b, o); correggiColonna(sis.V, perc, x, y, nz, G0.zc, th, d, o);
    for (let k = 0; k < nz; k++) { C.dT[q0 + k] = a[0][k]; C.conta[q0 + k] = 1.6 * vic[k] / (1 + 1.6 * vic[k]); C.dq[q0 + k] = b[0][k]; C.du[q0 + k] = d[0][k]; C.dv[q0 + k] = d[1][k]; } }
  return C;
}
const TETTO = 60;                      // oltre questo costo, anche nell'aria stabile, impedire ogni salita peggiora il vento alle stazioni nascoste
/** Campi 3D sulla griglia G: T, q, u, v, w, p, th (θ virtuale), conta (peso delle stazioni, 0-1). Indice (j*nx+i)*nz+k. */
export function campi(S, G, C, flusso, { senzaFlusso = false } = {}) {
  const { nx, ny, nz } = G, n = nx * ny * nz, A = { G, T: new Float32Array(n), q: new Float32Array(n), u: new Float32Array(n), v: new Float32Array(n), p: new Float32Array(n), th: new Float32Array(n), conta: new Float32Array(n) }, w0 = new Float32Array(n), costo = new Float32Array(n).fill(1), G0 = C.G0, t = C.tend; let c; const M = S.lw.length;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const lat = G.lat0 + j * G.dlat, lon = G.lon0 + i * G.dlon, col = j * nx + i, q0 = col * nz, k0 = G.k0[col], h = G.hs[col]; c = colonna(S, lat, lon, c);
    let [x, y] = G0.xy(lat, lon); x = Math.max(0, Math.min(C.nx - 1.001, x / PASSO)); y = Math.max(0, Math.min(C.ny - 1.001, y / PASSO)); const a = x | 0, b = y | 0, fx = x - a, fy = y - b, r0 = (b * C.nx + a) * nz, r1 = r0 + nz, r2 = r0 + C.nx * nz, r3 = r2 + nz, p0 = (1 - fx) * (1 - fy), p1 = fx * (1 - fy), p2 = (1 - fx) * fy, p3 = fx * fy, mix = (v, k) => v[r0 + k] * p0 + v[r1 + k] * p1 + v[r2 + k] * p2 + v[r3 + k] * p3;
    for (let k = 0; k < nz; k++) { const q = q0 + k, zk = G.zc[k], z = zk, s = sfuma(z), e = z / 1000 - .8, dd = Math.max(-2.5, Math.min(2.5, (z - c.hs) / 300)) * Math.exp(-Math.max(0, z - Math.max(h, c.hs) - 300) / 400);
      const Tb = aQuota(c, z, 'T'), p = A.p[q] = aQuota(c, z, 'p'); A.T[q] = Tb + mix(C.dT, k) + s * (t.T.c0 + t.T.cz * e + t.T.cd * dd); const qs = vapore(A.T[q], 100, p); A.q[q] = Math.max(.02, Math.min(qs * 1.02, aQuota(c, z, 'q') + mix(C.dq, k) + s * (t.q.c0 + t.q.cz * e + t.q.cd * dd))); A.conta[q] = mix(C.conta, k); if (k < k0) continue;
      // vicino al suolo il vento segue il terreno: si prende in parte quello alla stessa altezza dal suolo del modello
      const alt = Math.max(5, z - h), f = Math.exp(-alt / 220) * .6, zt = c.hs + alt, ub = (1 - f) * aQuota(c, z, 'u') + f * aQuota(c, zt, 'u'), vb = (1 - f) * aQuota(c, z, 'v') + f * aQuota(c, zt, 'v'), giu = Math.exp(-Math.max(0, z - h) / 180) * .72;
      // il vento delle stazioni è a 10 m e frenato dal suolo: più in alto la correzione vale di più, la riduzione generale vale solo in basso
      A.u[q] = ub + mix(C.du, k) / .72 + giu * (t.u.bu * ub + t.u.bv * vb); A.v[q] = vb + mix(C.dv, k) / .72 + giu * (t.v.bu * ub + t.v.bv * vb);
      if (M && zk > c.zw[0]) { let w; if (zk >= c.zw[M - 1]) w = c.w[M - 1] * Math.exp((c.zw[M - 1] - zk) / 2500); else { let m = 0; while (c.zw[m + 1] < zk) m++; w = c.w[m] + (c.w[m + 1] - c.w[m]) * (zk - c.zw[m]) / (c.zw[m + 1] - c.zw[m]); } w0[q] = w * Math.min(1, Math.max(0, (zk - Math.max(h, c.hs) - 400) / 1200)); }
    }
    let ks = nz - 1; while (ks > 0 && G.zc[ks] > 4300) ks--; for (let k = ks; k >= 0; k--) { const q = q0 + k, tv = (virtuale(A.T[q] + 273.15, A.q[q]) + virtuale(A.T[q + 1] + 273.15, A.q[q + 1])) / 2; A.p[q] = A.p[q + 1] * Math.exp(9.80665 * (G.zc[k + 1] - G.zc[k]) / (287.05 * tv)); }
    for (let k = 0; k < nz; k++) A.th[q0 + k] = virtuale(theta(A.T[q0 + k], A.p[q0 + k]), A.q[q0 + k]); }
  if (senzaFlusso) { A.w = w0; return A; }
  for (let col = 0; col < nx * ny; col++) { const k0 = G.k0[col]; for (let k = k0; k < nz; k++) { const q = col * nz + k, a = Math.max(k0, k - 1), b = Math.min(nz - 1, k + 1), N2 = 9.81 / A.th[q] * (A.th[col * nz + b] - A.th[col * nz + a]) / Math.max(50, G.zc[b] - G.zc[a]), U = Math.max(1.5, Math.hypot(A.u[q], A.v[q])); costo[q] = Math.min(TETTO, 1 + Math.max(0, N2) * 6.25e6 / (U * U)); } }
  flusso.prepara(costo); const r = flusso.risolvi(A.u, A.v, w0, 3e-3); A.u = r.u; A.v = r.v; A.w = r.w; A.costo = costo; A.giri = r.giri; return A;
}
/** Vento a 10 m in un punto dai campi (media delle celle libere vicine alla quota giusta). */
export function ventoA10(A, G, lat, lon, z) {
  const [x, y] = G.xy(lat, lon), i = Math.floor(x), j = Math.floor(y); let u = 0, v = 0, w = 0;
  for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= G.nx || jj >= G.ny) continue; const col = jj * G.nx + ii, k = Math.max(G.k0[col], G.strato(Math.max(z + 30, G.hbassa[col] + 30))), q = col * G.nz + k; if (!(G.vol[q] > 0)) continue; const f = (a ? x - i : 1 - x + i) * (b ? y - j : 1 - y + j) * Math.exp(-Math.abs(G.zc[k] - z) / 250) + 1e-6; u += f * A.u[q]; v += f * A.v[q]; w += f; }
  return w ? [.72 * u / w, .72 * v / w] : [0, 0];
}
export function prepara(st, S, perc) {
  let c; for (const s of st) c = nelModello(S, s, c); const buone = st.filter(s => !s.scarto), T = buone.filter(s => s.T != null), q = buone.filter(s => s.q != null), V = buone.filter(s => s.vento && !s.conca);
  return { T: sistema(T, perc, FORMA.T, [T.map(s => s.T - s.Tm)]), q: sistema(q, perc, FORMA.q, [q.map(s => s.q - s.qm)]), V: sistema(V, perc, FORMA.V, [V.map(s => s.u * (s.fat || 1) - s.um), V.map(s => s.v * (s.fat || 1) - s.vm)]) };
}
export { mediana, umidita, saturo };
