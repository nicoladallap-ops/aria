// Quello che nella sezione si deve vedere da solo: il cuscino d'aria fredda sotto il suo coperchio, l'aria che si rimescola, e da che parte conviene tagliare.
import { KM_LAT, kmLon } from './rilievo.js';
const gradino = (a, b, x) => { const f = Math.max(0, Math.min(1, (x - a) / (b - a))); return f * f * (3 - 2 * f); };
/** Media tra colonne vicine, solo dove c'è aria: toglie i denti senza spostare i bordi. */
function sfuma(A, S, r) {
  const { nx, nk, dz, zmin, h } = S, o = new Float32Array(A.length); for (let i = 0; i < nx; i++) for (let k = Math.max(0, Math.ceil((h[i] - zmin) / dz)); k < nk; k++) { let s = 0, w = 0; for (let d = -r; d <= r; d++) { const j = i + d; if (j < 0 || j >= nx || zmin + k * dz < h[j]) continue; const f = r + 1 - Math.abs(d); s += f * A[j * nk + k]; w += f; } o[i * nk + k] = w ? s / w : 0; } return o;
}
/** Cuscino freddo: quanto l'aria sotto il primo coperchio è più fredda di quella sopra, da 0 (niente) a 1 (tutto il salto). Il coperchio è uno strato molto stabile (più di 6,5 °C per km a parità di quota) con almeno un paio di gradi di salto.
    Deve appoggiarsi a un fondovalle, a una conca o alla pianura, e da lì si allarga finché la cima resta alla stessa quota: un'inversione in quota che sfiora un versante non è un cuscino. */
