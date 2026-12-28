// Quello che nella sezione si deve vedere da solo: il cuscino d'aria fredda sotto il suo coperchio, l'aria che si rimescola, e da che parte conviene tagliare.
import { KM_LAT, kmLon } from './rilievo.js';
const gradino = (a, b, x) => { const f = Math.max(0, Math.min(1, (x - a) / (b - a))); return f * f * (3 - 2 * f); };
/** Media tra colonne vicine, solo dove c'è aria: toglie i denti senza spostare i bordi. */
function sfuma(A, S, r) {
  const { nx, nk, dz, zmin, h } = S, o = new Float32Array(A.length); for (let i = 0; i < nx; i++) for (let k = Math.max(0, Math.ceil((h[i] - zmin) / dz)); k < nk; k++) { let s = 0, w = 0; for (let d = -r; d <= r; d++) { const j = i + d; if (j < 0 || j >= nx || zmin + k * dz < h[j]) continue; const f = r + 1 - Math.abs(d); s += f * A[j * nk + k]; w += f; } o[i * nk + k] = w ? s / w : 0; } return o;
}
/** Cuscino freddo: quanto l'aria sotto il primo coperchio è più fredda di quella sopra, da 0 (niente) a 1 (tutto il salto). Il coperchio è uno strato in cui salendo la temperatura non scende (inversione o isotermia: più di 9,8 °C per km a parità di quota) con almeno un paio di gradi di salto.
    L'aria fredda sta come l'acqua: riempie una pianura, una valle o una conca partendo dal punto più basso, e si ferma dove il terreno la contiene o dove il coperchio finisce. Se da un lato il terreno scende sotto il suo fondo scivolerebbe via: lì non è un cuscino. */
export function cuscino(S) {
  const { nx, nk, dz, zmin, h, th, lungo } = S, A = new Float32Array(nx * nk), C = new Array(nx).fill(null), z = k => zmin + k * dz, passo = lungo / (nx - 1), v = Math.max(1, Math.round(35 / dz)), primo = i => Math.max(0, Math.ceil((h[i] - zmin) / dz));
  for (let i = 0; i < nx; i++) {
    const k0 = primo(i), o = i * nk, fine = Math.min(nk - 1, k0 + Math.round(1800 / dz)); let s = null; const vale = () => s && th[o + s[1]] - th[o + s[0]] >= 1.4 && z(s[0]) < h[i] + 800 && z(s[1]) > h[i] + 60;
    for (let k = k0 + 1; k <= fine; k++) { const a = Math.max(k0, k - v), b = Math.min(fine, k + v - 1); if ((th[o + b] - th[o + a]) / ((b - a) * dz) * 1000 > 9.8) { if (s && (k - s[1]) * dz <= 50 + dz) s[1] = k; else { if (vale()) break; s = [k - 1, k]; } } }
    if (vale()) { const su = th[o + s[1]], salto = su - th[o + s[0]]; let k = s[1]; while (k > s[0] && th[o + k] > su - salto / 2) k--; C[i] = { a: s[1], su, salto, m: z(k) }; }
  }
  const di = new Int32Array(nx).fill(-1), fondi = []; for (let i = 0; i < nx; i++) { const r = Math.max(1, Math.round(1.5 / passo)); let giu = true; for (let j = Math.max(0, i - r); j <= Math.min(nx - 1, i + r) && giu; j++) giu = h[j] >= h[i] - (j < i ? 0 : 1e-3); if (giu && C[i] && C[i].salto >= 2.2 && C[i].m - h[i] < 700) fondi.push(i); } fondi.sort((a, b) => h[a] - h[b]);
  const largo = Math.max(70, 3 * dz), buco = Math.round(2.2 / passo); let n = 0; for (const f of fondi) {
    if (di[f] >= 0) continue; const presi = [f]; let versa = false; for (const d of [-1, 1]) { let ult = f; for (let j = f + d; j >= 0 && j < nx; j += d) { if (h[j] >= C[ult].m) { if (Math.abs(j - ult) <= buco) for (let q = ult + d; q !== j; q += d) { C[q] = C[ult]; presi.push(q); } break; } if (h[j] < h[f] - 60) { versa = di[j] < 0; break; } if (di[j] >= 0) break; if (C[j] && Math.abs(C[j].m - C[ult].m) < largo + 60 * Math.abs(j - ult) * passo) { for (let q = ult + d; q !== j; q += d) { const t = (q - ult) / (j - ult), u = C[ult], w = C[j]; C[q] = { a: Math.round(u.a + t * (w.a - u.a)), su: u.su + t * (w.su - u.su), salto: u.salto + t * (w.salto - u.salto), m: u.m + t * (w.m - u.m) }; presi.push(q); } presi.push(j); ult = j; } else if (Math.abs(j - ult) > buco) break; } }
    if (!versa && presi.length * passo >= .8) { for (const i of presi) di[i] = n; n++; }
  }
  // un cuscino ha una sola forza, quella tipica delle sue colonne, e un tetto senza scalini: il bordo segue così una superficie a temperatura potenziale quasi uguale, che si appoggia da sola ai versanti
  const mezzo = l => l.sort((x, y) => x - y)[l.length >> 1], lato = Math.max(1, Math.round(1.2 / passo)), forza = Array.from({ length: n }, (_, q) => mezzo(C.filter((c, i) => di[i] === q).map(c => c.salto)));
  // dove il coperchio si rompe in aria libera, e non contro un versante, il cuscino si assottiglia nell'ultimo chilometro e mezzo invece di finire con un muro
  const cala = i => { let f = 1; for (const d of [-1, 1]) for (let j = i, q = 0; q * passo < 1.5; j += d, q++) { if (j < 0 || j >= nx) break; if (di[j] !== di[i]) { if (di[j] < 0 && h[j] < C[j - d].m) f = Math.min(f, q * passo / 1.5); break; } } return f; };
  // sui versanti il bordo resta sulla superficie che ha sopra il fondo: la sua temperatura potenziale può crescere di mezzo grado più un decimo per km. Senza questo limite seguirebbe l'aria fresca appoggiata al pendio, su fino alle creste
  const basso = new Array(n).fill(1e9); for (let i = 0; i < nx; i++) if (di[i] >= 0) basso[di[i]] = Math.min(basso[di[i]], h[i]); const piano = (i, q) => i >= 0 && i < nx && di[i] === q && h[i] < basso[q] + 60, visti = new Map();
  const limite = i => { const q = di[i]; if (piano(i, q)) return Infinity; let d = 1; while (!piano(i - d, q) && !piano(i + d, q)) d++; const e = piano(i - d, q) ? i - d : i + d; if (!visti.has(e)) { const l = []; for (let j = Math.max(0, e - Math.round(6 / passo)); j <= Math.min(nx - 1, e + Math.round(6 / passo)); j++) if (piano(j, q)) l.push(C[j].su); visti.set(e, mezzo(l)); } return visti.get(e) + .5 + .1 * d * passo; };
  for (let i = 0; i < nx; i++) { if (di[i] < 0) continue; const vic = []; for (let j = Math.max(0, i - lato); j <= Math.min(nx - 1, i + lato); j++) if (di[j] === di[i]) vic.push(C[j]); const a = mezzo(vic.map(c => c.a)), su = Math.min(mezzo(vic.map(c => c.su)), limite(i)), salto = forza[di[i]], o = i * nk, p = gradino(1, 3, salto) * cala(i); for (let k = primo(i); k <= a; k++) A[o + k] = p * Math.max(0, Math.min(1, (su - th[o + k]) / salto)); }
  // sotto il terreno si ripete il valore del suolo: così il bordo finisce contro il terreno e non gli corre lungo
  const B = sfuma(A, S, Math.max(1, Math.round(nx * .012))); for (let i = 0; i < nx; i++) { const k0 = Math.max(0, Math.ceil((h[i] - zmin) / dz)); if (k0 < nk) for (let k = 0; k < k0; k++) B[i * nk + k] = B[i * nk + k0]; } return B;
}
/** Sotto questo numero di Richardson il vento sta consumando il coperchio. Dal 23 al 28 dicembre 2026, 336 casi su nove tagli: nelle due ore dopo il cuscino ha perso più di un terzo del suo freddo 47 volte su 100, sopra la soglia 18. */
export const CEDE = 4;
/** I cuscini del taglio, uno per uno: da quale a quale colonna e se il coperchio cede. Colonna per colonna: tra quali quote sta il coperchio (da, a), a quale il bordo disegnato e di quanti gradi deve scaldarsi l'aria al suolo per bucarlo.
    Il numero di Richardson è quello di tutto il coperchio: la spinta di Archimede che lo tiene fermo contro la differenza di vento tra sotto e sopra. Dice quando un cuscino cede, non in quale punto (nello stesso istante le parti con il numero più basso non si ritirano più delle altre): perciò vale la mediana, per tutto il cuscino. */
