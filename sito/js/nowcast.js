// Pioggia al suolo da un'ora fa a un'ora dopo, un passo ogni 5 minuti, dalle immagini del radar e dai pluviometri.
// Provata sulle piogge del 18-20 dicembre 2026: 494 immagini e 61 pluviometri dell'Alto Adige che misurano ogni 5 minuti. I numeri scritti qui sotto vengono da lì.
import { mossa } from './moto.js';
import { RETE as G, daByte, inByte } from './pioggia.js';
import { alSuolo, portaGiu } from './suolo.js';
const { nx, ny } = G, N = nx * ny, MIN = 6e4, PASSO = 5 * MIN, ORA = 12, TRE = [1 / 6, .5, 5 / 6], fra = (x, a, b) => Math.max(a, Math.min(b, x)), MM = Float32Array.from({ length: 256 }, (_, k) => daByte(k));
/** Pesi della previsione a h ore: immagine di adesso ferma, media dell'ultima ora ferma (la pioggia che insiste sui rilievi), le stesse due spostate con il moto degli echi. Trovati su un evento e provati sull'altro:
    accumuli dei 15, 30, 45 e 60 minuti dopo, somiglianza con il radar vero 0,95 0,92 0,89 0,86; metà ferma e metà spostata, come prima, 0,91 0,86 0,83 0,81. */
const pesi = h => [.28, .61 - .56 * h + .28 * h * h, .79 - .34 * h, -.67 + .57 * h];
/** Un campo f nel punto (x, y) tra le caselle. */
const tra = (f, x, y) => { x = fra(x, 0, nx - 1.001); y = fra(y, 0, ny - 1.001); const i = x | 0, j = y | 0, p = x - i, q = y - j, k = j * nx + i; return (f[k] * (1 - p) + f[k + 1] * p) * (1 - q) + (f[k + nx] * (1 - p) + f[k + nx + 1] * p) * q; };
const somma = F => { const m = new Float32Array(N); for (const f of F) for (let k = 0; k < N; k++) m[k] += f[k] / F.length; return m; };
/** Velocità in ogni casella (caselle ogni 5 minuti) dal campo largo di mossa(). */
function velocita(m) {
  const u = new Float32Array(N), v = new Float32Array(N); if (!m) return { u, v }; const { M, U, V } = m;
  for (let y = 0, k = 0; y < ny; y++) for (let x = 0; x < nx; x++, k++) { const a = fra(x / nx * M - .5, 0, M - 1.001), b = fra(y / ny * M - .5, 0, M - 1.001), i = a | 0, j = b | 0, p = a - i, q = b - j, c = j * M + i; u[k] = ((U[c] * (1 - p) + U[c + 1] * p) * (1 - q) + (U[c + M] * (1 - p) + U[c + M + 1] * p) * q) / ORA; v[k] = ((V[c] * (1 - p) + V[c + 1] * p) * (1 - q) + (V[c + M] * (1 - p) + V[c + M + 1] * p) * q) / ORA; } return { u, v };
}
/** Tempo tra l'eco e il pluviometro, in minuti: la neve scende a 1,5 m/s fino allo zero termico, la pioggia a 5,5. h: suolo, z: altezza del fascio, zero: zero termico (m).
    Misurati circa 10 minuti entro 30 km dal radar e circa 25 oltre i 45; con questa formula l'errore è di 6 minuti, contro 8,5 di un ritardo uguale per tutti. */
export const caduta = (h, z, zero) => { z = Math.max(z, h + 100); return Math.min(35, 3 + (Math.max(0, z - Math.max(zero, h)) / 1.5 + Math.max(0, Math.min(z, zero) - h) / 5.5) / 60); };

