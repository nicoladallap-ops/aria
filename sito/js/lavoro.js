// Processo a parte: legge i dati e fa i conti senza bloccare la pagina.
import { Motore } from './motore.js';
import { daMeteo4, ricorda } from './stazioni.js';
import { scale, trame } from './trame.js';
import { ZONA } from './motore.js';
import { theta, virtuale } from './fisica.js';
const DATI = new URL('../dati/', import.meta.url), FISSI = new URL('../fissi/', import.meta.url), DIRETTA = 'https://meteo4-proxy.paolo-pao71.workers.dev/';
let M, quote = null, indice = null, E = null, E0 = null, serie = [], futuri = new Map(), quando = 0, memoria = [], scala = null, livelli = [], finestra = null, salvato = null, ultimoPunto = null, coda = Promise.resolve(), giro = 0, sposta = 0;
const adesso = () => Date.now() + sposta;            // lo spostamento serve solo alle prove
const manda = (m, t = []) => postMessage(m, t), stato = (testo, tipo = 'lavoro') => manda({ tipo: 'stato', testo, come: tipo });
async function prendi(u, ms = 30000, cache = 'default') { const a = new AbortController(), t = setTimeout(() => a.abort(), ms); try { const r = await fetch(u, { signal: a.signal, cache }); if (!r.ok) throw new Error(`${r.status} ${u}`); return r; } finally { clearTimeout(t); } }
const ore_ = o => Object.keys(o).filter(k => k !== 'quote'), chiaveOra = t => new Date(t).toISOString().replace(/\D/g, '').slice(0, 10);
const byteSfondo = async k => salvato ? salvato.sfondi[k].slice(0) : (await prendi(new URL(`sfondo/${k}.bin`, DATI), 45000)).arrayBuffer();
async function avvia() {
  stato('Carico il rilievo'); const [t, m, f] = await Promise.all([prendi(new URL('terreno.bin', FISSI)).then(r => r.arrayBuffer()), prendi(new URL('luoghi.json', FISSI)).then(r => r.json()), prendi(new URL('fredde.bin', FISSI)).then(r => r.arrayBuffer())]); M = await Motore.crea(t, m, f);
  stato('Carico il modello'); await leggiIndice(); await leggiQuote();
}
async function leggiIndice() { indice = await (await prendi(new URL(`indice.json?${Math.floor(Date.now() / 6e4)}`, DATI), 20000, 'no-store')).json(); if (M) { M.esclusi = indice.esclusi || {}; M.rapporti = indice.rapporti || {}; } }
/** Quote dei livelli del modello: si rileggono solo se cambiano. */
async function leggiQuote() { if (quote === indice.quote) return; await M.quote(await (await prendi(new URL(indice.quote, DATI))).arrayBuffer()); quote = indice.quote; }
/** Stazioni in diretta; se la diretta non risponde, l'ultima lettura salvata su GitHub. */
async function stazioni() {
  try { const j = await (await prendi(DIRETTA, 25000, 'no-store')).json(), g = daMeteo4(j, ZONA); if (g.length > 40) return { g, t: adesso(), viva: true }; } catch (e) { /* si prova con la copia */ }
  const k = indice.istantanee[indice.istantanee.length - 1]; if (!k) throw new Error('nessuna stazione'); const g = await (await prendi(new URL(`stazioni/${k}.json`, DATI))).json(); return { g: g.st, t: g.t, viva: false };
}
const vento = A => ({ G: { nx: A.G.nx, ny: A.G.ny, nz: A.G.nz, lon0: A.G.lon0, lat0: A.G.lat0, dlon: A.G.dlon, dlat: A.G.dlat, zc: A.G.zc.slice(), vol: A.G.vol.slice(), k0: A.G.k0.slice() }, u: A.u.slice(), v: A.v.slice(), w: A.w.slice() });
function mandaCampi(quale, A, altro = {}) { const tr = trame(A), v = vento(A); manda({ tipo: 'campi', quale, trame: tr, vento: v, scala, ...altro }, [tr.a.buffer, tr.b.buffer, v.u.buffer, v.v.buffer, v.w.buffer, v.G.vol.buffer, v.G.k0.buffer, v.G.zc.buffer]); }
async function calcola(S, g, t, viva, storia) {
  stato('Ricostruisco l\'aria'); futuri.clear(); E0 = null; E = M.istante(S, g, t, viva === 'salvato' ? t : Math.max(t, 0)); E0 = E; E0.viva = viva; E0.storia = storia;
  if (quando) { await vai(quando); return; } mostra();
}
/** Dati non usati adesso: quelli esclusi per la storia della stazione e quelli che in questo momento non tornano con le vicine. */
function esclusi() {
  const g = new Map(E0.grezze.map(s => [s.id, s])), CHE = { UR: 'umidità', T: 'temperatura' }, out = []; for (const [id, e] of Object.entries(M.esclusi)) for (const [k, m] of Object.entries(e)) if (k !== 'nome') out.push({ id, nome: g.get(id)?.nome || e.nome || id, lat: g.get(id)?.lat, lon: g.get(id)?.lon, cosa: CHE[k] || k, motivo: m, storia: true });
  for (const s of E0.st) if (s.fermo) out.push({ id: s.id, nome: s.nome, lat: s.lat, lon: s.lon, cosa: 'vento', motivo: s.fermo }); for (const s of E0.st) if (s.senzaUR && !s.scarto) out.push({ id: s.id, nome: s.nome, lat: s.lat, lon: s.lon, cosa: 'umidità', motivo: s.senzaUR }); for (const s of E0.st) if (s.scarto && !s.tolto?.tutto) out.push({ id: s.id, nome: s.nome, lat: s.lat, lon: s.lon, cosa: 'tutto', motivo: s.scarto }); return out.sort((a, b) => (b.storia ? 1 : 0) - (a.storia ? 1 : 0) || a.nome.localeCompare(b.nome));
}
/** Manda alla pagina l'istante scelto (adesso, un'ora passata o una delle prossime). */
function mostra() {
  scala = { suolo: scale(E.reg) }; for (const q of livelli) scala[q] = scale(E.reg, q);
  const st = E.st.map(s => ({ id: s.id, nome: s.nome, lat: s.lat, lon: s.lon, z: s.z, T: s.T, UR: s.UR, W: s.fermo ? null : s.W, G: s.G, gr: s.gr, q: s.q, u: s.u, v: s.v, vento: s.vento, uff: s.uff, th: s.T != null && s.p ? virtuale(theta(s.T, s.p), s.q ?? 0) - 273.15 : null, scarto: s.scarto }));
  mandaCampi('regione', E.reg, { t: E.t, t0: E0.t, quando, viva: E0.viva, corsa: E.S.corsa, modello: E.S.modello, stazioni: st, esclusi: esclusi(), errori: M.errori(E0), accese: E.F, cambi: quando ? [] : M.cambi(E0, E0.storia), });
  if (finestra) dettaglio(finestra);
}
async function aggiorna() {
  salvato = null; const mio = ++giro; stato('Leggo le stazioni in diretta'); try { await leggiIndice(); await leggiQuote(); } catch (e) { if (!indice || !quote) throw e; } const { g, t, viva } = await stazioni(); if (mio !== giro) return;
  const S = await M.sfondo(t, byteSfondo, indice.sfondi); if (!S) { stato('Il modello su GitHub è fermo da troppe ore: non posso ricostruire l\'aria.', 'errore'); return; }
  await calcola(S, g, t, viva, memoria); if (viva) { memoria.push(ricorda(E.st, t)); let u = null; memoria = memoria.sort((a, b) => b.t - a.t).filter(x => { const e = (t - x.t) / 6e4; if (e > 185 || (u != null && u - x.t < (e <= 62 ? 24e4 : 168e4))) return false; u = x.t; return true; }).reverse(); manda({ tipo: 'memoria', memoria }); }
  ore(); stato(viva ? 'In diretta' : 'Diretta non raggiungibile: uso l\'ultima lettura salvata', viva ? 'vivo' : 'avviso'); accoda(passato);
}
async function vai(h) {
  if (!E0) return; let e = E0; if (h < 0) { const v = E0.t + h * 36e5; e = null; for (const s of serie) if (s.e && Math.abs(s.t - v) < 32 * 6e4 && (!e || Math.abs(s.t - v) < Math.abs(e.t - v))) e = s.e; if (e) e.passata = h; }
  if (h > 0) { e = futuri.get(h); if (!e) { stato(h === 1 ? "Calcolo la prossima ora" : `Calcolo tra ${h} ore`); const S = await M.sfondo(E0.t + h * 36e5, byteSfondo, salvato ? ore_(salvato.sfondi) : indice.sfondi); if (S) { e = M.futuro(E0, S, h); futuri.set(h, e); } } }
  if (!e) { manda({ tipo: 'manca', quando: h }); if (quando) { quando = 0; E = E0; mostra(); } return; } quando = h; E = e; mostra(); stato('', 'pronto');
}
/** Quali ore si possono mostrare adesso. */
function ore() { const l = []; for (const h of [-3, -2, -1]) if (serie.some(s => s.e && Math.abs(s.t - E0.t - h * 36e5) < 32 * 6e4)) l.push(h); l.push(0); const d = salvato ? ore_(salvato.sfondi) : indice.sfondi; for (const h of [1, 2, 3]) if (d.includes(chiaveOra(E0.t + h * 36e5))) l.push(h); manda({ tipo: 'ore', ore: l }); }
/** Le ore passate servono per dire da dove viene l'aria: si calcolano con calma, dopo. */
async function passato() {
  const mio = giro, base = E0.t, tieni = new Map(serie.map(s => [s.chi, s])), nuove = []; const ist = salvato ? salvato.passate : indice.istantanee.map(k => ({ k, t: Date.UTC(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8), +k.slice(8, 10), +k.slice(10, 12)) }));
  for (const h of [1, 2, 3]) { const v = base - h * 36e5; let b = null; for (const i of ist) if (Math.abs(i.t - v) < 32 * 6e4 && (!b || Math.abs(i.t - v) < Math.abs(b.t - v))) b = i; if (!b) continue; if (tieni.has(b.k)) { nuove.push(tieni.get(b.k)); continue; }
    try { const g = b.g || (await (await prendi(new URL(`stazioni/${b.k}.json`, DATI))).json()).st, S = await M.sfondo(b.t, byteSfondo, salvato ? ore_(salvato.sfondi) : indice.sfondi); if (!S || mio !== giro) continue; const e = M.istante(S, g, b.t); nuove.push({ chi: b.k, t: b.t, reg: e.reg, g, e }); await new Promise(r => setTimeout(r)); } catch (e) { /* un'ora in meno non è un problema */ } }
  if (mio !== giro) return; serie = nuove; ore(); if (ultimoPunto) punto(ultimoPunto);
}
function dettaglio(f) { finestra = f; if (!E) return; const A = M.dettaglio(E, f.lat, f.lon); mandaCampi('dettaglio', A); }
function punto(p) { ultimoPunto = p; const r = M.punto(E, E === E0 ? serie : [...serie, { t: E0.t, reg: E0.reg }, ...[...futuri.values()].filter(f => f !== E)], p.lat, p.lon, p.quota); r.L = r.L.map(l => ({ z: l.z, T: l.T, td: l.td, Tm: l.Tm, u: l.u, v: l.v, ur: l.ur, conta: l.conta })); if (r.stazione) r.stazione = (({ nome, d, T, UR, W, gr, vento }) => ({ nome, d, T, UR, W, gr, vento }))(r.stazione); manda({ tipo: 'punto', ...r }); }
function sezione(s) { const S = M.sezione(E, s.linea, { nx: s.nx || 260, zmax: s.zmax, nk: s.nk || 90 }); manda({ tipo: 'sezione', ...S, t: E.t }); }
async function salva() { const E = E0, k = new Set(); for (const d of [-3, -2, -1, 0, 1, 2, 3]) for (const e of [0, 1]) k.add(chiaveOra(Math.floor(E.t / 36e5 - d + e) * 36e5)); const sf = {}; for (const x of k) if (salvato ? salvato.sfondi[x] : indice.sfondi.includes(x)) sf[x] = await byteSfondo(x); sf.quote = salvato ? salvato.sfondi.quote.slice(0) : await (await prendi(new URL(indice.quote, DATI))).arrayBuffer(); manda({ tipo: 'salvato', dati: { tipo: 'aria3d', versione: 2, t: E.t, stazioni: E.st.map(({ id, nome, uff, lat, lon, z, T, UR, PR, W, G, gr, t }) => ({ id, nome, uff, lat, lon, z, T, UR, PR, W, G, gr, t })), passate: serie.map(s => ({ k: s.chi, t: s.t, g: s.g })), memoria, esclusi: M.esclusi, rapporti: M.rapporti }, sfondi: sf }); }
async function apri(d) { await M.quote(d.sfondi.quote.slice(0)); quote = null; salvato = { sfondi: d.sfondi, passate: d.passate || [] }; giro++; serie = []; quando = 0; M.file.clear(); M.esclusi = d.esclusi || {}; M.rapporti = d.rapporti || {}; const S = await M.sfondo(d.t, byteSfondo, ore_(d.sfondi)); if (!S) { stato('Nel file manca il modello.', 'errore'); return; } await calcola(S, d.stazioni, d.t, 'salvato', d.memoria || []); ore(); stato('Momento salvato', 'fermo'); accoda(passato); }
const FARE = { avvia: async m => { memoria = m.memoria || []; sposta = m.sposta || 0; livelli = m.livelli || []; await avvia(); if (m.finestra) finestra = m.finestra; await aggiorna(); }, aggiorna: async () => { M.file.clear(); await aggiorna(); }, dettaglio: m => dettaglio({ lat: m.lat, lon: m.lon }), punto: m => E && punto(m), via: () => { ultimoPunto = null; }, sezione: m => E && sezione(m), salva: () => E0 && salva(), vai: m => vai(m.h), apri: m => apri(m.dati) };
function accoda(f) { coda = coda.then(f).catch(e => { console.error(e); stato(E ? 'Non riesco ad aggiornare, riprovo tra poco' : 'Non riesco a leggere i dati, riprovo tra poco', 'errore'); manda({ tipo: 'inciampo', testo: String(e && e.message || e) }); }); }
onmessage = ({ data: m }) => { if (FARE[m.fai]) accoda(() => FARE[m.fai](m)); };
