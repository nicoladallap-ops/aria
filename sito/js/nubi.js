// Nubi nella colonna d'aria. Quanto cielo è coperto lo dicono il satellite e il modello (satellite.js); a che quota comincia una nube lo dice l'umidità della colonna,
// che vicino al suolo è corretta dalle stazioni: c'è nube dove l'aria è satura. La cima delle nubi basse è dove la colonna ha la temperatura vista dal satellite.
import { saturo, gelo, rugiadaUR } from './fisica.js';
import { colonna, aQuota } from './sfondo.js';
import { nebbiaIn, SECCA } from './terra.js';
const fra = (x, a, b) => Math.max(a, Math.min(b, x));
/** Da qui in su (circa 400 hPa) sono velature: si vedono, ma non fanno da base delle nubi. */
export const ALTE = 7000, MEDIE = 3000;
/** Strati umidi dove può stare una nube alta: umidità, sul ghiaccio, da cui cominciano, e quota sopra la quale si cercano. */
const UMIDO = .95, ALTA_DA = 4500;
/** Umidità che conta per le nubi: rispetto all'acqua sopra 0 °C, al ghiaccio sotto −20 °C, in mezzo una via di mezzo. */
export const umida = (t, q, p) => { const e = q * p / (622 + .378 * q), w = fra((t + 20) / 20, 0, 1); return e / (saturo(t) * w + gelo(t) * (1 - w)); };
/** Vapore (g/kg) dell'aria satura, con la stessa mezza via tra acqua e ghiaccio. */
const sature = (t, p) => { const w = fra((t + 20) / 20, 0, 1), e = saturo(t) * w + gelo(t) * (1 - w); return 622 * e / (p - .378 * e); };
/** Sopra quale umidità una quota è in nube per più di metà. Tarato sulle nubi di ICON-RUC: 28 ore, 47 000 colonne, stessa classe nell'84 % dei casi. */
const soglia = p => p > 400 ? .956 : 1.03;
/** Strato di nubi più basso che copre più di metà del cielo. Z, R, P: quota, umidità e pressione, dal basso in alto. h: suolo; tot e basse: cielo coperto (0-100).
    Ritorna { base, cima } in metri sul mare, o null se il cielo è sereno o poco nuvoloso. */
export function strato(Z, R, P, n, h, tot, basse) {
  tot = Math.max(tot, basse);          // per gli arrotondamenti il totale può uscire un soffio sotto le basse
  const taglia = (i, s) => i > 0 && R[i] !== R[i - 1] && (R[i] - s) * (R[i - 1] - s) <= 0 ? Z[i - 1] + (s - R[i - 1]) / (R[i] - R[i - 1]) * (Z[i] - Z[i - 1]) : Z[i]; let a = -1, s = 0;
  if (basse >= 50) { let m = -1; for (let i = 0; i < n && P[i] > 800; i++) if (m < 0 || R[i] > R[m]) m = i; if (m >= 0) { s = Math.min(1, R[m] - .004); for (a = 0; a < n && R[a] < s; a++); } }
  if (a < 0 && tot >= 50) { let m = -1; for (let i = 0; i < n; i++) if (P[i] <= 800) { const d = R[i] - soglia(P[i]); if (d >= 0) { m = i; break; } if (m < 0 || d > R[m] - soglia(P[m])) m = i; } if (m >= 0) { a = m; s = Math.min(soglia(P[m]), R[m]); } }
  if (a < 0) return null; const base = Math.max(h, taglia(a, s)); let k = a; const via = Math.min(s, soglia(P[a])) - .03; while (k < n - 1 && R[k + 1] >= via) k++; return { base, cima: Math.max(base + 60, k < n - 1 ? taglia(k + 1, via) : Z[k]) };
}
/** Cima di una nube di cui il satellite ha misurato la temperatura t (°C): la quota dove la colonna è così fredda e l'aria è umida. Con un'inversione la stessa temperatura si trova a più quote, e a scegliere
    è l'umidità: la cima sta sotto il coperchio. Una nube può sembrare più fredda di com'è, se davanti passa una velatura sottile, ma non più calda: da quella parte si tollera meno. Cinque radiosondaggi del 23 dicembre 2026: entro 50 m con il profilo del pallone, 60-160 m troppo bassa con quello del modello (tre casi); la sola temperatura sbagliava di 250-850 m in quattro casi su cinque. */
