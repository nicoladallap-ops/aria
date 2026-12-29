// Nubi viste dal satellite MTG. foto.js dice, casella per casella, che cosa c'è in alto e che cosa si vede sotto; qui ogni nube torna sopra il suo posto (il satellite guarda di sbieco), si cerca a che quota viaggiano quelle alte
// e si tiene a mente l'ultima cosa vista a ogni piano: quando sopra la nebbia passano cumuli o velature, la nebbia resta. Nella pagina l'immagine si porta all'ora mostrata e si unisce al modello, che conta sempre di più andando avanti.
// Due cose che il satellite da solo sbaglia: le nubi ferme sopra una catena di monti, che il vento porterebbe avanti e invece da una parte si dissolvono e dall'altra si riformano di continuo (arrivi), e la nebbia: di notte è fredda quasi come il suolo, e sotto nubi più alte non si vede. Quella la decide terra.js, con quello che si misura al suolo.
import { leggiFile, colonna, aQuota } from './sfondo.js';
import { sole } from './fisica.js';
import { attesa, resiste } from './terra.js';
const RT = 6371, DS = 42164, LS = -.28 * Math.PI / 180, PI = Math.PI / 180, KY = 111200, kx = lat => KY * Math.cos(lat * PI), fra = (x, a, b) => Math.max(a, Math.min(b, x));
/** Da questa quota in su una nube è alta: viaggia con il vento in quota e nasconde quello che c'è sotto. Sotto MEDIA conta come bassa. */
export const ALTA = 5000, MEDIA = 3000;
/** Quanto conta l'immagine rispetto al modello andando avanti nel tempo (ore). Misurato il 22 e 23 dicembre 2026. Alte, portate dal vento alla loro quota: dopo 2 ore ne resta al posto giusto il 76 %, contro il 43 lasciandole ferme e il 39 del modello.
    Medie, lasciate ferme: dal 22 al 25 dicembre dopo un'ora ne resta al posto giusto il 44 %, contro il 17 portandole con il vento, anche con 100 km/h: nascono contro i monti. Il modello ne prende il 4.
    Basse, lasciate ferme: se satellite e modello non sono d'accordo ha ragione il satellite 86 volte su 100 dopo mezz'ora, 62 dopo tre ore. */
export const vale = { alte: h => Math.exp(-((h / 5) ** 2)), medie: h => Math.exp(-((h / 4.5) ** 2)), basse: h => .9 * Math.exp(-h / 7.5) * fra((12 - h) / 6, 0, 1) };

/** Una maglia larga distesa sull'immagine, un nodo ogni PASSO caselle: ci stanno le cose che cambiano piano, quota delle nubi alte e arrivi. */
const PASSO = 12, larga = P => [Math.floor((P.W - 1) / PASSO) + 1, Math.floor((P.H - 1) / PASSO) + 1];
const dalNodo = (f, nx, ny, X, Y) => { X = fra(X / PASSO, 0, nx - 1.001); Y = fra(Y / PASSO, 0, ny - 1.001); const i = X | 0, j = Y | 0, a = X - i, b = Y - j, k = j * nx + i; return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + nx] * (1 - a) + f[k + nx + 1] * a) * b; };
/** Quante caselle ci sono da qui al bordo utile dell'immagine. A nord se ne perdono di più: il satellite guarda da sud, e una nube alta gli appare spostata di una decina di km. */
const alBordo = (P, X, Y) => Math.min(X - 2, Y - 2, P.W - 3 - X, P.H - 10 - Y);
/** Quanto ci si fida del vento per far arrivare le nubi alte e per portarle via, da 0 (restano dove sono) a 1: con meno del 30 % di arrivi giusti nell'ultima ora niente, sopra il 60 in pieno; per le partenze 20 e 50. */
const FIDUCIA = [[.3, .6], [.2, .5]], CREPUSCOLO = 5.2, DUBBIO = 15, GIORNO = 10;

/** Di quante caselle, verso est e verso nord, appare spostata una nube per ogni km di quota: il satellite sta sopra l'equatore e la vede di sbieco. */
export function sbieco(lat, lon, g) {
  const h = 10, f = lat * PI, l = lon * PI, r = RT + h, c = [r * Math.cos(f) * Math.cos(l), r * Math.cos(f) * Math.sin(l), r * Math.sin(f)], s = [DS * Math.cos(LS), DS * Math.sin(LS), 0], d = c.map((v, i) => v - s[i]), n = Math.hypot(...d), u = d.map(v => v / n), b = c[0] * u[0] + c[1] * u[1] + c[2] * u[2], a = -b - Math.sqrt(b * b - (r * r - RT * RT)), p = c.map((v, i) => v + a * u[i]);
  return [(Math.atan2(p[1], p[0]) / PI - lon) / g.dlon / h, (Math.asin(p[2] / RT) / PI - lat) / g.dlat / h];
}
/** Rimette ogni nube sopra il suo posto. Alte e basse sono due immagini distinte, perché si spostano di quantità diverse. q: { W, H, lon0, lat0, dlon, dlat, alto (quota stimata, 0 dove in alto non c'è niente), sotto (codici di foto.js), qSotto (m) e tSotto (°C) della nube che si vede sotto };
    quota: per le nubi alte, quella trovata con il moto. A: quota delle alte (0 se non ce ne sono); V: che cosa si vede sotto; Q, T: quota e temperatura della nube sotto; C: temperatura, vista dal satellite, di quella alta. */
