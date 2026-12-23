// Temporali: quanta spinta avrebbe una bolla d'aria, che cosa la frena, quanto cambia il vento salendo. E lo zero termico.
// Definizioni usate in Europa per studiarli: ML = aria media dei primi 500 m, MU = la più instabile dei primi 3000 m; temperatura virtuale;
// salita satura senza ghiaccio né scambi; movimento del temporale secondo Bunkers (ramo destro).
import { G as g0, RD, thetaE } from './fisica.js';
import { colonna } from './sfondo.js';
import { pelle } from './analisi.js';

const CP = 1004.7, LV = 2.501e6, EPS = .622, K = RD / CP, Tv = (T, q) => T * (1 + 6.08e-4 * q);
/** Altezze sul suolo su cui si fanno i conti: ogni 100 m fino a 3 km, poi ogni 250 fino a 16. */
export const ALT = Float64Array.from({ length: 83 }, (_, i) => i <= 30 ? i * 100 : 3000 + (i - 30) * 250);
const N = ALT.length, i500 = 5, i1 = 10, i3 = 30, i55 = 40, i6 = 42;
const es = T => 6.112 * Math.exp(17.67 * (T - 273.15) / (T - 29.65)), rs = (T, p) => { const e = Math.min(es(T), .5 * p); return EPS * e / (p - e); };          // K, hPa → hPa, kg/kg
/** Quanto si raffredda l'aria satura per ogni passo di ln(p). */
const satura = (T, p) => { const r = rs(T, p); return (RD * T + LV * r) / (CP + LV * LV * r * EPS / (RD * T * T)); };