export function cimaDa(Z, T, R, n, h, t) {
  const C = []; let m = 1e9, b = -1, k = 0; for (let z = h + 30; z <= Math.min(h + 5500, Z[n - 1]); z += 25) { while (k < n - 2 && Z[k + 1] <= z) k++; const f = fra((z - Z[k]) / (Z[k + 1] - Z[k]), 0, 1), d = T[k] + f * (T[k + 1] - T[k]) - t, c = (d / (d > 0 ? 2 : 1.2)) ** 2 + (Math.max(0, .97 - R[k] - f * (R[k + 1] - R[k])) / .06) ** 2; C.push(c); if (c < m) { m = c; b = C.length - 1; } }
  // se vanno quasi altrettanto bene due quote, una vicino al suolo e una sopra l'inversione, vale la più bassa: d'inverno è quasi sempre nebbia
  if (b < 0) return null; for (let i = 0; i < b; i++) if (C[i] <= m + 1.2) { b = i; break; } while (b + 1 < C.length && C[b + 1] <= m + 1.2) b++; return h + 30 + 25 * b;
}
/** Fin dove, in metri sopra il suolo, vale la correzione delle stazioni: più in alto quelle dei versanti direbbero nubi che non ci sono. */
const SOTTO = 200;
/** Sotto questa umidità, in tutti i livelli fino a 3000 m, una nube bassa non ci sta: agli aeroporti, a dicembre 2026, c'era 1 volta su 112 sotto l'85 %, 7 su 40 tra 85 e 90. */
const UMIDA = .88;
/** Al satellite la cima di una nebbia sembra al massimo 4 °C più fredda dell'aria più fredda dei primi 1200 m: di più è una velatura che le passa sopra, o una nube più alta che il modello non ha, e per la quota della cima non se ne tiene conto. Se è più fredda di 5 °C dell'aria al suolo non è nebbia: con più di 6 c'era 19 volte su 512, con meno di 4 232 su 315 (aeroporti, quattordici notti dal 5 novembre al 16 dicembre 2026). */
export const FREDDA = 4, NONNEBBIA = 5;
/** Spessore dato alla nebbia che il satellite, di notte, non distingue dal suolo: è fredda quasi uguale. Agli aeroporti, le notti del 22 e 23 dicembre 2026, dove il satellite vedeva sereno una volta su sei c'era nebbia. */
const SOTTILE = 120;
/** Strato di una velatura che viaggia a quota z: [base, cima]. Le nubi alte seguono il vento medio dei 120 hPa sotto la loro cima (Folger e Weissmann 2014, confronto con il lidar del satellite CALIPSO): la quota trovata con il moto è il centro
    di quello strato. La cima non passa il punto più freddo della colonna, la tropopausa. La sera del 23 dicembre 2026 lì la colonna era a −56/−59 °C, e un quarto delle caselle viste dal satellite era più freddo di −53/−62. */
export function velatura(Z, P, T, n, z) {
  let k = 0, f = -1; while (k < n - 2 && Z[k + 1] <= z) k++; for (let i = 0; i < n; i++) if (Z[i] > 6000 && (f < 0 || T[i] < T[f])) f = i;
  const p = P[k] * (P[k + 1] / P[k]) ** ((z - Z[k]) / (Z[k + 1] - Z[k])), a = q => { let i = 0; while (i < n - 2 && P[i + 1] > q) i++; return Z[i] + Math.log(P[i] / q) / Math.log(P[i] / P[i + 1]) * (Z[i + 1] - Z[i]); };
  return [a(p + 60), Math.max(z + 300, Math.min(a(Math.max(p - 60, P[n - 1])), f < 0 ? 1e9 : Z[f]))];
}
/** Mette al loro posto le nubi alte viste dal satellite: base e cima, casella per casella, in S.veloDa e S.veloA. Che ci siano lo dice l'immagine, a che quota all'incirca lo dice il loro moto; dove cominciano e dove finiscono lo dice l'aria, perché una nube di ghiaccio sta solo dove è quasi satura.
    Vale lo strato umido del modello più vicino alla quota del moto, d'accordo con quelli attorno. Dove il modello ha l'aria secca la nube c'è lo stesso: sta alla quota di quelle accanto, o a quella del moto, e si corregge il modello: dentro la nube l'aria diventa satura rispetto al ghiaccio. Così umidità, rugiada e vapore tornano con la nube disegnata. Anche per le nubi medie. */