export function raddrizza(q, quota = null) {
  const { W, H, alto, sotto, qSotto, tSotto } = q, n = W * H, z = quota ? alto.map((v, k) => v >= ALTA ? quota(q.lat0 + (k / W | 0) * q.dlat, q.lon0 + k % W * q.dlon)[0] : v) : alto, A = new Float32Array(n), V = new Uint8Array(n).fill(3), Q = new Float32Array(n).fill(NaN), T = new Float32Array(n).fill(NaN), C = new Float32Array(n).fill(NaN);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = y * W + x, [ax, ay] = sbieco(q.lat0 + y * q.dlat, q.lon0 + x * q.dlon, q), dove = h => { const X = Math.round(x + ax * h), Y = Math.round(y + ay * h); return X < 0 || Y < 0 || X >= W || Y >= H ? -1 : Y * W + X; };
    for (let h = 13.25; h > 2.6; h -= .25) { const k = dove(h); if (k >= 0 && z[k] > 0 && Math.abs(z[k] / 1000 - h) <= .3) { A[o] = z[k]; C[o] = q.ctt[k]; break; } }
    let preso = false; for (let h = 5; h > .1 && !preso; h -= .25) { const k = dove(h); if (k >= 0 && (sotto[k] === 1 || sotto[k] === 2) && Math.abs(qSotto[k] / 1000 - h) <= .3) { V[o] = sotto[k]; Q[o] = qSotto[k]; T[o] = tSotto[k]; preso = true; } }
    if (!preso) V[o] = sotto[o] === 1 || sotto[o] === 2 ? qSotto[o] < 250 ? sotto[o] : 3 : sotto[o]; if (!preso && V[o] === 1) { Q[o] = qSotto[o]; T[o] = tSotto[o]; }
  }
  // buchi dentro una nube alta, dove la quota stimata salta da una casella all'altra
  for (let g = 0; g < 3; g++) { const via = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const o = y * W + x; if (A[o]) continue; let m = 0, t = 0, c = 0; for (const k of [o - 1, o + 1, o - W, o + W, o - W - 1, o - W + 1, o + W - 1, o + W + 1]) if (A[k]) { m++; t += A[k]; c += C[k]; } if (m >= 6) via.push([o, t / m, c / m]); } for (const [o, t, c] of via) { A[o] = t; C[o] = c; } }
  return { A, V, Q, T, C };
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
  if (F.length < 4) return []; const { W, H } = F[0], n = W * H, g = S.g, G = F[0], out = [], masc = F.map(q => Float32Array.from(q.alto, v => v > 0 ? 1 : 0)), med = new Float32Array(n); let c;
  for (const f of masc) for (let k = 0; k < n; k++) med[k] += f[k] / F.length; for (const f of masc) for (let k = 0; k < n; k++) f[k] -= med[k];          // via quello che sta fermo
  const coppie = []; for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) if (F[i].t - F[j].t >= 19 * 6e4) coppie.push([masc[j], masc[i], (F[i].t - F[j].t) / 1000]); if (coppie.length < 3) return [];
  for (let lat = g.lat0 + .2; lat <= g.lat0 + g.dlat * (g.ny - 1); lat += dlat) for (let lon = g.lon0 + .2; lon <= g.lon0 + g.dlon * (g.nx - 1); lon += dlon) {
    const cx = Math.round((lon - G.lon0) / G.dlon), cy = Math.round((lat - G.lat0) / G.dlat), quote = [], temp = []; let m = 0; for (let y = Math.max(0, cy - R); y <= Math.min(H - 1, cy + R); y++) for (let x = Math.max(0, cx - R); x <= Math.min(W - 1, cx + R); x++) { const k = y * W + x; m++; if (G.alto[k] > 0) { quote.push(G.alto[k]); temp.push(G.ctt[k]); } }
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
/** Quota da cui partire quando il moto non dice niente: quella della temperatura, ma almeno mezzo chilometro sotto il punto più freddo della colonna. Una velatura sottile lascia passare il calore di sotto e sembra più bassa di com'è: valgono le caselle più fredde, dove è spessa. */
export function quotaDiPartenza(q, S) {
  const a = []; for (let k = 0; k < q.alto.length; k += 7) if (q.alto[k] >= ALTA) a.push(q.alto[k]); if (!a.length) return 9500; a.sort((x, y) => x - y); const g = S.g, c = colonna(S, g.lat0 + g.dlat * g.ny / 2, g.lon0 + g.dlon * g.nx / 2); let f = 0; for (let l = 0; l < c.z.length; l++) if (c.z[l] > 6000 && (!f || c.T[l] < c.T[f])) f = l; return Math.max(ALTA + 500, Math.min(a[Math.floor(a.length * .8)], f ? c.z[f] - 500 : 12000));
}

/** Quanto sta sopra il suolo, al massimo, la cima di una nebbia (m). */
const NEBBIA = 600, MAI = 1e4;
/** Dall'immagine guardata a quella che serve, un piano alla volta. A: quota delle nubi alte (0 dove non ci sono). M: quota delle nubi medie (0 dove non ci sono, NaN mai viste) e N minuti da quando si è visto quel piano.
    B: l'ultima cosa vista sotto i 3000 m (0 sereno, 100 nube bassa, 255 mai visto), E minuti da allora, K temperatura della cima. F: minuti da quando si è vista nebbia, con niente sopra; ripartono da mai appena si rivede il suolo.
    O: quanto sono spesse le nubi alte (%), da una velatura che si vede appena a una coltre.
    D: da quanti minuti, al buio, si vede il suolo senza nubi basse nelle caselle accanto (0 di giorno, al massimo 120; dove una nube copre la vista il conto si ferma). Una nebbia sottile di notte va e viene: per toglierla un solo sguardo non basta, ci vogliono due immagini di fila.
    L: 1 dove in questa immagine si vede bene fino in basso, 0 dove qualcosa copre.
    prima: la stessa cosa per l'immagine precedente; quota: funzione di campoQuota; qui: quello che ne dice il modello (luogo in foto.js). */
export function elabora(q, prima, quota, qui = { suolo: () => 0, mezza: () => 0, opaca: () => 1 }) {
  const { W, H } = q, n = W * H, r = raddrizza(q, quota), CREDE = 60, X = v => new Float32Array(n).fill(v), M = X(NaN), N = X(MAI), B = X(255), E = X(MAI), K = X(NaN), F = X(MAI), O = X(0), L = X(0), dt = prima ? (q.t - prima.t) / 6e4 : 0, serene = new Uint8Array(n), notte = Array.from({ length: H }, (_, y) => sole(q.t, q.lat0 + y * q.dlat, q.lon0 + q.dlon * W / 2) <= CREPUSCOLO);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = y * W + x, v = r.V[o], lat = q.lat0 + y * q.dlat, lon = q.lon0 + x * q.dlon; if (prima) { M[o] = prima.M[o]; N[o] = Math.min(MAI, prima.N[o] + dt); B[o] = prima.B[o]; E[o] = Math.min(MAI, prima.E[o] + dt); K[o] = prima.K[o]; F[o] = Math.min(MAI, prima.F[o] + dt); }
    if (v === 0) serene[o] = 1; if (v === 0 && notte[y] && prima?.B[o] === 100 && prima.E[o] < 240 && (prima.D?.[o] ?? 0) + dt < DUBBIO) { M[o] = 0; N[o] = 0; } else if (v === 0) { M[o] = 0; N[o] = 0; B[o] = 0; E[o] = 0; K[o] = NaN; F[o] = MAI; } else if (v === 1) { M[o] = 0; N[o] = 0; B[o] = 100; E[o] = 0; K[o] = r.T[o]; if (r.Q[o] - qui.suolo(lat, lon) < NEBBIA) F[o] = 0; } else if (v === 2) { M[o] = r.Q[o]; N[o] = 0; } else if (v === 5) { if (B[o] !== 100 || E[o] > CREDE) { B[o] = 0; E[o] = 0; K[o] = NaN; F[o] = MAI; } }          // sotto un velo sembra sereno: vale se nell'ultima ora non si è vista bene una nube bassa
    else if (v === 4 && (B[o] !== 0 || E[o] > CREDE)) {
      // sotto un velo si intuisce una nube, a quota ignota: quella che c'era fino a poco fa; se non c'era niente una media dove la mette il modello, altrimenti una bassa
      const era = M[o] > 0 && N[o] <= 60, m = era ? M[o] : B[o] === 100 && E[o] <= 180 ? 0 : qui.mezza(lat, lon); if (m) { M[o] = m; N[o] = 0; } else { if (B[o] !== 100 || E[o] > 180) K[o] = NaN; B[o] = 100; E[o] = 0; }
    }
  }
  for (let o = 0; o < n; o++) if (!(r.A[o] > 0)) L[o] = r.V[o] === 2 || r.V[o] === 6 ? 0 : 1; else O[o] = 100 * qui.opaca(q.lat0 + (o / W | 0) * q.dlat, q.lon0 + o % W * q.dlon, r.A[o], r.C[o], B[o] === 100 ? K[o] : NaN);
  const D = new Float32Array(n); for (let y = 0; y < H; y++) { if (!notte[y]) continue; for (let x = 0; x < W; x++) { const o = y * W + x; if (!serene[o]) { D[o] = r.V[o] === 1 ? 0 : prima?.D?.[o] ?? 0; continue; } let nube = false; for (let b = Math.max(0, y - 1); b <= Math.min(H - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(W - 1, x + 1); a++) if (B[b * W + a] === 100 && E[b * W + a] === 0) nube = true; if (!nube) D[o] = Math.min(120, (prima?.D?.[o] ?? 0) + Math.min(35, dt)); } }
  return { t: q.t, W, H, lon0: q.lon0, lat0: q.lat0, dlon: q.dlon, dlat: q.dlat, A: r.A, O, M, N, B, E, K, F, D, L };
}
/** Quota delle nubi alte attorno a ogni nodo della maglia larga: media di quelle entro un centinaio di km, e un poco di tutte. */
export function quotaAttorno(P) {
  const [nx, ny] = larga(P), L = [], C = P.A; let s0 = 0; for (let y = 1; y < P.H; y += 3) for (let x = 1; x < P.W; x += 3) { const z = C[y * P.W + x]; if (z > 0) { L.push(x, y, z); s0 += z; } } const m = L.length ? s0 / (L.length / 3) : 9500;
  return Float32Array.from({ length: nx * ny }, (_, k) => { const i = k % nx, j = (k - i) / nx; let s = .5 * m, w = .5; for (let q = 0; q < L.length; q += 3) { const dx = (L[q] - i * PASSO) * P.dlon * 77.4, dy = (L[q + 1] - j * PASSO) * P.dlat * 111.2, g = Math.exp(-(dx * dx + dy * dy) / 7200); s += g * L[q + 2]; w += g; } return s / w; });
}
/** Vento del modello alle quote z della maglia larga, in caselle dell'immagine al secondo. */
function correnti(S, P, z) { const [nx, ny] = larga(P), U = new Float32Array(nx * ny), V = new Float32Array(nx * ny); let c; for (let k = 0; k < nx * ny; k++) { const i = k % nx, j = (k - i) / nx, lat = P.lat0 + j * PASSO * P.dlat; c = colonna(S, lat, P.lon0 + i * PASSO * P.dlon, c); U[k] = aQuota(c, z[k], 'u') / (kx(lat) * P.dlon); V[k] = aQuota(c, z[k], 'v') / (KY * P.dlat); } return { U, V }; }
/** Quanta parte del cielo attorno a ogni casella ha nubi alte (riquadro di 5 × 5). */
function coperta(P) { const { W, H, A } = P, a = new Float32Array(W * H), o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let i = Math.max(0, x - 2); i <= Math.min(W - 1, x + 2); i++) { n++; if (A[y * W + i] > 0) s++; } a[y * W + x] = s / n; } for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let j = Math.max(0, y - 2); j <= Math.min(H - 1, y + 2); j++) { n++; s += a[j * W + x]; } o[y * W + x] = s / n; } return o; }
/** Le nubi alte arrivano davvero dove le porterebbe il vento, e se ne vanno davvero da dove le porterebbe via? Sopra una catena di monti no: salendo si formano, scendendo si dissolvono, e il bordo resta dov'è anche con 100 km/h. Vale per lo stau, che non passa la cresta,
    e per le nubi d'onda sottovento, che cominciano di netto dove l'aria risale. Lo dice l'ultima ora di immagini: per ogni punto sereno dove il vento portava nubi si guarda se sono arrivate, per ogni punto coperto dove portava sereno se si è aperto.
    F: immagini elaborate dalla più nuova; S: sfondo a quell'ora. Ritorna, sulla maglia larga, z (quota delle nubi alte attorno), si e va (0-1, quanto fidarsi del vento che le porta e che le toglie). Dove non c'è niente da misurare vale il vento.
    Controllato su immagini mai usate per scegliere la regola, dalle 00:50 alle 01:40 del 24 dicembre 2026, con le nubi che cominciavano a scavalcare il confine: 40 minuti dopo, nubi di troppo sul 5 % delle caselle invece che sul 19.
    Il pomeriggio prima, con il fronte che passava davvero, giuste quanto prima.
    Le partenze, su cinque giorni (22-25 e 29 dicembre 2026): dove il vento toglieva la nube, dopo 40 minuti c'era ancora 56 volte su 100, il 23 con il fronte 14, il 29 con l'onda sulle Alpi 74. Con va le caselle giuste passano da 87,7 a 89,5 % dopo 40 minuti e da 80,8 a 83,2 dopo due ore;
    il 29 da 78 a 86 e da 55 a 76. */
