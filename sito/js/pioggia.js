// Precipitazioni e quota neve. Le ore di previsione sono quelle della mappa della neve (sei modelli pesati con i loro errori);
// adesso e le ore passate vengono dal radar della Protezione Civile.
import { espandi, ricomponi } from './rilievo.js';
import { moto, porta, sfuma } from './moto.js';
const MAX = 60, ORA = 36e5;                               // mm/h al valore più alto del byte
export const inByte = p => Math.round(Math.sqrt(Math.max(0, Math.min(MAX, p)) / MAX) * 255), daByte = b => (b / 255) ** 2 * MAX;
/** Dal numero nelle tessere SRI ai mm/h sotto il fascio: 0,294 per unità, prima di togliere quello che evapora (suolo.js). Dai pluviometri del 18-20 e del 24 dicembre 2026: con aria umida tornerebbe 0,25 il primo evento e 0,33 il secondo.
    La scala della Protezione Civile è 0,39: sopravvaluta. Somiglianza con i pluviometri 0,7 contro 0,3 della riflettività VMI. Il valore 1 è quasi sempre fondo. */
export const daSri = r => r < 1 ? 0 : r < 2 ? .12 : r * .294;

export class Neve {
  static async leggi(buf) {
    const b = await espandi(buf), n = new DataView(b.buffer, b.byteOffset).getUint32(0, true), t = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))), { nx, ny } = t.griglia, m = Object.assign(new Neve(), t); let o = 4 + n; m.c = {};
    for (const nome of t.campi) m.c[nome] = t.ore.map(() => { const v = ricomponi(b.slice(o, o + nx * ny), nx, ny); o += nx * ny; return v; });
    return m;
  }
  /** Ore vicine e peso della seconda; null se il tempo chiesto non c'è. */
  tra(t) { const h = (t - this.ore[0]) / ORA, n = this.ore.length; if (!(h > -.6 && h < n - .4)) return null; const i = Math.max(0, Math.min(n - 1, Math.floor(h))), j = Math.min(n - 1, i + 1); return [i, j, Math.max(0, Math.min(1, h - i))]; }
  /** La precipitazione di un'ora è quella caduta nell'ora che finisce lì. */
  iPioggia(t) { const h = Math.ceil((t - this.ore[0]) / ORA - .02); return h >= 0 && h < this.ore.length ? h : null; }
  punto(v, lat, lon, passo) { const g = this.griglia, x = (lon - g.lon0) / g.dlon, y = (g.lat_n - lat) / g.dlat; if (x < 0 || y < 0 || x > g.nx - 1 || y > g.ny - 1) return null; const i = Math.min(g.nx - 2, x | 0), j = Math.min(g.ny - 2, y | 0), a = x - i, b = y - j, k = j * g.nx + i; let s = 0, w = 0; for (const [q, p] of [[k, (1 - a) * (1 - b)], [k + 1, a * (1 - b)], [k + g.nx, (1 - a) * b], [k + g.nx + 1, a * b]]) if (v[q] !== 255) { s += p * v[q]; w += p; } return w > .3 ? s / w * passo : null; }
  /** Quota neve (m) in un punto. */
  quota(t, lat, lon) { const q = this.tra(t); if (!q) return null; const [i, j, f] = q, a = this.punto(this.c.lim[i], lat, lon, 20), b = this.punto(this.c.lim[j], lat, lon, 20); return a == null ? b : b == null ? a : a + f * (b - a); }
  /** Mezza fascia (m) attorno alla quota neve in cui può cadere pioggia o neve: il margine d'errore della mappa della neve, almeno 100 m. */
  fascia(t, lat, lon) { const q = this.c.inc && this.tra(t); if (!q) return 150; const [i, j, f] = q, a = this.punto(this.c.inc[i], lat, lon, 10), b = this.punto(this.c.inc[j], lat, lon, 10), v = a == null ? b : b == null ? a : a + f * (b - a); return Math.max(100, Math.min(600, v ?? 150)); }
  mm(t, lat, lon) { const i = this.iPioggia(t); return i == null ? null : this.punto(this.c.prec[i], lat, lon, .1); }
  geo() { const g = this.griglia; return { nx: g.nx, ny: g.ny, r: [g.lon0 - g.dlon / 2, g.lat_n + g.dlat / 2, 1 / (g.nx * g.dlon), -1 / (g.ny * g.dlat)] }; }
  /** Per la scheda grafica: quota neve ogni 20 m (dove manca si allarga la più vicina), un segno dove c'è davvero, mezza fascia ogni 10 m. */
  limite(t) {
    const q = this.tra(t); if (!q) return null; const [i, j, f] = q, A = this.c.lim[i], B = this.c.lim[j], { nx, ny } = this.griglia, n = nx * ny, v = new Float32Array(n).fill(-1), I = this.c.inc?.[i], J = this.c.inc?.[j], d = new Uint8Array(n * 4); for (let k = 0; k < n; k++) { v[k] = A[k] === 255 ? B[k] === 255 ? -1 : B[k] : B[k] === 255 ? A[k] : A[k] + f * (B[k] - A[k]); d[k * 4 + 1] = v[k] < 0 ? 0 : 255; const a = I && I[k] !== 255 ? I[k] : 15, b = J && J[k] !== 255 ? J[k] : a; d[k * 4 + 2] = Math.round(Math.max(10, Math.min(60, a + f * (b - a)))); d[k * 4 + 3] = 255; }
    if (!v.some(x => x >= 0)) return null; for (let giro = 0; giro < 160 && v.some(x => x < 0); giro++) { const u = v.slice(); for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const k = y * nx + x; if (u[k] >= 0) continue; let s = 0, w = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < nx && Y < ny && u[Y * nx + X] >= 0) { s += u[Y * nx + X]; w++; } } if (w) v[k] = s / w; } }
    for (let k = 0; k < n; k++) d[k * 4] = Math.max(0, Math.min(255, Math.round(v[k]))); return { ...this.geo(), d };
  }
  pioggia(t) { const i = this.iPioggia(t); if (i == null) return null; return { ...this.geo(), d: Uint8Array.from(this.c.prec[i], x => x === 255 ? 0 : inByte(x * .1)), tipo: 'modelli', t: this.ore[i] }; }
}