export class Colonna {
  constructor() { for (const k of ['T', 'q', 'p', 'u', 'v', 'z', 'lp', 'tv', 'Tp', 'b']) this[k] = new Float64Array(N); this.n = 0; this.h = 0; }
  /** Porta un profilo qualsiasi (z crescente in metri sul mare, T in °C, q in g/kg, p in hPa, vento in m/s; il primo livello è al suolo) sulle altezze ALT. */
  metti(P, m, h) {
    this.h = h; const { z, T, q, p, u, v } = P, top = z[m - 1]; let k = 0, i = 0;
    for (; i < N; i++) { const Z = h + ALT[i]; if (Z > top + 60 && i > i6) break; while (k < m - 2 && z[k + 1] < Z) k++; const f = Math.max(0, Math.min(1.2, (Z - z[k]) / (z[k + 1] - z[k]))); this.z[i] = Z; this.T[i] = T[k] + f * (T[k + 1] - T[k]) + 273.15; this.q[i] = Math.max(1e-4, q[k] + f * (q[k + 1] - q[k])); this.lp[i] = Math.log(p[k]) + (Z - z[k]) / (z[k + 1] - z[k]) * Math.log(p[k + 1] / p[k]); this.p[i] = Math.exp(this.lp[i]); this.u[i] = u[k] + f * (u[k + 1] - u[k]); this.v[i] = v[k] + f * (v[k + 1] - v[k]); this.tv[i] = Tv(this.T[i], this.q[i]); }
    this.n = i; return this;
  }
  /** Aria rimescolata dei primi 500 m. */
  media() { let th = 0, q = 0, w = 0; for (let i = 0; i <= i500; i++) { const f = i === 0 || i === i500 ? .5 : 1; th += f * this.T[i] * Math.exp(-K * (this.lp[i] - Math.log(1000))); q += f * this.q[i]; w += f; } return { i: 0, T: th / w * Math.exp(K * (this.lp[0] - Math.log(1000))), q: q / w }; }
  /** L'aria più instabile dei primi 3 km: quella con la temperatura potenziale equivalente più alta. */
  instabile() { let m = -1, b = 0; for (let i = 0; i <= i3; i++) { const T = this.T[i], p = this.p[i], r = this.q[i] / (1000 - this.q[i]), e = Math.max(.01, p * r / (EPS + r)), td = 243.5 / (17.67 / Math.log(e / 6.112) - 1) + 273.15, tl = 1 / (1 / (td - 56) + Math.log(T / td) / 800) + 56, te = T * Math.pow(1000 / p, K * (1 - .28 * r)) * Math.exp((3376 / tl - 2.54) * r * (1 + .81 * r)); if (te > m) { m = te; b = i; } } return { i: b, T: this.T[b], q: this.q[b] }; }
  /** Fa salire una particella dal suo livello fino in cima. Lascia in Tp la sua temperatura (K) e in b la spinta (m/s²). */
  sali({ i: i0, T: T0, q: q0 }) {
    const n = this.n, { lp, p, T, tv, Tp, b, z } = this, r0 = q0 / (1000 - q0), e = Math.max(.001, p[i0] * r0 / (EPS + r0)), ln = Math.log(e / 6.112), td = Math.min(T0, 243.5 * ln / (17.67 - ln) + 273.15), tl = T0 - td < .01 ? T0 : 1 / (1 / (td - 56) + Math.log(T0 / td) / 800) + 56, lpl = lp[i0] + Math.log(tl / T0) / K; let t = tl, l = lpl, zl = null;
    for (let i = i0; i < n; i++) {
      if (lp[i] >= lpl) { Tp[i] = T0 * Math.exp(K * (lp[i] - lp[i0])); b[i] = g0 * (Tv(Tp[i], q0) / tv[i] - 1); continue; }
      if (zl == null) { const a = Math.max(i - 1, i0); zl = i === i0 ? z[i] : z[a] + (lpl - lp[a]) / (lp[i] - lp[a]) * (z[i] - z[a]); }
      const d = lp[i] - l, k = Math.ceil(-d / .036), s = d / k; for (let j = 0; j < k; j++) { const m = t + .5 * s * satura(t, Math.exp(l)); t += s * satura(m, Math.exp(l + .5 * s)); l += s; } Tp[i] = t; const r = rs(t, p[i]); b[i] = g0 * (Tv(t, 1000 * r / (1 + r)) / tv[i] - 1);
    }
    // strati in cui spinge (sopra la base della nube) e frenate prima di ciascuno
    let neg = 0, st = null; const S = [], lcl = zl ?? z[n - 1];
    for (let i = i0 + 1; i < n; i++) { const a = b[i - 1], c = b[i], dz = z[i] - z[i - 1], pezzo = (x, y, w, da) => { if (w <= 0) return; const A = .5 * (x + y) * w; if (A > 0) { if (da + w <= lcl) return; if (!st) st = { da: Math.max(da, lcl), neg, area: 0 }; st.area += A; st.a = da + w; } else if (A < 0) { neg -= A; if (st) { S.push(st); st = null; } } }; if (a * c < 0) { const f = a / (a - c); pezzo(a, 0, f * dz, z[i - 1]); pezzo(0, c, (1 - f) * dz, z[i - 1] + f * dz); } else pezzo(a, c, dz, z[i - 1]); }
    if (st) S.push(st); const m = S.length ? S.reduce((a, c) => c.area > a.area ? c : a) : null, su = m ? S.filter(s => s.da >= m.da) : []; const T5 = this.aP(500, T), P5 = this.aP(500, Tp);
    return { i0, z: z[i0], T: T0, q: q0, lcl, lfc: m ? m.da : null, el: m ? su[su.length - 1].a : null, cape: su.reduce((a, s) => a + s.area, 0), cin: m ? m.neg : null, li: T5 != null && P5 != null && lp[i0] > Math.log(500) ? T5 - P5 : null };
  }
  /** Valore a una pressione. */
  aP(P, V) { const l = Math.log(P), { lp, n } = this; if (l > lp[0] || l < lp[n - 1]) return null; let i = 1; while (i < n - 1 && lp[i] > l) i++; return V[i - 1] + (l - lp[i - 1]) / (lp[i] - lp[i - 1]) * (V[i] - V[i - 1]); }
  /** Vento: differenza tra una quota e il suolo, movimento del temporale, elicità relativa. */
  vento() {
    const { u, v } = this, med = (a, b) => { let x = 0, y = 0, w = 0; for (let i = a; i < b; i++) { const d = ALT[i + 1] - ALT[i]; x += d * (u[i] + u[i + 1]) / 2; y += d * (v[i] + v[i + 1]) / 2; w += d; } return [x / w, y / w]; }, M = med(0, i6), A = med(0, i500), B = med(i55, i6), sx = B[0] - A[0], sy = B[1] - A[1], s = Math.hypot(sx, sy) || 1, cx = M[0] + 7.5 * sy / s, cy = M[1] - 7.5 * sx / s, sr = k => { let h = 0; for (let i = 0; i < k; i++) h += (u[i + 1] - cx) * (v[i] - cy) - (u[i] - cx) * (v[i + 1] - cy); return h; };
    return { su: u[i6] - u[0], sv: v[i6] - v[0], s1: Math.hypot(u[i1] - u[0], v[i1] - v[0]), s3: Math.hypot(u[i3] - u[0], v[i3] - v[0]), s6: Math.hypot(u[i6] - u[0], v[i6] - v[0]), srh1: sr(i1), srh3: sr(i3), moto: [cx, cy], medio: M };
  }
  /** Spinta verso il basso di un rovescio (DCAPE): l'aria più povera di energia tra 700 e 500 hPa, raffreddata dalla pioggia fino a saturarsi, che scende restando satura fino al suolo. */
  discesa() {
    const { n, lp, T, q, p, tv } = this; let m = 1e9, b = -1; for (let i = 1; i < n && p[i] >= 500; i++) if (p[i] <= 700) { const e = thetaE(T[i] - 273.15, q[i], p[i]); if (e < m) { m = e; b = i; } } if (b < 0) return null;
    let a = T[b] - 40, c = T[b]; const r0 = q[b] / (1000 - q[b]); for (let k = 0; k < 40; k++) { const w = (a + c) / 2; if (rs(w, p[b]) - r0 - CP / LV * (T[b] - w) > 0) c = w; else a = w; } let t = a, d = tv[b] - Tv(t, 1000 * rs(t, p[b]) / (1 + rs(t, p[b]))), A = 0;
    for (let i = b - 1; i >= 0; i--) { const D = lp[i] - lp[i + 1], k = Math.ceil(D / .036), s = D / k; let l = lp[i + 1]; for (let j = 0; j < k; j++) { const x = t + .5 * s * satura(t, Math.exp(l)); t += s * satura(x, Math.exp(l + .5 * s)); l += s; } const r = rs(t, p[i]), e = tv[i] - Tv(t, 1000 * r / (1 + r)); A += RD * (d + e) / 2 * D; d = e; } return Math.max(0, A);
  }
  /** Temperatura che serve al suolo perché l'aria salga da sola fino a fare la nube, senza freni (K). */
  innesco() { const { n, lp, T, p } = this, q = this.media().q, r = q / (1000 - q); for (let i = 1; i < n; i++) { const a = rs(T[i - 1], p[i - 1]) - r, b = rs(T[i], p[i]) - r; if (b <= 0) { const f = a > 0 ? a / (a - b) : 0, t = T[i - 1] + f * (T[i] - T[i - 1]), l = lp[i - 1] + f * (lp[i] - lp[i - 1]); return t * Math.exp(K * (lp[0] - l)); } } return null; }
  /** Acqua contenuta nella colonna, in mm. */
  acqua() { let s = 0; for (let i = 1; i < this.n; i++) s += (this.q[i] + this.q[i - 1]) / 2 * (this.p[i - 1] - this.p[i]); return s * .1 / g0; }
  /** Di quanti gradi scende la temperatura ogni km tra 700 e 500 hPa. */
  gradiente() { const a = this.aP(700, this.T), b = this.aP(500, this.T), c = this.aP(700, this.z), d = this.aP(500, this.z); return a == null || b == null ? null : (a - b) / (d - c) * 1000; }
}
/** Quote dello zero termico in un profilo: la più alta dove l'aria passa sotto zero, e, se al suolo gela con aria più mite sopra, dove finisce il freddo del fondo. */
export function zero(z, T, n) {
  let su = null, giu = null; for (let i = 1; i < n; i++) { const a = T[i - 1], b = T[i]; if (a > 0 && b <= 0) su = z[i - 1] + a / (a - b) * (z[i] - z[i - 1]); } if (su != null && T[0] < 0) for (let i = 1; i < n; i++) { const a = T[i - 1], b = T[i]; if (a <= 0 && b > 0) { giu = z[i - 1] + a / (a - b) * (z[i] - z[i - 1]); break; } }
  return [su, giu];
}
/** Inversione: di quanti gradi fa più mite che al suolo entro 1500 m, e a che quota. giu: quanto l'aria a 2 m è più fredda di quella appena sopra. */
export function inversione(z, T, n, giu = 0) { let m = T[0] + giu, q = z[0]; for (let i = 1; i < n && z[i] <= z[0] + 1500; i++) if (T[i] > m) { m = T[i]; q = z[i]; } return [m - T[0] - giu, q]; }
const RIGHE = 80;
export const profilo = () => ({ z: new Float64Array(RIGHE), T: new Float64Array(RIGHE), q: new Float64Array(RIGHE), p: new Float64Array(RIGHE), u: new Float64Array(RIGHE), v: new Float64Array(RIGHE) });
/** Profilo sopra una colonna della griglia: fino a 4300 m l'aria ricostruita con le stazioni, più su il modello. */
export function sopra(A, S, c, P, m) {
  const G = A.G, nz = G.nz, i = c % G.nx, j = (c - i) / G.nx, h = G.hs[c], e = c * nz, k0 = Math.min(nz - 2, G.k0[c]); let k = 0, n = 1; while (k < nz - 2 && G.zc[k + 1] <= h + 10) k++; const f = Math.max(0, Math.min(1, (h + 10 - G.zc[k]) / (G.zc[k + 1] - G.zc[k])));
  P.z[0] = h; for (const x of ['T', 'q', 'p']) P[x][0] = A[x][e + k] + f * (A[x][e + k + 1] - A[x][e + k]); P.u[0] = .72 * A.u[e + k0]; P.v[0] = .72 * A.v[e + k0];          // il vento a 10 m, come lo misurano le stazioni
  for (k = k + 1; k < nz && G.zc[k] < 4300; k++) { if (G.zc[k] < h + 45) continue; P.z[n] = G.zc[k]; for (const x of ['T', 'q', 'p']) P[x][n] = A[x][e + k]; const w = e + Math.max(k, k0); P.u[n] = A.u[w]; P.v[n] = A.v[w]; n++; }
  m = colonna(S, G.lat0 + j * G.dlat, G.lon0 + i * G.dlon, m); for (let l = 0; l < S.L && n < RIGHE; l++) if (m.z[l] > P.z[n - 1] + 150) { P.z[n] = m.z[l]; for (const x of ['T', 'q', 'p', 'u', 'v']) P[x][n] = m[x][l]; n++; } P.n = n; P.m = m; return h;
}
/** Le mappe per tutta la zona, una casella per colonna della griglia. NaN dove una grandezza non c'è. */
export const MAPPE = ['cape', 'mu', 'cin', 'li', 'shear', 'su', 'sv', 'srh', 'acqua', 'lcl', 'grad', 'wms', 'conv', 'z0', 'z1', 'inv'];
export function mappe(A, S) {
  const { nx, ny } = A.G, n = nx * ny, M = Object.fromEntries(MAPPE.map(k => [k, new Float32Array(n)])), C = new Colonna(), P = profilo(), bu = new Float32Array(n), bv = new Float32Array(n); let m;
  for (let c = 0; c < n; c++) {
    const h = sopra(A, S, c, P, m); m = P.m; C.metti(P, P.n, h); for (let i = 0; i < i500; i++) { bu[c] += (C.u[i] + C.u[i + 1]) / 2 / i500; bv[c] += (C.v[i] + C.v[i + 1]) / 2 / i500; } const ml = C.sali(C.media()), mu = C.sali(C.instabile()), w = C.vento(), [a, b] = zero(P.z, P.T, P.n);
    M.cape[c] = ml.cape; M.mu[c] = Math.max(ml.cape, mu.cape); M.cin[c] = ml.cape > 0 ? ml.cin : NaN; M.li[c] = Math.min(ml.li, mu.li ?? 99); M.shear[c] = w.s6; M.su[c] = w.su; M.sv[c] = w.sv; M.srh[c] = w.srh3; M.acqua[c] = C.acqua(); M.lcl[c] = ml.lcl - h; M.grad[c] = C.gradiente() ?? NaN; M.wms[c] = Math.sqrt(2 * M.mu[c]) * w.s6; M.z0[c] = a ?? NaN; M.z1[c] = b ?? NaN; M.inv[c] = inversione(P.z, P.T, P.n, m.t2 != null ? pelle(m, h) : 0)[0];
  }
  // dove l'aria dei primi 500 m si ammassa (e deve salire) o si allarga (e scende), guardando su qualche chilometro. In 1/10000 al secondo
  const liscia = f => { const t = new Float32Array(n); for (let g = 0; g < 4; g++) { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = j * nx + i; t[c] = (f[i ? c - 1 : c] + 2 * f[c] + f[i < nx - 1 ? c + 1 : c]) / 4; } for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = j * nx + i; f[c] = (t[j ? c - nx : c] + 2 * t[c] + t[j < ny - 1 ? c + nx : c]) / 4; } } };
  liscia(bu); liscia(bv); const dy = A.G.dlat * 111200; for (let j = 0; j < ny; j++) { const dx = A.G.dlon * 111200 * Math.cos((A.G.lat0 + j * A.G.dlat) * Math.PI / 180); for (let i = 0; i < nx; i++) { const c = j * nx + i; M.conv[c] = i && j && i < nx - 1 && j < ny - 1 ? -1e4 * ((bu[c + 1] - bu[c - 1]) / (2 * dx) + (bv[c + nx] - bv[c - nx]) / (2 * dy)) : NaN; } }
  return { nx, ny, M, r: [A.G.lon0 - A.G.dlon / 2, A.G.lat0 - A.G.dlat / 2, 1 / (nx * A.G.dlon), 1 / (ny * A.G.dlat)] };
}
/** Tutto su un punto: i numeri della scheda, la salita delle due particelle e l'odografa. L: la colonna già ricostruita, dal suolo in su. */
export function inUnPunto(L, h, m) {
  const P = profilo(), top = m.z.length, S = []; for (const l of L) if (l.z <= 4300 || l.z > 4300 && !m) S.push(l); const Z = [], righe = []; let ult = -1e9; for (const l of S) { if (l.z - ult < (l.z < h + 700 ? 35 : 95)) continue; ult = l.z; righe.push([l.z, l.T, l.q, l.p, l.u, l.v]); } for (let k = 0; k < top; k++) if (m.z[k] > ult + 150) righe.push([m.z[k], m.T[k], m.q[k], m.p[k], m.u[k], m.v[k]]); righe[0][0] = h;
  const R = { z: righe.map(r => r[0]), T: righe.map(r => r[1]), q: righe.map(r => r[2]), p: righe.map(r => r[3]), u: righe.map(r => r[4]), v: righe.map(r => r[5]) }, C = new Colonna().metti(R, righe.length, h), via = x => { const r = C.sali(x), t = []; for (let i = x.i; i < C.n; i++) t.push([C.z[i], C.Tp[i] - 273.15, C.b[i]]); r.via = t; return r; }, sb = C.sali({ i: 0, T: C.T[0], q: C.q[0] }), ml = via(C.media()), mu = via(C.instabile()), w = C.vento(), [z0, z1] = zero(R.z, R.T, righe.length), od = []; for (let i = 0; i < C.n && ALT[i] <= 10000; i++) if (i % (i <= i3 ? 1 : 2) === 0) od.push([ALT[i], C.u[i], C.v[i]]);
  return { sb, ml, mu, ...w, acqua: C.acqua(), grad: C.gradiente(), z0, z1, odografa: od, wms: Math.sqrt(2 * Math.max(ml.cape, mu.cape)) * w.s6, dcape: C.discesa(), innesco: C.innesco() };
}
