// Nubi viste dal satellite MTG. Ogni 10 minuti KNMI dice, casella per casella, se c'è nube e quanto è fredda la sua cima (MTG-CPP). La quota la ricava Aria.
// Su GitHub ogni immagine si raddrizza (il satellite guarda di sbieco), si cerca a che quota viaggiano le nubi alte e si tiene a mente l'ultima volta che si è visto sotto.
// Nella pagina l'immagine si porta all'ora mostrata e si unisce al modello, che conta sempre di più andando avanti.
// Due cose che il satellite da solo sbaglia: le nubi ferme contro una catena di monti, che il vento porterebbe avanti e invece lì si dissolvono (arrivi), e di notte la nebbia bassa, fredda quasi come il suolo (nebbia).
import { leggiFile, colonna, aQuota } from './sfondo.js';
import { sole } from './fisica.js';
const RT = 6371, DS = 42164, LS = -.28 * Math.PI / 180, PI = Math.PI / 180, KY = 111200, kx = lat => KY * Math.cos(lat * PI), fra = (x, a, b) => Math.max(a, Math.min(b, x));
/** Da questa quota in su una nube è alta: viaggia con il vento in quota e nasconde quello che c'è sotto. Sotto MEDIA conta come bassa. */
export const ALTA = 5000, MEDIA = 3000;
/** Altezza del sole, in gradi, tra cui il satellite perde le nubi basse: di notte le riconosce da come emettono a 3,8 micron, di giorno da come riflettono la luce, e in mezzo i due segnali si annullano. Lì un "sereno" non vale e resta l'ultima cosa vista.
    All'alba del 24 dicembre 2026, con la nebbia ferma agli aeroporti, le nubi basse della pianura scendevano dal 66 % di prima al 48 con il sole a −7,5°, al 35 a −4 e al 10 al sorgere; tornavano oltre i 10°. */
export const CREPUSCOLO = [-9, 10];
/** Quanto conta l'immagine rispetto al modello andando avanti nel tempo (ore). Misurato il 22 e 23 dicembre 2026. Alte, portate dal vento alla loro quota: dopo 2 ore ne resta al posto giusto il 76 %, contro il 43 lasciandole ferme e il 39 del modello.
    Basse, lasciate ferme: se satellite e modello non sono d'accordo ha ragione il satellite 86 volte su 100 dopo mezz'ora, 62 dopo tre ore. */
export const vale = { alte: h => Math.exp(-((h / 5) ** 2)), basse: h => .9 * Math.exp(-h / 7.5) * fra((12 - h) / 6, 0, 1) };

/** Una maglia larga distesa sull'immagine, un nodo ogni PASSO caselle: ci stanno le cose che cambiano piano, quota delle nubi alte e arrivi. */
const PASSO = 12, larga = P => [Math.floor((P.W - 1) / PASSO) + 1, Math.floor((P.H - 1) / PASSO) + 1];
const dalNodo = (f, nx, ny, X, Y) => { X = fra(X / PASSO, 0, nx - 1.001); Y = fra(Y / PASSO, 0, ny - 1.001); const i = X | 0, j = Y | 0, a = X - i, b = Y - j, k = j * nx + i; return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + nx] * (1 - a) + f[k + nx + 1] * a) * b; };
/** Quante caselle ci sono da qui al bordo utile dell'immagine. A nord se ne perdono di più: il satellite guarda da sud, e una nube alta gli appare spostata di una decina di km. */
const alBordo = (P, X, Y) => Math.min(X - 2, Y - 2, P.W - 3 - X, P.H - 10 - Y);
/** Quanto ci si fida del vento per far arrivare le nubi alte, da 0 (non arriva niente) a 1: con meno del 30 % di arrivi giusti nell'ultima ora niente, sopra il 60 in pieno. */
const FIDUCIA = [.3, .6];
/** Di notte, dopo tanti minuti di seguito in cui il satellite vede il suolo e nessuna nube bassa accanto, la nebbia che c'è solo nel modello non si tiene più. Prima sì: la nebbia appena nata è bassa e fredda come il suolo, e agli aeroporti il 22 e 23 dicembre 2026 c'era 21 volte su 23. */
const SUOLO = [75, 105];

