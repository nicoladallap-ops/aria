// Le reti ufficiali lette alla fonte. ARPAV e Meteo Alto Adige lasciano leggere i loro servizi anche a un'altra pagina, e lì le letture arrivano prima che in Meteo4.
// Umidità, vento, visibilità e radiazione di tutte le stazioni insieme ARPAV li dà solo all'ora piena; ogni 10 minuti li dà una stazione alla volta: li raccoglie per tutti il ponte.
// A parità di ora i valori sono gli stessi: il 28 dicembre 2026 la temperatura era uguale in 212 stazioni su 212 dell'ARPAV e in 90 su 90 dell'Alto Adige.
// Meteotrentino invece il file con tutte le stazioni lo dà solo al suo sito: alla pagina lo passa il ponte (ponte/ponte.js), e una copia la fa GitHub (preparazione/giro.mjs).
import { accentato, compatta, rinnova } from './stazioni.js';
export const RACCOLTA = 'https://ponte-stazioni.nicola-dallap.workers.dev/arpav';
/** Le reti danno letture nuove sempre agli stessi minuti di ogni decina: al 2 l'Alto Adige e Meteotrentino, al 5 umidità e vento dell'ARPAV, al 6 e mezzo le sue temperature. La pagina legge quando si apre e poi subito dopo ogni volta: qui il primo di questi momenti dopo t. */
const PRONTE = [140, 400]; export const prossimaLettura = t => { const s = t / 1e3 % 600; return t + ((PRONTE.find(p => p > s) ?? 600 + PRONTE[0]) - s) * 1e3; };
const ARPAV = 'https://api.arpa.veneto.it/REST/v1/', BOLZANO = 'https://geoservices.buergernetz.bz.it/services/meteo/v1/', oraria = c => `${ARPAV}meteo_meteogrammi?rete=MGRAMMI&coordcd=${c}&orario=0`;
const num = v => { const x = parseFloat(v); return Number.isFinite(x) ? x : null; }, kmh = v => v == null ? null : +(v * 3.6).toFixed(1), ms = s => { const t = Date.parse(s); return Number.isFinite(t) ? t : null; };
/** ARPAV scrive sempre l'ora solare, senza dirlo: 2026-12-28T23:30:00. */
const solare = s => ms(`${String(s || '').slice(0, 19)}+01:00`);
/** L'Alto Adige scrive l'ora legale con la sua sigla: 2026-12-28T23:20:00CET, d'estate CEST. */
const legale = s => ms(String(s || '').replace(/CEST$/, '+02:00').replace(/CET$/, '+01:00'));
const dentro = (z, lat, lon) => lat >= z.lat[0] && lat <= z.lat[1] && lon >= z.lon[0] && lon <= z.lon[1];
const vuota = (id, nome, rete, lat, lon, z) => ({ id, nome: accentato(nome), uff: true, rete, lat, lon, z, T: null, UR: null, PR: null, W: null, G: null, gr: null, P: null, R: null, HS: null, t: null });
/** Da ARPAV. ultime: temperatura, pioggia del giorno e neve più recenti di tutte le stazioni, ogni 10 minuti. T, UR, V, vis: temperatura, umidità, vento e visibilità (km) dell'ultima ora piena; i primi tre danno anche il posto di ogni stazione. */
export function daArpav(ultime, { T, UR, V, vis }, zona) {
  const S = new Map(), leggi = (j, metti) => {
    for (const x of j?.data || []) { const lat = num(x.latitudine), lon = num(x.longitudine), z = num(x.quota), t = solare(x.dataora); if (lat == null || lon == null || z == null || t == null || !dentro(zona, lat, lon)) continue; const k = x.codice_stazione; if (!S.has(k)) S.set(k, { ...vuota('A' + k, x.nome_stazione, 'ARPAV', lat, lon, z), seq: x.codseqst }); metti(S.get(k), x.valore, t); } };
  leggi(T, (s, v, t) => { v = num(v); if (v != null) { s.T = v; s.t = t; } });
  leggi(UR, (s, v, t) => { v = num(v); if (v != null) { s.UR = v; s.tU = t; s.TU = s.t === t ? s.T : null; } });
  leggi(V, (s, v, t) => { try { v = typeof v === 'string' ? JSON.parse(v) : v; } catch (e) { v = null; } const w = kmh(num(v?.VELOCITA)); if (w != null) { s.W = w; s.gr = w ? num(v.DIREZIONE) : null; s.tW = t; } });
  leggi(vis, (s, v, t) => { v = num(v); if (v != null) { s.vis = Math.round(v * 1000); s.tV = t; } });
  for (const x of ultime?.data || []) { const s = S.get(x.codice_stazione), t = solare(x.dataora_aggiornamento), v = num(x.ultima_temp_aria); if (!s || t == null || v == null || t < (s.t ?? 0)) continue; s.T = v; s.t = t; s.R = num(x.precipitazione); s.HS = num(x.altezza_neve); }
  return [...S.values()].map(compatta).filter(s => s.t);
}
/** Dall'Alto Adige. sensori: l'ultimo valore di ogni sensore, ciascuno con la sua ora (LT aria, LF umidità, GS radiazione, WG vento, WG.BOE raffica, WR direzione, LD.RED pressione al mare, N pioggia in 5 minuti, HS neve). */
export function daBolzano(sensori, stazioni, zona) {
  const P = new Map((stazioni?.features || []).map(f => [f.properties.SCODE, f.properties])), S = new Map(), out = [];
  for (const x of sensori || []) { const v = num(x.VALUE), t = legale(x.DATE); if (v == null || t == null || !P.has(x.SCODE)) continue; if (!S.has(x.SCODE)) S.set(x.SCODE, {}); S.get(x.SCODE)[x.TYPE] = [v, t]; }
  for (const [k, o] of S) {
    const p = P.get(k), lat = num(p.LAT), lon = num(p.LONG), z = num(p.ALT); if ((!o.LT && !o.WG) || lat == null || lon == null || z == null || !dentro(zona, lat, lon)) continue;
    const s = vuota('B' + k, p.NAME_I || p.NAME_D, 'Meteo Alto Adige', lat, lon, z), con = (c, t) => o[c]?.[1] === t ? o[c][0] : null; if (o.LT) [s.T, s.t] = o.LT; if (o.LF) { [s.UR, s.tU] = o.LF; s.TU = s.tU === s.t ? s.T : null; } if (o.GS) { s.rad = Math.round(Math.max(0, o.GS[0])); s.tS = o.GS[1]; }
    if (o.WG) { s.W = kmh(o.WG[0]); s.tW = o.WG[1]; s.G = kmh(con('WG.BOE', s.tW)); s.gr = s.W ? con('WR', s.tW) : null; } if (s.t) { s.PR = con('LD.RED', s.t); s.HS = con('HS', s.t); const n = con('N', s.t); s.P = n == null ? null : +(n * 12).toFixed(1); } out.push(compatta(s));
  }
  return out;
}
let posti = null;          // l'elenco delle stazioni dell'Alto Adige cambia pochissimo: si legge una volta sola
/** Le due reti insieme: una lista di letture per ciascuna, vuota se non risponde, e se la raccolta sta ancora leggendo le tabelle dell'ARPAV. prendi(indirizzo) dà il JSON. */
export async function leggiReti(prendi, zona) {
  let lavora = false; const prova = async (nome, f) => { try { return await f(); } catch (e) { console.warn(nome, 'non risponde:', e.message || e); return []; } };
  const reti = await Promise.all([
    prova('ARPAV', async () => {
      const [T, UR, V, vis, ultime, r] = await Promise.all([18, 19, 12, 20059].map(oraria).concat(`${ARPAV}meteo_ultime24ore`, RACCOLTA).map((u, i) => i ? prendi(u).catch(() => null) : prendi(u))), l = daArpav(ultime, { T, UR, V, vis }, zona), S = new Map(l.map(s => [s.id, s]));
      for (const x of daRaccolta(r)) if (S.has(x.id)) rinnova(S.get(x.id), x); lavora = !!r?.lavora; return l;
    }),
    prova('Alto Adige', async () => { const [s, p] = await Promise.all([prendi(`${BOLZANO}sensors`), posti ?? prendi(`${BOLZANO}stations`)]); posti = p; return daBolzano(s, p, zona); })
  ]); return [...reti, lavora];
}
/** ARPAV, una stazione sola: tutte le misure degli ultimi due giorni, ogni 10 minuti (la pioggia ogni 5). */
export function unaArpav(j, id) {
  const CHE = [['T', /^Temperatura aria/], ['UR', /^Umidit/], ['W', /^Velocit. vento/], ['gr', /^Direzione vento/], ['mm', /^Precipitazione/], ['vis', /^Visibilit/], ['rad', /^Radiazione solare globale/]], U = {}; for (const x of j?.data || []) { const k = CHE.find(c => c[1].test(x.nome_sensore))?.[0], t = solare(x.dataora), v = num(x.valore); if (k && t != null && v != null) (U[k] ??= new Map()).set(t, v); }
  const fine = k => U[k] ? Math.max(...U[k].keys()) : null, s = vuota(id, '', 'ARPAV'), t = fine('T'), tU = fine('UR'), tW = fine('W'), tR = fine('mm'), tV = fine('vis'), tS = fine('rad'); if (tV) { s.vis = U.vis.get(tV); s.tV = tV; } if (tS) { s.rad = Math.round(U.rad.get(tS) * 277.8); s.tS = tS; }          // la visibilità è in metri, la radiazione da MJ/m² all'ora a W/m²
  if (t) { s.T = U.T.get(t); s.t = t; } if (tU) { s.UR = U.UR.get(tU); s.tU = tU; s.TU = U.T?.get(tU) ?? null; } if (tW) { s.W = kmh(U.W.get(tW)); s.tW = tW; s.gr = s.W ? U.gr?.get(tW) ?? null : null; }
  if (tR) { const zero = Math.floor((tR + 36e5 - 1) / 864e5) * 864e5 - 36e5, l = [...U.mm]; s.R = +l.filter(e => e[0] > zero).reduce((a, e) => a + e[1], 0).toFixed(1); s.tR = tR; s.P = +(l.filter(e => e[0] > tR - 15 * 6e4).reduce((a, e) => a + e[1], 0) * 4).toFixed(1); } return compatta(s);
}
/** ARPAV, tutte le stazioni ogni 10 minuti: le stesse tabelle, lette una per una dalla raccolta (ponte/ponte.js) che ne passa le ultime righe. La pioggia del giorno lì non c'è intera: resta quella dell'elenco. */
export const daRaccolta = j => Object.entries(j?.st || {}).map(([cod, righe]) => { const s = unaArpav({ data: righe.map(([nome_sensore, dataora, valore]) => ({ nome_sensore, dataora, valore })) }, 'A' + cod); s.R = null; delete s.tR; return s; });
/** Meteotrentino, una stazione sola: tutte le misure dell'ultima ora, dalla più recente. Le caselle vuote sono istanti in cui quel sensore non misura. */
export function unaTrento(j, id) {
  const l = (j?.features || []).map(f => f.properties).map(p => ({ t: ms(String(p.datetime || '').replace(/([+-]\d\d)$/, '$1:00')), T: num(p['ta(°C)']), UR: num(p['umid(%)']), W: num(p['vvmed(m/s)']), G: num(p['vvmax(m/s)']), gr: num(p['dvmed(gN)']), mm: num(p['prec(mm)']), HS: num(p['hs(cm)']) })).filter(p => p.t).sort((a, b) => b.t - a.t);
  const primo = k => l.find(p => p[k] != null), s = vuota(id, '', 'Meteotrentino'), T = primo('T'), U = primo('UR'), W = primo('W'), pr = l.filter(p => p.mm != null).slice(0, 3); if (T) { s.T = T.T; s.t = T.t; } if (U) { s.UR = U.UR; s.tU = U.t; s.TU = U.T; } if (W) { s.W = kmh(W.W); s.G = kmh(W.G); s.gr = s.W ? W.gr : null; s.tW = W.t; }
  if (pr.length === 3) s.P = +(pr.reduce((a, p) => a + p.mm, 0) * 4).toFixed(1); s.HS = primo('HS')?.HS ?? null; return compatta(s);
}
/** L'ultima lettura di una stazione sola, chiesta alla sua rete quando se ne apre la scheda. Per Meteotrentino, che rifà il file ogni quarto d'ora con le letture di ogni mezz'ora, sono quelle di ogni quarto d'ora, e il vento ogni 10 minuti. Per ARPAV serve quando la raccolta non risponde. L'Alto Adige dà già tutto insieme. */
export async function ultimaDi({ cod, seq }, prendi) {
  if (/^A\d/.test(cod) && seq) return unaArpav(await prendi(`${ARPAV}meteo_meteogrammi_tabella?codseqst=${seq}`), cod);
  return /^T\d/.test(cod) ? unaTrento(await prendi(`https://dati.meteotrentino.it/service.asmx/datiRealtimeUnaStazione?stazione=${cod}&h=1`), cod) : null;
}
