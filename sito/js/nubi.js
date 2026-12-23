// Nubi lette nella colonna d'aria. Quanto cielo è coperto lo dice il modello (ICON-RUC); a che quota stanno lo dice l'umidità della colonna,
// che vicino al suolo è corretta dalle stazioni: c'è nube dove l'aria è satura.
import { saturo } from './fisica.js';
import { colonna, aQuota } from './sfondo.js';
const gelo = t => 6.112 * Math.exp(22.46 * t / (t + 272.62)), fra = (x, a, b) => Math.max(a, Math.min(b, x));
/** Da qui in su (circa 400 hPa) sono velature: si vedono, ma non fanno da base delle nubi. */
export const ALTE = 7000;
/** Umidità che conta per le nubi: rispetto all'acqua sopra 0 °C, al ghiaccio sotto −20 °C, in mezzo una via di mezzo. */
export const umida = (t, q, p) => { const e = q * p / (622 + .378 * q), w = fra((t + 20) / 20, 0, 1); return e / (saturo(t) * w + gelo(t) * (1 - w)); };
/** Sopra quale umidità una quota è in nube per più di metà. Tarato sulle nubi di ICON-RUC: 28 ore, 47 000 colonne, stessa classe nell'84 % dei casi. */
const soglia = p => p > 400 ? .956 : 1.03;
/** Strato di nubi più basso che copre più di metà del cielo. Z, R, P: quota, umidità e pressione, dal basso in alto. h: suolo; tot e basse: cielo coperto (0-100).
    Ritorna { base, cima } in metri sul mare, o null se il cielo è sereno o poco nuvoloso. */