// ---- radar: tessere "a valori" del sito radar.protezionecivile.it (SRI, una ogni 5 minuti); trasparente = fuori copertura
const S3 = 'https://s3-prod-dpc-radar-webp-cache.s3.eu-south-1.amazonaws.com/', Z = 7; export const X = [67, 68], Y = [44, 45, 46], CINQUE = 3e5;
/** Griglia su cui si leggono le immagini: celle di circa 0,8 km, da nord a sud. */
export const RETE = { lon0: 10.34, latN: 47.12, dlon: .01, dlat: .0075, nx: 281, ny: 318 };
const G = RETE;
const due = n => String(n).padStart(2, '0'), via = t => { const d = new Date(t); return `${d.getUTCFullYear()}/${due(d.getUTCMonth() + 1)}/${due(d.getUTCDate())}/${due(d.getUTCHours())}${due(d.getUTCMinutes())}`; };
/** Una tessera a valori (RGBA, 256 per 256) di un prodotto: SRI pioggia al suolo, VMI massimo sulla verticale. */
export async function tessera(prodotto, t, x, y) { const r = await fetch(`${S3}${prodotto}/${via(t)}/${Z}/${x}/${y}/${prodotto.toLowerCase()}.webp`, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(r.status); const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = new OffscreenCanvas(256, 256), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); return g.getImageData(0, 0, 256, 256).data; }
export class Radar {
  constructor() { this.m = new Map(); }
  tessera(t, x, y) { return tessera('SRI', t, x, y); }
  /** Immagine più vicina prima di t (una ogni 5 minuti; l'ultima ci mette qualche minuto ad arrivare). */
  async leggi(t) {
    const base = Math.floor(t / CINQUE) * CINQUE; for (let k = 0; k < 5; k++) { const o = await this.esatta(base - k * CINQUE); if (o) return o; } return null;          // non ancora pronta: si prova quella prima
  }
  /** Immagine di un istante preciso, o null se non c'è. Quelle già lette restano in memoria: tre ore bastano per tutto quello che serve qui. */
  async esatta(v) {
    if (this.m.has(v)) return this.m.get(v); let o; try { const T = await Promise.all(X.flatMap(x => Y.map(y => this.tessera(v, x, y)))); o = this.unisci(T, v); } catch (e) { return null; }
    if (this.m.size > 40) this.m.delete(Math.min(...this.m.keys())); this.m.set(v, o); return o;
  }
  /** Le n immagini che finiscono all'istante t (dalla più nuova; null dove manca), sei alla volta. */
  async serie(t, n) { const o = Array(n).fill(null); let k = 0; const una = async () => { while (k < n) { const i = k++; o[i] = await this.esatta(t - i * CINQUE); } }; await Promise.all(Array.from({ length: 4 }, una)); return o; }
  unisci(T, t) {
    const n = 2 ** Z, { nx, ny } = G, d = new Uint8Array(nx * ny); let visti = 0;
    for (let j = 0; j < ny; j++) { const la = G.latN - j * G.dlat, gy = (1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 * n, ty = Math.floor(gy), py = Math.floor((gy - ty) * 256); for (let i = 0; i < nx; i++) { const gx = (G.lon0 + i * G.dlon + 180) / 360 * n, tx = Math.floor(gx), a = T[(tx - X[0]) * Y.length + ty - Y[0]]; if (!a) continue; const k = (py * 256 + Math.floor((gx - tx) * 256)) * 4; if (!a[k + 3]) continue; visti++; if (a[k]) d[j * nx + i] = inByte(daSri(a[k])); } }
    return { nx, ny, r: [G.lon0 - G.dlon / 2, G.latN + G.dlat / 2, 1 / (nx * G.dlon), -1 / (ny * G.dlat)], d, t, tipo: 'radar', visti: visti / (nx * ny) };
  }
  /** Prossime 3 ore: metà echi spostati come nell'ultima mezz'ora e metà fermi (sui monti la pioggia resta dov'è), sfumati, e sempre più peso ai modelli.
      Provato su 42 momenti del 18-20 dicembre 2026: a un'ora la somiglianza con il radar vero sale da 0,42 (tutto fermo) a 0,53. */
  avanti(ora, prima, h, neve, t, giu = d => d) {
    if (!ora || h > 3 || h <= 0) return null; const { nx, ny } = G; ora.moto ??= prima ? { m: moto(prima.d, ora.d, (ora.t - prima.t) / 6e4, nx, ny, { max: 90 }) } : { m: null }; const m = ora.moto.m, c = m ? porta(ora.d, m, h, nx, ny) : ora.d, d = new Uint8Array(nx * ny); for (let k = 0; k < d.length; k++) d[k] = (ora.d[k] + c[k]) / 2; const s = giu(sfuma(d, nx, ny, Math.round(5 * h))), w = [1, .65, .4, .2][Math.min(3, Math.ceil(h))];
    if (neve && neve.iPioggia(t) != null) for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k++) s[k] = inByte(w * daByte(s[k]) + (1 - w) * (neve.mm(t, G.latN - j * G.dlat, G.lon0 + i * G.dlon) ?? 0)); return { ...ora, d: s, t, tipo: 'radar e modelli' };
  }
  /** mm/h in un punto: media delle celle entro circa 1 km. */
  mm(o, lat, lon) { if (!o) return null; const x = Math.round((lon - G.lon0) / G.dlon), y = Math.round((G.latN - lat) / G.dlat); let s = 0, w = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = x + i, b = y + j; if (a < 0 || b < 0 || a >= G.nx || b >= G.ny) continue; s += daByte(o.d[b * G.nx + a]); w++; } return w ? s / w : null; }
}
