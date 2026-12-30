// Le immagini del satellite MTG: EUMETSAT ne pubblica una ogni 10 minuti (EUMETView, CC BY 4.0), pronta dopo una ventina. Le legge la pagina da sola, e intanto GitHub tiene la storia delle ore prima.
// Sono fotografie a falsi colori, ma ogni colore è una misura con una scala nota. Qui si torna alle misure e si decide, casella per casella, che cosa c'è in alto e che cosa si vede sotto:
// una velatura sopra la nebbia resta una velatura sopra la nebbia.
import { colonna, aQuota } from './sfondo.js';
import { sole } from './fisica.js';
import { cimaDa, umida, FREDDA, NONNEBBIA } from './nubi.js';
import { sbieco, MEDIA } from './satellite.js';
import { nudo, COMUNE } from './nudo.js';
const VISTA = 'https://view.eumetsat.int/geoserver/wms?', fra = (x, a, b) => Math.max(a, Math.min(b, x));
/** Infrarosso a 10,5 micron sempre; con la luce «Cloud Type» (1,38, 0,6 e 1,6 micron); al buio «Fog» (differenze tra 12,3, 10,5 e 3,8 micron). */
export const STRATI = { ir: 'mtg_fd:ir105_hrfi', giorno: 'mtg_fd:rgb_cloudtype', notte: 'mtg_fd:rgb_fog' };
/** La zona della mappa con 70 caselle in più per lato: serve l'aria che arriva. Righe da sud a nord. */
export const RETE = { W: 247, H: 270, lon0: 8.54, lat0: 43.52, dlon: .026, dlat: .018 };
export const DIECI = 6e5;
export const indirizzo = (strato, t, g = RETE) => VISTA + new URLSearchParams({ service: 'WMS', version: '1.1.1', request: 'GetMap', layers: strato, styles: '', srs: 'EPSG:4326', bbox: [g.lon0 - g.dlon / 2, g.lat0 - g.dlat / 2, g.lon0 + (g.W - .5) * g.dlon, g.lat0 + (g.H - .5) * g.dlat].map(x => x.toFixed(4)).join(','), width: g.W, height: g.H, format: 'image/png', transparent: 'true', time: new Date(t).toISOString().slice(0, 16) + ':00Z' });
/** Sole, in gradi, all'ora dell'immagine: fino a qui si guarda quella al buio, sopra quella con la luce. La nebbia del 25 dicembre 2026 nella prima è netta fino a 4,3 gradi e sparisce a 6,9; nella seconda è già tre volte più chiara dei campi a 5,6. */
export const PASSAGGIO = 5.2;
/** Un suolo di pianura a 0,6 micron vale da 20 a 50, e 98 volte su 100 meno di 65 (1561 cieli sereni agli aeroporti, da febbraio ad agosto 2026); la nebbia sottile, verso sera, scende fino a 75. In mezzo non si può dire: vale quello che si era visto prima. Dal 22 al 29 dicembre 2026, dove da qui in giù si diceva suolo c'era nebbia 3 volte su 100, tra 65 e 90 una su quattro.
    Al buio: finché il sole è sopra 1 grado la sua luce copre il segnale delle gocce a 3,8 micron, e un sereno non vale. */
const CHIARO = 65, BUIO = 1;
/** Di notte 10,5 meno 3,8 micron è alto dove ci sono gocce, ma un poco lo è anche il suolo nudo, e non dappertutto uguale: niente sul lago e poco in città, sulle colline moreniche del Garda quanto una nebbia sottile (nudo.js). Qui si toglie la parte del suolo: con un suolo comune in una notte comune il numero non cambia.
    LIVELLO: quanto vale di solito un suolo comune, diviso 1,3; PIENO: una nebbia da cui il suolo non si vede più; ACQUA: di quanto sui laghi e sul mare è più bassa, col cielo sereno, l'altra differenza, 12,3 meno 10,5, quella delle velature. */
