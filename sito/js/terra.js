// Nebbia e nubi basse viste da terra. Il satellite guarda dall'alto: quando passano nubi più alte sotto non vede, e di notte la nebbia sottile è fredda come il suolo. Il modello da solo la mette anche dove non c'è.
// Da terra la misurano i visibilimetri dell'ARPAV e gli aeroporti; gli igrometri dicono dove non può esserci; di giorno i radiometri dicono dove il sole passa.
import { sole, rugiadaUR } from './fisica.js';
import { inPunto } from './sfondo.js';
const MIN = 6e4, fra = (x, a, b) => Math.max(a, Math.min(b, x)), prob = l => 1 / (1 + Math.exp(-l));
/** Radiazione al suolo con il cielo sereno (W/m²) e il sole alto h gradi: formula di Haurwitz. */
export const serena = h => { const s = Math.sin(h * Math.PI / 180); return s > .03 ? 1098 * s * Math.exp(-.059 / s) : 0; };
/** Quanta nebbia è una visibilità, in metri: 1 sotto i 1000, 0 sopra i 3000. */
export const quanta = vis => fra(Math.log(3000 / Math.max(vis, 1)) / Math.log(3), 0, 1);
/** Quanto è probabile la nebbia in un punto, come logaritmo del rapporto. era: la nebbia vista dal satellite, che si dimentica con le ore; visto: il suolo visto di giorno; mod: le nubi del modello nei primi 160 m, tutti da 0 a 1; scarto: gradi tra la temperatura e la rugiada.
    I pesi stanno in mezzo tra quelli di sei giorni di nebbia con il satellite (22-29 dicembre 2026) e quelli di due inverni di aeroporti con ICON-D2, dove la nebbia del modello con l'aria satura era vera 4 volte su 10. */
export const PESI = { base: -2.2, era: 2, visto: -1.35, mod: 2.35, scarto: -1.8 };
export const attesa = (era, visto, mod) => PESI.base + PESI.era * era + PESI.visto * visto + PESI.mod * mod;
/** Di notte il satellite ha la vista libera e una nube bassa di poco prima non la vede più: c'è ancora? Logaritmo del rapporto tra sì e no, con l'aria al suolo satura; ogni grado che manca alla saturazione, fino a due, lo abbassa di SECCA. minuti: da quando non si vede; km: dalla nube bassa più vicina che si vede; suolo: lì adesso si vede proprio il suolo.
    Ricavato da 343 casi agli aeroporti e ai visibilimetri, in quattordici notti d'autunno (5 novembre - 16 dicembre 2026) e sei di Natale: dopo 20 minuti c'era ancora 9 volte su 10, dopo due ore una su 10; a meno di 3 km da una nebbia che si vede 8 su 10, oltre 12 km una su 20. Così ha ragione 85-86 volte su 100. */