export function posa(S) {
  if (!S.pAlte) return S; const { L, z: Z, T, p: P } = S, { nx, ny, dlon, dlat } = S.g, n = nx * ny, A = new Float32Array(n).fill(NaN), B = new Float32Array(n).fill(NaN), R = new Float32Array(L), q = S.q = S.q.slice(), U = new Map();
  for (let k = 0; k < n; k++) {          // strati umidi, sotto la tropopausa
    if (!(S.pAlte[k] > .3 && S.alte[k] >= 40 && S.zAlte[k] > 0)) continue; const o = k * L, s = []; let f = -1; U.set(k, s); for (let l = 0; l < L; l++) { R[l] = umida(T[o + l], q[o + l], P[o + l]); if (Z[o + l] > 6000 && (f < 0 || T[o + l] < T[o + f])) f = l; }
    const taglia = (i, j) => Z[o + i] + (UMIDO - R[i]) / (R[j] - R[i]) * (Z[o + j] - Z[o + i]); for (let l = 0; l <= f; l++) { if (R[l] < UMIDO) continue; const i = l; while (l < f && R[l + 1] >= UMIDO) l++; const a = i ? taglia(i - 1, i) : Z[o], b = l < f ? taglia(l, l + 1) : Z[o + f]; if (b > ALTA_DA) s.push([a, Math.max(b, a + 400)]); }
  }
  // il più vicino a z entro max metri. Una nube che non lascia passare niente ha la cima fredda circa come l'aria alla quota del moto: molto più in basso non può finire
  const vicino = (k, z, max) => { let s = null; for (const [a, b] of U.get(k)) { const d = z < a ? a - z : z > b ? 1.5 * (z - b) : 0; if (d < max && !(S.spesse[k] >= .97 && b < S.zAlte[k] - 1000)) { max = d; s = [a, b, d]; } } return s; };
  let W = [0, 0, 0].map(() => new Float32Array(n)); for (const k of U.keys()) { const s = vicino(k, S.zAlte[k], 5000); if (s) { const w = Math.exp(-((s[2] / 2000) ** 2)); W[0][k] = w; W[1][k] = w * s[0]; W[2][k] = w * s[1]; } }
  for (const [r, passo] of [[25 / (77.4 * dlon), 1], [25 / (111.2 * dlat), nx]]) { const m = Math.ceil(2.5 * r), g = Array.from({ length: m + 1 }, (_, d) => Math.exp(-d * d / (2 * r * r))), t = g.reduce((a, x) => a + 2 * x, -1); W = W.map(f => { const v = new Float32Array(n); for (let k = 0; k < n; k++) { const c = passo === 1 ? k % nx : k / nx | 0, fine = passo === 1 ? nx : ny; let x = 0; for (let d = -Math.min(m, c); d <= m && c + d < fine; d++) x += g[Math.abs(d)] * f[k + d * passo]; v[k] = x / t; } return v; }); }
  const bagna = (k, a, b) => { const o = k * L; let m = -1; for (let l = 0; l < L; l++) { const z = Z[o + l]; if (z < MEDIE) continue; if (z >= a && z <= b) { m = -2; q[o + l] = Math.max(q[o + l], sature(T[o + l], P[o + l])); } else if (m > -2 && (m < 0 || Math.abs(2 * z - a - b) < Math.abs(2 * Z[o + m] - a - b))) m = l; } if (m >= 0) q[o + m] = Math.max(q[o + m], sature(T[o + m], P[o + m])); };
  for (const k of U.keys()) { const w = W[0][k] + .1, z = S.zAlte[k], a = (W[1][k] + .1 * (z - 500)) / w, b = (W[2][k] + .1 * (z + 500)) / w; [A[k], B[k]] = vicino(k, (a + b) / 2, 2500) ?? [Math.max(a, b - 1500), b]; bagna(k, A[k], B[k]); }
  for (let k = 0; k < n; k++) if (S.pMedie[k] > .3 && S.medie[k] >= 50 && S.zMedie[k] > 0) bagna(k, S.zMedie[k] - 500, S.zMedie[k]);
  return Object.assign(S, { veloDa: A, veloA: B });
}
/** Strati del modello: le quote a cui più di metà del cielo è coperta. [[base, cima], ...] dal basso; null se il file non ha la copertura per livello. Meno di 150 m di aria libera non dividono due strati. */
export function delModello(c, h) {
  const Z = c.z, C = c.clc, out = []; if (!C) return null; const L = Z.length, taglio = l => l < L ? Z[l - 1] + (50 - C[l - 1]) / (C[l] - C[l - 1]) * (Z[l] - Z[l - 1]) : Z[L - 1];
  for (let l = 0, da = null; l <= L; l++) { if (l < L && C[l] >= 50) da ??= l ? taglio(l) : -1e4; else if (da != null) { const a = Math.max(h, da), b = taglio(l), p = out[out.length - 1]; if (b > h + 40) { if (p && a - p[1] < 150) p[1] = b; else out.push([a, b]); } da = null; } } return out;
}
/** L'aria più fredda tra il suolo e 1200 m sopra. */
function piuFredda(Z, T, n, h) { let t = T[0]; for (let i = 0; i < n && Z[i] < h + 1200; i++) if (T[i] < t) t = T[i]; return t; }
/** Quanti metri di aria asciutta ci sono tra due quote. */
function asciutta(Z, R, n, a, b) { let m = 0; for (let i = 1; i < n; i++) { if (Z[i] <= a || Z[i - 1] >= b) continue; if (R[i] < .93 && R[i - 1] < .93) m += Math.min(b, Z[i]) - Math.max(a, Z[i - 1]); } return m; }
/** Base di una nube di cui si conosce la cima z: si scende finché l'aria è umida come nella nube, da 250 m a 2500 sotto la cima. Se lì l'aria della colonna è asciutta l'umidità non dice niente, e si dà uno spessore di 500 m. */
function scendi(Z, R, P, n, z, fondo) { let k = n - 1; while (k > 0 && Z[k] > z) k--; if (Math.max(R[k], R[Math.max(0, k - 1)], R[Math.min(n - 1, k + 1)]) < .8) return Math.max(fondo, z - 500); const via = Math.min(soglia(P[k]), Math.max(R[k], R[Math.max(0, k - 1)])) - .05; while (k > 0 && R[k - 1] >= via && z - Z[k - 1] < 2500) k--; return Math.max(fondo, Math.min(z - 250, Z[k])); }
/** Base di uno strato alto: il satellite non la vede e il moto dà solo la quota della cima. Si scende da b finché l'aria è quasi satura rispetto al ghiaccio, non sotto fondo. I soffitti scritti dagli aeroporti militari, dal 22 al 25 dicembre 2026, stanno a 5200-6100 m, dove comincia quell'aria umida. */
const fondoVelo = (Z, R, n, b, fondo) => { let k = 0; while (k < n - 1 && Z[k + 1] <= b) k++; if (R[k] < .9) return b; while (k > 0 && R[k - 1] >= .9) k--; return Math.min(b, Math.max(fondo, k ? Z[k - 1] + (.9 - R[k - 1]) / (R[k] - R[k - 1]) * (Z[k] - Z[k - 1]) : Z[0])); };
/** Tutto quello che si sa delle nubi sopra un punto. Z, R, P, T: quota, umidità, pressione, temperatura, dal basso in alto; h: suolo; c: colonna dello sfondo in quel punto.
    Le nubi si cercano una fascia alla volta (basse fino a 3000 m, medie fino a 5000, alte), ognuna con quello che ne sa: il satellite dove la vede, la sua memoria dove è coperta da nubi più alte, il modello dove non si è mai vista. Così la nebbia non sparisce quando sopra passano dei cumuli, e i cumuli non diventano nebbia.
    Ritorna quanto cielo è coperto (tot, basse), gli strati dal basso in alto [[base, cima, chi lo dice], ...] (chi: satellite, memoria = visto dal satellite prima che lo coprissero nubi più alte, aeroporto, modello), velo = strato delle nubi alte viste dal satellite, spesso (0-1) quanto copre alla vista, foschia = [base, cima] della nebbia che il satellite non vede: sta fuori dagli strati e dal cielo coperto. */
