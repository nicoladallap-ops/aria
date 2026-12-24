// Quanta della pioggia (o neve) vista dal radar in quota arriva davvero al suolo: sotto il fascio, dove l'aria è secca, gocce e fiocchi evaporano.
import { RETE as G } from './pioggia.js';
import { colonna } from './sfondo.js';
import { vapore } from './fisica.js';
const { nx, ny } = G, N = nx * ny, PASSO = 4, dZ = 200, NZ = 34;
/** Radice dell'intensità persa per ogni unità di aria secca attraversata (g/m³ che mancano alla saturazione, per km). L'evaporazione va con la radice dell'intensità: una pioggia debole sparisce, una forte arriva.
    Dai pluviometri del 24 dicembre 2026, 828 ore con eco: lo stesso numero va bene per quelli dell'Alto Adige e per quelli del Veneto, presi separati. Con aria secca sotto il fascio (oltre 1) dice bene se arriva pioggia
    nel 78 e 72 % delle ore invece che nel 60 e 55: 42 ore di pioggia inesistente invece di 111, 24 di pioggia mancata invece di 4. Con aria umida, e il 18-20 dicembre, non cambia quasi niente. */
export const PERDE = .16;
/** Intensità al suolo da quella in quota (mm/h) e dall'aria secca sotto. */
export const alSuolo = (mm, secco) => { const s = Math.sqrt(mm) - PERDE * secco; return s > 0 ? s * s : 0; };
/** Aria secca tra una quota e l'altra, sommata dal basso: un profilo ogni 200 m dal livello del mare. Sotto il primo livello del modello l'aria resta com'è lì. */
export function profilo(c) {
  const o = new Float32Array(NZ), L = c.z.length; let l = 0; const manca = k => c.p[k] * 100 / (287.05 * (c.T[k] + 273.15)) * Math.max(0, vapore(c.T[k], 100, c.p[k]) - c.q[k]), M = Array.from({ length: L }, (_, k) => manca(k));
  for (let k = 1; k < NZ; k++) { const z = (k - .5) * dZ; while (l < L - 2 && c.z[l + 1] < z) l++; const f = Math.max(0, Math.min(1, (z - c.z[l]) / (c.z[l + 1] - c.z[l]))); o[k] = o[k - 1] + dZ / 1000 * (M[l] + f * (M[l + 1] - M[l])); } return o;
}
/** Per ogni casella del radar: aria secca tra il fascio e il suolo. Q: altezza del fascio (fissi/fascio.json); quota(lat, lon): suolo; S: colonne del modello. */
export function mappaSecco(Q, quota, S) {
  const b = Uint8Array.from(atob(Q.b64), c => c.charCodeAt(0)), mx = Math.ceil((nx - 1) / PASSO) + 1, my = Math.ceil((ny - 1) / PASSO) + 1, P = new Float32Array(mx * my * NZ), o = new Float32Array(N); let c;
  for (let j = 0; j < my; j++) for (let i = 0; i < mx; i++) { c = colonna(S, G.latN - j * PASSO * G.dlat, G.lon0 + i * PASSO * G.dlon, c); P.set(profilo(c), (j * mx + i) * NZ); }
  const fascio = (x, y) => { const a = Math.min(Q.nx - 1.001, x / Q.passo), e = Math.min(Q.ny - 1.001, y / Q.passo), i = a | 0, j = e | 0, p = a - i, q = e - j, k = j * Q.nx + i; return Q.unita * ((b[k] * (1 - p) + b[k + 1] * p) * (1 - q) + (b[k + Q.nx] * (1 - p) + b[k + Q.nx + 1] * p) * q); };
  for (let y = 0, k = 0; y < ny; y++) for (let x = 0; x < nx; x++, k++) {
    const h = Math.max(0, quota(G.latN - y * G.dlat, G.lon0 + x * G.dlon)), z = Math.max(h + 300, fascio(x, y)), a = Math.min(mx - 1.001, x / PASSO), e = Math.min(my - 1.001, y / PASSO), i = a | 0, j = e | 0, p = a - i, q = e - j; let s = 0;
    for (const [m, w] of [[0, (1 - p) * (1 - q)], [1, p * (1 - q)], [mx, (1 - p) * q], [mx + 1, p * q]]) { const u = (j * mx + i + m) * NZ, in_ = v => { const t = Math.min(NZ - 1.001, v / dZ), r = t | 0; return P[u + r] + (t - r) * (P[u + r + 1] - P[u + r]); }; s += w * (in_(z) - in_(h)); } o[k] = s;
  } return o;
}
/** Un'immagine del radar (byte, dove il byte va con la radice dell'intensità) portata al suolo. */
export function portaGiu(d, secco) { const k = PERDE * 255 / Math.sqrt(60), o = new Uint8Array(d.length); for (let i = 0; i < d.length; i++) if (d[i]) o[i] = Math.max(0, Math.round(d[i] - k * secco[i])); return o; }