export const SECCA = 1.87, resiste = (minuti, km, suolo) => 2.04 - .87 * Math.log2(fra(minuti, 10, 240) / 30) - .93 * Math.log2(fra(km, 2, 30) / 5) - (suolo ? .73 : 0);
/** Fin dove vale una misura: chilometri, e metri di dislivello. RUMORE è la parte che cambia da un posto all'altro: per la nebbia non è un errore dello strumento, è nebbia che c'è lì e non più in là, e vale entro pochi chilometri (qui). */
const KM = { nebbia: 20, cielo: 30, sole: 12, umidita: 8, qui: 3 }, DZ = 80, RUMORE = .3;
/** Quanto dura una correzione: dello scarto tra quello che si misura e quello che ci si aspettava dopo un'ora resta il 63 %, dopo due il 46, dopo tre il 33 (12 visibilimetri, 28 e 29 dicembre 2026). */
const DURA = 150 * MIN;
const UFFICIALI = new Set(['ARPAV', 'Meteotrentino', 'Meteo Alto Adige']);
/** Un igrometro amatoriale vicino alla saturazione può segnare anche dieci punti in meno: in due giorni di nebbia uno su quattro non ha mai superato il 94 %. Che l'aria è satura non lo può dire, che è asciutta sì: con almeno questi gradi tra temperatura e rugiada (meno dell'86 % circa) la nebbia misurata entro 6 km c'era una volta su 61. La sera del 29 dicembre 2026 a Garda ne mancavano 2,3, e sulla sponda del lago la nebbia non c'era. */
const ASCIUTTA = 2;
/** Che cosa sa ogni stazione e ogni aeroporto all'ora t. nebbia e basse, da 0 a 1: quanta ce n'è lì (le basse comprendono la nebbia); pn e pb quanto contano, kn e kb fin dove; scarto: quanti gradi mancano alla saturazione, ps quanto conta. esclusi: i sensori che non si usano. */
export function prove(st, scali, t, esclusi = {}) {
  const out = [], eta = x => x == null ? 0 : Math.exp(-Math.abs(t - x) / DURA);
  for (const a of scali || []) {
    if (a.vis == null || Math.abs(t - a.t) > 80 * MIN) continue; const w = eta(a.t), nebbia = a.nebbia || a.verticale != null ? 1 : Math.max(quanta(a.vis), a.banchi ? .6 : 0), coperto = (a.nubi || []).some(x => /BKN|OVC/.test(x[0]) && x[1] < 2500);
    out.push({ lat: a.lat, lon: a.lon, z: a.z, nebbia, pn: w, kn: KM.nebbia, basse: nebbia >= .5 || coperto ? 1 : a.sereno || a.nubi ? 0 : null, pb: w, kb: KM.cielo });
  }
  for (const s of st || []) {
    const o = { lat: s.lat, lon: s.lon, z: s.z }, tU = s.tU ?? s.t, T = s.tU ? s.TU ?? s.T : s.T, manca = s.UR >= 4 && s.UR <= 101 && T != null && !esclusi[s.id]?.UR && Math.abs(t - tU) < 80 * MIN ? T - rugiadaUR(T, Math.min(100, s.UR)) : null;
    if (!UFFICIALI.has(s.rete)) { if (manca >= ASCIUTTA && s.UR >= 20) out.push({ ...o, scarto: Math.min(3, manca), ps: eta(tU) }); continue; }
    if (s.vis != null && Math.abs(t - s.tV) < 80 * MIN) { Object.assign(o, { nebbia: quanta(s.vis), pn: eta(s.tV), kn: KM.nebbia }); if (o.nebbia >= .5) Object.assign(o, { basse: 1, pb: o.pn, kb: KM.cielo }); }
    if (manca != null) Object.assign(o, { scarto: manca, ps: eta(tU) });
    // con il sole alto almeno 8 gradi, dove arriva quasi tutta la radiazione del cielo sereno sopra non ci sono né nebbia né nubi basse. Quando ne arriva poca non dice niente: possono essere nubi più alte, o l'ombra di un monte
    if (s.rad != null && Math.abs(t - s.tS) < 40 * MIN) { const h = sole(s.tS - 5 * MIN, s.lat, s.lon), passa = h > 8 ? fra((s.rad / serena(h) - .55) / .2, 0, 1) * eta(s.tS) : 0; if (passa > .05 && !(o.nebbia >= .5)) { if (o.nebbia == null) Object.assign(o, { nebbia: 0, pn: passa, kn: KM.sole }); Object.assign(o, { basse: 0, pb: passa, kb: KM.sole }); } }
    if (o.nebbia != null || o.basse != null || o.scarto != null) out.push(o);
  }
  return out;
}
/** Quanto vale in un posto quello che si misura in un altro: di meno con la distanza (km) e con il dislivello. */
const vicini = (km, dz, L) => Math.exp(-km / L - (dz / DZ) ** 2);
/** Quanto si somigliano gli scarti in due posti. Più di metà è locale, il resto è il tipo di giornata, che vale per tutta la pianura: con le stesse premesse, in due inverni di aeroporti, la nebbia c'era 17 volte su 100 se non ce n'era in nessun altro e 75 se ce n'era in più di metà. */
const simili = (km, dz, L) => (.6 * Math.exp(-km / L) + .4 * Math.exp(-km / 100)) * Math.exp(-((dz / DZ) ** 2));
/** Porta sulla maglia dello sfondo gli scarti d misurati in pochi punti (interpolazione ottimale): vicino a una misura la correzione è quasi tutta, e per la nebbia proprio dove si misura è tutta; lontano svanisce, e tante misure vicine tra loro contano come una. O: [{ lat, lon, z, d, p }], con p quanto conta ognuna, da 0 a 1; L: chilometri. */
function distendi(S, O, L) {
  const somiglia = (km, dz) => simili(km, dz, L) + (L === KM.nebbia ? RUMORE * Math.exp(-km / KM.qui - (dz / DZ) ** 2) : 0);
  const g = S.g, n = O.length, out = new Float32Array(g.nx * g.ny); if (!n) return out; const ky = 111.2, kx = ky * Math.cos((g.lat0 + g.dlat * g.ny / 2) * Math.PI / 180), X = O.map(o => o.lon * kx), Y = O.map(o => o.lat * ky), A = Array.from({ length: n }, (_, i) => Float64Array.from({ length: n }, (_, j) => i === j ? 1 + RUMORE / O[i].p : somiglia(Math.hypot(X[i] - X[j], Y[i] - Y[j]), O[i].z - O[j].z))), c = O.map(o => o.d);
  // Cholesky: A = B Bᵀ, poi due sostituzioni
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let v = A[i][j]; for (let k = 0; k < j; k++) v -= A[i][k] * A[j][k]; A[i][j] = i === j ? Math.sqrt(Math.max(1e-9, v)) : v / A[j][j]; }
  for (let i = 0; i < n; i++) { let v = c[i]; for (let k = 0; k < i; k++) v -= A[i][k] * c[k]; c[i] = v / A[i][i]; } for (let i = n - 1; i >= 0; i--) { let v = c[i]; for (let k = i + 1; k < n; k++) v -= A[k][i] * c[k]; c[i] = v / A[i][i]; }
  for (let o = 0; o < out.length; o++) { const x = (g.lon0 + o % g.nx * g.dlon) * kx, y = (g.lat0 + (o / g.nx | 0) * g.dlat) * ky, h = S.hs[o]; let v = 0; for (let i = 0; i < n; i++) { const dz = h - O[i].z; if (dz > 260 || dz < -260) continue; v += c[i] * somiglia(Math.hypot(x - X[i], y - Y[i]), dz); } out[o] = v; } return out;
}
/** Porta nello sfondo S, dopo applica, quello che si misura da terra (P, da prove). Dove una misura non è d'accordo con quello che ci si aspettava, si corregge anche attorno, sempre meno più lontano e a quote diverse; dove è d'accordo non cambia niente.
    Aggiunge: scartoN e scartoP, la somma pesata degli scarti misurati lì vicino e il suo peso; nebbiaD e basseD, di quanto cambiano la probabilità della nebbia e le nubi basse (0-1); terra (0-1), quanto è vicina una misura di nebbia. Cambia nubiBasse e nubi, ma non dove il satellite le vede bene (diretta). */