export function nuvole(Z, R, P, T, n, h, c) {
  const sat = c.pAlte > .3, mod = delModello(c, h), out = [], medie = c.medie ?? 0; let basse = c.nubiBasse ?? 0, tot = Math.max(c.nubi ?? 0, basse), foschia = null, velo = null;
  // la nebbia c'è dove è più probabile che no (terra.js). Senza satellite resta quella del modello, se le stazioni non misurano aria più secca dell'88 %: con nebbia al suolo agli aeroporti, dal 22 al 25 dicembre 2026, non è mai scesa sotto l'85
  const alSuolo = n > 0 && Z[0] - h < 80, p = n > 0 ? nebbiaIn(c, R[0]) : null, s = basse >= 50 ? strato(Z, R, P, n, h, tot, basse) : null, alta = T[0] - c.tBasse > NONNEBBIA, tc = h > 1000 || alta && c.diretta > .5 ? c.tBasse : Math.max(c.tBasse, piuFredda(Z, T, n, h) - FREDDA), z = s && Number.isFinite(c.tBasse) ? cimaDa(Z, T, R, n, h, tc) : null;
  // dove tra 100 m dal suolo e 3000 m sul mare l'aria è asciutta lassù una nube non ci sta. Se il satellite l'ha vista davvero, adesso o da poco, e l'aria al suolo è umida, allora è nebbia: a terra c'era 31 volte su 33 (22-29 dicembre 2026). Se l'ha solo intuita sotto un velo, non c'è.
  // Non è nebbia se la cima è più fredda di 5 °C dell'aria al suolo (con una nube bassa vista bene c'era nebbia 5 volte su 72, sotto i 4 °C 178 su 194), né vicino a uno strumento che misura il contrario: la sera del 29 a Portogruaro la cima era a 0 °C, il suolo a 6 e si vedeva a 32 km
  // svanita: di notte il satellite ha la vista libera e la nube bassa che c'era non la vede più. Può restare solo una nebbia troppo sottile per lui: dipende da quanto tempo fa si vedeva, da quanto è vicina quella che si vede ancora (resta) e dall'aria al suolo, che per una nebbia deve essere satura
  let u = 0; for (let i = 0; i < n && Z[i] < MEDIE; i++) if (Z[i] - h > 100 && R[i] > u) u = R[i]; const svanita = c.persa > .5 && p != null && c.resta < SECCA * Math.min(2, T[0] - rugiadaUR(T[0], 100 * Math.min(1, R[0]))), asciutto = basse >= 50 && p != null && u < UMIDA, aTerra = !svanita && asciutto && c.era >= .5 && R[0] >= UMIDA && (c.nebbiaD ?? 0) > -.25 && !alta && !(c.terra > .55 && p < .35);
  // se il satellite vede bene la nube bassa, a dire se tocca terra è soprattutto la colonna d'aria: dove è satura fin dal suolo era nebbia 178 volte su 233, dove comincia più in alto 16 su 80 (aeroporti e visibilimetri, dicembre 2026).
  // Vicino a uno strumento (terra) decide lui, qualunque sia la base che dà il modello: la sera del 29 dicembre a Tribano la metteva a 500 m e si vedeva a 146 m
  const nota = aTerra || (!svanita && c.diretta > .5 && z != null ? ((s.base <= z - 60 ? s.base : Math.max(h, z - 250)) - h < 90 ? p >= (alta ? .5 : .35) : p >= .5 && c.terra > .4) : p >= .5), secca = p == null ? alSuolo && R[0] < .88 : !nota, suolo = x => x && x[0] - h <= 60 && x[1] - h < 700, nebbiaMod = mod && !secca ? mod.find(suolo) : null;
  const chi = c.pBasse > .3 ? c.etaBasse > 14 ? 'memoria' : 'satellite' : 'modello', chiSuolo = c.terra >= .4 && c.nebbiaD > -.1 ? 'terra' : c.era >= .5 ? c.etaBasse > 14 ? 'memoria' : 'satellite' : 'modello';
  const senza = () => { basse = 0; tot = 100 * (1 - (1 - medie / 100) * (1 - (c.alteTot ?? 0) / 100)); };
  if (sat && c.alte >= 40 && c.zAlte > 0) velo = c.veloA > 0 ? [c.veloDa, c.veloA] : velatura(Z, P, T, n, c.zAlte);
  if (svanita || asciutto && !nota && !(c.diretta > .5)) senza();
  if (basse >= 50) {
    // il satellite a volte dice solo che sotto un velo c'è un'altra nube, non a che quota: è lo strato del modello, se ne ha uno, altrimenti dove l'aria è più umida, fino a 5000 m. Nebbia solo se è nota
    const cieca = z == null && mod && chi !== 'modello' && !nebbiaMod && !nota, bassi = cieca ? mod.filter(m => m[0] < 5000) : [];
    if (cieca && !bassi.length) { let m = -1; for (let i = 0; i < n && Z[i] < 5000; i++) if ((Z[i] - h > 100 || p == null) && (m < 0 || R[i] > R[m])) m = i; if (m >= 0) { const b = Math.max(h, scendi(Z, R, P, n, Z[m], h)); bassi.push([b, Math.max(b + 100, Z[m])]); } }
    if (bassi.length) for (const m of bassi) out.push([m[0], m[1], chi]);
    // la cima vista dal satellite sta sopra uno strato d'aria asciutta: le nubi basse sono due. Quella al suolo resta se la mette il modello o se è nota, altrimenti è solo aria umida
    else if (z != null && z - s.cima > 250 && asciutta(Z, R, n, s.cima, z) >= 150) { if (!mod || s.base - h > 60 || nebbiaMod || nota) out.push([s.base, s.cima, s.base - h > 60 ? 'modello' : chiSuolo]); out.push([scendi(Z, R, P, n, z, s.cima + 100), z, chi]); }
    else out.push(z == null ? [s.base, s.cima, chi] : [s.base <= z - 60 ? s.base : Math.max(h, z - 250), z, chi]);
    // sopra la nebbia lo strato basso del modello, se il satellite qui non vede la cima
    if (z == null && mod && !bassi.length) for (const m of mod) if (m[1] < MEDIE && m[0] > out[out.length - 1][1] + 150) out.push([m[0], m[1], 'modello']);
    // dove la nebbia non c'è la nube comincia più in alto: almeno 100 m, e non sotto la quota dove l'aria del suolo, salendo, condensa. Se così non resta niente la nube che il satellite vede sta appena sopra quella quota, e se non la vede non c'è nemmeno quella
    const b = h + Math.max(100, 1900 * (1 - Math.min(1, R[0]))); if (p != null && !nota && (h < 1000 ? out[0][0] < b : out[0][0] - h < 90 && out[0][1] - h < 700)) { if (out[0][1] >= b + 60) out[0][0] = b; else if (z != null || out[0][0] - h >= 90) out[0] = [b, Math.max(b + 60, out[0][1]), out[0][2]]; else { out.shift(); if (!out.length) senza(); } }
    // il satellite vede bene una nube con la cima troppo fredda per una nebbia, e nel modello non c'è un livello umido dove metterla: resta il freddo della cima. In quattordici notti d'autunno i soffitti stavano a 850 m dal suolo con 6-8 gradi di differenza, a 1370 sopra i 10 (881 bollettini, errore medio 385 m)
    if (asciutto && alta && !nota && h < 1000 && c.diretta > .5 && out.length) { const b = h + 550 + 55 * (T[0] - c.tBasse); out[0] = [b, b + 250, out[0][2]]; }
    if (nota && out.length) { if (out[0][0] - h > 250) out.unshift([h, Math.min(h + SOTTILE, out[0][0] - 40), chiSuolo]); else out[0][0] = h; }
  } else if (nota && h < 1000) foschia = [h, h + SOTTILE, chiSuolo];
  const cima = () => out.length ? out[out.length - 1][1] : h, M = mod ? mod.filter(s => s[1] >= MEDIE && s[0] < ALTE) : [];
  if (mod ? medie >= 50 : false) {
    if (c.pMedie > .3 && c.zMedie > 0) { const z = Math.max(c.zMedie, cima() + 300), m = M.reduce((a, s) => !a || Math.abs(s[1] - z) < Math.abs(a[1] - z) ? s : a, null); out.push([m && Math.abs(m[1] - z) < 900 ? Math.max(cima() + 100, z - fra(m[1] - m[0], 250, 2500)) : scendi(Z, R, P, n, z, cima() + 100), z, 'satellite']); }
    else for (const s of M) if (s[1] > cima() + 150 && (!velo || s[0] < velo[0])) out.push([Math.max(s[0], cima() + 100), s[1], 'modello']);
  }
  if (velo) { const giu = Math.max(MEDIE, cima() + 300); velo[0] = c.veloA > 0 ? Math.min(velo[1] - 300, Math.max(velo[0], giu)) : Math.min(velo[0], fondoVelo(Z, R, n, velo[0], giu)); velo.push('satellite'); out.push(velo); } else if (mod ? c.alteTot >= 50 : false) for (const s of mod) if (s[1] >= 5000 && s[1] > cima() + 150) out.push([Math.max(s[0], cima() + 100), s[1], 'modello']);
  if (!mod) vecchi(Z, R, P, n, h, c, tot, basse, sat, velo, out);
  // strati che si toccano sono una nube sola, spessa
  for (let i = 1; i < out.length; i++) if (out[i][0] - out[i - 1][1] < 120 && out[i - 1][0] - h > 60 || out[i][0] <= out[i - 1][1]) { out[i - 1] = [out[i - 1][0], Math.max(out[i - 1][1], out[i][1]), out[i - 1][2]]; out.splice(i--, 1); }
  return { tot, basse, strati: out, velo, spesso: velo ? c.spesse ?? 1 : null, foschia };
}
/** File senza copertura per livello: gli strati sopra quello basso si cercano dove l'aria è satura. */
function vecchi(Z, R, P, n, h, c, tot, basse, sat, velo, out) {
  const media = velo ? (1 - (1 - (c.nubiMod ?? 0) / 100) / Math.max(.02, 1 - (c.basseMod ?? 0) / 100)) * 100 : tot, v = velo ? out.pop() : null; if (!out.length && !velo && tot >= 50) { const s = strato(Z, R, P, n, h, tot, basse); if (s && !(sat && s.base >= ALTE && c.alte < 30)) out.push([s.base, s.cima]); }
  if (out.length || velo) { const su = out.length ? out[out.length - 1][1] + 100 : h, fine = velo ? velo[0] - 200 : 1e9; let da = null; if (!velo || media >= 50) for (let i = 0; i < n; i++) { if (Z[i] <= su || (!out.length && sat && basse < 50 && P[i] > 800)) continue; if (Z[i] < fine && !(sat && !velo && Z[i] >= ALTE) && R[i] >= soglia(P[i]) - (da == null ? 0 : .03)) da ??= Z[i]; else if (da != null) { if (Z[i] - da >= 100) out.push([da, Z[i]]); da = null; } } if (da != null) out.push([da, Z[n - 1]]); }
  if (v) out.push(v);
}
/** A che piano sta uno strato: 0 al suolo (nebbia), 1 basso, 2 medio, 3 alto. Conta la base. */
export const piano = (base, h) => base - h < 90 ? 0 : base < MEDIE ? 1 : base < ALTE ? 2 : 3;
/** Il valore di mezzo in un riquadro di lato 2r + 1: toglie le caselle isolate, che vengono da strati appena sopra o appena sotto la soglia. NaN dove più di metà del riquadro è vuoto. */
function mediana(d, nx, ny, r) { const o = new Float32Array(d.length).fill(NaN), v = new Float32Array((2 * r + 1) ** 2); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let n = 0, t = 0; for (let b = Math.max(0, j - r); b <= Math.min(ny - 1, j + r); b++) for (let a = Math.max(0, i - r); a <= Math.min(nx - 1, i + r); a++) { t++; const q = d[b * nx + a]; if (Number.isFinite(q)) v[n++] = q; } if (2 * n > t) o[j * nx + i] = v.subarray(0, n).sort()[n >> 1]; } return o; }
/** Sotto questa copertura una velatura si vede appena. */
export const APPENA = .2;
/** Le nubi per ogni colonna della griglia A. NaN dove il cielo è sereno o poco nuvoloso. base e cima: strato più basso, velature escluse; tetto: cima dello strato più alto; velo: quanto coprono le nubi alte viste dal satellite, uN e vN il vento che le porta;
    fosc, foscB, foscC: nebbia che il satellite non vede. Gli strati uno per uno stanno in b0-b3 e c0-c3: due posti per i bassi, uno per i medi, uno per gli alti, e w0-w3 dice quanto coprono (0-1). Le velature viste dal satellite stanno nel quarto finché sono sottili, a qualunque quota; quelle che si vedono appena non si disegnano in 3D.
    alSuolo, basso, medio, alto (0-1): quali piani sono coperti, per la mappa degli strati: sopra 0,55, e tanto di più quanto è spessa la nube; quanti: quanti strati ci sono uno sopra l'altro. */