export function arrivi(F, S) {
  const P = F[0], { W, H } = P, [nx, ny] = larga(P), z = quotaAttorno(P), { U, V } = correnti(S, P, z), cop = new Map(), C = q => { if (!cop.has(q)) cop.set(q, coperta(q)); return cop.get(q); }, B = 4, bx = Math.ceil(W / B), by = Math.ceil(H / B), conti = [0, 1].map(() => [new Float32Array(bx * by), new Float32Array(bx * by)]); let coppie = 0;          // arrivi e partenze
  for (const b of F) { if (P.t - b.t > 31 * 6e4) continue; for (const a of F) {
    const dt = (b.t - a.t) / 1000; if (dt < 19 * 60 || dt > 61 * 60) continue; coppie++; const Ca = C(a), Cb = C(b);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (alBordo(P, x, y) < 0) continue; const X = x - dalNodo(U, nx, ny, x, y) * dt, Y = y - dalNodo(V, nx, ny, x, y) * dt; if (alBordo(P, X, Y) < 0) continue; const i = X | 0, j = Y | 0, f = X - i, g = Y - j, q = j * W + i, k = y * W + x, atteso = (Ca[q] * (1 - f) + Ca[q + 1] * f) * (1 - g) + (Ca[q + W] * (1 - f) + Ca[q + W + 1] * f) * g - Ca[k]; if (Math.abs(atteso) < .1) continue; const o = (y / B | 0) * bx + (x / B | 0), [num, den] = conti[atteso > 0 ? 0 : 1]; num[o] += atteso * (Cb[k] - Ca[k]); den[o] += atteso * atteso; }
  } }
  if (!coppie) return { z, si: new Float32Array(nx * ny).fill(1), va: new Float32Array(nx * ny).fill(1) }; const D = [25, 70, 250], POCO = .004 * coppie * B * B;          // prima i dintorni, poi sempre più lontano: vale il primo raggio che ha qualcosa da dire
  const [si, va] = conti.map(([num, den], c) => Float32Array.from({ length: nx * ny }, (_, k) => { const i = k % nx, j = (k - i) / nx, s = D.map(() => [0, 0, 0]); for (let q = 0; q < bx * by; q++) { const u = q % bx, v = (q - u) / bx, r2 = ((u * B + 1.5 - i * PASSO) * P.dlon * 77.4) ** 2 + ((v * B + 1.5 - j * PASSO) * P.dlat * 111.2) ** 2; D.forEach((d, m) => { if (r2 > 9 * d * d) return; const g = Math.exp(-r2 / (2 * d * d)); s[m][0] += g * num[q]; s[m][1] += g * den[q]; s[m][2] += g; }); }
    let r = .7; for (let m = D.length - 1; m >= 0; m--) if (s[m][2] > 0) r = fra((s[m][0] / s[m][2] + POCO * r) / (s[m][1] / s[m][2] + POCO), 0, 1); const [f0, f1] = FIDUCIA[c]; return fra((r - f0) / (f1 - f0), 0, 1); }));
  return { z, si, va };
}
// ---- file: stessa forma di quelli del modello, un byte per casella e differenze dai vicini
const MIN_ = v => Math.min(1270, v), CAMPI = [['A', 0, 50, v => v], ['O', 0, 5, v => v], ['M', -50, 50, v => Number.isFinite(v) ? v : -50], ['N', 0, 5, MIN_], ['B', 0, 1, v => v], ['E', 0, 5, MIN_], ['K', -90.5, .5, v => Number.isFinite(v) ? v : -90.5], ['F', 0, 5, MIN_], ['D', 0, 5, MIN_], ['L', 0, 1, v => v]];
/** Byte da comprimere per scrivere un'immagine elaborata. */
export function impacca(P) {
  const { W, H } = P, n = W * H, testa = new TextEncoder().encode(JSON.stringify({ tipo: 'nubi', t: P.t, griglia: { lon0: P.lon0, lat0: P.lat0, dlon: P.dlon, dlat: P.dlat, nx: W, ny: H }, ...(P.larga ? { larga: { z: Array.from(P.larga.z, v => Math.round(v / 50)), si: Array.from(P.larga.si, v => Math.round(v * 100)), ...(P.larga.va ? { va: Array.from(P.larga.va, v => Math.round(v * 100)) } : {}) } } : {}), campi: CAMPI.map(([k, a, s]) => [k, -1, W, H, a, s, 0]) })), out = new Uint8Array(4 + testa.length + CAMPI.length * n); new DataView(out.buffer).setUint32(0, testa.length, true); out.set(testa, 4); let o = 4 + testa.length;
  for (const [k, a, s, f] of CAMPI) { const v = Uint8Array.from(P[k] ?? new Uint8Array(n).fill(1), x => fra(Math.round((f(x) - a) / s), 0, 255)); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; out[o + i] = v[i] - (x ? v[i - 1] : 0) - (y ? v[i - W] : 0) + (x && y ? v[i - W - 1] : 0); } o += n; }
  return out;
}
/** Legge un'immagine elaborata; null se è scritta con un formato di prima. Quelle grezze, con i colori ancora da interpretare, tornano come foto: { ir, giorno, notte }. */
export async function leggiImmagine(buf) {
  const t = await leggiFile(buf), g = t.griglia, f = k => t.c[k]?.[-1].f, o = { t: t.t, W: g.nx, H: g.ny, lon0: g.lon0, lat0: g.lat0, dlon: g.dlon, dlat: g.dlat }, mai = v => v >= 1270 ? MAI : v;
  if (f('IR')) { const tre = p => f(p + 'R') ? [f(p + 'R'), f(p + 'G'), f(p + 'B')] : null; return { ...o, ir: f('IR'), giorno: tre('G'), notte: tre('N') }; }
  return f('F') ? { ...o, A: f('A'), O: f('O') || new Float32Array(g.nx * g.ny).fill(100), M: f('M').map(v => v < 0 ? NaN : v), N: f('N').map(mai), B: f('B'), E: f('E').map(mai), K: f('K').map(v => v <= -90 ? NaN : v), F: f('F').map(mai), D: f('D'), L: f('L') || null, larga: t.larga ? { z: Float32Array.from(t.larga.z, v => v * 50), si: Float32Array.from(t.larga.si, v => v / 100), va: t.larga.va ? Float32Array.from(t.larga.va, v => v / 100) : null } : null } : null;
}