/** Di quante caselle, verso est e verso nord, appare spostata una nube per ogni km di quota: il satellite sta sopra l'equatore e la vede di sbieco. */
export function sbieco(lat, lon, g) {
  const h = 10, f = lat * PI, l = lon * PI, r = RT + h, c = [r * Math.cos(f) * Math.cos(l), r * Math.cos(f) * Math.sin(l), r * Math.sin(f)], s = [DS * Math.cos(LS), DS * Math.sin(LS), 0], d = c.map((v, i) => v - s[i]), n = Math.hypot(...d), u = d.map(v => v / n), b = c[0] * u[0] + c[1] * u[1] + c[2] * u[2], a = -b - Math.sqrt(b * b - (r * r - RT * RT)), p = c.map((v, i) => v + a * u[i]);
  return [(Math.atan2(p[1], p[0]) / PI - lon) / g.dlon / h, (Math.asin(p[2] / RT) / PI - lat) / g.dlat / h];
}
/** Prima stima della quota di ogni cima, dalla temperatura: scendendo dal punto più freddo della colonna del modello, la prima quota mite come la nube. Basta a dire se è alta, media o bassa; con un'inversione, o sotto le velature sottili,
    sbaglia anche di chilometri, e la quota vera si cerca in altri modi. Aggiunge a q cth (m, -1 dove è sereno). */
export function conQuota(q, S) {
  const g = S.g, n = 5, C = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = colonna(S, g.lat0 + g.dlat * (g.ny - 1) * j / (n - 1), g.lon0 + g.dlon * (g.nx - 1) * i / (n - 1)); let f = c.z.length - 1; for (let l = 0; l < c.z.length; l++) if (c.z[l] > 6000 && c.T[l] < c.T[f]) f = l; C.push({ z: c.z, T: c.T, f }); }
  const quota = (c, t) => { if (t <= c.T[c.f]) return c.z[c.f]; for (let l = c.f; l > 0; l--) if (c.T[l - 1] >= t) return c.z[l - 1] + (c.T[l - 1] - t) / Math.max(1e-6, c.T[l - 1] - c.T[l]) * (c.z[l] - c.z[l - 1]); return c.z[0]; };
  q.cth = Float32Array.from(q.ctt, (t, k) => { if (!Number.isFinite(t)) return -1; const x = k % q.W, y = (k - x) / q.W, i = fra(Math.round((q.lon0 + x * q.dlon - g.lon0) / (g.dlon * (g.nx - 1)) * (n - 1)), 0, n - 1), j = fra(Math.round((q.lat0 + y * q.dlat - g.lat0) / (g.dlat * (g.ny - 1)) * (n - 1)), 0, n - 1); return quota(C[j * n + i], t); }); return q;
}
/** Rimette ogni nube sopra il suo posto. q: { W, H, lon0, lat0, dlon, dlat, cth (m, -1 dove è sereno), ctt (°C) }; quota: per le nubi alte, quella trovata con il moto. Z: cima (-1 sereno), T: temperatura, nascosta: 1 dove una nube alta copre la vista. */
export function raddrizza(q, quota = null) {
  const { W, H, ctt } = q, n = W * H, cth = quota ? q.cth.map((z, k) => z >= ALTA ? quota(q.lat0 + (k / W | 0) * q.dlat, q.lon0 + k % W * q.dlon)[0] : z) : q.cth, Z = new Float32Array(n).fill(-1), T = new Float32Array(n).fill(NaN), nascosta = new Uint8Array(n);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = y * W + x, [ax, ay] = sbieco(q.lat0 + y * q.dlat, q.lon0 + x * q.dlon, q); let preso = false;
    for (let h = 13.25; h > .1 && !preso; h -= .25) { const X = Math.round(x + ax * h), Y = Math.round(y + ay * h); if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const k = Y * W + X, c = cth[k]; if (c >= 0 && Math.abs(c / 1000 - h) <= .3) { Z[o] = c; T[o] = ctt[k]; preso = true; } }
    if (!preso && cth[o] >= 0) nascosta[o] = 1;
  }
  // buchi dentro una nube alta, dove la quota stimata salta da una casella all'altra
  for (let g = 0; g < 3; g++) { const via = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const o = y * W + x; if (!nascosta[o]) continue; let m = 0, z = 0, t = 0; for (const k of [o - 1, o + 1, o - W, o + W, o - W - 1, o - W + 1, o + W - 1, o + W + 1]) if (Z[k] >= ALTA) { m++; z += Z[k]; t += T[k]; } if (m >= 4) via.push([o, z / m, t / m]); } for (const [o, z, t] of via) { Z[o] = z; T[o] = t; nascosta[o] = 0; } }
  return { Z, T, nascosta };
}

