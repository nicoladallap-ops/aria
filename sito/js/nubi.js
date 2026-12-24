// Nubi nella colonna d'aria. Quanto cielo è coperto lo dicono il satellite e il modello (satellite.js); a che quota comincia una nube lo dice l'umidità della colonna,
// che vicino al suolo è corretta dalle stazioni: c'è nube dove l'aria è satura. La cima delle nubi basse è dove la colonna ha la temperatura vista dal satellite.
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
/** Cima di una nube di cui il satellite ha misurato la temperatura t (°C): la quota dove la colonna è così fredda e l'aria è umida. Con un'inversione la stessa temperatura si trova a più quote, e a scegliere
    è l'umidità: la cima sta sotto il coperchio. Una nube può sembrare più fredda di com'è, se davanti passa una velatura sottile, ma non più calda: da quella parte si tollera meno. Cinque radiosondaggi del 23 dicembre 2026: entro 50 m con il profilo del pallone, 60-160 m troppo bassa con quello del modello (tre casi); la sola temperatura sbagliava di 250-850 m in quattro casi su cinque. */
export function cimaDa(Z, T, R, n, h, t) {
  const C = []; let m = 1e9, b = -1, k = 0; for (let z = h + 30; z <= Math.min(h + 5500, Z[n - 1]); z += 25) { while (k < n - 2 && Z[k + 1] <= z) k++; const f = fra((z - Z[k]) / (Z[k + 1] - Z[k]), 0, 1), d = T[k] + f * (T[k + 1] - T[k]) - t, c = (d / (d > 0 ? 2 : 1.2)) ** 2 + (Math.max(0, .97 - R[k] - f * (R[k + 1] - R[k])) / .06) ** 2; C.push(c); if (c < m) { m = c; b = C.length - 1; } }
  if (b < 0) return null; while (b + 1 < C.length && C[b + 1] <= m + 1) b++; return h + 30 + 25 * b;
}
/** Fin dove, in metri sopra il suolo, vale la correzione delle stazioni: più in alto quelle dei versanti direbbero nubi che non ci sono. */
const SOTTO = 200;
/** Spessore dato alla nebbia che il satellite, di notte, non distingue dal suolo: è fredda quasi uguale. Agli aeroporti, le notti del 22 e 23 dicembre 2026, dove il satellite vedeva sereno una volta su sei c'era nebbia. */
const SOTTILE = 120;
/** Strato di una velatura che viaggia a quota z: [base, cima]. Le nubi alte seguono il vento medio dei 120 hPa sotto la loro cima (Folger e Weissmann 2014, confronto con il lidar del satellite CALIPSO): la quota trovata con il moto è il centro
    di quello strato. La cima non passa il punto più freddo della colonna, la tropopausa. La sera del 23 dicembre 2026 lì la colonna era a −56/−59 °C, e un quarto delle caselle viste dal satellite era più freddo di −53/−62. */
export function velatura(Z, P, T, n, z) {
  let k = 0, f = -1; while (k < n - 2 && Z[k + 1] <= z) k++; for (let i = 0; i < n; i++) if (Z[i] > 6000 && (f < 0 || T[i] < T[f])) f = i;
  const p = P[k] * (P[k + 1] / P[k]) ** ((z - Z[k]) / (Z[k + 1] - Z[k])), a = q => { let i = 0; while (i < n - 2 && P[i + 1] > q) i++; return Z[i] + Math.log(P[i] / q) / Math.log(P[i] / P[i + 1]) * (Z[i + 1] - Z[i]); };
  return [a(p + 60), Math.max(z + 300, Math.min(a(Math.max(p - 60, P[n - 1])), f < 0 ? 1e9 : Z[f]))];
}
/** Tutto quello che si sa delle nubi sopra un punto. Z, R, P, T: quota, umidità, pressione, temperatura, dal basso in alto; h: suolo; c: campi dello sfondo in quel punto.
    Ritorna quanto cielo è coperto (tot, basse), gli strati dal basso in alto [[base, cima], ...], velo = strato delle nubi alte viste dal satellite, foschia = [base, cima] della nebbia che il satellite non vede: sta fuori dagli strati e dal cielo coperto.
    C'è dove la vede un aeroporto vicino, o dove la mette il modello e il satellite non vede il suolo già da troppo tempo (credo, in satellite.js). */
