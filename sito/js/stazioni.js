// Lettura delle stazioni in diretta (formato Meteo4) e prima pulizia.
import { vapore, umidita, mediana } from './fisica.js';
import { togli } from './qualita.js';
const DIR = { N: 0, NNE: 22.5, NE: 45, ENE: 67.5, E: 90, ESE: 112.5, SE: 135, SSE: 157.5, S: 180, SSW: 202.5, SW: 225, WSW: 247.5, W: 270, WNW: 292.5, NW: 315, NNW: 337.5 };
const num = v => { if (v == null || v === '') return null; const x = parseFloat(String(v).replace(',', '.')); return Number.isFinite(x) ? x : null; };
export const gradi = d => { if (d == null) return null; const s = String(d).trim().toUpperCase().replace(/O/g, 'W'); return s in DIR ? DIR[s] : null; };
const SEGNI = { agrave: 'à', egrave: 'è', eacute: 'é', igrave: 'ì', ograve: 'ò', ugrave: 'ù', amp: '&', quot: '"', '#39': "'" };
export const nomePulito = n => String(n || '').replace(/&([a-z#0-9]+)[;,]?/gi, (x, k) => SEGNI[k] || '').replace(/\s*ARPAV$/i, '').replace(/''/g, '"').replace(/\s+/g, ' ').trim();
/** Le reti scrivono l'accento finale con l'apostrofo: Male', Rosa'. */
export const accentato = n => nomePulito(n).replace(/([aeiou])'(?=[ )]|$)/gi, (x, v) => ({ a: 'à', e: 'è', i: 'ì', o: 'ò', u: 'ù' })[v.toLowerCase()]);
const RETI = [[/arpav/i, 'ARPAV'], [/meteotrentino/i, 'Meteotrentino'], [/alto adige/i, 'Meteo Alto Adige']], reteDi = s => RETI.find(([r]) => r.test(s.Strumentazione || ''))?.[1] || (/ ARPAV$/i.test(s.Paese || '') ? 'ARPAV' : null);          // le tre reti ufficiali, null per le amatoriali
/** Codici delle stazioni che in Meteo4 non ci sono: T Meteotrentino, A ARPAV, B Alto Adige, poi il codice che ha nella sua rete. */
const DIRETTA = /^[TAB]\d/;
const CONCHE = /campoluzzo|dolina|marcesina|val formica/i;       // conche del freddo: vere ma solo locali
/** Dodici stazioni che in Meteo4 stanno nel posto sbagliato (Cittadella a 8 km, Padova e Zero Branco a 5, Solda e Fiè a 1,5) o alla quota sbagliata (Crosara a 20 m invece di 429): qui posto e quota dati dalla loro rete. */
const POSTI = { 937: [45.6522, 11.8204, 46], 743: [45.807, 11.2251, 724], 665: [45.7744, 11.6175, 429], 669: [46.2317, 12.2903, 442], 935: [45.3972, 11.8455, 11], 952: [45.6099, 12.1209, 18], 810: [46.7119, 12.1, 1350], 618: [46.5563, 12.4259, 849], 662: [45.4084, 11.9993, 8], 837: [46.5134, 11.506, 840], 804: [46.5159, 10.5953, 1907], 775: [46.0663, 10.9113, 685] };
/** Dal JSON di Meteo4 alle letture grezze (compatte, si possono salvare così). */
export function daMeteo4(j, zona) {
  const out = [];
  for (const s of j.rete || []) {
    const [lat, lon, z] = POSTI[s.ID] || [num(s.Lat), num(s.Long), num(s.Altezza)]; if (lat == null || lon == null || z == null || lat < zona.lat[0] || lat > zona.lat[1] || lon < zona.lon[0] || lon > zona.lon[1]) continue;
    const rete = reteDi(s), m = /^(\d+)\/(\d+)\/(\d+)$/.exec(s.Giorno || ''), o = /^(\d+)[.:](\d+)$/.exec(s.Ora || '');
    out.push({ id: String(s.ID), nome: nomePulito(s.Paese), uff: !!rete, ...(rete && { rete }), lat, lon, z, T: num(s.T), UR: num(s.UR), PR: num(s.PR), W: num(s.WIND), G: num(s.RAFF), gr: gradi(s.WIND_DIR), P: num(s.RAINR), R: num(s.RAIN), t: m && o ? oraRoma(2000 + (+m[3] % 100), +m[2], +m[1], +o[1], +o[2]) : null });
  }
  return out;
}
/** Dal file di Meteotrentino (tutte le sue stazioni con le ultime letture) allo stesso formato. */
export function daMeteotrentino(j, zona) {
  const out = [], ultima = a => { const d = a?.data; return d?.length ? d[d.length - 1] : null; };
  for (const { properties: p, geometry: g } of j?.features || []) {
    const lon = num(g?.coordinates?.[0]), lat = num(g?.coordinates?.[1]), z = num(p.elevation); if (lat == null || lon == null || z == null || lat < zona.lat[0] || lat > zona.lat[1] || lon < zona.lon[0] || lon > zona.lon[1]) continue;
    const T = ultima(p.temperature), U = ultima(p.humidity), V = ultima(p.wind), H = ultima(p.snowgauge), S = ultima(p.radiation), pr = (p.precipitation?.data || []).slice(-3), t = Date.parse(String((T || V || U)?.datetime || '').replace(/([+-]\d\d)$/, '$1:00')); if (!Number.isFinite(t)) continue;
    const km = x => { const v = num(x); return v == null ? null : +(v * 3.6).toFixed(1); }, W = km(V?.avg);
    const luce = num(S?.radsg), tS = Date.parse(String(S?.datetime || '').replace(/([+-]\d\d)$/, '$1:00'));
    out.push({ id: String(p.code), nome: accentato(p.staz), uff: true, rete: 'Meteotrentino', lat, lon, z, T: num(T?.avg), UR: num(U?.avg), PR: null, W, G: km(V?.max), gr: W ? num(V?.dvmed) : null, P: pr.length ? +(pr.reduce((a, x) => a + (num(x.tot) || 0), 0) * 12 / pr.length).toFixed(1) : null, HS: num(H?.avg), t, ...(luce != null && Number.isFinite(tS) && { rad: luce, tS }) });
  }
  return out;
}
/** Le ore di umidità (tU), vento (tW) e pioggia del giorno (tR) si scrivono solo quando non sono quella della temperatura, t. TU: la temperatura misurata insieme all'umidità, serve per il vapore. */
export function compatta(s) {
  if (s.T == null) s.t = Math.max(s.t ?? 0, s.UR != null ? s.tU ?? 0 : 0, s.W != null ? s.tW ?? 0 : 0) || null;
  if (s.UR == null || s.tU == null || s.tU === s.t) { delete s.tU; delete s.TU; } if (s.W == null || s.tW == null || s.tW === s.t) delete s.tW; if (s.R == null || s.tR == null || s.tR === s.t) delete s.tR; return s;
}
/** La stessa stazione da due parti: di ogni grandezza vale la lettura più recente. Codice, nome e posto restano quelli di s, perché la storia della stazione è sotto quel codice; cod è il codice che ha nella sua rete. sicura: x viene dalla rete, non da Meteo4. */
export function rinnova(s, x, sicura = true) {
  const finto = s.T === 0 && !s.UR && !s.vera, ora = (o, k) => o[k] ?? o.t ?? 0, meglio = (v, k) => x[v] != null && (s[v] == null || (finto && v !== 'R') || ora(x, k) > ora(s, k)) ? x : s, T = meglio('T', 't'), U = meglio('UR', 'tU'), V = meglio('W', 'tW'), R = meglio('R', 'tR'), n = { T: T.T, t: T.t, UR: U.UR, tU: ora(U, 'tU'), TU: U.tU ? U.TU ?? null : U.T, W: V.W, G: V.G, gr: V.gr, tW: ora(V, 'tW'), R: R.R, tR: ora(R, 'tR') };
  if (T === x) { n.P = x.P; if (x.PR != null) n.PR = x.PR; else if (x.t - (s.t ?? 0) > 75 * 6e4) n.PR = null; } if (sicura && (T === x || (x.T != null && x.t === s.t && x.T === s.T))) n.vera = 1; if (x.HS != null && (T === x || s.HS == null)) n.HS = x.HS; const cod = s.cod ?? x.cod ?? x.id; if (cod !== s.id) n.cod = cod; if (x.seq) n.seq = x.seq;
  for (const [v, k] of [['vis', 'tV'], ['rad', 'tS']]) if (x[v] != null && !(s[k] >= x[k])) { n[v] = x[v]; n[k] = x[k]; }          // visibilità (m) e radiazione (W/m²), ognuna con la sua ora: le misurano solo certe stazioni
  return compatta(Object.assign(s, n));
}
/** Aggiunge alla prima lista le stazioni della seconda che lì non ci sono: le ritorna. La stessa stazione si riconosce dal posto e dalla quota, oppure dal nome; se ce n'è più d'una, la più vicina.
    Con fresche, quelle che ci sono già prendono le letture più recenti della seconda lista, che dev'essere della loro stessa rete. */
export function unisci(a, altre, fresche = false) {
  const chiave = n => n.normalize('NFD').toLowerCase().replace(/\bloc\b/g, '').replace(/[^a-z]/g, ''), u = a.filter(s => s.uff).map(s => ({ s, k: chiave(s.nome) })), km = (p, q) => Math.hypot((p.lat - q.lat) * 111.2, (p.lon - q.lon) * 77.4), nuove = [];
  for (const x of altre || []) {
    const k = chiave(x.nome); let m = null, dm = 1e9; for (const { s, k: c } of u) { const d = km(s, x); if (d < dm && ((d < .25 && Math.abs(s.z - x.z) < 60) || (d < 4 && c === k))) { m = s; dm = d; } }
    if (!m) nuove.push(x); else if (fresche && m.rete === x.rete) rinnova(m, x); else if (x.HS != null) m.HS = x.HS;
  }
  return nuove;
}
/** Una stazione che in questa lettura manca, o è arrivata senza temperatura, tiene quella di prima finché non ha più di un'ora: la rete ogni tanto ne perde qualcuna per pochi minuti (Mezzana, la sera del 27 dicembre 2026). Se intanto la stessa stazione è arrivata dall'altra rete, con un altro codice, vale quella.
    E una ufficiale non torna indietro: se la sua rete per un giro non dà l'ultima lettura vale ancora quella di prima, finché è la più recente. Succede ogni notte: dopo mezzanotte l'elenco delle ultime temperature di ARPAV riparte vuoto per un quarto d'ora. */
export function conPrima(g, prima, adesso) {
  // se Meteo4 la perde ma la sua rete la dà, arriva con il codice della rete: riprende quello che aveva
  const ids = new Set(g.map(s => s.id)); for (const p of prima || []) if (p.cod && !ids.has(p.id)) { const s = g.find(x => x.id === p.cod); if (s) { s.cod = s.id; s.id = p.id; s.nome = p.nome; } }
  const sue = new Map(g.map(s => [s.id, s])); for (const p of prima || []) { const s = p.rete && adesso - p.t < 36e5 ? sue.get(p.id) : null; if (s?.rete === p.rete && s) rinnova(s, p, !!p.vera); }
  const qui = new Map(g.map(s => [s.id, s])), buone = unisci(g.filter(s => s.T != null), (prima || []).filter(s => s.T != null && s.t && adesso - s.t < 60 * 6e4 && qui.get(s.id)?.T == null)), via = new Set(buone.map(s => s.id));
  return buone.length ? [...g.filter(s => !via.has(s.id)), ...buone] : g;
}
/** Ora locale italiana → millisecondi, senza dipendere dal fuso di chi guarda. */
export function oraRoma(a, me, g, h, mi) {
  const utc = Date.UTC(a, me - 1, g, h, mi), ult = m => { const d = new Date(Date.UTC(a, m + 1, 0)); return Date.UTC(a, m, d.getUTCDate() - d.getUTCDay(), 1); };
  const t = utc - 3600e3; return t >= ult(2) && t < ult(9) ? utc - 7200e3 : t;
}
/** Tetto comune per l'umidità, lo stesso della mappa della neve. Vicino alla saturazione i sensori non sono confrontabili: ARPAV, Meteotrentino e Alto Adige arrivano a 100, le Davis si fermano attorno a 97.
    E 100 è troppo: quando una stazione lo segna, agli aeroporti vicini se ne misurano in media 96-98 (dicembre 2026). Con il tetto lo scarto dagli aeroporti passa da +1,4 a +0,2 %. */
export const TETTO = 97;
/** Toglie i sensori rotti e le letture vecchie; calcola vapore e componenti del vento (m/s, verso est e verso nord). */
export function pulisci(grezze, adesso, R, pres, esclusi = {}) {
  const st = [];
  for (const g of grezze) {
    const s = togli({ ...g }, esclusi[g.id]); const eta = t => adesso != null && t != null ? (adesso - t) / 6e4 : 0, fuori = e => e > 85 || e < -25; s.eta = eta(s.t); if (fuori(s.eta)) continue; if (s.tU && fuori(eta(s.tU))) s.UR = null; if (s.tW && fuori(eta(s.tW))) s.W = s.G = s.gr = null;
    if (s.T != null && (s.T < -40 || s.T > 46)) s.T = null; if (s.T === 0 && !s.UR && !s.vera && !(s.UR == null && DIRETTA.test(s.id))) s.T = null;          // in Meteo4 due zeri vogliono dire che i dati mancano, ma quelle lette alla fonte, senza igrometro, a 0,0 ci arrivano davvero
    if (s.UR != null && (s.UR < 4 || s.UR > 101)) s.UR = null; if (s.UR > 100) s.UR = 100; s.letta = s.UR; s.mis = s.T; if (s.UR > TETTO) s.UR = TETTO;
    if (s.W != null && (s.W < 0 || s.W > 230)) s.W = null; if (s.G != null && (s.G < 0 || s.G > 260 || (s.W != null && s.G < s.W * .8))) s.G = null;
    s.hd = R ? R.h(s.lat, s.lon) : s.z; if (Math.abs(s.hd - s.z) > 260) { s.scarto = `quota ${Math.round(s.z)} m, rilievo ${Math.round(s.hd)} m`; }
    s.conca = CONCHE.test(s.nome);
    s.vento = s.W != null && (s.W < .5 || s.gr != null);
    if (s.vento) { const r = (s.gr || 0) * Math.PI / 180, w = s.W < .5 ? 0 : s.W / 3.6; s.u = -Math.sin(r) * w; s.v = -Math.cos(r) * w; }
    s.p = pres ? pres(s) : null; if (s.T != null && s.UR != null && s.p) {
      s.q = vapore(s.tU && s.TU != null ? s.TU : s.T, s.UR, s.p); if (s.tU && s.TU != null && s.TU !== s.T) { s.UR = Math.min(TETTO, Math.round(umidita(s.T, s.q, s.p))); if (s.UR === TETTO) s.q = Math.min(s.q, vapore(s.T, TETTO, s.p)); }          // umidità di un'altra ora: resta il vapore che c'era allora
      s.eq = Math.max(.1, s.q * Math.hypot(4 / s.UR, .035)); }
    if (s.T != null || s.vento) st.push(s);
  }
  return st;
}
/** Lettura compatta da ricordare, con i valori misurati (mis, letta) e non quelli portati a adesso: { t, st: { id: [T, UR, PR, W, G, gradi, minuto della misura] } } */
export const ricorda = (st, t) => ({ t, st: Object.fromEntries(st.filter(s => s.T != null).map(s => [s.id, [s.mis ?? s.T, s.UR != null && s.letta != null ? Math.min(TETTO, s.letta) : s.UR, s.PR, s.W, s.G, s.gr, s.t ? Math.round(s.t / 6e4) : null]])) });
/** Il momento di un file di GitHub, dal suo nome (aaaammgghhmm). */
export const daMinuto = k => Date.UTC(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8), +k.slice(8, 10), +k.slice(10, 12));
/** Quali letture salvate servono per vedere i cambi dell'ora prima di t: la più vicina a 25 minuti prima (tra 10 e 40) e a 50 (tra 40 e 65); non quelle che la memoria ha già. */
export function semi(nomi, memoria, t) { const eta = x => (t - x) / 6e4, out = []; for (const [da, m, a] of [[10, 25, 40], [40, 50, 65]]) { const va = e => e >= da && e < a; if (memoria.some(x => va(eta(x.t)))) continue; const b = (nomi || []).filter(k => va(eta(daMinuto(k)))).sort((x, y) => Math.abs(eta(daMinuto(x)) - m) - Math.abs(eta(daMinuto(y)) - m))[0]; if (b) out.push(b); } return out; }
/** Che cosa misuravano le stazioni all'istante t: di ognuna la lettura più vicina tra quelle delle fotografie { t, st }. Sono sempre letture vere, con la loro ora: una di dopo vale solo se è entro 20 minuti, e pesa un po' di più. */
export function vicineA(foto, t) {
  const scelte = new Map(); for (const f of foto) for (const s of f.st) { if (!s.t) continue; const d = (s.t - t) / 6e4; if (d > 20 || d < -80) continue; const costo = (d > 0 ? 1.5 * d : -d) + (s.T == null ? 25 : 0), o = scelte.get(s.id); if (!o || costo < o.costo) scelte.set(s.id, { s, costo }); }
  const l = [...scelte.values()].map(o => o.s), sue = l.filter(s => !DIRETTA.test(s.id)); return sue.concat(unisci(sue, l.filter(s => DIRETTA.test(s.id))));          // la stessa stazione può arrivare da una rete e poi dall'altra
}
/** I quarti d'ora dell'orologio prima di t0, fino a ore indietro: [{ h, t }], con h il posto sul cursore (−0,25, −0,5, ...). Il primo è almeno 5 minuti fa. */
export const quarti = (t0, ore) => { const q = 9e5, fine = Math.floor((t0 - 3e5) / q) * q; return Array.from({ length: ore * 4 }, (_, i) => ({ h: -(i + 1) / 4, t: fine - i * q })); };
export { mediana };