const LIVELLO = 35, PIENO = 180, ACQUA = 50;
export const gocce = (v, n = COMUNE, l = LIVELLO) => 45 + 135 * (v - l * n) / (PIENO - l * n);
/** Il livello del suolo cambia da una notte all'altra, con l'umidità e le velature sottili: da 12 a 45 in quattordici notti d'autunno. Lo dice l'immagine stessa: la media, in una ventina di km, delle caselle che valgono quanto un suolo, partendo dalle più basse e buttando a ogni giro quelle troppo lontane. Contano solo i posti di cui si sa quanto brillano, monti compresi: con la nebbia in pianura sono loro a dire com'è la notte. Dove tutto attorno è nuvoloso resta quello solito.
    Agli aeroporti, dal 5 novembre al 16 dicembre 2026, dove il segnale è incerto metteva in ordine giusto nube e sereno 91 volte su 100; con il livello solito 89, senza togliere il suolo 88. n: quanto brilla il suolo in ogni casella, NaN dove non si sa. Ritorna il livello casella per casella. */
export function livello(f, n) {
  const { W, H, ir } = f, v = f.notte[1], r = f.notte[0], B = 8, nx = Math.ceil(W / B), ny = Math.ceil(H / B), sx = 20 / (f.dlon * 77.4 * B), sy = 20 / (f.dlat * 111.2 * B), conta = new Uint32Array(256); for (let o = 0; o < W * H; o++) conta[ir[o]]++; let caldo = 255; for (let s = 0; caldo > 0; caldo--) if ((s += conta[caldo]) > .4 * W * H) break; caldo += 23;
  const gauss = (a, s) => { const R = Math.ceil(3 * s), w = Array.from({ length: 2 * R + 1 }, (_, k) => Math.exp(-(((k - R) / s) ** 2) / 2)); return [a, R, w]; }, liscia = a => { const t = new Float64Array(nx * ny), o = new Float64Array(nx * ny), [, X, wx] = gauss(a, sx), [, Y, wy] = gauss(a, sy); for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) for (let k = -X; k <= X; k++) if (x + k >= 0 && x + k < nx) t[y * nx + x] += wx[k + X] * a[y * nx + x + k]; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) for (let k = -Y; k <= Y; k++) if (y + k >= 0 && y + k < ny) o[y * nx + x] += wy[k + Y] * t[(y + k) * nx + x]; return o; };
  const uno = liscia(new Float64Array(nx * ny).fill(B * B)); let L = null, q = null; for (let giro = 0; giro < 5; giro++) { const s = new Float64Array(nx * ny), m = new Float64Array(nx * ny); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * W + x; if (r[o] <= 60 || ir[o] > caldo || !(n[o] > .5)) continue; const b = (y / B | 0) * nx + (x / B | 0), z = v[o] / n[o]; if (L ? z < L[b] + 20 && z > L[b] - 26 : z < 70) { s[b] += z; m[b]++; } } const S = liscia(s), M = liscia(m); L = S.map((x, b) => M[b] > 0 ? x / M[b] : LIVELLO); q = M.map((x, b) => fra(x / uno[b] / .15, 0, 1)); }
  const N = L.map((x, b) => LIVELLO + (fra(x * q[b] + LIVELLO * (1 - q[b]), 10, 62) - LIVELLO) / 3);          // solo un terzo della differenza da quello solito: ha ragione quanto prenderla tutta, e sbaglia meno dove una velatura comincia di netto
  return Float32Array.from({ length: W * H }, (_, o) => { const X = fra((o % W + .5) / B - .5, 0, nx - 1), Y = fra(((o / W | 0) + .5) / B - .5, 0, ny - 1), i = Math.min(nx - 2, X | 0), j = Math.min(ny - 2, Y | 0), a = X - i, b = Y - j, k = j * nx + i; return (N[k] * (1 - a) + N[k + 1] * a) * (1 - b) + (N[k + nx] * (1 - a) + N[k + nx + 1] * a) * b; });
}
/** Il segnale delle gocce su tutta l'immagine, senza il suolo. Una casella sola ha un rumore di una dozzina di punti: vale la media con le otto attorno, ma non più di 25 punti lontano dalla casella stessa, così il bordo della nebbia resta dov'è. In montagna il suolo cambia con la neve, e resta quello comune. */
export function pulita(f, S) {
  const { W, H } = f, g = S.g, u = new Float32Array(W * H), o = new Float32Array(W * H), n = Float32Array.from({ length: W * H }, (_, o) => nudo(f.lat0 + (o / W | 0) * f.dlat, f.lon0 + o % W * f.dlon, NaN)), l = livello(f, n);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x, i = Math.round((f.lon0 + x * f.dlon - g.lon0) / g.dlon), j = Math.round((f.lat0 + y * f.dlat - g.lat0) / g.dlat), m = n[k] >= 0 && i >= 0 && j >= 0 && i < g.nx && j < g.ny ? fra((S.hs[j * g.nx + i] - 900) / 900, 0, 1) : 1; u[k] = gocce(f.notte[1][k], m < 1 ? n[k] * (1 - m) + COMUNE * m : COMUNE, l[k]); }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, m = 0; for (let b = Math.max(0, y - 1); b <= Math.min(H - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(W - 1, x + 1); a++) { s += u[b * W + a]; m++; } const c = u[y * W + x]; o[y * W + x] = fra(s / m, c - 25, c + 25); } return o;
}
/** Con il sole basso EUMETSAT scurisce «Cloud Type» poco per volta: qui si torna alla luce piena. */
export const luce = s => fra((s - 3.4) / 6.2, .25, 1);
/** Gradi °C dal grigio dell'infrarosso. */
export const gradi = v => 26.85 - v * 100 / 255;
const grigio = t => fra(Math.round((26.85 - t) * 2.55), 0, 255);
/** Che cosa si vede sotto le nubi alte. acqua e chiaro: attraverso un velo si intuisce una nube, o il suolo; coperto: di notte è troppo freddo per essere il suolo, e quello che c'è sotto non si vede. */
export const SOTTO = { sereno: 0, bassa: 1, media: 2, ignoto: 3, acqua: 4, chiaro: 5, coperto: 6 };
/** Di giorno, sotto un velo: quanto è più probabile una nube bassa del suolo (logaritmo del rapporto). Una velatura è tanto più chiara quanto è più fredda, cioè spessa: se la luce a 0,6 micron è di più, sotto c'è un'altra nube. vis e ir come nelle immagini, 0-255.
    Ricavato dagli aeroporti, 556 osservazioni sotto nubi alte dal 23 al 25 dicembre 2026, e controllato su 13 giorni mai usati, tra febbraio e agosto dello stesso anno: dove dice nube ha ragione 474 volte su 559, dove dice suolo 279 su 302. */