export function nuvole(Z, R, P, T, n, h, c) {
  let tot = c.nubi ?? 0, basse = c.nubiBasse ?? 0, foschia = null, s = null, velo = null; const sat = c.pAlte > .3;
  if (c.pAlte != null && basse < 50 && h < 1000) { const f = c.notte && c.basseMod >= 50 && c.libero > .3 && c.credo >= .5 ? strato(Z, R, P, n, h, c.basseMod, c.basseMod) : null; if (f && f.base - h <= 60 && f.cima - h < 450) foschia = [f.base, Math.min(f.cima, f.base + SOTTILE)]; else if (c.aer >= .5) foschia = [h, h + SOTTILE]; }
  if (sat && c.alte >= 40 && c.zAlte > 0) velo = velatura(Z, P, T, n, c.zAlte);
  // sotto le velature viste dal satellite conta solo quello che resta: nubi basse, o medie che il modello vede davvero. Se il satellite aveva visto il suolo, uno strato saturo in basso è quello del modello e non torna da qui
  const media = velo ? (1 - (1 - (c.nubiMod ?? 0) / 100) / Math.max(.02, 1 - (c.basseMod ?? 0) / 100)) * 100 : tot; if (!s && (basse >= 50 || (!velo && tot >= 50))) s = strato(Z, R, P, n, h, tot, basse);
  if (s && !velo && basse < 50 && sat && s.base >= ALTE && c.alte < 30) s = null;
  if (s && Number.isFinite(c.tBasse) && s.base < ALTE) { const z = cimaDa(Z, T, R, n, h, c.tBasse); if (z != null) s = { base: s.base <= z - 60 ? s.base : Math.max(h, z - 250), cima: z }; }
  const out = s ? [[s.base, s.cima]] : []; if (!s && !velo) return { tot, basse, strati: out, velo, foschia }; let da = null; const fine = velo ? velo[0] - 200 : 1e9, su = s ? s.cima + 100 : h, vedo = !velo || media >= 50;
  if (vedo) for (let i = 0; i < n; i++) { if (Z[i] <= su || (!s && sat && basse < 50 && P[i] > 800)) continue; if (Z[i] < fine && !(sat && !velo && Z[i] >= ALTE) && R[i] >= soglia(P[i]) - (da == null ? 0 : .03)) da ??= Z[i]; else if (da != null) { if (Z[i] - da >= 100) out.push([da, Z[i]]); da = null; } }
  if (da != null) out.push([da, Z[n - 1]]); if (velo) out.push(velo); return { tot, basse, strati: out, velo, foschia };
}
/** Il valore di mezzo in un riquadro di lato 2r + 1: toglie le caselle isolate, che vengono da strati appena sopra o appena sotto la soglia. NaN dove più di metà del riquadro è vuoto. */
function mediana(d, nx, ny, r) { const o = new Float32Array(d.length).fill(NaN), v = new Float32Array((2 * r + 1) ** 2); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let n = 0, t = 0; for (let b = Math.max(0, j - r); b <= Math.min(ny - 1, j + r); b++) for (let a = Math.max(0, i - r); a <= Math.min(nx - 1, i + r); a++) { t++; const q = d[b * nx + a]; if (Number.isFinite(q)) v[n++] = q; } if (2 * n > t) o[j * nx + i] = v.subarray(0, n).sort()[n >> 1]; } return o; }
/** Le nubi per ogni colonna della griglia A. NaN dove il cielo è sereno o poco nuvoloso. base e cima: strato più basso, velature escluse; velo, veloB, veloC: nubi alte viste dal satellite, uN e vN il vento che le porta; tetto: cima dello strato più alto;
    fosc, foscB, foscC: nebbia che il satellite non vede. */
