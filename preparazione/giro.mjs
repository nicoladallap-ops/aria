// Giro su GitHub dopo lo scaricamento del modello: fotografa le stazioni, controlla gli errori nascondendole, scrive l'indice.
// node preparazione/giro.mjs            completo
// LEGGERO=1 node preparazione/giro.mjs  solo quello che è uscito dall'ultimo giro completo (ritmo.mjs)
import fs from 'fs';
import zlib from 'zlib';
import { Motore, ZONA, prepara, correzioni, campi, ventoA10, ventoFine, rms } from '../sito/js/motore.js';
import { daMeteo4, daMeteotrentino, unisci, conPrima } from '../sito/js/stazioni.js';
import { leggiReti } from '../sito/js/reti.js';
import { impara, giudica, conNumero, rapporti, barometri } from '../sito/js/qualita.js';
import { nubi } from './nubi.mjs';
import { aeroporti } from './aeroporti.mjs';
import { tenuti, rinfresca } from './ritmo.mjs';
const D = new URL('../sito/dati/', import.meta.url).pathname, F = new URL('../sito/fissi/', import.meta.url).pathname, T0 = Date.now(), ab = f => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, chi = t => new Date(t).toISOString().replace(/\D/g, '').slice(0, 12);
const FONTI = ['https://www.meteo4.com/stazioni/rete/MappaLeaflet/online_json.json', 'https://meteo4-proxy.paolo-pao71.workers.dev/'], ORE_ISTANTANEE = 13, FOLD = 5, LEGGERO = process.env.LEGGERO === '1';
fs.mkdirSync(D + 'stazioni', { recursive: true }); fs.mkdirSync(D + 'sfondo', { recursive: true });
async function leggi() { for (const u of FONTI) for (let k = 0; k < 2; k++) try { const r = await fetch(u, { signal: AbortSignal.timeout(40000), headers: { 'user-agent': 'aria-3d (un giro ogni quarto d\'ora)' } }); if (!r.ok) throw new Error(r.status); const g = daMeteo4(await r.json(), ZONA); if (g.length > 40) return g; } catch (e) { console.log('stazioni:', u, String(e.message || e)); } return null; }
/** Le stazioni di Meteotrentino dal loro file: dati aperti (CC BY 4.0), uno solo con tutte, letto una volta a giro. Serve per quelle che in Meteo4 non ci sono, e per le altre perché lì le letture arrivano prima. */
const TRENTINO = 'https://www.meteotrentino.it/wp-content/uploads/jsonfiles/mappahome.json';
async function trentino() { for (let k = 0; k < 2; k++) try { const r = await fetch(TRENTINO, { signal: AbortSignal.timeout(30000), headers: { 'user-agent': 'aria-3d (github.com/nicoladallap-ops/aria, un giro ogni 5 minuti)' } }); if (!r.ok) throw new Error(r.status); return daMeteotrentino(await r.json(), ZONA).filter(s => T0 - s.t < 90 * 6e4); } catch (e) { console.log('Meteotrentino:', String(e.message || e)); } const v = ultime(); if (v.length) console.log('Meteotrentino: non risponde, restano le', v.length, 'letture del giro prima'); return v; }
/** Se il sito non risponde, le letture del giro prima finché non sono troppo vecchie: senza, sessanta stazioni sparirebbero fino al giro dopo. */
function ultime() { try { return JSON.parse(fs.readFileSync(D + 'trentino.json')).st.filter(s => T0 - s.t < 90 * 6e4); } catch (e) { return []; } }
/** ARPAV e Alto Adige alla fonte, come fa la pagina: così le istantanee e i controlli degli errori usano le stesse letture. */
const json = async u => { for (let k = 1; ; k++) try { const r = await fetch(u, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'aria-3d (github.com/nicoladallap-ops/aria, un giro ogni quarto d\'ora)' } }); if (!r.ok) throw new Error(r.status); return await r.json(); } catch (e) { if (k > 1) throw e; } };
let g = null; if (!LEGGERO) {
  const [m4, mt, [arpav, bolzano]] = await Promise.all([leggi(), trentino(), leggiReti(json, ZONA)]), ore = new Map((m4 || []).map(s => [s.id, s.t])); g = m4 || []; if (mt.length) fs.writeFileSync(D + 'trentino.json', JSON.stringify({ t: T0, st: mt }));
  for (const [rete, l] of [['Meteotrentino', mt], ['ARPAV', arpav], ['Meteo Alto Adige', bolzano]]) { const piu = unisci(g, l, true); g.push(...piu); console.log(`${rete}: ${l.length} stazioni, ${piu.length} non erano in Meteo4, ${g.filter(s => s.rete === rete && ore.has(s.id) && s.t !== ore.get(s.id)).length} più fresche che in Meteo4`); }
  if (g.length < 41) { console.log('nessuna rete risponde'); g = null; }
}
if (g) { const u = fs.readdirSync(D + 'stazioni').filter(f => /^\d{12}\.json$/.test(f)).sort().at(-1), n = g.length; try { if (u) g = conPrima(g, JSON.parse(fs.readFileSync(D + 'stazioni/' + u)).st, T0); } catch (e) { /* si va avanti con quelle di adesso */ } if (g.length > n) console.log('mancavano per un giro:', g.length - n); fs.writeFileSync(`${D}stazioni/${chi(T0)}.json`, JSON.stringify({ t: T0, st: g })); console.log('istantanea:', g.length, 'stazioni'); }
if (LEGGERO) { const note = ultime(), st = note.length ? rinfresca(note, await trentino(), T0) : []; if (st.length) { fs.writeFileSync(D + 'trentino.json', JSON.stringify({ t: T0, st })); console.log('giro leggero: Meteotrentino,', st.filter(s => !note.some(x => x.id === s.id && x.t === s.t)).length, 'letture nuove su', st.length); } }
for (const f of fs.readdirSync(D + 'stazioni')) { const k = f.slice(0, 12), t = Date.UTC(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8), +k.slice(8, 10), +k.slice(10, 12)); if (T0 - t > ORE_ISTANTANEE * 36e5) fs.unlinkSync(D + 'stazioni/' + f); }
const sfondi = fs.readdirSync(D + 'sfondo').filter(f => /^\d{10}\.bin$/.test(f)).map(f => f.slice(0, 10)).sort(), q = fs.readdirSync(D + 'sfondo').filter(f => f.startsWith('quote_')).sort(); const quote = q.find(f => f.includes('ruc')) || q[0];
// ---- controllo qualità: quello che si è imparato sulle stazioni, più le esclusioni scritte a mano in esclusioni.json
const PROG = new URL('../', import.meta.url).pathname, jn = (...f) => { for (const x of f) try { return JSON.parse(fs.readFileSync(x)); } catch (e) { /* si prova il prossimo */ } return null; }, scritte = jn(PROG + 'esclusioni.json'); if (!scritte) console.log('::warning::esclusioni.json non si legge: controlla virgole e virgolette'); let qual = jn(D + 'qualita.json', PROG + 'qualita.json'); const aMano = conNumero(scritte, g ? g.map(s => [s.id, s.nome]) : Object.entries(qual?.st || {}).map(([i, o]) => [i, o.nome])); let esclusi = giudica(qual, aMano);
// ---- errore fisso di ogni barometro: si parte da quello misurato il 22 e 23 dicembre 2026, poi vale quello che si impara a ogni giro
const semi = jn(PROG + 'preparazione/barometri.json') || {}, fissi = () => ({ ...barometri({ st: Object.fromEntries(Object.entries(semi).map(([k, bP]) => [k, { bP }])) }), ...barometri(qual) });
// ---- controllo: un quinto delle stazioni nascosto alla volta, con tutto il calcolo rifatto
let storico = []; try { storico = JSON.parse(fs.readFileSync(D + 'storico.json')); } catch (e) { /* prima volta */ }
if (g && quote && sfondi.length) try {
  const M = await Motore.crea(ab(F + 'terreno.bin'), JSON.parse(fs.readFileSync(F + 'luoghi.json')), ab(F + 'fredde.bin')); M.esclusi = esclusi; M.rapporti = rapporti(qual); M.fissi = fissi(); await M.quote(ab(D + 'sfondo/' + quote)); const S = await M.sfondo(T0, k => ab(`${D}sfondo/${k}.bin`), sfondi); if (!S) throw new Error('sfondo troppo vecchio');
  const E = M.istante(S, g, T0); qual = impara(qual, g, M.osservate(E, g), semi); esclusi = giudica(qual, aMano);
  const e = M.errori(E), st = E.st.filter(s => !s.scarto), C = { oi: [], flusso: [] };
  const lV = st.filter(s => s.vento && !s.conca), conta = s => s.uff || !lV.some(x => x.uff);          // il vento si giudica solo sulle stazioni ufficiali, che hanno l'anemometro a 10 m
  for (let f = 0; f < FOLD; f++) { const via = lV.filter((_, i) => i % FOLD === f), sv = new Set(via), sis = prepara(st.filter(s => !sv.has(s)), S, M.perc), K = correzioni(S, M.G, M.perc, sis), fine = ventoFine(S, M.G, M.G, M.perc, sis.V), a = campi(S, M.G, K, M.fl, { senzaFlusso: true, fine }), b = campi(S, M.G, K, M.fl, { fine }); for (const s of via) if (conta(s)) { const x = ventoA10(a, M.G, s.lat, s.lon, s.z), y = ventoA10(b, M.G, s.lat, s.lon, s.z); C.oi.push(Math.hypot(s.u - x[0] / s.fat, s.v - x[1] / s.fat)); C.flusso.push(Math.hypot(s.u - y[0] / s.fat, s.v - y[1] / s.fat)); } }
  const n2 = x => +x.toFixed(3), riga = { v: 2, t: T0, corsa: S.corsa, n: [e.T.n, e.q.n, e.V.n], T: [e.T.modello, e.T.stazioni, e.T.noi].map(n2), q: [e.q.modello, e.q.stazioni, e.q.noi].map(n2), V: [e.V.modello, e.V.stazioni, e.V.noi, e.V.calma, 3.6 * rms(C.oi), 3.6 * rms(C.flusso)].map(n2), P: e.P ? [e.P.n, e.P.modello, e.P.noi].map(n2) : null }; storico = tenuti(storico, T0).concat(riga); console.log('controllo', JSON.stringify(riga));
} catch (e) { console.log('controllo non riuscito:', e.stack || e); }
// ---- nubi viste dal satellite: se non ci sono si va avanti con quelle del modello
let viste = null; const CACHE = (process.env.ARIA_CACHE || new URL('../cache', import.meta.url).pathname).replace(/\/?$/, '/');
if (quote && sfondi.length) try { const M = await Motore.crea(ab(F + 'terreno.bin'), JSON.parse(fs.readFileSync(F + 'luoghi.json'))); await M.quote(ab(D + 'sfondo/' + quote)); viste = await nubi({ M, prendi: k => ab(`${D}sfondo/${k}.bin`), sfondi, cache: CACHE, dati: D, adesso: T0 }); } catch (e) { console.log('nubi dal satellite non aggiornate:', e.stack || e); }
// ---- nebbia e nubi viste da terra dagli aeroporti
const prima = jn(D + 'indice.json'), scali = LEGGERO ? (prima?.aeroporti || []).filter(a => T0 - a.t < 120 * 6e4) : await aeroporti(prima?.aeroporti, T0);
fs.writeFileSync(D + 'storico.json', JSON.stringify(storico)); if (qual) fs.writeFileSync(D + 'qualita.json', JSON.stringify(qual)); console.log('stazioni con dati esclusi:', JSON.stringify(esclusi));
// ---- quota neve e precipitazioni: le stesse della mappa della neve (sei modelli pesati con i loro errori), ridotte a quello che serve qui
const NEVE = 'https://nicoladallap-ops.github.io/neve-nord-italia/neve_dati.json'; let neve = null;
if (LEGGERO && prima?.neve && fs.existsSync(D + 'neve.bin')) neve = prima.neve; else try {
  const r = await fetch(NEVE, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(r.status); const d = await r.json(), b = x => x ? Buffer.from(x, 'base64') : null, N = d.griglia.nx * d.griglia.ny, ore = d.ore.map(o => Date.parse(o.utc)), C = { lim: b(d.campi.lim.misto), prec: b(d.campi.prec), inc: b(d.campi.incertezza), cat: b(d.fen?.cat) };
  const quali = ore.map((t, i) => i).filter(i => ore[i] > T0 - 7 * 36e5 && ore[i] < T0 + 27 * 36e5); if (!quali.length || C.lim.length !== N * ore.length || C.prec.length !== N * ore.length) throw new Error('formato inatteso');
  const pezzi = [], campi = []; for (const [nome, v] of Object.entries(C)) if (v?.length === N * ore.length) { campi.push(nome); for (const i of quali) { const a = v.subarray(i * N, (i + 1) * N), e = Buffer.alloc(N); for (let j = 0; j < d.griglia.ny; j++) for (let k = 0; k < d.griglia.nx; k++) { const q = j * d.griglia.nx + k, s = k ? a[q - 1] : 0, u = j ? a[q - d.griglia.nx] : 0, su = k && j ? a[q - d.griglia.nx - 1] : 0; e[q] = a[q] - s - u + su & 255; } pezzi.push(e); } }
  const t = Buffer.from(JSON.stringify({ tipo: 'neve', creato: Date.parse(d.creato), griglia: d.griglia, ore: quali.map(i => ore[i]), campi, modelli: d.modelli.map(m => [m.nome, m.corsa_testo]) })), l = Buffer.alloc(4); l.writeUInt32LE(t.length); fs.writeFileSync(D + 'neve.bin', zlib.gzipSync(Buffer.concat([l, t, ...pezzi]), { level: 9 })); neve = { creato: Date.parse(d.creato), modelli: d.modelli.map(m => m.nome) }; console.log('neve e precipitazioni:', quali.length, 'ore,', fs.statSync(D + 'neve.bin').size >> 10, 'kB, calcolate', d.creato);
} catch (e) { console.log('mappa della neve non letta:', String(e.message || e)); if (fs.existsSync(D + 'neve.bin')) neve = { vecchia: true }; }
const fut = jn(D + 'futuro.json'), mix = fut && T0 - fut.creato < 9 * 36e5 && fs.existsSync(D + 'futuro.bin') ? fut : null;
const ult = storico.filter(r => T0 - r.t < 24.5 * 36e5), m = (c, i) => +Math.sqrt(ult.reduce((s, r) => s + r[c][i] ** 2, 0) / ult.length).toFixed(3), verifica = ult.length ? { ore: Math.max(1, Math.round((T0 - ult[0].t) / 36e5)), giri: ult.length, ...Object.fromEntries(['T', 'q', 'V'].map(c => [c, { modello: m(c, 0), stazioni: m(c, 1), noi: m(c, 2) }])) } : null;
// corsa del modello dentro ogni file: la pagina rilegge un'ora solo quando è cambiata, anche se resta aperta tutto il giorno
const corse = {}; for (const k of sfondi) try { const b = zlib.gunzipSync(fs.readFileSync(`${D}sfondo/${k}.bin`)); corse[k] = JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)).toString()).corsa.slice(5, 13).replace(/\D/g, ''); } catch (e) { console.log('corsa non letta:', k, String(e.message || e)); }
const ist = fs.readdirSync(D + 'stazioni').filter(f => /^\d{12}\.json$/.test(f)).map(f => f.slice(0, 12)).sort(); fs.writeFileSync(D + 'indice.json', JSON.stringify({ aggiornato: new Date(T0).toISOString(), completo: LEGGERO ? prima?.completo : T0, quote: 'sfondo/' + quote, sfondi, corse, istantanee: ist, verifica, esclusi, rapporti: rapporti(qual), barometri: fissi(), neve, futuro: mix?.creato || null, modelli: mix?.modelli || null, nubi: viste, aeroporti: scali })); console.log('indice:', sfondi.length, 'ore di modello,', ist.length, 'istantanee', JSON.stringify(verifica));
if (!sfondi.length || !quote) process.exit(1);