export const sottoIlVelo = (vis, ir) => .036 * vis - .022 * ir - 1.854, SICURO = .85;
/** Colonne del modello su una maglia di 5 x 5 punti, con la quota a cui si trova ogni temperatura. Per le nubi alte e medie: scendendo dal punto più freddo, la prima quota mite come la nube. Per le basse conta anche l'umidità: con un'inversione la stessa temperatura si trova a più quote, e la nube sta sotto il coperchio. */
const maglie = new WeakMap();
function maglia(S) {
  if (maglie.has(S)) return maglie.get(S); const g = S.g, n = 5, C = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const c = colonna(S, g.lat0 + g.dlat * (g.ny - 1) * j / (n - 1), g.lon0 + g.dlon * (g.nx - 1) * i / (n - 1)), L = c.z.length, R = Float64Array.from(c.T, (t, l) => umida(t, c.q[l], c.p[l])); let f = L - 1, acqua = 0; for (let l = 0; l < L; l++) { if (c.z[l] > 6000 && c.T[l] < c.T[f]) f = l; if (l) acqua += (c.q[l] + c.q[l - 1]) / 2 * (c.p[l - 1] - c.p[l]) / 98.0665; }
    const su = t => { if (t <= c.T[f]) return c.z[f]; for (let l = f; l > 0; l--) if (c.T[l - 1] >= t) return c.z[l - 1] + (c.T[l - 1] - t) / Math.max(1e-6, c.T[l - 1] - c.T[l]) * (c.z[l] - c.z[l - 1]); return c.z[0]; }, giu = t => cimaDa(c.z, c.T, R, L, c.z[0], t) ?? su(t), tav = q => Float32Array.from({ length: 256 }, (_, k) => q(gradi(k)));
    C.push({ alte: tav(su), basse: tav(giu), t3: aQuota(c, 3000, 'T'), t5: aQuota(c, 5000, 'T'), suolo: c.hs, t2: c.t2, td2: c.td2, acqua, prof: Float32Array.from({ length: 61 }, (_, k) => aQuota(c, Math.max(c.z[0], 250 * k), 'T')) }); }
  const qui = (lat, lon) => C[fra(Math.round((lat - g.lat0) / (g.dlat * (g.ny - 1)) * (n - 1)), 0, n - 1) * n + fra(Math.round((lon - g.lon0) / (g.dlon * (g.nx - 1)) * (n - 1)), 0, n - 1)]; maglie.set(S, qui); return qui;
}
/** Quello che del modello serve a tenere la storia. suolo(lat, lon): quota del terreno; mezza(lat, lon): cima (m) di una nube media che il modello mette lì, senza averne di basse; 0 se non c'è. Fuori dalla sua zona vale il punto più vicino.
    opaca(lat, lon, z, t, sotto): quanto è spessa una nube alta che sta a z metri e nell'infrarosso sembra a t gradi, da 0 (non c'è) a 1 (non passa niente). Una velatura sottile lascia passare il calore di quello che ha sotto: più t somiglia a quello, più è sottile.
    sotto: temperatura della nube bassa che ha sotto, se si conosce; altrimenti è il suolo, che al satellite sembra circa 4 °C più freddo dell'aria. */