/** Quanto cielo copre il modello a ogni piano (%): basse sotto MEDIA, medie fino ad ALTA, alte; t, nei primi 160 m dal suolo: la sua nebbia, o quasi. Se il file non ha la copertura per livello, quello che non è basso vale sia medio sia alto, e le basse valgono anche per la nebbia. */
function delModello(S) {
  const n = S.g.nx * S.g.ny, L = S.L, b = Float32Array.from(S.nubiBasse), m = new Float32Array(n), a = new Float32Array(n), t = S.clc ? new Float32Array(n) : b;
  for (let k = 0; k < n; k++) if (S.clc) for (let l = 0; l < L; l++) { const v = S.clc[k * L + l], z = S.z[k * L + l]; if (v > t[k] && z - S.hs[k] < 160) t[k] = v; if (z < MEDIA) { if (v > b[k]) b[k] = v; } else if (z < ALTA) { if (v > m[k]) m[k] = v; } else if (v > a[k]) a[k] = v; } else { const l = b[k] / 100; m[k] = a[k] = 100 * fra((S.nubi[k] / 100 - l) / Math.max(.02, 1 - l), 0, 1); }
  return { b, m, a, t };
}
/** Dall'infrarosso alla vista: alla luce una velatura è circa due volte e mezza più spessa che nell'infrarosso. Se nell'infrarosso ferma il 6 % copre il 14, se ne ferma il 30 copre il 57, il 60 l'89. */
const ALLA_VISTA = 2.4;
/** Quanti km ci sono da ogni casella alla nube bassa più vicina che si vede in questo momento (99 se non ce n'è): due passate, avanti e indietro. */
export function lontana(P) {
  const { W, H } = P, kx = P.dlon * 77.4, ky = P.dlat * 111.2, kd = Math.hypot(kx, ky), D = new Float32Array(W * H).fill(99); for (let o = 0; o < W * H; o++) if (P.B[o] === 100 && P.E[o] === 0) D[o] = 0;
  const passa = (y, x, dy) => { const o = y * W + x, r = o + dy * W, su = y + dy >= 0 && y + dy < H; let d = D[o]; if (su) { d = Math.min(d, D[r] + ky); if (x > 0) d = Math.min(d, D[r - 1] + kd); if (x < W - 1) d = Math.min(d, D[r + 1] + kd); } D[o] = d; };
  for (const [da, a, p] of [[0, H, 1], [H - 1, -1, -1]]) for (let y = da; y !== a; y += p) { for (let x = 0; x < W; x++) passa(y, x, -p); for (let x = 1; x < W; x++) D[y * W + x] = Math.min(D[y * W + x], D[y * W + x - 1] + kx); for (let x = W - 2; x >= 0; x--) D[y * W + x] = Math.min(D[y * W + x], D[y * W + x + 1] + kx); } return D;
}
/** Mette nello sfondo S, all'ora t, le nubi viste nell'immagine P, un piano alla volta. Cambia nubi e nubiBasse (%), e aggiunge: medie (%), zMedie (m, la cima vista) e pMedie, quanto conta l'immagine per loro; alte (%), zAlte e pAlte, lo stesso per quelle alte viste dal satellite; alteTot, le alte con il modello dove l'immagine non arriva;
    spesse (0-1) quanto coprono davvero quelle alte: poco se sono velature sottili; in nubi contano così;
    pBasse quanto conta l'immagine per le basse e etaBasse da quanti minuti non si vedono, perché coperte; libero (0-1) dove sotto si è visto sereno, tBasse la temperatura della cima bassa, era (0-1) la nebbia vista prima che la coprissero nubi più alte, orlo (0-1) quanto le nubi alte vengono da dentro l'immagine e non da oltre il bordo; basseMod, medieMod, alteMod e nubiMod quelle del solo modello; diretta (0-1) quanto il satellite vede bene là sotto in questo momento; persa (0-1) dove, di notte, si ricorda una nube bassa che nell'ultima immagine, senza niente sopra, non si vede più, e resta quanto è probabile che ci sia ancora (resiste); nebbiaL quanto ci si aspetta la nebbia prima di guardare le misure da terra (attesa, in terra.js). */
