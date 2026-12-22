// Giro su GitHub dopo lo scaricamento del modello: fotografa le stazioni, controlla gli errori nascondendole, scrive l'indice.
// node preparazione/giro.mjs
import fs from 'fs';
import { Motore, ZONA, prepara, correzioni, campi, ventoA10, rms } from '../sito/js/motore.js';
import { daMeteo4 } from '../sito/js/stazioni.js';
import { impara, giudica, conNumero, rapporti } from '../sito/js/qualita.js';
const D = new URL('../sito/dati/', import.meta.url).pathname, F = new URL('../sito/fissi/', import.meta.url).pathname, T0 = Date.now(), ab = f => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, chi = t => new Date(t).toISOString().replace(/\D/g, '').slice(0, 12);
const FONTI = ['https://www.meteo4.com/stazioni/rete/MappaLeaflet/online_json.json', 'https://meteo4-proxy.paolo-pao71.workers.dev/'], ORE_ISTANTANEE = 5, FOLD = 5;
fs.mkdirSync(D + 'stazioni', { recursive: true }); fs.mkdirSync(D + 'sfondo', { recursive: true });
async function leggi() { for (const u of FONTI) for (let k = 0; k < 2; k++) try { const r = await fetch(u, { signal: AbortSignal.timeout(40000), headers: { 'user-agent': 'aria-3d (un giro ogni mezz\'ora)' } }); if (!r.ok) throw new Error(r.status); const g = daMeteo4(await r.json(), ZONA); if (g.length > 40) return g; } catch (e) { console.log('stazioni:', u, String(e.message || e)); } return null; }
const g = await leggi(); if (g) { fs.writeFileSync(`${D}stazioni/${chi(T0)}.json`, JSON.stringify({ t: T0, st: g })); console.log('istantanea:', g.length, 'stazioni'); }
for (const f of fs.readdirSync(D + 'stazioni')) { const k = f.slice(0, 12), t = Date.UTC(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8), +k.slice(8, 10), +k.slice(10, 12)); if (T0 - t > ORE_ISTANTANEE * 36e5) fs.unlinkSync(D + 'stazioni/' + f); }
const sfondi = fs.readdirSync(D + 'sfondo').filter(f => /^\d{10}\.bin$/.test(f)).map(f => f.slice(0, 10)).sort(), q = fs.readdirSync(D + 'sfondo').filter(f => f.startsWith('quote_')).sort(); const quote = q.find(f => f.includes('ruc')) || q[0];
// ---- controllo qualità: quello che si è imparato sulle stazioni, più le esclusioni scritte a mano in esclusioni.json
const PROG = new URL('../', import.meta.url).pathname, jn = (...f) => { for (const x of f) try { return JSON.parse(fs.readFileSync(x)); } catch (e) { /* si prova il prossimo */ } return null; }, scritte = jn(PROG + 'esclusioni.json'); if (!scritte) console.log('::warning::esclusioni.json non si legge: controlla virgole e virgolette'); let qual = jn(D + 'qualita.json', PROG + 'qualita.json'); const aMano = conNumero(scritte, g ? g.map(s => [s.id, s.nome]) : Object.entries(qual?.st || {}).map(([i, o]) => [i, o.nome])); let esclusi = giudica(qual, aMano);
// ---- controllo: un quinto delle stazioni nascosto alla volta, con tutto il calcolo rifatto
let storico = []; try { storico = JSON.parse(fs.readFileSync(D + 'storico.json')); } catch (e) { /* prima volta */ }
if (g && quote && sfondi.length) try {
  const M = await Motore.crea(ab(F + 'terreno.bin'), JSON.parse(fs.readFileSync(F + 'luoghi.json')), ab(F + 'fredde.bin')); M.esclusi = esclusi; M.rapporti = rapporti(qual); await M.quote(ab(D + 'sfondo/' + quote)); const S = await M.sfondo(T0, k => ab(`${D}sfondo/${k}.bin`), sfondi); if (!S) throw new Error('sfondo troppo vecchio');
  const E = M.istante(S, g, T0); qual = impara(qual, g, M.osservate(E, g)); esclusi = giudica(qual, aMano);
  const e = M.errori(E), st = E.st.filter(s => !s.scarto), C = { oi: [], flusso: [] };
  const lV = st.filter(s => s.vento && !s.conca), conta = s => s.uff || !lV.some(x => x.uff);          // il vento si giudica solo sulle stazioni ufficiali, che hanno l'anemometro a 10 m
  for (let f = 0; f < FOLD; f++) { const via = lV.filter((_, i) => i % FOLD === f), sv = new Set(via), sis = prepara(st.filter(s => !sv.has(s)), S, M.perc), K = correzioni(S, M.G, M.perc, sis), a = campi(S, M.G, K, M.fl, { senzaFlusso: true }), b = campi(S, M.G, K, M.fl); for (const s of via) if (conta(s)) { const x = ventoA10(a, M.G, s.lat, s.lon, s.z), y = ventoA10(b, M.G, s.lat, s.lon, s.z); C.oi.push(Math.hypot(s.u - x[0] / s.fat, s.v - x[1] / s.fat)); C.flusso.push(Math.hypot(s.u - y[0] / s.fat, s.v - y[1] / s.fat)); } }
  const n2 = x => +x.toFixed(3), riga = { v: 2, t: T0, corsa: S.corsa, n: [e.T.n, e.q.n, e.V.n], T: [e.T.modello, e.T.stazioni, e.T.noi].map(n2), q: [e.q.modello, e.q.stazioni, e.q.noi].map(n2), V: [e.V.modello, e.V.stazioni, e.V.noi, e.V.calma, 3.6 * rms(C.oi), 3.6 * rms(C.flusso)].map(n2) }; storico = storico.filter(r => r.v === 2 && T0 - r.t < 8 * 864e5 && T0 - r.t > 15 * 6e4).concat(riga); console.log('controllo', JSON.stringify(riga));
} catch (e) { console.log('controllo non riuscito:', e.stack || e); }
fs.writeFileSync(D + 'storico.json', JSON.stringify(storico)); if (qual) fs.writeFileSync(D + 'qualita.json', JSON.stringify(qual)); console.log('stazioni con dati esclusi:', JSON.stringify(esclusi));
const ult = storico.filter(r => T0 - r.t < 24.5 * 36e5), m = (c, i) => +Math.sqrt(ult.reduce((s, r) => s + r[c][i] ** 2, 0) / ult.length).toFixed(3), verifica = ult.length ? { ore: Math.max(1, Math.round((T0 - ult[0].t) / 36e5)), giri: ult.length, ...Object.fromEntries(['T', 'q', 'V'].map(c => [c, { modello: m(c, 0), stazioni: m(c, 1), noi: m(c, 2) }])) } : null;
const ist = fs.readdirSync(D + 'stazioni').filter(f => /^\d{12}\.json$/.test(f)).map(f => f.slice(0, 12)).sort(); fs.writeFileSync(D + 'indice.json', JSON.stringify({ aggiornato: new Date(T0).toISOString(), quote: 'sfondo/' + quote, sfondi, istantanee: ist, verifica, esclusi, rapporti: rapporti(qual) })); console.log('indice:', sfondi.length, 'ore di modello,', ist.length, 'istantanee', JSON.stringify(verifica));
if (!sfondi.length || !quote) process.exit(1);