export function luogo(S) {
  const g = S.g, L = S.L, dove = (lat, lon) => fra(Math.round((lat - g.lat0) / g.dlat), 0, g.ny - 1) * g.nx + fra(Math.round((lon - g.lon0) / g.dlon), 0, g.nx - 1), piena = (k, l) => S.clc ? S.clc[k * L + l] >= 50 : umida(S.T[k * L + l], S.q[k * L + l], S.p[k * L + l]) > .97;
  const col = maglia(S); return { suolo: (lat, lon) => S.hs[dove(lat, lon)], opaca(lat, lon, z, t, sotto) { const p = col(lat, lon).prof, i = fra(z / 250, 0, 59.99), k = i | 0, T = p[k] + (i - k) * (p[k + 1] - p[k]), s = Number.isFinite(sotto) ? sotto : S.t2[dove(lat, lon)] - 4; return fra((s - t) / Math.max(8, s - T), .04, 1); }, mezza(lat, lon) { const k = dove(lat, lon); let cima = 0; for (let l = 0; l < L; l++) { const z = S.z[k * L + l]; if (z > 6500) break; if (!piena(k, l)) continue; if (z < MEDIA) return 0; cima = z; } return cima; } };
}
/** Da che parte sta il sole: gradi da nord verso est. */
export function versoSole(ms, lat, lon) { const p = Math.PI / 180, h = sole(ms, lat, lon) * p, n = (Date.UTC(new Date(ms).getUTCFullYear(), new Date(ms).getUTCMonth(), new Date(ms).getUTCDate()) - Date.UTC(new Date(ms).getUTCFullYear(), 0, 0)) / 864e5, de = 23.45 * Math.sin(2 * Math.PI * (284 + n) / 365) * p, a = Math.acos(fra((Math.sin(de) - Math.sin(lat * p) * Math.sin(h)) / (Math.cos(lat * p) * Math.cos(h)), -1, 1)) / p; return sole(ms + 6e5, lat, lon) > sole(ms, lat, lon) ? a : 360 - a; }
/** Una casella: che cosa si vede in alto e che cosa sotto. v: grigio dell'infrarosso; r, vis, nir: «Cloud Type» già riportato alla luce piena (r null di notte); n12, n38: «Fog», la seconda senza la parte del suolo (pulita); s: altezza del sole; tg e td: temperatura e punto di rugiada al suolo; t3, t5: a 3000 e a 5000 m; hs: quota del terreno.
    Ritorna un codice SOTTO, più 8 se in alto c'è una velatura, più 16 se c'è una nube spessa di ghiaccio, sopra i 3000 m: sta nel piano di quelle alte, anche quando la cima è a 4000. Le medie che restano sono quelle fatte di gocce. Nel dubbio sotto resta ignoto: vale allora quello che si era visto prima, e poi il modello. */