/** Somiglianza tra la finestra di b centrata in (cx, cy) e quella di a spostata di (dx, dy) caselle: 1 uguali, 0 nessun legame. */
function somiglia(a, b, W, H, cx, cy, R, dx, dy) {
  const x0 = Math.floor(dx), y0 = Math.floor(dy), fx = dx - x0, fy = dy - y0; let n = 0, sa = 0, sb = 0, aa = 0, bb = 0, ab = 0;
  for (let y = Math.max(0, cy - R); y <= Math.min(H - 1, cy + R); y += 2) { const Y = y - y0 - 1; if (Y < 0 || Y + 1 >= H) continue; for (let x = Math.max(0, cx - R); x <= Math.min(W - 1, cx + R); x += 2) { const X = x - x0 - 1; if (X < 0 || X + 1 >= W) continue; const k = Y * W + X, p = (a[k] * fx + a[k + 1] * (1 - fx)) * fy + (a[k + W] * fx + a[k + W + 1] * (1 - fx)) * (1 - fy), q = b[y * W + x]; n++; sa += p; sb += q; aa += p * p; bb += q * q; ab += p * q; } }
  if (n < (R + .5) ** 2 * .5) return NaN; const va = aa - sa * sa / n, vb = bb - sb * sb / n; return va > n * 1e-3 && vb > n * 1e-3 ? (ab - sa * sb / n) / Math.sqrt(va * vb) : NaN;
}
/** Quote provate. Il vento del modello dice di quanto una nube a quella quota si sposta da un'immagine all'altra. */
const PROVE = Float64Array.from({ length: 41 }, (_, k) => 3000 + 250 * k);
/** A che quota viaggiano le nubi alte: quella il cui vento fa combaciare meglio i loro bordi in un'ora di immagini. F: immagini dalla più nuova, una ogni 10 minuti; S: sfondo del modello.
    Un riquadro di circa 75 km alla volta; servono i bordi, dove il cielo è tutto coperto non si vede niente muoversi. */
export function quotaDalMoto(F, S, { R = 18, dlat = .3, dlon = .4 } = {}) {
  if (F.length < 4) return []; const { W, H } = F[0], n = W * H, g = S.g, G = F[0], out = [], masc = F.map(q => Float32Array.from(q.cth, v => v >= ALTA ? 1 : 0)), med = new Float32Array(n); let c;
  for (const f of masc) for (let k = 0; k < n; k++) med[k] += f[k] / F.length; for (const f of masc) for (let k = 0; k < n; k++) f[k] -= med[k];          // via quello che sta fermo
  const coppie = []; for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) if (F[i].t - F[j].t >= 19 * 6e4) coppie.push([masc[j], masc[i], (F[i].t - F[j].t) / 1000]); if (coppie.length < 3) return [];
  for (let lat = g.lat0 + .2; lat <= g.lat0 + g.dlat * (g.ny - 1); lat += dlat) for (let lon = g.lon0 + .2; lon <= g.lon0 + g.dlon * (g.nx - 1); lon += dlon) {
    const cx = Math.round((lon - G.lon0) / G.dlon), cy = Math.round((lat - G.lat0) / G.dlat), quote = [], temp = []; let m = 0; for (let y = Math.max(0, cy - R); y <= Math.min(H - 1, cy + R); y++) for (let x = Math.max(0, cx - R); x <= Math.min(W - 1, cx + R); x++) { const k = y * W + x; m++; if (G.cth[k] >= ALTA) { quote.push(G.cth[k]); temp.push(G.ctt[k]); } }
    const coperto = quote.length / m; if (coperto < .1 || coperto > .97) continue; c = colonna(S, lat, lon, c);
    const riga = Array.from(PROVE, z => { const u = aQuota(c, z, 'u') / (kx(lat) * G.dlon), v = aQuota(c, z, 'v') / (KY * G.dlat); let s = 0, q = 0; for (const [a, b, dt] of coppie) { const r = somiglia(a, b, W, H, cx, cy, R, u * dt, v * dt); if (Number.isFinite(r)) { s += r; q++; } } return q >= coppie.length / 2 ? s / q : NaN; });
    let k = -1; riga.forEach((v, i) => { if (Number.isFinite(v) && (k < 0 || v > riga[k])) k = i; }); if (k < 0) continue; const ord = riga.filter(Number.isFinite).sort((a, b) => a - b), netto = riga[k] - ord[ord.length >> 1]; if (riga[k] < .3 || netto < .15) continue;
    let sz = 0, sw = 0, a = 1e9, b = 0; riga.forEach((v, i) => { if (v >= riga[k] - .06) { const w = v - riga[k] + .07; sz += w * PROVE[i]; sw += w; a = Math.min(a, PROVE[i]); b = Math.max(b, PROVE[i]); } }); quote.sort((x, y) => x - y); temp.sort((x, y) => x - y); const z = sz / sw;
    out.push({ t: G.t, lat, lon, z: Math.round(z), da: a, a: b, r: +riga[k].toFixed(2), netto: +netto.toFixed(2), u: aQuota(c, z, 'u'), v: aQuota(c, z, 'v'), temp: Math.round(quote[quote.length >> 1]), T: temp[temp.length >> 1] });
  }
  return out;
}
/** Quota delle nubi alte in un punto: media dei riquadri vicini, più peso a chi ha un segnale netto, e un poco alla quota di partenza. Ritorna una funzione (lat, lon) → [quota, incertezza]. */
export function campoQuota(L, partenza) {
  return (lat, lon) => { let s = .25 * partenza, w = .25, v = .25 * 1500 ** 2; for (const q of L) { const d2 = ((q.lat - lat) * 111.2) ** 2 + ((q.lon - lon) * 77.4) ** 2, p = q.netto * Math.min(1, (q.r - .2) / .25) * Math.exp(-d2 / (2 * 60 * 60)) * 4 / (1 + ((q.a - q.da) / 1500) ** 2); s += p * q.z; w += p; } const z = s / w; for (const q of L) { const d2 = ((q.lat - lat) * 111.2) ** 2 + ((q.lon - lon) * 77.4) ** 2, p = q.netto * Math.min(1, (q.r - .2) / .25) * Math.exp(-d2 / (2 * 60 * 60)) * 4 / (1 + ((q.a - q.da) / 1500) ** 2); v += p * ((q.z - z) ** 2 + ((q.a - q.da) / 4) ** 2); } return [z, Math.sqrt(v / w)]; };
}
/** Quota da cui partire quando il moto non dice niente: quella della temperatura, ma almeno mezzo chilometro sotto il punto più freddo della colonna. Per le velature sottili KNMI dà temperature più fredde di tutta la colonna, cioè quote impossibili. */
export function quotaDiPartenza(q, S) {
  const a = []; for (let k = 0; k < q.cth.length; k += 7) if (q.cth[k] >= ALTA) a.push(q.cth[k]); if (!a.length) return 9500; a.sort((x, y) => x - y); const g = S.g, c = colonna(S, g.lat0 + g.dlat * g.ny / 2, g.lon0 + g.dlon * g.nx / 2); let f = 0; for (let l = 0; l < c.z.length; l++) if (c.z[l] > 6000 && (!f || c.T[l] < c.T[f])) f = l; return Math.min(a[a.length >> 1], f ? c.z[f] - 500 : 12000);
}