export function conTerra(S, P) {
  if (!S.nebbiaL || !P?.length) return S; const g = S.g, n = g.nx * g.ny, scartoN = new Float32Array(n), scartoP = new Float32Array(n), terra = new Float32Array(n), kx = 111.2 * Math.cos((g.lat0 + g.dlat * g.ny / 2) * Math.PI / 180);
  // una stazione in fondo a una valle stretta sta più in basso del terreno liscio del modello: vale la quota che il modello dà a quel posto
  P = P.map(o => ({ ...o, z: Math.max(o.z, inPunto(S, S.hs, o.lat, o.lon)) }));
  const spargi = (o, L, f) => { const i0 = (o.lon - g.lon0) / g.dlon, j0 = (o.lat - g.lat0) / g.dlat, a = Math.ceil(3.5 * L / (g.dlon * kx)), b = Math.ceil(3.5 * L / (g.dlat * 111.2)); for (let j = Math.max(0, Math.ceil(j0 - b)); j <= Math.min(g.ny - 1, j0 + b); j++) for (let i = Math.max(0, Math.ceil(i0 - a)); i <= Math.min(g.nx - 1, i0 + a); i++) { const k = j * g.nx + i, w = vicini(Math.hypot((i - i0) * g.dlon * kx, (j - j0) * g.dlat * 111.2), S.hs[k] - o.z, L); if (w > .003) f(k, w); } };
  for (const o of P) { if (o.scarto != null) spargi(o, KM.umidita, (k, w) => { scartoN[k] += w * o.ps * o.scarto; scartoP[k] += w * o.ps; }); if (o.kn === KM.nebbia) spargi(o, KM.nebbia, (k, w) => { terra[k] = Math.max(terra[k], w * o.pn); }); }
  const N = [], B = []; for (const o of P) {
    if (o.nebbia != null) { const p = inPunto(S, scartoP, o.lat, o.lon), s = o.scarto ?? (p > .02 ? inPunto(S, scartoN, o.lat, o.lon) / p : .5); N.push({ ...o, p: o.pn, d: o.nebbia - prob(inPunto(S, S.nebbiaL, o.lat, o.lon) + PESI.scarto * Math.min(3, s)) }); }
    // la radiazione serve dove il satellite non vede bene: dove vede, sa già se ci sono nubi basse
    if (o.basse != null) { const p = o.pb * (o.kb === KM.sole ? 1 - inPunto(S, S.diretta, o.lat, o.lon) : 1); if (p > .05) B.push({ ...o, p, d: o.basse - inPunto(S, S.nubiBasse, o.lat, o.lon) / 100 }); }
  }
  return correggi(Object.assign(S, { scartoN, scartoP }), distendi(S, N, KM.nebbia), terra, distendi(S, B, KM.cielo));
}
function correggi(S, nebbiaD, terra, basseD) {
  const basse = Float32Array.from(S.nubiBasse), nubi = Float32Array.from(S.nubi); for (let k = 0; k < basse.length; k++) { const d = basseD[k] * (1 - .8 * S.diretta[k]); if (Math.abs(d) < .005) continue; basse[k] = fra(basse[k] + 100 * d, 0, 100); nubi[k] = 100 * (1 - (1 - basse[k] / 100) * (1 - S.medie[k] / 100) * (1 - S.alteTot[k] / 100)); }
  return Object.assign(S, { nebbiaD, terra, basseD, nubiBasse: basse, nubi });
}
/** Nelle ore dopo non c'è ancora niente di misurato: le correzioni di adesso (S0) restano, sempre più deboli. h: quante ore dopo. */
export function piuAvanti(S, S0, h) { if (!S.nebbiaL || !S0?.basseD) return S; const f = Math.exp(-h * 36e5 / DURA), m = x => x.map(v => v * f); return correggi(S, m(S0.nebbiaD), m(S0.terra), m(S0.basseD)); }
/** Quanto è probabile che in un punto ci sia nebbia, da 0 a 1. c: colonna dello sfondo; ur: umidità dell'aria al suolo (0-1), dalle stazioni. Le umidità della mappa si fermano al 97 %: lì mancano in media .2 °C. null se il satellite non c'è. */
export function nebbiaIn(c, ur) {
  if (c.nebbiaL == null) return null; const qui = .2 + Math.max(0, .97 - ur) * 15.5, p = c.scartoP || 0, s = (p ? c.scartoN + .25 * qui : qui) / (p ? p + .25 : 1);
  return fra(prob(c.nebbiaL + PESI.scarto * fra(s, 0, 3)) + (c.nebbiaD || 0), 0, 1);
}