export function decidi(v, r, vis, nir, n12, n38, s, tg, td, t3, t5, hs) {
  const t = gradi(v), freddo = tg - t;
  if (r != null) {
    // 1,38 micron: il vapore nasconde suolo e nubi basse, restano i cirri (e la neve in alta quota, dove di vapore ce n'è poco). 0,6: tutto quello che è chiaro. 1,6: le gocce riflettono quanto a 0,6, il ghiaccio e la neve molto meno
    const q = vis / Math.max(1, nir), neve = q > 1.3 && vis > 110, alto = t < t5 ? 16 : r > (neve ? 90 + 70 * fra((hs - 1200) / 1500, 0, 1) : 78) && (freddo > 2 || r > 130) ? 8 : 0;
    if (alto) { const e = s > 6.5 ? sottoIlVelo(vis, v) : 0; return alto + (vis < 66 && nir < 112 && freddo < 8 ? 0 : e > SICURO && (hs < 900 || nir > 125) ? 4 : e < -SICURO ? 5 : 3); }          // sui monti la neve è chiara come una nube, ma a 1,6 micron è scura
    if (nir > 108 && vis > 78 && q > .62 && q < 1.35) return t > t3 ? 1 : 2; if (t < t3 && freddo > 9 && !(neve && freddo < 14)) return 19; return neve || vis < (hs < 900 ? CHIARO : 90) ? 0 : 3;
  }
  if (t < t5) return 19; if (n12 == null) return 3;
  // 12,3 meno 10,5 micron: molto negativo sotto i cirri sottili, ma anche con tanto vapore: la soglia scende con la rugiada, e nelle notti afose resta solo la temperatura. Il vapore fa anche sembrare il suolo più freddo
  // 10,5 meno 3,8: alto dove ci sono gocce; con temperature molto basse è solo rumore
  // La neve sui monti, di notte, è più fredda dell'aria di 5-10 °C e a 3,8 micron somiglia alle gocce: lì ci vuole un segnale più netto (le notti serene del 22 e 23 dicembre 2026 sopra i 2000 m vedeva nubi medie una volta su dieci)
  // Quanto deve valere quel segnale dipende dall'aria del modello al suolo: se è satura la nebbia è facile e basta poco, se è più secca di un grado ci vuole un segnale pieno. In quattordici notti d'autunno e sei di dicembre 2026, tolta la parte del suolo, con l'aria satura tra 80 e 90 c'era una nube bassa 7 volte su 10, con un grado di scarto una su 6
  const m = fra((hs - 900) / 900, 0, 1), netto = freddo - .25 * Math.max(0, td - 4), secco = tg - td, su = 85 + 15 * Math.max(m, fra((secco - .3) / .9, 0, 1)), giu = 60 + 15 * fra((secco - .7) / .8, 0, 1) * (1 - m); if (n12 < 82 - 8 * Math.max(0, td - 6) && netto > 4) return 8 + (n38 > 110 + 30 * m && t > t3 ? 1 : 3); if (n38 > su + 40 * m) return t > t3 ? 1 : 2; if (t < t3 - 4 * m && freddo > 9 + 3 * m) return 19; return s <= BUIO && (n38 < giu && netto < 6 || n38 < 40 && netto < 9) ? 0 : netto < 9 ? 3 : 6;
}
/** Con un'inversione forte a 3000 m può essere più mite che nella nebbia, e la sola temperatura la farebbe sembrare una nube media: il 26 dicembre 2026, con +1 °C a 3000 m e nebbia a -0,2, tutta la pianura risultava coperta a 3100 m.
    Ritorna sotto quale temperatura t una nube di gocce è media: a 3000 m, o più in basso se la nube può essere quella fredda vicino al suolo e tra 2500 e 5000 m l'aria del modello è asciutta. k: colonna dello sfondo S.
    Una nebbia al satellite sembra fino a 4 °C più fredda dell'aria, e se sopra passa una velatura sottile fino a 14: con l'aria asciutta lassù, dal 22 al 29 dicembre 2026, tra 4 e 14 °C era sempre una nube bassa (45 bollettini su 45). */