export class Nowcast {
  /** F: immagini del radar dalla più nuova, una ogni 5 minuti, null dove mancano ({ t, d }, d in byte come in pioggia.js); adesso: l'ora della pagina; cade: minuti di caduta casella per casella; secco: aria secca sotto il fascio (suolo.js). Gli echi si spostano in quota e poi, casella per casella, perdono quello che evapora lì sotto. */
  constructor(F, adesso, cade, secco = null) {
    const n = F.length, f = F.map(o => o && Float32Array.from(o.d, b => MM[b])); this.t = F[0].t; this.adesso = adesso; this.cade = cade; this.F = secco ? F.map(o => o && { ...o, d: portaGiu(o.d, secco) }) : F; const giu = secco ? (v, k) => alSuolo(v, secco[k]) : v => v;
    // dove manca un'immagine si va in linea retta tra quella prima e quella dopo
    for (let i = 1; i < n; i++) { if (f[i]) continue; let a = i + 1; while (a < n && !f[a]) a++; const p = f[i - 1], d = a < n ? f[a] : p, w = 1 / (a - i + 1); f[i] = Float32Array.from(p, (v, k) => v + w * (d[k] - v)); }
    const moto = this.moto = mossa(f.slice(0, 13), nx, ny), { u, v } = velocita(moto), ora = f[0], M = somma(f.slice(0, 13)); this.ferma = this.quantoFerma(f); this.K = Math.ceil((adesso - this.t) / PASSO) + ORA; this.T0 = this.t - (n - 1) * PASSO;
    // C: quanta acqua è passata nel fascio dall'inizio, un campo ogni 5 minuti. Tra due immagini gli echi scorrono lungo il loro moto, in tre passi: contarli fermi per 5 minuti e poi saltati più in là lascerebbe strisce
    const C = this.C = [new Float32Array(N)]; for (let i = n - 1; i > 0; i--) { const a = f[i], b = f[i - 1], o = C[C.length - 1].slice(); for (let y = 0, k = 0; y < ny; y++) for (let x = 0; x < nx; x++, k++) { let s = 0; for (const e of TRE) s += (1 - e) * tra(a, x - u[k] * e, y - v[k] * e) + e * tra(b, x + u[k] * (1 - e), y + v[k] * (1 - e)); o[k] += giu(s / 3, k) / 12; } C.push(o); }
    // dopo l'ultima immagine: parte ferma e parte che si muove
    const g = this.ferma, avanti = h => { const w = pesi(Math.min(1, h / ORA)); return (k, x, y) => { const X = x - u[k] * h, Y = y - v[k] * h, d = X >= 0 && Y >= 0 && X <= nx - 1 && Y <= ny - 1, A = d ? tra(ora, X, Y) : ora[k], B = d ? tra(M, X, Y) : M[k]; return g * Math.max(0, w[0] * ora[k] + w[1] * M[k] + w[2] * A + w[3] * B) + (1 - g) * A; }; };
    this.dopo = []; for (let i = 0; i < this.K; i++) { const o = C[C.length - 1].slice(), P = TRE.map(e => avanti(i + e)), fine = avanti(i + 1), d = new Uint8Array(N); for (let y = 0, k = 0; y < ny; y++) for (let x = 0; x < nx; x++, k++) { let s = 0; for (const p of P) s += p(k, x, y); o[k] += giu(s / 3, k) / 12; d[k] = inByte(giu(fine(k, x, y), k)); } C.push(o); this.dopo.push(d); }
    this.fattore = null;
  }
  /** Quanto la pioggia sta ferma sui rilievi, 0-1: si rifà la previsione di mezz'ora fa e si guarda se avrebbe indovinato meglio con la parte ferma o spostando tutto. Con piogge larghe esce 1, con rovesci isolati che corrono 0. */
  quantoFerma(f) {
    if (f.length < 19) return 1; const V = f.slice(6, 19), m = mossa(V, nx, ny), ora = V[0], M = somma(V), { u, v } = velocita(m), w = pesi(.5); let a = 0, b = 0;
    for (let y = 1; y < ny; y += 2) for (let x = 1; x < nx; x += 2) { const k = y * nx + x, X = x - u[k] * 6, Y = y - v[k] * 6; if (X < 0 || Y < 0 || X > nx - 1 || Y > ny - 1) continue; const A = tra(ora, X, Y), F = Math.sqrt(Math.max(0, w[0] * ora[k] + w[1] * M[k] + w[2] * A + w[3] * tra(M, X, Y))), s = Math.sqrt(A); a += (Math.sqrt(f[0][k]) - s) * (F - s); b += (F - s) ** 2; } return b < 1 ? 1 : fra((a / b - .1) / .45, 0, 1);
  }
  /** Acqua passata nella casella k fino all'istante t (mm). */
  fino(k, t) { const h = fra((t - this.T0) / PASSO, 0, this.C.length - 1), i = Math.min(this.C.length - 2, h | 0), f = h - i; return this.C[i][k] * (1 - f) + this.C[i + 1][k] * f; }
  /** Acqua arrivata al suolo attorno a un punto tra da e a, prima della correzione dei pluviometri. */
  suolo(lat, lon, da, a, r = 1) { const x = Math.round((lon - G.lon0) / G.dlon), y = Math.round((G.latN - lat) / G.dlat); let s = 0, w = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= nx || Y >= ny) continue; const k = Y * nx + X, c = this.cade[k] * MIN, p = Math.exp(-(i * i + j * j) / 4); s += p * (this.fino(k, a - c) - this.fino(k, da - c)); w += p; } return w ? s / w : null; }
  /** I pluviometri vicini correggono il radar: rapporto tra quanto hanno misurato e quanto ne ha visto lui sopra di loro nell'ultima ora. P: [{ lat, lon, mm, da, a }]. Una lettura vecchia conta meno: dopo mezz'ora serve ancora, dopo un'ora non più.
      Nascondendo i pluviometri a turno, accumuli entro il doppio del vero: a 15 minuti dal 62 al 71 %, a un'ora dal 64 al 76 %; errore tipico a un'ora da 0,47 a 0,32 mm. */
  tara(P) {
    const L = P.filter(p => p.da - 30 * MIN >= this.T0 && p.a <= this.adesso + 5 * MIN).map(p => ({ ...p, r: this.suolo(p.lat, p.lon, p.da, p.a), w: Math.exp(-Math.max(0, this.adesso - p.a) / (25 * MIN)) })).filter(p => p.r != null); let U = L; this.fattore = null; this.prova = null; if (L.length < 5) return;
    const c = (lat, lon, io) => { let g = .5, r = .5; for (const p of U) { if (p === io) continue; const d = Math.exp(-(((p.lat - lat) * 111.2) ** 2 + ((p.lon - lon) * 77.4) ** 2) / 225) * p.w; if (d < .004) continue; g += d * p.mm; r += d * p.r; } return fra(g / r, 1 / 3, 3); };
    U = L.filter(p => { const v = (p.mm + .3) / (p.r * c(p.lat, p.lon, p) + .3); return v < 4 && v > .25; });          // pluviometri fermi, tappati o rotti: non vanno d'accordo con i vicini
    const S = 8, mx = Math.ceil(nx / S) + 1, my = Math.ceil(ny / S) + 1, g = new Float32Array(mx * my); for (let j = 0; j < my; j++) for (let i = 0; i < mx; i++) g[j * mx + i] = c(G.latN - j * S * G.dlat, G.lon0 + i * S * G.dlon); this.fattore = { S, mx, g };
    const B = U.filter(p => p.mm >= .2), entro = f => Math.round(100 * B.filter(p => { const v = f(p) / p.mm; return v > .5 && v < 2; }).length / B.length); this.prova = { n: U.length, bagnati: B.length, radar: B.length > 7 ? entro(p => p.r) : null, corretto: B.length > 7 ? entro(p => p.r * c(p.lat, p.lon, p)) : null };
  }
  corregge(x, y) { const q = this.fattore; if (!q) return 1; const a = x / q.S, b = y / q.S, i = Math.min(q.mx - 2, a | 0), j = Math.min(q.g.length / q.mx - 2, b | 0), p = a - i, w = b - j, k = j * q.mx + i; return (q.g[k] * (1 - p) + q.g[k + 1] * p) * (1 - w) + (q.g[k + q.mx] * (1 - p) + q.g[k + q.mx + 1] * p) * w; }
  /** Accumulo al suolo tra da e a, come immagine da mostrare (mm, stessa codifica dell'intensità). Lisciato su un paio di chilometri: più in piccolo radar e pluviometri non vanno d'accordo. */
  accumulo(da, a) {
    const o = new Float32Array(N), t = new Float32Array(N), d = new Uint8Array(N), K = [.377, .784, 1, .784, .377]; for (let y = 0, k = 0; y < ny; y++) for (let x = 0; x < nx; x++, k++) { const c = this.cade[k] * MIN; o[k] = Math.max(0, this.fino(k, a - c) - this.fino(k, da - c)) * this.corregge(x, y); }
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { let s = 0, w = 0; for (let i = -2; i <= 2; i++) if (x + i >= 0 && x + i < nx) { s += K[i + 2] * o[y * nx + x + i]; w += K[i + 2]; } t[y * nx + x] = s / w; } for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { let s = 0, w = 0; for (let i = -2; i <= 2; i++) if (y + i >= 0 && y + i < ny) { s += K[i + 2] * t[(y + i) * nx + x]; w += K[i + 2]; } d[y * nx + x] = inByte(s / w); }
    return this.foglio(d, a, { tipo: 'accumulo', da, a });
  }
  foglio(d, t, altro) { return { nx, ny, r: [G.lon0 - G.dlon / 2, G.latN + G.dlat / 2, 1 / (nx * G.dlon), -1 / (ny * G.dlat)], d, t, ...altro }; }
  /** Immagini da far scorrere: quelle del radar nell'ultima ora, poi quelle previste. */
  scorrere() { return [...this.F.slice(0, 13).filter(Boolean).reverse().map(o => ({ t: o.t, d: o.d.slice(), vista: true })), ...this.dopo.map((d, i) => ({ t: this.t + (i + 1) * PASSO, d: d.slice(), vista: false }))].filter(o => o.t <= this.adesso + 62 * MIN); }
  /** In un punto: mm/h al suolo ogni 5 minuti da un'ora fa a un'ora dopo, e accumuli a 15, 30, 45 e 60 minuti, caduti e attesi. */
  punto(lat, lon) {
    const x = (lon - G.lon0) / G.dlon, y = (G.latN - lat) / G.dlat; if (x < 1 || y < 1 || x > nx - 2 || y > ny - 2) return null; const c = this.corregge(x, y), s = (a, b) => c * this.suolo(lat, lon, this.adesso + a * MIN, this.adesso + b * MIN, 2), barre = Array.from({ length: 24 }, (_, i) => ORA * s(5 * i - 60, 5 * i - 55));
    return { t: this.adesso, barre, caduti: [15, 30, 45, 60].map(m => s(-m, 0)), attesi: [15, 30, 45, 60].map(m => s(0, m)), cade: Math.round(this.cade[Math.round(y) * nx + Math.round(x)]), corretto: !!this.fattore };
  }
  /** Velocità degli echi in km/h, verso est e verso nord. */
  get vento() { const m = this.moto; return m && m.q > .15 ? { u: m.u * G.dlon * 77.4, v: -m.v * G.dlat * 111.2 } : null; }
}
/** C'è pioggia in questa immagine? Qualche casella accesa qua e là è rumore. */
export const piove = o => { let n = 0; const s = inByte(.3); for (const b of o.d) if (b >= s && ++n > 40) return true; return false; };
/** Minuti di caduta per ogni casella. Q: altezza del fascio (fissi/fascio.json); quota(lat, lon): suolo; zero(lat, lon): zero termico. */
export function mappaCaduta(Q, quota, zero) {
  const b = Uint8Array.from(atob(Q.b64), c => c.charCodeAt(0)), o = new Float32Array(N), Z = 16, mx = Math.ceil(nx / Z) + 1, my = Math.ceil(ny / Z) + 1, z0 = new Float32Array(mx * my), bi = (g, w, a, e) => { const i = Math.min(w - 2, a | 0), j = Math.min(g.length / w - 2, e | 0), p = a - i, q = e - j, k = j * w + i; return (g[k] * (1 - p) + g[k + 1] * p) * (1 - q) + (g[k + w] * (1 - p) + g[k + w + 1] * p) * q; };
  for (let j = 0; j < my; j++) for (let i = 0; i < mx; i++) z0[j * mx + i] = zero(G.latN - j * Z * G.dlat, G.lon0 + i * Z * G.dlon); for (let y = 0, k = 0; y < ny; y++) for (let x = 0; x < nx; x++, k++) o[k] = caduta(quota(G.latN - y * G.dlat, G.lon0 + x * G.dlon), Q.unita * bi(b, Q.nx, x / Q.passo, y / Q.passo), bi(z0, mx, x / Z, y / Z)); return o;
}