/** Caselle entro r da una nube alta. */
function attornoAlte(Z, W, H, r) { let m = Uint8Array.from(Z, z => z >= ALTA ? 1 : 0); for (const [passo, n, lato] of [[1, H, W], [W, W, H]]) { const o = new Uint8Array(m.length); for (let a = 0; a < n; a++) { const da = passo === 1 ? a * W : a; let ult = -99; for (let i = 0; i < lato; i++) { if (m[da + i * passo]) ult = i; if (i - ult <= r) o[da + i * passo] = 1; } ult = 1e6; for (let i = lato - 1; i >= 0; i--) { if (m[da + i * passo]) ult = i; if (ult - i <= r) o[da + i * passo] = 1; } } m = o; } return m; }
/** Dall'immagine grezza a quella che serve: A quota delle nubi alte (0 dove non ci sono), B l'ultima cosa vista sotto (0 sereno, 100 nube bassa, 200 nube media, 255 mai visto), E minuti da allora, K temperatura della cima bassa,
    D da quanti minuti, di notte, si vede il suolo senza nubi basse nelle caselle accanto (0 di giorno, al massimo 120; dove una nube alta copre la vista il conto si ferma).
    prima: la stessa cosa per l'immagine precedente; quota: funzione di campoQuota. */
export function elabora(q, prima, quota) {
  const { W, H } = q, n = W * H, r = raddrizza(q, quota), A = new Float32Array(n), B = new Float32Array(n).fill(255), E = new Float32Array(n).fill(1e4), K = new Float32Array(n).fill(NaN), dt = prima ? (q.t - prima.t) / 6e4 : 0, orlo = attornoAlte(r.Z, W, H, 5), filo = attornoAlte(r.Z, W, H, 2);
  for (let y = 0; y < H; y++) { const lat = q.lat0 + y * q.dlat, s = sole(q.t, lat, q.lon0 + q.dlon * W / 2), basso = s > CREPUSCOLO[0] && s < CREPUSCOLO[1]; for (let x = 0; x < W; x++) { const o = y * W + x, z = r.Z[o], alta = z >= ALTA; if (alta) A[o] = quota(lat, q.lon0 + x * q.dlon)[0];
    // all'orlo delle velature il satellite vede insieme il ghiaccio e quello che c'è sotto: esce una quota a metà strada, dove non c'è niente
    if (!alta && !r.nascosta[o] && (z >= 0 || !basso) && !(z >= MEDIA && orlo[o])) { B[o] = z < 0 ? 0 : z < MEDIA ? 100 : 200; E[o] = 0; K[o] = z >= 0 && !filo[o] ? r.T[o] : NaN; } else if (prima && prima.B[o] < 255) { B[o] = prima.B[o]; E[o] = prima.E[o] + dt; K[o] = prima.K[o]; } } }
  const D = new Float32Array(n); for (let y = 0; y < H; y++) { if (sole(q.t, q.lat0 + y * q.dlat, q.lon0 + q.dlon * W / 2) > CREPUSCOLO[0]) continue; for (let x = 0; x < W; x++) { const o = y * W + x; if (E[o] > 0) { D[o] = prima?.D?.[o] ?? 0; continue; } let nube = false; for (let b = Math.max(0, y - 1); b <= Math.min(H - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(W - 1, x + 1); a++) if (B[b * W + a] === 100 && E[b * W + a] === 0) nube = true; if (!nube) D[o] = Math.min(120, (prima?.D?.[o] ?? 0) + Math.min(35, dt)); } }
  return { t: q.t, W, H, lon0: q.lon0, lat0: q.lat0, dlon: q.dlon, dlat: q.dlat, A, B, E, K, D };
}
/** Quota delle nubi alte attorno a ogni nodo della maglia larga: media di quelle entro un centinaio di km, e un poco di tutte. */
export function quotaAttorno(P) {
  const [nx, ny] = larga(P), L = []; let s0 = 0; for (let y = 1; y < P.H; y += 3) for (let x = 1; x < P.W; x += 3) { const z = P.A[y * P.W + x]; if (z > 0) { L.push(x, y, z); s0 += z; } } const m = L.length ? s0 / (L.length / 3) : 9500;
  return Float32Array.from({ length: nx * ny }, (_, k) => { const i = k % nx, j = (k - i) / nx; let s = .5 * m, w = .5; for (let q = 0; q < L.length; q += 3) { const dx = (L[q] - i * PASSO) * P.dlon * 77.4, dy = (L[q + 1] - j * PASSO) * P.dlat * 111.2, g = Math.exp(-(dx * dx + dy * dy) / 7200); s += g * L[q + 2]; w += g; } return s / w; });
}
/** Vento del modello alle quote z della maglia larga, in caselle dell'immagine al secondo. */
function correnti(S, P, z) { const [nx, ny] = larga(P), U = new Float32Array(nx * ny), V = new Float32Array(nx * ny); let c; for (let k = 0; k < nx * ny; k++) { const i = k % nx, j = (k - i) / nx, lat = P.lat0 + j * PASSO * P.dlat; c = colonna(S, lat, P.lon0 + i * PASSO * P.dlon, c); U[k] = aQuota(c, z[k], 'u') / (kx(lat) * P.dlon); V[k] = aQuota(c, z[k], 'v') / (KY * P.dlat); } return { U, V }; }
/** Quanta parte del cielo attorno a ogni casella ha nubi alte (riquadro di 5 × 5). */
function coperta(P) { const { W, H, A } = P, a = new Float32Array(W * H), o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let i = Math.max(0, x - 2); i <= Math.min(W - 1, x + 2); i++) { n++; if (A[y * W + i] > 0) s++; } a[y * W + x] = s / n; } for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let j = Math.max(0, y - 2); j <= Math.min(H - 1, y + 2); j++) { n++; s += a[j * W + x]; } o[y * W + x] = s / n; } return o; }
/** Le nubi alte arrivano davvero dove le porterebbe il vento? Contro una catena di monti no: salendo si formano, scendendo si dissolvono, e il bordo resta dov'è anche con 100 km/h. Lo dice l'ultima ora di immagini: per ogni punto sereno dove il vento
    portava nubi si guarda se sono arrivate. F: immagini elaborate dalla più nuova; S: sfondo a quell'ora. Ritorna, sulla maglia larga, z (quota delle nubi alte attorno) e si (0-1, quanto fidarsi del vento). Dove non c'è niente da misurare vale il vento.
    Controllato su immagini mai usate per scegliere la regola, dalle 00:50 alle 01:40 del 24 dicembre 2026, con le nubi che cominciavano a scavalcare il confine: 40 minuti dopo, nubi di troppo sul 5 % delle caselle invece che sul 19.
    Il pomeriggio prima, con il fronte che passava davvero, giuste quanto prima. */