export function cuscino(S) {
  const { nx, nk, dz, zmin, h, th, lungo } = S, A = new Float32Array(nx * nk), C = new Array(nx).fill(null), z = k => zmin + k * dz, passo = lungo / (nx - 1), piede = (i, km) => { const r = Math.max(1, Math.round(km / passo)); let m = 1e9; for (let j = Math.max(0, i - r); j <= Math.min(nx - 1, i + r); j++) m = Math.min(m, h[j]); return m; };
  for (let i = 0; i < nx; i++) {
    const k0 = Math.max(0, Math.ceil((h[i] - zmin) / dz)), o = i * nk, vale = s => th[o + s[1]] - th[o + s[0]] >= 1.2 && z(s[0]) < h[i] + 900 && z(s[1]) > h[i] + 70; let s = null;
    for (let k = k0 + 1; k < nk && z(k) < h[i] + 1800; k++) { if ((th[o + k] - th[o + k - 1]) / dz * 1000 > 6.5) { if (s) s[1] = k; else s = [k - 1, k]; } else if (s) { if (vale(s)) { C[i] = s; break; } s = null; } } if (!C[i] && s && vale(s)) C[i] = s;
  }
  const buono = new Uint8Array(nx), fila = []; for (let i = 0; i < nx; i++) if (C[i] && th[i * nk + C[i][1]] - th[i * nk + C[i][0]] >= 2.2 && h[i] <= piede(i, 3) + 80 && (z(C[i][0]) < h[i] + 250 || z(C[i][0]) < piede(i, 20) + 900)) { buono[i] = 1; fila.push(i); }
  const vicini = Math.max(120, 3 * dz); while (fila.length) { const i = fila.pop(); for (const j of [i - 1, i + 1]) if (j >= 0 && j < nx && C[j] && !buono[j] && Math.abs(z(C[j][1]) - z(C[i][1])) < vicini) { buono[j] = 1; fila.push(j); } }
  // i buchi larghi meno di un paio di km si chiudono, i pezzetti si tolgono
  const tratti = v => { const l = []; for (let i = 0; i < nx; i++) if (buono[i] === v) { let j = i; while (j < nx && buono[j] === v) j++; l.push([i, j]); i = j; } return l; }; for (const [a, b] of tratti(0)) if (a > 0 && b < nx && (b - a) * passo < 2.5) for (let i = a; i < b; i++) { const f = (i - a + 1) / (b - a + 1), t = Math.round(C[a - 1][1] + f * (C[b][1] - C[a - 1][1])), k0 = Math.max(0, Math.ceil((h[i] - zmin) / dz)); if (t > k0 + 1) { C[i] = [k0, t]; buono[i] = 1; } } for (const [a, b] of tratti(1)) if ((b - a) * passo < 1) buono.fill(0, a, b);
  for (let i = 0; i < nx; i++) { if (!buono[i]) continue; const c = C[i], o = i * nk, k0 = Math.max(0, Math.ceil((h[i] - zmin) / dz)), su = th[o + c[1]], salto = su - th[o + c[0]], p = gradino(1, 3.4, salto); for (let k = k0; k <= c[1]; k++) A[o + k] = p * Math.max(0, Math.min(1, (su - th[o + k]) / salto)); }
  // sotto il terreno si ripete il valore del suolo: così il bordo finisce contro il terreno e non gli corre lungo
  const B = sfuma(A, S, Math.max(1, Math.round(nx * .012))); for (let i = 0; i < nx; i++) { const k0 = Math.max(0, Math.ceil((h[i] - zmin) / dz)); if (k0 < nk) for (let k = 0; k < k0; k++) B[i * nk + k] = B[i * nk + k0]; } return B;
}
/** Dove l'aria si rimescola: per ogni casella i metri fino al bordo dello strato (0: aria che scorre liscia). Sono lo strato attaccato al suolo in cui la temperatura a parità di quota è quasi la stessa, e quelli più in alto dove il vento cambia così in fretta da rompere la stabilità (numero di Richardson sotto 0,5). */
export function rimescola(S) {
  const { nx, nk, dz, zmin, h, th, ri } = S, A = new Float32Array(nx * nk), si = new Uint8Array(nk);
  for (let i = 0; i < nx; i++) {
    const k0 = Math.max(0, Math.ceil((h[i] - zmin) / dz)), o = i * nk; if (k0 >= nk - 1) continue; let t = 0, n = 0; for (let k = k0; k < nk && (n < 2 || zmin + k * dz < h[i] + 60); k++) { t += th[o + k]; n++; } t /= n; let k1 = k0; while (k1 < nk && (zmin + k1 * dz < h[i] + 60 || th[o + k1] < t + .6)) k1++; if (zmin + k1 * dz < h[i] + 90) k1 = k0;
    for (let k = 0; k < nk; k++) si[k] = k >= k0 && (k < k1 || (zmin + k * dz > h[i] + 60 && ri[o + k] < .5)) ? 1 : 0; for (let k = k0; k < nk; k++) if (si[k]) { let b = k; while (b < nk && si[b]) b++; for (let q = k; q < b; q++) A[o + q] = dz * Math.min(q - k + .5, b === nk ? nk : b - q - .5); k = b; }
  }
  return sfuma(A, S, 2);
}
/** Taglio che passa da un punto: in una valle la attraversa, da un versante all'altro; altrimenti va dalla pianura fino ai primi rilievi veri. Ritorna [[lat, lon], [lat, lon]]. */
export function dallaPianura(R, lat, lon, zona = { lat: [44.82, 47.06], lon: [10.4, 13.08] }) {
  const kx = kmLon(lat), q = (a, d) => [lat + d * Math.cos(a) / KM_LAT, lon + d * Math.sin(a) / kx], dentro = p => p[0] > zona.lat[0] && p[0] < zona.lat[1] && p[1] > zona.lon[0] && p[1] < zona.lon[1], h0 = R.h(lat, lon);
  // valle: ci sono monti da tutte e due le parti. Si taglia dove il versante più basso dei due è più alto
  const cima = a => { let c = 0; for (let d = 1; d <= 9; d += .5) { const p = q(a, d); if (dentro(p)) c = Math.max(c, R.h(...p) - 45 * d); } return c - h0; }; let v0 = 450, V = null; for (let g = 0; g < 180; g += 5) { const a = g * Math.PI / 180, v = Math.min(cima(a), cima(a + Math.PI)); if (v > v0) { v0 = v; V = a; } }
  if (V != null) { const va = a => { let d = 0; while (d < 14 && dentro(q(a, d + .5))) d += .5; return d; }; return [q(V + Math.PI, va(V + Math.PI)), q(V, va(V))]; }
  // altrimenti verso i monti più vicini, contando anche le direzioni accanto: uno sperone isolato non basta
  const alto = h0 > 600 ? 350 : 700, lontani = Array.from({ length: 72 }, (_, g) => { for (let d = 1; d <= 60; d += .5) { const p = q(g * Math.PI / 36, d); if (!dentro(p)) return 90; if (R.h(...p) > h0 + alto) return d; } return 90; }); let m = 1e9, A = 0; for (let g = 0; g < 72; g++) { let s = 0; for (let k = -4; k <= 4; k++) s += lontani[(g + k + 72) % 72]; s = s / 9 + .5 * lontani[g]; if (s < m) { m = s; A = g; } }
  const d0 = Math.min(45, lontani[A]), va = (a, fino, ferma) => { let d = 0; while (d < fino && dentro(q(a, d + .5)) && !(d > 8 && ferma && (R.h(...q(a, d)) > h0 + alto || R.h(...q(a, d)) < h0 - 300))) d += .5; return d; }; A *= Math.PI / 36; return [q(A + Math.PI, va(A + Math.PI, Math.max(8, Math.min(24, 45 - d0)), true)), q(A, va(A, d0 + (h0 > 600 ? 5 : 8), false))];
}
/** Verso dove guarda chi ha davanti la sezione, con A a sinistra. */
export function sguardo({ lat, lon, nx }) { const x = (lon[nx - 1] - lon[0]) * kmLon(lat[0]), y = (lat[nx - 1] - lat[0]) * KM_LAT; return ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ovest', 'ovest', 'nord-ovest'][Math.round((Math.atan2(-y, x) * 180 / Math.PI + 360) % 360 / 45) % 8]; }