export function cielo(A, S) {
  const g = A.G, { nx, ny, nz } = g, n = nx * ny, N = () => new Float32Array(n).fill(NaN), O = () => new Float32Array(n), nubi = O(), basse = O(), base = N(), cima = N(), tetto = N(), velo = O(), fosc = O(), foscB = N(), foscC = N(), uN = N(), vN = N(), quanti = O(), B = [N(), N(), N(), N()], C = [N(), N(), N(), N()], W = [O(), O(), O(), O()], piani = [O(), O(), O(), O()], Z = new Float64Array(nz + 40), R = new Float64Array(nz + 40), P = new Float64Array(nz + 40), T = new Float64Array(nz + 40); let c;
  for (let k = 0; k < n; k++) { const i = k % nx, j = (k - i) / nx, h = g.hs[k]; c = colonna(S, g.lat0 + j * g.dlat, g.lon0 + i * g.dlon, c); nubi[k] = c.nubi ?? NaN; basse[k] = c.nubiBasse ?? NaN; if (!conNubi(c)) continue; let m = 0, l = 0; const e = k * nz, metti = (z, T1, q1) => { const p = aQuota(c, z, 'p'), t = aQuota(c, z, 'T'), r = umida(t, aQuota(c, z, 'q'), p), w = Math.exp(-(((z - h) / SOTTO) ** 2)); Z[m] = z; P[m] = p; T[m] = t + w * (T1 - t); R[m++] = w > .02 ? r + w * (umida(T1, q1, p) - r) : r; };
    // si parte da 10 m dal suolo, dove misurano le stazioni, come nella scheda e nella sezione: il primo livello della griglia sopra il suolo può essere 90 m più su, e dalla nebbia bassa resterebbe fuori
    while (l < nz - 2 && g.zc[l + 1] <= h + 10) l++; const f = fra((h + 10 - g.zc[l]) / (g.zc[l + 1] - g.zc[l]), 0, 1); metti(h + 10, A.T[e + l] + f * (A.T[e + l + 1] - A.T[e + l]), A.q[e + l] + f * (A.q[e + l + 1] - A.q[e + l])); for (l++; l < nz && g.zc[l] < 4300; l++) if (g.zc[l] >= h + 45) metti(g.zc[l], A.T[e + l], A.q[e + l]);
    for (let l = 0; l < c.z.length; l++) if (c.z[l] > 4300) { Z[m] = c.z[l]; P[m] = c.p[l]; T[m] = c.T[l]; R[m++] = umida(c.T[l], c.q[l], c.p[l]); }
    const v = nuvole(Z, R, P, T, m, h, c), s = v.strati[0], a = v.strati[v.strati.length - 1]; nubi[k] = v.tot; basse[k] = v.basse; quanti[k] = v.strati.length + (v.foschia ? 1 : 0) - (v.velo && v.spesso < .3 ? 1 : 0); if (v.velo) { velo[k] = c.alte; uN[k] = aQuota(c, c.zAlte, 'u'); vN[k] = aQuota(c, c.zAlte, 'v'); } if (v.foschia) { fosc[k] = 1; [foscB[k], foscC[k]] = v.foschia; piani[0][k] = 1; } if (a && !(a === v.velo && v.spesso < APPENA)) tetto[k] = a[1]; else if (a && v.strati.length > 1) tetto[k] = v.strati[v.strati.length - 2][1];
    let bassi = 0; for (const q of v.strati) { const p = piano(q[0], h), velo_ = q === v.velo, dove = p < 2 ? Math.min(1, bassi++) : velo_ && v.spesso < .75 ? 3 : p, quanto = (p < 2 ? v.basse : p === 2 ? c.medie ?? v.tot : c.alteTot ?? v.tot) / 100; piani[p][k] = Math.max(piani[p][k], velo_ ? .55 + .45 * v.spesso : 1); if (velo_ && v.spesso < APPENA) continue; if (Number.isFinite(B[dove][k])) { C[dove][k] = q[1]; continue; } B[dove][k] = q[0]; C[dove][k] = q[1]; W[dove][k] = velo_ ? .45 + .55 * v.spesso : Math.max(.5, quanto); }
    // dove le nubi alte vengono da oltre il bordo dell'immagine si passa piano dall'altezza del satellite a quella del modello
    if (c.orlo < .98 && c.pAlte != null) { const cima_ = x => x.length ? x[x.length - 1][1] : NaN, sa = cima_(nuvole(Z, R, P, T, m, h, { ...c, pAlte: 1 }).strati), mo = cima_(nuvole(Z, R, P, T, m, h, soloModello(c)).strati); tetto[k] = Number.isFinite(sa) && Number.isFinite(mo) ? c.orlo * sa + (1 - c.orlo) * mo : c.orlo >= .5 ? sa : mo; } if (s && s !== v.velo) { base[k] = s[0]; cima[k] = s[1]; } }
  return { nubi, basse, base, cima, tetto: mediana(tetto, nx, ny, 2), velo, uN, vN, fosc, foscB, foscC, quanti, b0: B[0], b1: B[1], b2: B[2], b3: B[3], c0: C[0], c1: C[1], c2: C[2], c3: C[3], w0: W[0], w1: W[1], w2: W[2], w3: W[3], alSuolo: piani[0], basso: piani[1], medio: piani[2], alto: piani[3] };
}
/** Sopra una colonna c'è abbastanza nube da cercarne gli strati? */
const conNubi = c => c.nubi >= 50 || c.basseMod >= 50 || c.alte >= 40 || c.nebbiaL > 0 || c.nebbiaD > .05 || c.medie >= 50;
/** La stessa colonna come se il satellite non ci fosse. */
const soloModello = c => ({ z: c.z, clc: c.clc, nubi: c.nubiMod, nubiBasse: c.basseMod, medie: c.medieMod, alteTot: c.alteMod });
/** Tutti gli strati di nube, dal basso in alto: [[base, cima], ...]. */
export const strati = (Z, R, P, n, h, tot, basse, T = Z) => nuvole(Z, R, P, T, n, h, { nubi: tot, nubiBasse: basse }).strati;
/** Lo stesso sopra un punto, dalla colonna già ricostruita L (dal suolo in su) e da quella del modello c. */
export function inUnPunto(L, h, c) {
  const Z = [], R = [], P = [], T = []; for (const l of L) { const w = Math.exp(-(((l.z - h) / SOTTO) ** 2)), r = umida(l.Tm, l.qm, l.p); Z.push(l.z); P.push(l.p); T.push(l.Tm + w * (l.T - l.Tm)); R.push(r + w * (umida(l.T, l.q, l.p) - r)); }
  const v = nuvole(Z, R, P, T, Z.length, h, c), s = v.strati[0]; return { nubi: c.nubi == null ? null : v.tot, basse: c.nubiBasse == null ? null : v.basse, base: s?.[0] ?? null, cima: s?.[1] ?? null, strati: v.strati, velo: v.velo, spesso: v.spesso, zVelo: v.velo ? c.zAlte : null, foschia: v.foschia, vista: c.pAlte != null ? { alte: c.alte, p: c.pAlte, libero: c.libero, t: Number.isFinite(c.tBasse) ? c.tBasse : null } : null };
}
/** Dove c'è nube in una sezione S: 1 nelle caselle dentro uno strato. col(lat, lon): colonna del modello. */
export function nelTaglio(S, col) {
  const { nx, nk, zmin, dz } = S, N = new Uint8Array(nx * nk);
  for (let i = 0; i < nx; i++) {
    const c = col(S.lat[i], S.lon[i]), h = S.h[i]; if (!conNubi(c)) continue; const Z = [], R = [], P = [], T = [], metti = z => { const p = aQuota(c, z, 'p'), w = Math.exp(-(((z - h) / SOTTO) ** 2)); let t = aQuota(c, z, 'T'), r = umida(t, aQuota(c, z, 'q'), p); if (w > .02) { const q = i * nk + Math.max(0, Math.min(nk - 1, Math.round((z - zmin) / dz))); if (Number.isFinite(S.T[q])) { r += w * (umida(S.T[q], S.q[q], p) - r); t += w * (S.T[q] - t); } } Z.push(z); R.push(r); P.push(p); T.push(t); };
    for (let z = h + 10; z < 4300; z += z - h < 600 ? 40 : 100) metti(z); for (const z of c.z) if (z > 4300) metti(z);
    const v = nuvole(Z, R, P, T, Z.length, h, c); for (const [a, b] of (v.foschia ? [v.foschia, ...v.strati] : v.strati).filter(x => x !== v.velo || v.spesso >= APPENA)) for (let k = Math.max(0, Math.ceil((a - zmin) / dz)); k < nk && zmin + k * dz <= b; k++) N[i * nk + k] = 1;
  }
  return N;
}