export function arrivi(F, S) {
  const P = F[0], { W, H } = P, [nx, ny] = larga(P), z = quotaAttorno(P), { U, V } = correnti(S, P, z), cop = new Map(), C = q => { if (!cop.has(q)) cop.set(q, coperta(q)); return cop.get(q); }, B = 4, bx = Math.ceil(W / B), by = Math.ceil(H / B), num = new Float32Array(bx * by), den = new Float32Array(bx * by); let coppie = 0;
  for (const b of F) { if (P.t - b.t > 31 * 6e4) continue; for (const a of F) {
    const dt = (b.t - a.t) / 1000; if (dt < 19 * 60 || dt > 61 * 60) continue; coppie++; const Ca = C(a), Cb = C(b);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (alBordo(P, x, y) < 0) continue; const X = x - dalNodo(U, nx, ny, x, y) * dt, Y = y - dalNodo(V, nx, ny, x, y) * dt; if (alBordo(P, X, Y) < 0) continue; const i = X | 0, j = Y | 0, f = X - i, g = Y - j, q = j * W + i, k = y * W + x, atteso = (Ca[q] * (1 - f) + Ca[q + 1] * f) * (1 - g) + (Ca[q + W] * (1 - f) + Ca[q + W + 1] * f) * g - Ca[k]; if (atteso < .1) continue; const o = (y / B | 0) * bx + (x / B | 0); num[o] += atteso * (Cb[k] - Ca[k]); den[o] += atteso * atteso; }
  } }
  if (!coppie) return { z, si: new Float32Array(nx * ny).fill(1) }; const D = [25, 70, 250], POCO = .004 * coppie * B * B;          // prima i dintorni, poi sempre più lontano: vale il primo raggio che ha qualcosa da dire
  const si = Float32Array.from({ length: nx * ny }, (_, k) => { const i = k % nx, j = (k - i) / nx, s = D.map(() => [0, 0, 0]); for (let q = 0; q < bx * by; q++) { const u = q % bx, v = (q - u) / bx, r2 = ((u * B + 1.5 - i * PASSO) * P.dlon * 77.4) ** 2 + ((v * B + 1.5 - j * PASSO) * P.dlat * 111.2) ** 2; D.forEach((d, m) => { if (r2 > 9 * d * d) return; const g = Math.exp(-r2 / (2 * d * d)); s[m][0] += g * num[q]; s[m][1] += g * den[q]; s[m][2] += g; }); }
    let r = .7; for (let m = D.length - 1; m >= 0; m--) if (s[m][2] > 0) r = fra((s[m][0] / s[m][2] + POCO * r) / (s[m][1] / s[m][2] + POCO), 0, 1); return fra((r - FIDUCIA[0]) / (FIDUCIA[1] - FIDUCIA[0]), 0, 1); });
  return { z, si };
}
// ---- file: stessa forma di quelli del modello, un byte per casella e differenze dai vicini
const CAMPI = [['A', 0, 50, v => v], ['B', 0, 1, v => v], ['E', 0, 5, v => Math.min(1270, v)], ['K', -90.5, .5, v => Number.isFinite(v) ? v : -90.5], ['D', 0, 5, v => Math.min(1270, v)]];
/** Byte da comprimere per scrivere un'immagine elaborata. */
export function impacca(P) {
  const { W, H } = P, n = W * H, testa = new TextEncoder().encode(JSON.stringify({ tipo: 'nubi', t: P.t, griglia: { lon0: P.lon0, lat0: P.lat0, dlon: P.dlon, dlat: P.dlat, nx: W, ny: H }, ...(P.larga ? { larga: { z: Array.from(P.larga.z, v => Math.round(v / 50)), si: Array.from(P.larga.si, v => Math.round(v * 100)) } } : {}), campi: CAMPI.map(([k, a, s]) => [k, -1, W, H, a, s, 0]) })), out = new Uint8Array(4 + testa.length + CAMPI.length * n); new DataView(out.buffer).setUint32(0, testa.length, true); out.set(testa, 4); let o = 4 + testa.length;
  for (const [k, a, s, f] of CAMPI) { const v = Uint8Array.from(P[k], x => fra(Math.round((f(x) - a) / s), 0, 255)); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; out[o + i] = v[i] - (x ? v[i - 1] : 0) - (y ? v[i - W] : 0) + (x && y ? v[i - W - 1] : 0); } o += n; }
  return out;
}
/** Legge un'immagine elaborata, o quella grezza scritta da preparazione/satellite.py. */
export async function leggiImmagine(buf) {
  const t = await leggiFile(buf), g = t.griglia, f = k => t.c[k]?.[-1].f, o = { t: t.t, W: g.nx, H: g.ny, lon0: g.lon0, lat0: g.lat0, dlon: g.dlon, dlat: g.dlat };
  return f('CTT') ? { ...o, ctt: f('CTT').map(v => v <= -90 ? NaN : v) } : { ...o, A: f('A'), B: f('B'), E: f('E').map(v => v >= 1270 ? 1e4 : v), K: f('K').map(v => v <= -90 ? NaN : v), D: f('D'), larga: t.larga ? { z: Float32Array.from(t.larga.z, v => v * 50), si: Float32Array.from(t.larga.si, v => v / 100) } : null };
}