export function strato(Z, R, P, n, h, tot, basse) {
  const taglia = (i, s) => i > 0 && R[i] !== R[i - 1] && (R[i] - s) * (R[i - 1] - s) <= 0 ? Z[i - 1] + (s - R[i - 1]) / (R[i] - R[i - 1]) * (Z[i] - Z[i - 1]) : Z[i]; let a = -1, s = 0;
  if (basse >= 50) { let m = -1; for (let i = 0; i < n && P[i] > 800; i++) if (m < 0 || R[i] > R[m]) m = i; if (m >= 0) { s = Math.min(1, R[m] - .004); for (a = 0; a < n && R[a] < s; a++); } }
  if (a < 0 && tot >= 50) { let m = -1; for (let i = 0; i < n; i++) if (P[i] <= 800) { const d = R[i] - soglia(P[i]); if (d >= 0) { m = i; break; } if (m < 0 || d > R[m] - soglia(P[m])) m = i; } if (m >= 0) { a = m; s = Math.min(soglia(P[m]), R[m]); } }
  if (a < 0) return null; const base = Math.max(h, taglia(a, s)); let k = a; const via = Math.min(s, soglia(P[a])) - .03; while (k < n - 1 && R[k + 1] >= via) k++; return { base, cima: Math.max(base + 60, k < n - 1 ? taglia(k + 1, via) : Z[k]) };
}
/** Fin dove, in metri sopra il suolo, vale la correzione delle stazioni: più in alto quelle dei versanti direbbero nubi che non ci sono. */
const SOTTO = 200;
/** Cielo coperto (%), base e cima dello strato più basso, per ogni colonna della griglia A. NaN dove il cielo è sereno o poco nuvoloso. */
export function cielo(A, S) {
  const g = A.G, { nx, ny, nz } = g, n = nx * ny, nubi = new Float32Array(n), base = new Float32Array(n).fill(NaN), cima = new Float32Array(n).fill(NaN), basse = new Float32Array(n), Z = new Float64Array(nz + 40), R = new Float64Array(nz + 40), P = new Float64Array(nz + 40); let c;
  for (let k = 0; k < n; k++) { const i = k % nx, j = (k - i) / nx, h = g.hs[k]; c = colonna(S, g.lat0 + j * g.dlat, g.lon0 + i * g.dlon, c); nubi[k] = c.nubi ?? NaN; basse[k] = c.nubiBasse ?? NaN; if (!(c.nubi >= 50)) continue; let m = 0;
    for (let l = g.k0[k]; l < nz && g.zc[l] < 4300; l++) { const q = k * nz + l, z = g.zc[l]; if (z < h + 8) continue; const p = aQuota(c, z, 'p'), r = umida(aQuota(c, z, 'T'), aQuota(c, z, 'q'), p), w = Math.exp(-(((z - h) / SOTTO) ** 2)); Z[m] = z; P[m] = p; R[m++] = w > .02 ? r + w * (umida(A.T[q], A.q[q], p) - r) : r; }
    for (let l = 0; l < c.z.length; l++) if (c.z[l] > 4300) { Z[m] = c.z[l]; P[m] = c.p[l]; R[m++] = umida(c.T[l], c.q[l], c.p[l]); }
    const s = strato(Z, R, P, m, h, c.nubi, c.nubiBasse); if (s) { base[k] = s.base; cima[k] = s.cima; } }
  return { nubi, basse, base, cima };
}
/** Tutti gli strati di nube, dal basso in alto: [[base, cima], ...]. Il primo è quello di strato(), gli altri stanno dove sopra l'aria torna satura. */
export function strati(Z, R, P, n, h, tot, basse) {
  const s = strato(Z, R, P, n, h, tot, basse); if (!s) return []; const out = [[s.base, s.cima]]; let da = null;
  for (let i = 0; i < n; i++) { if (Z[i] <= s.cima + 100) continue; if (R[i] >= soglia(P[i]) - (da == null ? 0 : .03)) da ??= Z[i]; else if (da != null) { if (Z[i] - da >= 100) out.push([da, Z[i]]); da = null; } }
  if (da != null) out.push([da, Z[n - 1]]); return out;
}
/** Lo stesso sopra un punto, dalla colonna già ricostruita L (dal suolo in su) e da quella del modello c. */
export function inUnPunto(L, h, c) {
  const Z = [], R = [], P = []; for (const l of L) { const w = Math.exp(-(((l.z - h) / SOTTO) ** 2)), r = umida(l.Tm, l.qm, l.p); Z.push(l.z); P.push(l.p); R.push(r + w * (umida(l.T, l.q, l.p) - r)); }
  const s = strati(Z, R, P, Z.length, h, c.nubi ?? 0, c.nubiBasse ?? 0); return { nubi: c.nubi ?? null, basse: c.nubiBasse ?? null, base: s[0]?.[0] ?? null, cima: s[0]?.[1] ?? null, strati: s };
}
/** Dove c'è nube in una sezione S: 1 nelle caselle dentro uno strato. col(lat, lon): colonna del modello. */
export function nelTaglio(S, col) {
  const { nx, nk, zmin, dz } = S, N = new Uint8Array(nx * nk);
  for (let i = 0; i < nx; i++) {
    const c = col(S.lat[i], S.lon[i]), h = S.h[i]; if (!(c.nubi >= 50)) continue; const Z = [], R = [], P = [], metti = z => { const p = aQuota(c, z, 'p'), w = Math.exp(-(((z - h) / SOTTO) ** 2)); let r = umida(aQuota(c, z, 'T'), aQuota(c, z, 'q'), p); if (w > .02) { const q = i * nk + Math.max(0, Math.min(nk - 1, Math.round((z - zmin) / dz))); if (Number.isFinite(S.T[q])) r += w * (umida(S.T[q], S.q[q], p) - r); } Z.push(z); R.push(r); P.push(p); };
    for (let z = h + 10; z < 4300; z += z - h < 600 ? 40 : 100) metti(z); for (const z of c.z) if (z > 4300) metti(z);
    for (const [a, b] of strati(Z, R, P, Z.length, h, c.nubi, c.nubiBasse)) for (let k = Math.max(0, Math.ceil((a - zmin) / dz)); k < nk && zmin + k * dz <= b; k++) N[i * nk + k] = 1;
  }
  return N;
}