export function cuscini(S) {
  const { nx, nk, dz, zmin, h, th, s, n, cuscino: A, lungo } = S, passo = lungo / (nx - 1), z = k => zmin + k * dz, L = new Array(nx).fill(null), vuoto = () => new Float32Array(nx).fill(NaN), out = { da: vuoto(), a: vuoto(), bordo: vuoto(), gradi: vuoto(), uno: [] };
  for (let i = 0; i < nx; i++) {
    const o = i * nk, k0 = Math.max(0, Math.ceil((h[i] - zmin) / dz)); let q = -1; for (let k = k0; k < nk; k++) if (A[o + k] > .5) q = k; if (q < 0) continue; let a = q, b = q; while (b < nk - 1 && A[o + b] > .03) b++; while (a > k0 + 1 && A[o + a] < .97) a--;
    let suolo = 0, m = 0; for (let k = k0; k < nk && (m < 2 || z(k) < h[i] + 45); k++) if (Number.isFinite(th[o + k])) { suolo += th[o + k]; m++; } const dV = Math.hypot(s[o + b] - s[o + a], n[o + b] - n[o + a]);
    L[i] = 9.81 / th[o + a] * (th[o + b] - th[o + a]) * (b - a) * dz / Math.max(.05, dV * dV); out.da[i] = a <= k0 + 1 ? h[i] : z(a); out.a[i] = z(b); out.bordo[i] = z(q); out.gradi[i] = th[o + b] - suolo / m;
  }
  for (let i = 0; i < nx; i++) { if (L[i] == null) continue; let j = i; while (j < nx && L[j] != null) j++; const r = L.slice(i, j).filter(Number.isFinite).sort((x, y) => x - y), ri = r[r.length >> 1]; if (r.length && (j - i) * passo > .6) out.uno.push({ i0: i, i1: j - 1, km: (j - i) * passo, ri, cede: ri < CEDE }); i = j; }
  return out;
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