const VELATA = 14;
export function limiteMedie(S, k, t, t3) {
  const L = S.L; if (t >= t3 || S.hs[k] > 1000) return t3; const sotto = ariaBassa(S, k); if (sotto - VELATA >= t) return t3; for (let l = 0; l < L; l++) { const o = k * L + l, z = S.z[o]; if (z > 5000) break; if (z > 2500 && umida(S.T[o], S.q[o], S.p[o]) > .85) return t3; }
  return Math.min(t3, sotto - VELATA);
}
/** L'aria più fredda tra il suolo e 1200 m sopra. */
function ariaBassa(S, k) { let t = 99; for (let l = 0; l < S.L; l++) { const o = k * S.L + l; if (S.z[o] >= S.hs[k] + 1200) break; t = Math.min(t, S.T[o]); } return t; }
/** Quanto è umida l'aria del modello alla quota z, fino a 900 m sopra e sotto. k: colonna dello sfondo S. */
export function umidaA(S, k, z) { let r = 0; for (let l = 0; l < S.L; l++) { const o = k * S.L + l; if (Math.abs(S.z[o] - z) < 900) r = Math.max(r, umida(S.T[o], S.q[o], S.p[o])); } return r; }
/** Di notte una nube di ghiaccio tra 3000 e 6000 m si riconosce solo dal freddo. Ma con un'inversione i monti e le conche innevate sono anche loro 10-15 °C più freddi dell'aria del modello, e basta una velatura quasi invisibile per passare la soglia: la sera del 29 dicembre 2026 il Trentino si copriva di nubi medie che non c'erano, con l'aria lassù al 60 %.
    Sotto i 18 °C di scarto si crede quindi alla nube solo se lassù l'aria è umida. Dal 22 al 29 dicembre 2026 lo era in tutte e 13 le volte che un aeroporto riportava nubi medie o alte. */
const SCARTO = 18, BAGNATA = .75;
/** Dalle misure a che cosa si vede, su tutta l'immagine. f: { t, W, H, lon0, lat0, dlon, dlat, ir, giorno, notte }, le ultime due come tre canali (rosso, verde, blu) o null; S: sfondo del modello a quell'ora.
    Ritorna alto (m, prima stima; 0 dove in alto non c'è niente), sotto (codici SOTTO), qSotto e tSotto (quota e temperatura della nube che si vede sotto), ctt (temperatura dell'infrarosso). */