export function cielo(A, S) {
  const g = A.G, { nx, ny, nz } = g, n = nx * ny, N = () => new Float32Array(n).fill(NaN), nubi = new Float32Array(n), basse = new Float32Array(n), base = N(), cima = N(), tetto = N(), velo = new Float32Array(n), veloB = N(), veloC = N(), fosc = new Float32Array(n), foscB = N(), foscC = N(), uN = N(), vN = N(), Z = new Float64Array(nz + 40), R = new Float64Array(nz + 40), P = new Float64Array(nz + 40), T = new Float64Array(nz + 40); let c;
  for (let k = 0; k < n; k++) { const i = k % nx, j = (k - i) / nx, h = g.hs[k]; c = colonna(S, g.lat0 + j * g.dlat, g.lon0 + i * g.dlon, c); nubi[k] = c.nubi ?? NaN; basse[k] = c.nubiBasse ?? NaN; if (!(c.nubi >= 50) && !(c.basseMod >= 50) && !(c.alte >= 40) && !(c.aer >= .5)) continue; let m = 0;
    for (let l = g.k0[k]; l < nz && g.zc[l] < 4300; l++) { const q = k * nz + l, z = g.zc[l]; if (z < h + 8) continue; const p = aQuota(c, z, 'p'), t = aQuota(c, z, 'T'), r = umida(t, aQuota(c, z, 'q'), p), w = Math.exp(-(((z - h) / SOTTO) ** 2)); Z[m] = z; P[m] = p; T[m] = t + w * (A.T[q] - t); R[m++] = w > .02 ? r + w * (umida(A.T[q], A.q[q], p) - r) : r; }
    for (let l = 0; l < c.z.length; l++) if (c.z[l] > 4300) { Z[m] = c.z[l]; P[m] = c.p[l]; T[m] = c.T[l]; R[m++] = umida(c.T[l], c.q[l], c.p[l]); }
    const v = nuvole(Z, R, P, T, m, h, c), s = v.strati[0], a = v.strati[v.strati.length - 1]; nubi[k] = v.tot; basse[k] = v.basse; if (v.velo) { velo[k] = c.alte; [veloB[k], veloC[k]] = v.velo; uN[k] = aQuota(c, c.zAlte, 'u'); vN[k] = aQuota(c, c.zAlte, 'v'); } if (v.foschia) { fosc[k] = 1; [foscB[k], foscC[k]] = v.foschia; } if (a) tetto[k] = a[1];
    // dove le nubi alte vengono da oltre il bordo dell'immagine si passa piano dall'altezza del satellite a quella del modello
    if (c.orlo < .98 && c.pAlte != null) { const cima_ = x => x.length ? x[x.length - 1][1] : NaN, sa = cima_(nuvole(Z, R, P, T, m, h, { ...c, pAlte: 1 }).strati), mo = cima_(nuvole(Z, R, P, T, m, h, { nubi: c.nubiMod, nubiBasse: c.basseMod }).strati); tetto[k] = Number.isFinite(sa) && Number.isFinite(mo) ? c.orlo * sa + (1 - c.orlo) * mo : c.orlo >= .5 ? sa : mo; } if (s && s !== v.velo) { base[k] = s[0]; cima[k] = s[1]; } }
  return { nubi, basse, base, cima, tetto: mediana(tetto, nx, ny, 2), velo, veloB, veloC, uN, vN, fosc, foscB, foscC };
}
/** Tutti gli strati di nube, dal basso in alto: [[base, cima], ...]. */
export const strati = (Z, R, P, n, h, tot, basse, T = Z) => nuvole(Z, R, P, T, n, h, { nubi: tot, nubiBasse: basse }).strati;
/** Lo stesso sopra un punto, dalla colonna già ricostruita L (dal suolo in su) e da quella del modello c. */
export function inUnPunto(L, h, c) {
  const Z = [], R = [], P = [], T = []; for (const l of L) { const w = Math.exp(-(((l.z - h) / SOTTO) ** 2)), r = umida(l.Tm, l.qm, l.p); Z.push(l.z); P.push(l.p); T.push(l.Tm + w * (l.T - l.Tm)); R.push(r + w * (umida(l.T, l.q, l.p) - r)); }
  const v = nuvole(Z, R, P, T, Z.length, h, c), s = v.strati[0]; return { nubi: c.nubi == null ? null : v.tot, basse: c.nubiBasse == null ? null : v.basse, base: s?.[0] ?? null, cima: s?.[1] ?? null, strati: v.strati, velo: v.velo, zVelo: v.velo ? c.zAlte : null, foschia: v.foschia, vista: c.pAlte != null ? { alte: c.alte, p: c.pAlte, libero: c.libero, t: Number.isFinite(c.tBasse) ? c.tBasse : null } : null };
}
/** Dove c'è nube in una sezione S: 1 nelle caselle dentro uno strato. col(lat, lon): colonna del modello. */
export function nelTaglio(S, col) {
  const { nx, nk, zmin, dz } = S, N = new Uint8Array(nx * nk);
  for (let i = 0; i < nx; i++) {
    const c = col(S.lat[i], S.lon[i]), h = S.h[i]; if (!(c.nubi >= 50) && !(c.basseMod >= 50) && !(c.alte >= 40) && !(c.aer >= .5)) continue; const Z = [], R = [], P = [], T = [], metti = z => { const p = aQuota(c, z, 'p'), w = Math.exp(-(((z - h) / SOTTO) ** 2)); let t = aQuota(c, z, 'T'), r = umida(t, aQuota(c, z, 'q'), p); if (w > .02) { const q = i * nk + Math.max(0, Math.min(nk - 1, Math.round((z - zmin) / dz))); if (Number.isFinite(S.T[q])) { r += w * (umida(S.T[q], S.q[q], p) - r); t += w * (S.T[q] - t); } } Z.push(z); R.push(r); P.push(p); T.push(t); };
    for (let z = h + 10; z < 4300; z += z - h < 600 ? 40 : 100) metti(z); for (const z of c.z) if (z > 4300) metti(z);
    const v = nuvole(Z, R, P, T, Z.length, h, c); for (const [a, b] of v.foschia ? [v.foschia, ...v.strati] : v.strati) for (let k = Math.max(0, Math.ceil((a - zmin) / dz)); k < nk && zmin + k * dz <= b; k++) N[i * nk + k] = 1;
  }
  return N;
}
