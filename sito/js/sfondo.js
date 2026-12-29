// Sfondo dal modello (ICON-RUC): legge i file preparati ogni ora e dà la colonna d'aria in ogni punto.
import { ricomponi, espandi } from './rilievo.js';
import { G, RD, virtuale } from './fisica.js';
export async function leggiFile(buf) {
  const b = await espandi(buf), n = new DataView(b.buffer, b.byteOffset).getUint32(0, true), t = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))); let o = 4 + n; t.c = {};
  for (const [nome, liv, nx, ny, a, s, quad] of t.campi) { const v = ricomponi(Int32Array.from(b.subarray(o, o + nx * ny)), nx, ny, 255), f = new Float32Array(nx * ny); o += nx * ny; for (let k = 0; k < f.length; k++) { const x = a + s * v[k]; f[k] = quad ? Math.sign(x) * x * x : x; } (t.c[nome] ??= {})[liv] = { nx, ny, f }; }
  return t;
}
const pieno = (c, g, p) => { if (c.nx === g.nx && c.ny === g.ny) return c.f; const f = new Float32Array(g.nx * g.ny); for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) { const x = Math.min(c.nx - 1.001, i / p), y = Math.min(c.ny - 1.001, j / p), a = x | 0, b = y | 0, u = x - a, v = y - b, k = b * c.nx + a; f[j * g.nx + i] = (c.f[k] * (1 - u) + c.f[k + 1] * u) * (1 - v) + (c.f[k + c.nx] * (1 - u) + c.f[k + c.nx + 1] * u) * v; } return f; };
export function quote(t) {
  const g = t.griglia, L = t.livelli.length, n = g.nx * g.ny, hs = new Float32Array(n), z = new Float32Array(n * L), A = t.c.HSa[0].f, B = t.c.HSb[0].f;
  for (let c = 0; c < n; c++) hs[c] = Math.round(A[c]) * 256 + Math.round(B[c]) - 100;
  for (let l = 0; l < L; l++) { const f = t.c.Z[l].f; for (let c = 0; c < n; c++) z[c * L + l] = hs[c] + f[c]; }
  return { g, L, hs, z };
}
/** Unisce due ore (f = peso della seconda) in un solo sfondo, con l'indice che corre prima in verticale. */
export function componi(Q, A, B, f, ore = 0) {
  const { g, L } = Q, n = g.nx * g.ny, S = { g, L, hs: Q.hs, z: Q.z, corsa: B && f > .5 ? B.corsa : A.corsa, modello: A.modello }, p = A.passo_alto;
  const campo = (nome, l) => { const a = A.c[nome]?.[l]; if (!a) return null; const x = pieno(a, g, p); if (!B || !(f > 0) || !B.c[nome]?.[l]) return x; const y = pieno(B.c[nome][l], g, p), r = new Float32Array(n); for (let c = 0; c < n; c++) r[c] = x[c] * (1 - f) + y[c] * f; return r; };
  for (const [nome, chi] of [['T', 'T'], ['QV', 'q'], ['U', 'u'], ['V', 'v']]) { const v = S[chi] = new Float32Array(n * L); for (let l = 0; l < L; l++) { const x = campo(nome, l); for (let c = 0; c < n; c++) v[c * L + l] = x[c]; } }
  if (A.c.CLC && (!B || !(f > 0) || B.c.CLC)) { S.clc = new Float32Array(n * L); for (const l of Object.keys(A.c.CLC)) { const x = campo('CLC', l); for (let c = 0; c < n; c++) S.clc[c * L + +l] = x[c]; } }          // copertura nuvolosa a ogni livello (%)
  S.lw = Object.keys(A.c.W || {}).map(Number).sort((a, b) => a - b); S.w = new Float32Array(n * Math.max(1, S.lw.length)); S.lw.forEach((l, m) => { const x = campo('W', l); for (let c = 0; c < n; c++) S.w[c * S.lw.length + m] = x[c]; });
  for (const [nome, chi] of [['T_2M', 't2'], ['TD_2M', 'td2'], ['U_10M', 'u10'], ['V_10M', 'v10'], ['PS', 'ps'], ['PSR', 'psr'], ['CLCT', 'nubi'], ['CLCL', 'nubiBasse']]) S[chi] = campo(nome, -1);
  if (B && ore) { const x = pieno(A.c.T_2M[-1], g, p), y = pieno(B.c.T_2M[-1], g, p); S.varT = Float32Array.from(x, (v, c) => (y[c] - v) / ore); }          // quanto cambia la temperatura in un'ora, qui e adesso
  if (S.psr) S.ps = Float32Array.from(S.psr, (p, c) => p * Math.pow(1 - 2.25577e-5 * S.hs[c], 5.25588));          // salvata ridotta al mare con l'atmosfera standard, per non perdere precisione
  // pressione ai livelli: si sale dal suolo con il peso dell'aria
  S.p = new Float32Array(n * L);
  for (let c = 0; c < n; c++) { let p0 = S.ps ? S.ps[c] : 1013.25 * Math.pow(1 - 2.25577e-5 * S.hs[c], 5.25588), z0 = S.hs[c], t0 = S.T[c * L]; for (let l = 0; l < L; l++) { const k = c * L + l, tv = virtuale((S.T[k] + t0) / 2 + 273.15, S.q[k]); p0 *= Math.exp(-G * (S.z[k] - z0) / (RD * tv)); S.p[k] = p0; z0 = S.z[k]; t0 = S.T[k]; } }
  return S;
}
/** Un campo al suolo del modello in un punto. */
export function inPunto({ g }, f, lat, lon) { const x = Math.max(0, Math.min(g.nx - 1.001, (lon - g.lon0) / g.dlon)), y = Math.max(0, Math.min(g.ny - 1.001, (lat - g.lat0) / g.dlat)), i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * g.nx + i; return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + g.nx] * (1 - a) + f[k + g.nx + 1] * a) * b; }
/** Colonna del modello in un punto (media pesata dei quattro punti vicini). Riusa l'oggetto c per non creare memoria. */
export function colonna(S, lat, lon, c = { z: new Float64Array(S.L), T: new Float64Array(S.L), q: new Float64Array(S.L), u: new Float64Array(S.L), v: new Float64Array(S.L), p: new Float64Array(S.L), w: new Float64Array(S.lw.length), zw: new Float64Array(S.lw.length) }) {
  const { g, L } = S, x = Math.max(0, Math.min(g.nx - 1.001, (lon - g.lon0) / g.dlon)), y = Math.max(0, Math.min(g.ny - 1.001, (lat - g.lat0) / g.dlat)), i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * g.nx + i;
  const q = [k, k + 1, k + g.nx, k + g.nx + 1], w = [(1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b];
  for (let l = 0; l < L; l++) { let z = 0, T = 0, qq = 0, u = 0, v = 0, p = 0; for (let m = 0; m < 4; m++) { const o = q[m] * L + l, f = w[m]; z += f * S.z[o]; T += f * S.T[o]; qq += f * S.q[o]; u += f * S.u[o]; v += f * S.v[o]; p += f * Math.log(S.p[o]); } c.z[l] = z; c.T[l] = T; c.q[l] = qq; c.u[l] = u; c.v[l] = v; c.p[l] = Math.exp(p); }
  if (S.clc) { c.clc ??= new Float64Array(L); for (let l = 0; l < L; l++) { let v = 0; for (let m = 0; m < 4; m++) v += w[m] * S.clc[q[m] * L + l]; c.clc[l] = v; } } else c.clc = null;
  const M = S.lw.length; for (let m = 0; m < M; m++) { let v = 0; for (let h = 0; h < 4; h++) v += w[h] * S.w[q[h] * M + m]; c.w[m] = v; c.zw[m] = c.z[S.lw[m]]; }
  for (const n of ['hs', 't2', 'td2', 'u10', 'v10', 'nubi', 'nubiBasse']) if (S[n]) { let v = 0; for (let h = 0; h < 4; h++) v += w[h] * S[n][q[h]]; c[n] = v; }
  c.pAlte = c.nebbiaL = undefined; if (S.pAlte) { for (const n of ['alte', 'pAlte', 'alteTot', 'medie', 'pMedie', 'pBasse', 'libero', 'basseMod', 'medieMod', 'alteMod', 'nubiMod', 'era', 'orlo', 'diretta', 'persa', 'resta', 'nebbiaL', 'nebbiaD', 'scartoN', 'scartoP', 'terra']) { let v = 0; for (let h = 0; h < 4; h++) v += w[h] * S[n][q[h]]; c[n] = v; } c.veloDa = c.veloA = NaN; for (const n of ['zAlte', 'spesse', 'zMedie', 'tBasse', 'etaBasse', ...(S.veloA ? ['veloDa', 'veloA'] : [])]) { let v = 0, s = 0; for (let h = 0; h < 4; h++) { const x = S[n][q[h]]; if (Number.isFinite(x)) { v += w[h] * x; s += w[h]; } } c[n] = s > .01 ? v / s : NaN; } c.notte = S.notte; }
  return c;
}
/** Valore a una quota sul mare. Sotto il suolo del modello: temperatura prolungata con la sua pendenza, il resto costante. */
export function aQuota(c, z, che) {
  const Z = c.z, V = c[che], L = Z.length;
  if (z <= Z[0]) { if (che === 'T') { let l = 1; while (l < L - 1 && Z[l] - Z[0] < 350) l++; const s = Math.max(-0.0098, Math.min(0.003, (V[l] - V[0]) / (Z[l] - Z[0]))); return V[0] + s * (z - Z[0]); } if (che === 'p') return V[0] * Math.exp(-G * (z - Z[0]) / (RD * (c.T[0] + 273.15 + 0.003 * (Z[0] - z)))); return V[0]; }
  if (z >= Z[L - 1]) return V[L - 1];
  let a = 0, b = L - 1; while (b - a > 1) { const m = (a + b) >> 1; if (Z[m] <= z) a = m; else b = m; } const f = (z - Z[a]) / (Z[b] - Z[a]);
  return che === 'p' ? V[a] * Math.pow(V[b] / V[a], f) : V[a] + f * (V[b] - V[a]);
}