export function guarda(f, S) {
  const { W, H, ir, giorno, notte } = f, n = W * H, g = S.g, alto = new Float32Array(n), sotto = new Uint8Array(n).fill(3), qSotto = new Float32Array(n), tSotto = new Float32Array(n).fill(NaN), ctt = Float32Array.from(ir, gradi), qui = maglia(S), PASSO = 26, nodi = new Float32Array(Math.ceil(W / PASSO) + 1), ombra = [], gc = notte ? pulita(f, S) : null;
  for (let y = 0; y < H; y++) { const lat = f.lat0 + y * f.dlat; for (let i = 0; i < nodi.length; i++) nodi[i] = sole(f.t, lat, f.lon0 + i * PASSO * f.dlon); for (let x = 0; x < W; x++) {
    const o = y * W + x, lon = f.lon0 + x * f.dlon, c = qui(lat, lon), v = ir[o], p = x / PASSO | 0, s = nodi[p] + (nodi[p + 1] - nodi[p]) * (x / PASSO - p), i = Math.round((lon - g.lon0) / g.dlon), j = Math.round((lat - g.lat0) / g.dlat), dentro = i >= 0 && j >= 0 && i < g.nx && j < g.ny, m = j * g.nx + i, chiaro = giorno && (s > PASSAGGIO || !notte) && s > 4.4, k = chiaro ? luce(s) : 1, buio = !chiaro && notte && s <= 6.5, k0 = dentro ? m : fra(j, 0, g.ny - 1) * g.nx + fra(i, 0, g.nx - 1), t3 = limiteMedie(S, k0, ctt[o], c.t3);
    let e = chiaro ? decidi(v, giorno[0][o] / k, giorno[1][o] / k, giorno[2][o] / k, null, null, s, dentro ? S.t2[m] : c.t2, dentro ? S.td2[m] : c.td2, t3, c.t5, dentro ? S.hs[m] : c.suolo) : decidi(v, null, null, null, buio ? notte[0][o] + (nudo(lat, lon) < .4 ? ACQUA : 0) : null, buio ? gc[o] : null, s, dentro ? S.t2[m] : c.t2, dentro ? S.td2[m] : c.td2, t3, c.t5, dentro ? S.hs[m] : c.suolo); if (!chiaro && e > 15 && (dentro ? S.t2[m] : c.t2) - ctt[o] < SCARTO && umidaA(S, k0, c.alte[v]) < BAGNATA) e = 6; const u = sotto[o] = e & 7;
    if (e > 7) alto[o] = e > 15 ? c.alte[v] : Math.max(6000, c.alte[v]); if (u === 2) { qSotto[o] = c.alte[v]; tSotto[o] = ctt[o]; } else if (u === 1) { const t = S.hs[k0] > 1000 || (dentro ? S.t2[m] : c.t2) - ctt[o] > NONNEBBIA ? ctt[o] : Math.max(ctt[o], ariaBassa(S, k0) - FREDDA); tSotto[o] = ctt[o]; qSotto[o] = c.basse[grigio(t)]; } if (chiaro && s < 20 && (u === 0 || u === 5)) ombra.push(o);
  } }
  // con il sole basso una nube alta fa ombra a decine di km, e la nebbia in ombra è scura come il suolo: lì un sereno non si può dire
  if (ombra.length) { const la = f.lat0 + H / 2 * f.dlat, lo = f.lon0 + W / 2 * f.dlon, az = versoSole(f.t, la, lo) * Math.PI / 180, [bx, by] = sbieco(la, lo, f), pr = Math.PI / 180; for (const o of ombra) { const x = o % W, y = (o - x) / W, s = Math.max(3, sole(f.t, f.lat0 + y * f.dlat, f.lon0 + x * f.dlon)), l = 1 / Math.tan(s * pr); for (let h = 6; h <= 11; h += 1.25) { const X = Math.round(x + Math.sin(az) * h * l / (f.dlon * 111.2 * Math.cos(la * pr)) + bx * h), Y = Math.round(y + Math.cos(az) * h * l / (f.dlat * 111.2) + by * h); if (X >= 0 && Y >= 0 && X < W && Y < H && alto[Y * W + X] > 0) { sotto[o] = 3; break; } } } }
  return { t: f.t, W, H, lon0: f.lon0, lat0: f.lat0, dlon: f.dlon, dlat: f.dlat, alto, sotto, qSotto, tSotto, ctt };
}
/** Quali immagini servono a quell'ora. All'alba e al tramonto tutte e due: a est è già giorno e a ovest ancora notte. */
export function quali(t, g = RETE) { const s = [0, 1].flatMap(a => [0, 1].map(b => sole(t, g.lat0 + a * (g.H - 1) * g.dlat, g.lon0 + b * (g.W - 1) * g.dlon))); return { giorno: Math.max(...s) > 4.4, notte: Math.min(...s) < 6.5 }; }
/** Un'immagine come canali di numeri, righe da sud a nord. Se non è ancora pronta EUMETSAT risponde con un errore. */
async function canali(strato, t, quanti) {
  const { W, H } = RETE, r = await fetch(indirizzo(strato, t), { signal: AbortSignal.timeout(20000) }); if (!r.ok || !(r.headers.get('content-type') || '').includes('png')) throw new Error('immagine non pronta');
  const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), g = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); const d = g.getImageData(0, 0, W, H).data, o = Array.from({ length: quanti }, () => new Uint8Array(W * H)); let vuote = 0; for (let k = 3; k < d.length; k += 4) if (!d[k]) vuote++; if (vuote > .02 * W * H) throw new Error('immagine incompleta');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = ((H - 1 - y) * W + x) * 4; for (let c = 0; c < quanti; c++) o[c][y * W + x] = d[k + c]; } return o;
}
/** La fotografia di un istante, da guardare. Solo nella pagina: su GitHub la scarica preparazione/satellite.py. */
export async function scaricaFoto(t) { const q = quali(t), [i, giorno, notte] = await Promise.all([canali(STRATI.ir, t, 1), q.giorno ? canali(STRATI.giorno, t, 3) : null, q.notte ? canali(STRATI.notte, t, 3) : null]); return { ...RETE, t, ir: i[0], giorno, notte }; }
