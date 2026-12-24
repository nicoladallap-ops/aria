// Radar: riflettività più alta sulla verticale (VMI) della Protezione Civile, un'immagine ogni 5 minuti.
// I valori restano nei punti delle tessere, circa 0,85 km: è la scheda grafica a ingrandirli, così i bordi escono netti a ogni ingrandimento.
import { MX, MY } from './piana.js';
import { tessera, X, Y, CINQUE } from './pioggia.js';
const LATO = 256 * 2 ** 7, x0 = Math.floor(MX(10.3) * LATO), y0 = Math.floor(MY(47.2) * LATO);
/** Il riquadro in punti di tessera: angolo di nord-ovest, larghezza e altezza, punti per un giro del mondo. */
export const RIQUADRO = { x0, y0, w: Math.ceil(MX(13.2) * LATO) - x0, h: Math.ceil(MY(44.7) * LATO) - y0, lato: LATO };
/** Dal numero nelle tessere ai dBZ: 0-255 per 0-60 dBZ, come nella pagina della Protezione Civile. */
export const inDbz = b => b * 60 / 255;
/** Mette insieme le tessere (per colonne, da ovest) nel riquadro. 0: nessun eco, o fuori dalla copertura. */
export function componi(T, t) {
  const { w, h } = RIQUADRO, d = new Uint8Array(w * h); let max = 0, visti = 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const X_ = x0 + i, Y_ = y0 + j, a = T[((X_ >> 8) - X[0]) * Y.length + (Y_ >> 8) - Y[0]]; if (!a) continue; const k = ((Y_ & 255) * 256 + (X_ & 255)) * 4; if (!a[k + 3]) continue; visti++; const v = d[j * w + i] = a[k]; if (v > max) max = v; }
  return { t, d, f: sfuma(d, w, h), max: inDbz(max), visti: visti / (w * h) };
}
/** Il radar taglia tutto quello che sta sotto i 10 dBZ: il bordo degli echi deboli resta a gradini. Qui, attorno agli echi, si ricostruisce un pendio che scende sotto i 10: il contorno passa dove passerebbe senza il taglio. Dentro gli echi i valori non cambiano. S: 9,6 dBZ, appena sotto il taglio, F: 6 dBZ. */
function sfuma(d, w, h) {
  const o = Uint8Array.from(d), S = 41, F = 26;
  for (let giro = 0; giro < 3; giro++) { const p = o.slice(); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i; if (d[k] > 24) continue; let s = 0; for (const [m, q] of VICINI) s += q * Math.min(56, Math.max(F, p[k + m[0] + m[1] * w])); o[k] = Math.min(S, s / 16); } } return o;
}
const VICINI = [[[0, 0], 4], [[1, 0], 2], [[-1, 0], 2], [[0, 1], 2], [[0, -1], 2], [[1, 1], 1], [[-1, 1], 1], [[1, -1], 1], [[-1, -1], 1]];
export class Eco {
  constructor(prendi = tessera) { this.m = new Map(); this.prendi = prendi; }
  /** Immagine di un istante preciso, o null se non c'è. */
  async esatta(t) {
    if (this.m.has(t)) return this.m.get(t); let o; try { o = componi(await Promise.all(X.flatMap(x => Y.map(y => this.prendi('VMI', t, x, y)))), t); } catch (e) { return null; }
    if (this.m.size > 40) this.m.delete(Math.min(...this.m.keys())); this.m.set(t, o); return o;
  }
  /** La più nuova fino all'istante t: l'ultima arriva dopo circa 7 minuti. */
  async leggi(t) { const b = Math.floor(t / CINQUE) * CINQUE; for (let k = 0; k < 6; k++) { const o = await this.esatta(b - k * CINQUE); if (o) return o; } return null; }
  /** Le immagini dell'ora che finisce all'istante t, dalla più vecchia; quelle che mancano si saltano. */
  async ora(t) { const o = []; let k = 0; const una = async () => { while (k < 13) { const i = k++; o[i] = await this.esatta(t - (12 - i) * CINQUE); } }; await Promise.all([una(), una(), una()]); return o.filter(Boolean); }
}
/** dBZ in un punto: il più alto entro circa 1 km. null fuori dal riquadro. */
export function dbz(o, lat, lon) { const { w, h } = RIQUADRO, i = Math.floor(MX(lon) * LATO) - x0, j = Math.floor(MY(lat) * LATO) - y0; if (!o || i < 1 || j < 1 || i > w - 2 || j > h - 2) return null; let m = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) m = Math.max(m, o.d[(j + b) * w + i + a]); return inDbz(m); }