/** Mette nello sfondo S, all'ora t, le nubi viste nell'immagine P. Cambia nubi e nubiBasse (%), e aggiunge: alte (%) e zAlte (m) per le velature, pAlte quanto conta l'immagine per loro,
    libero (0-1) dove sotto si è visto sereno, tBasse la temperatura della cima bassa, orlo (0-1) quanto le nubi alte vengono da dentro l'immagine e non da oltre il bordo, basseMod le nubi basse del solo modello, credo (0-1) se la nebbia del modello può esserci davvero anche dove il satellite vede il suolo. */
export function applica(S, P, t) {
  if (!S.nubi || !S.nubiBasse) return S;
  const g = S.g, n = g.nx * g.ny, h = (t - P.t) / 36e5, { W, H } = P, N = k => new Float32Array(n).fill(k), nubi = N(0), basse = N(0), alte = N(0), zAlte = N(NaN), pAlte = N(0), libero = N(0), tBasse = N(NaN), credo = N(1), orlo = N(1), dt = Math.abs(h) < .2 ? 0 : h * 3600;
  const [lx, ly] = larga(P), si = dt > 0 ? P.larga?.si : null, { U, V } = dt ? correnti(S, P, P.larga?.z ?? quotaAttorno(P)) : {}, passi = Math.min(18, Math.ceil(Math.abs(dt) / 600));
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
    const o = j * g.nx + i, lat = g.lat0 + j * g.dlat, lon = g.lon0 + i * g.dlon, x = (lon - P.lon0) / P.dlon, y = (lat - P.lat0) / P.dlat, Ct = S.nubi[o] / 100, Cl = S.nubiBasse[o] / 100, x0 = Math.round(x), y0 = Math.round(y);
    // nubi alte: si torna indietro con il vento alla loro quota, a passi di dieci minuti, e si guarda che cosa c'era là. Dove adesso è sereno e il vento ultimamente non faceva arrivare niente, si torna indietro meno, o per niente
    let X = x, Y = y, fuori = 0; if (dt) { let c = 0, m = 0; if (si) for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) { const a = x0 + p, b = y0 + q; if (a >= 0 && b >= 0 && a < W && b < H) { m++; if (P.A[b * W + a] > 0) c++; } } const arriva = si && c < m / 2; for (let k = 0; k < passi; k++) { const f = dt / passi * (arriva ? dalNodo(si, lx, ly, X, Y) : 1), u = dalNodo(U, lx, ly, X, Y) * f, v = dalNodo(V, lx, ly, X, Y) * f, qui = Math.max(0, alBordo(P, X, Y)), poi = alBordo(P, X - u, Y - v), e = poi >= 0 ? 1 : qui / (qui - poi); X -= u * e; Y -= v * e; fuori += (1 - e) * Math.hypot(u, v); } }
    // con il vento forte la nube può venire da oltre il bordo dell'immagine: vale quello che c'è al bordo, sempre meno più viene da lontano (un terzo dopo 100 km), e il modello subentra piano
    const dentro = Math.exp(-fuori / 50), wA = dentro * vale.alte(Math.abs(h)); let a = 0, z = 0, m = 0;
    if (dentro > 0) for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const A = Math.round(X) + p, B = Math.round(Y) + q; if (A < 0 || B < 0 || A >= W || B >= H) continue; const k = P.A[B * W + A]; m++; if (k > 0) { a++; z += k; } } if (a) zAlte[o] = z / a; a = m ? a / m : 0;
    // nubi basse e medie: ferme, dove si è visto sotto; più tempo è passato, più conta il modello
    let b = 0, me = 0, noto = 0, eta = 0, cr = 0, k0 = NaN, d0 = 99; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const A = x0 + p, B = y0 + q; if (A < 0 || B < 0 || A >= W || B >= H) continue; const k = B * W + A, s = P.B[k]; if (s >= 255) continue; noto++; eta += P.E[k]; cr += P.D ? fra((SUOLO[1] - P.D[k]) / (SUOLO[1] - SUOLO[0]), 0, 1) : 1; if (s === 100) b++; else if (s === 200) me++; if (Number.isFinite(P.K[k]) && Math.abs(p) + Math.abs(q) < d0) { d0 = Math.abs(p) + Math.abs(q); k0 = P.K[k]; } }
    const wB = noto ? noto / 9 * vale.basse(Math.abs(h) + eta / noto / 60) : 0; b = noto ? b / noto : 0; me = noto ? me / noto : 0; if (noto) credo[o] = Math.max(cr / noto, fra((h - 2) / 2, 0, 1));          // più avanti la nebbia può ancora formarsi
    const su = fra((Ct - Cl) / Math.max(.02, 1 - Cl), 0, 1), B = wB * b + (1 - wB) * Cl, Q = wA * Math.max(a, wB * me) + (1 - wA) * su; basse[o] = 100 * B; nubi[o] = 100 * (1 - (1 - B) * (1 - Q)); alte[o] = 100 * a; pAlte[o] = wA; libero[o] = wB * (1 - Math.max(b, me)); if (wB > .3) tBasse[o] = k0; orlo[o] = dentro;
  }
  return Object.assign(S, { nubiMod: S.nubi, basseMod: S.nubiBasse, nubi, nubiBasse: basse, alte, zAlte, pAlte, libero, tBasse, credo, orlo, aer: N(0), notte: sole(t, 45.9, 11.7) < CREPUSCOLO[1], sat: { t: P.t, ore: h } });
}
/** Gli aeroporti dicono se la nebbia c'è davvero: attorno a ognuno, entro una decina di km e alla stessa altezza, la loro osservazione conta più del modello e del satellite. L: elenco di preparazione/aeroporti.mjs. Cambia credo e aer (0-1, nebbia vista da un aeroporto). */
export function conAeroporti(S, L, t) {
  if (!S.credo || !L?.length) return S; const g = S.g, n = g.nx * g.ny, somma = new Float32Array(n), nebbia = new Float32Array(n), peso = new Float32Array(n);
  for (const a of L) { if (Math.abs(t - a.t) > 80 * 6e4 || a.vis == null) continue; const F = a.nebbia || a.banchi || a.vis < 1500 ? 1 : a.vis < 3000 ? .5 : 0, i0 = (a.lon - g.lon0) / g.dlon, j0 = (a.lat - g.lat0) / g.dlat; for (let j = Math.max(0, Math.ceil(j0 - 14)); j <= Math.min(g.ny - 1, j0 + 14); j++) for (let i = Math.max(0, Math.ceil(i0 - 14)); i <= Math.min(g.nx - 1, i0 + 14); i++) { const o = j * g.nx + i, w = Math.exp(-(((i - i0) * g.dlon * 77.4) ** 2 + ((j - j0) * g.dlat * 111.2) ** 2) / 128 - ((S.hs[o] - a.z) / 60) ** 2); if (w < .03) continue; somma[o] += w; nebbia[o] += w * F; peso[o] = Math.max(peso[o], w); } }
  for (let o = 0; o < n; o++) if (somma[o] > 0) { const f = nebbia[o] / somma[o]; S.credo[o] += peso[o] * (f - S.credo[o]); S.aer[o] = peso[o] * f; } return S;
}
/** Quanto il modello aveva ragione, confrontato con un'immagine: caselle uguali, di troppo e mancanti (%), per tutte le nubi e per quelle basse dove si vede sotto. S: sfondo prima di applica. */
export function verifica(S, P) {
  const g = S.g, T = [0, 0, 0, 0], B = [0, 0, 0, 0]; for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) { const o = j * g.nx + i, x = Math.round((g.lon0 + i * g.dlon - P.lon0) / P.dlon), y = Math.round((g.lat0 + j * g.dlat - P.lat0) / P.dlat); if (x < 0 || y < 0 || x >= P.W || y >= P.H) continue; const k = y * P.W + x, alta = P.A[k] > 0, vista = P.E[k] === 0 && !alta; if (!alta && !vista) continue; const s = alta || P.B[k] > 0 ? 1 : 0; T[s * 2 + (S.nubi[o] >= 50 ? 1 : 0)]++; if (vista) B[(P.B[k] === 100 ? 2 : 0) + (S.nubiBasse[o] >= 50 ? 1 : 0)]++; }
  const p = x => { const n = x[0] + x[1] + x[2] + x[3]; return n < 60 ? null : { uguali: Math.round(100 * (x[0] + x[3]) / n), troppe: Math.round(100 * x[1] / n), mancano: Math.round(100 * x[2] / n), n }; }; return { tutte: p(T), basse: p(B) };
}