export function applica(S, P, t) {
  if (!S.nubi || !S.nubiBasse) return S;
  const g = S.g, n = g.nx * g.ny, h = (t - P.t) / 36e5, { W, H } = P, N = k => new Float32Array(n).fill(k), nubi = N(0), basse = N(0), medie = N(0), zMedie = N(NaN), pMedie = N(0), alte = N(0), zAlte = N(NaN), pAlte = N(0), alteTot = N(0), spesse = N(NaN), libero = N(0), tBasse = N(NaN), era = N(0), orlo = N(1), pBasse = N(0), etaBasse = N(NaN), diretta = N(0), persa = N(0), resta = N(9), nebbiaL = N(0), dt = Math.abs(h) < .1 ? 0 : h * 3600, mod = delModello(S);
  const luce = Array.from({ length: 80 }, (_, k) => sole(P.t - k * 6e5, g.lat0 + g.dlat * g.ny / 2, g.lon0 + g.dlon * g.nx / 2) > 5 ? 1 : 0);          // era giorno, k decine di minuti prima dell'immagine?
  const [lx, ly] = larga(P), si = dt > 0 ? P.larga?.si : null, va = dt > 0 ? P.larga?.va : null, vA = dt ? correnti(S, P, P.larga?.z ?? quotaAttorno(P)) : null, passi = Math.min(18, Math.ceil(Math.abs(dt) / 600));
  // da dove viene la nube che adesso sta in (x, y): si torna indietro con il vento alla sua quota, a passi di dieci minuti. Dove adesso è sereno e il vento ultimamente non faceva arrivare niente, si torna indietro meno, o per niente; lo stesso dove c'è una nube e il vento ultimamente non la portava via.
  // fuori: quante caselle oltre il bordo dell'immagine
  const viene = (x, y, { U, V }, C) => {
    let X = x, Y = y, fuori = 0, c = 0, m = 0; const x0 = Math.round(x), y0 = Math.round(y); if (si) for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) { const a = x0 + p, b = y0 + q; if (a >= 0 && b >= 0 && a < W && b < H) { m++; if (C[b * W + a] > 0) c++; } } const quanto = c < m / 2 ? si : va;
    for (let k = 0; k < passi; k++) { const f = dt / passi * (quanto ? dalNodo(quanto, lx, ly, X, Y) : 1), u = dalNodo(U, lx, ly, X, Y) * f, v = dalNodo(V, lx, ly, X, Y) * f, qui = Math.max(0, alBordo(P, X, Y)), poi = alBordo(P, X - u, Y - v), e = poi >= 0 ? 1 : qui / (qui - poi); X -= u * e; Y -= v * e; fuori += (1 - e) * Math.hypot(u, v); } return [Math.round(X), Math.round(Y), fuori];
  };
  const nera = Array.from({ length: g.ny }, (_, j) => sole(P.t, g.lat0 + j * g.dlat, g.lon0 + g.dlon * g.nx / 2) <= 1), via = nera.some(x => x) ? lontana(P) : null;          // l'immagine è di notte piena? Finché c'è luce le gocce a 3,8 micron non si vedono, e una nube che sparisce non vuol dire niente
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
    const o = j * g.nx + i, x = (g.lon0 + i * g.dlon - P.lon0) / P.dlon, y = (g.lat0 + j * g.dlat - P.lat0) / P.dlat, attorno = (X, Y, f) => { for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const a = X + p, b = Y + q; if (a >= 0 && b >= 0 && a < W && b < H) f(b * W + a, p, q); } };
    // alte. Con il vento forte la nube può venire da oltre il bordo dell'immagine: vale quello che c'è al bordo, sempre meno più viene da lontano (un terzo dopo 100 km), e il modello subentra piano
    const [XA, YA, fA] = vA ? viene(x, y, vA, P.A) : [Math.round(x), Math.round(y), 0], dentro = Math.exp(-fA / 50), wA = dentro * vale.alte(Math.abs(h)); let a = 0, z = 0, m = 0, s = 0; attorno(XA, YA, k => { m++; if (P.A[k] > 0) { a++; z += P.A[k]; s += P.O ? P.O[k] / 100 : 1; } }); if (a) { zAlte[o] = z / a; spesse[o] = 1 - (1 - s / a) ** ALLA_VISTA; } a = m ? a / m : 0;
    // medie: ferme, dove si sono viste; coperte da nubi alte valgono l'ultima volta che si sono viste, e presto il modello
    let me = 0, zm = 0, wM = 0; m = 0; attorno(Math.round(x), Math.round(y), k => { m++; if (!Number.isFinite(P.M[k])) return; const w = vale.medie(Math.abs(h) + P.N[k] / 60); wM += w; if (P.M[k] > 0) { me += w; zm += w * P.M[k]; } }); if (me > 0) zMedie[o] = zm / me; me = wM > 0 ? me / wM : 0; wM = m ? wM / m : 0;
    // basse: ferme, dove si è visto sotto; più tempo è passato, più conta il modello
    let b = 0, noto = 0, eta = 0, k0 = NaN, d0 = 99, ne = 0, di = 0, lu = 0, pe = 0, re = 0; attorno(Math.round(x), Math.round(y), (k, p, q) => { const persa_ = nera[j] && P.B[k] === 100 && P.E[k] > 5 && !(P.A[k] > 0) && (!P.L || P.L[k] > 0), l = persa_ ? resiste(P.E[k] + Math.abs(h) * 60, via[k], P.D[k] > 0) : 9; if (persa_) { pe++; re += l; } if (P.F[k] < MAI) ne += vale.basse(Math.abs(h) + P.F[k] / 60) / (1 + Math.exp(-l)); if (P.B[k] >= 255) return; noto++; eta += P.E[k]; if (P.E[k] <= 15 && !(P.A[k] > 0) && (P.B[k] === 0 || Number.isFinite(P.K[k]))) di++; if (P.B[k] === 0) lu += luce[Math.min(79, Math.round(P.E[k] / 10))]; if (P.B[k] === 100) b++; if (Number.isFinite(P.K[k]) && Math.abs(p) + Math.abs(q) < d0) { d0 = Math.abs(p) + Math.abs(q); k0 = P.K[k]; } });
    const wB = noto ? noto / 9 * vale.basse(Math.abs(h) + eta / noto / 60) : 0; b = noto ? b / noto : 0; era[o] = ne / 9; pBasse[o] = wB; if (noto) etaBasse[o] = eta / noto; diretta[o] = di / 9 * vale.basse(Math.abs(h)); persa[o] = pe / 9; if (pe) resta[o] = re / pe; nebbiaL[o] = attesa(era[o], noto ? wB * lu / noto : 0, mod.t[o] / 100);
    const B = wB * b + (1 - wB) * mod.b[o] / 100, Q = wM * me + (1 - wM) * mod.m[o] / 100, R = wA * a * (spesse[o] || 0) + (1 - wA) * mod.a[o] / 100; basse[o] = 100 * B; medie[o] = 100 * Q; pMedie[o] = wM; alteTot[o] = 100 * R; nubi[o] = 100 * (1 - (1 - B) * (1 - Q) * (1 - R)); alte[o] = 100 * a; pAlte[o] = wA; libero[o] = wB * (1 - b); if (wB > .3) tBasse[o] = k0; orlo[o] = dentro;
  }
  return Object.assign(S, { nubiMod: S.nubi, basseMod: mod.b, medieMod: mod.m, alteMod: mod.a, nubi, nubiBasse: basse, medie, zMedie, pMedie, alte, zAlte, pAlte, alteTot, spesse, pBasse, etaBasse, libero, tBasse, era, orlo, diretta, persa, resta, nebbiaL, nebbiaD: N(0), scartoN: N(0), scartoP: N(0), terra: N(0), notte: sole(t, 45.9, 11.7) < GIORNO, sat: { t: P.t, ore: h } });
}
/** Quanto il modello aveva ragione, confrontato con un'immagine: caselle uguali, di troppo e mancanti (%), per tutte le nubi e per quelle basse dove si vede sotto. S: sfondo prima di applica. */
export function verifica(S, P) {
  const g = S.g, T = [0, 0, 0, 0], B = [0, 0, 0, 0]; for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) { const o = j * g.nx + i, x = Math.round((g.lon0 + i * g.dlon - P.lon0) / P.dlon), y = Math.round((g.lat0 + j * g.dlat - P.lat0) / P.dlat); if (x < 0 || y < 0 || x >= P.W || y >= P.H) continue; const k = y * P.W + x, coperta_ = (P.A[k] > 0 && !(P.O?.[k] < 15)) || (P.N[k] === 0 && P.M[k] > 0), vista = P.E[k] === 0 && !coperta_; if (!coperta_ && !vista) continue; const s = coperta_ || P.B[k] > 0 ? 1 : 0; T[s * 2 + (S.nubi[o] >= 50 ? 1 : 0)]++; if (vista) B[(P.B[k] === 100 ? 2 : 0) + (S.nubiBasse[o] >= 50 ? 1 : 0)]++; }
  const p = x => { const n = x[0] + x[1] + x[2] + x[3]; return n < 60 ? null : { uguali: Math.round(100 * (x[0] + x[3]) / n), troppe: Math.round(100 * x[1] / n), mancano: Math.round(100 * x[2] / n), n }; }; return { tutte: p(T), basse: p(B) };
}
