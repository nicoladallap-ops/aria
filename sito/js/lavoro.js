// Processo a parte: legge i dati e fa i conti senza bloccare la pagina.
import { Motore } from './motore.js';
import { daMeteo4, daMeteotrentino, ricorda, unisci, rinnova, pulisci, semi, daMinuto, conPrima, vicineA, quarti } from './stazioni.js';
import { leggiReti } from './reti.js';
import { scale, trame, mezzo } from './trame.js';
import { ZONA } from './motore.js';
import { scarica } from './rilievo.js';
import { theta, virtuale, vapore, saturo } from './fisica.js';
import { Neve, Radar } from './pioggia.js';
import { quotaNeve, inImmagine, quoteIn } from './fusione.js';
import { Miscela, RIENTRO } from './miscela.js';
import { fondo } from './dinamica.js';
import { colonna } from './sfondo.js';
import { mappe, inUnPunto, inversione } from './temporali.js';
import { alMare } from './pressione.js';
import { cielo, posa, velatura, inUnPunto as cieloQui } from './nubi.js';
import { leggiImmagine, applica, elabora, campoQuota, quotaDiPartenza, quotaAttorno, impacca } from './satellite.js';
import { scaricaFoto, guarda, luogo, DIECI } from './foto.js';
import { prove, conTerra, piuAvanti } from './terra.js';
import { Nowcast, mappaCaduta, piove } from './nowcast.js';
import { mappaSecco, portaGiu } from './suolo.js';
const DATI = new URL('../dati/', import.meta.url), FISSI = new URL('../fissi/', import.meta.url), DIRETTA = 'https://meteo4-proxy.paolo-pao71.workers.dev/', PONTE = 'https://ponte-stazioni.nicola-dallap.workers.dev/trentino';
let M, quote = null, indice = null, E = null, E0 = null, futuri = new Map(), quadri = new Map(), foto = new Map(), dirette = [], quando = 0, memoria = [], scala = null, livelli = [], finestra = null, salvato = null, ultimoPunto = null, coda = Promise.resolve(), giro = 0, sposta = 0, neve = null, neveDa = 0, voluta = null, mm = null, mmDa = 0, tenute = 14; const radar = new Radar();          // tenute: istanti già calcolati da tenere in memoria (35 MB l'uno)
const adesso = () => Date.now() + sposta;            // lo spostamento serve solo alle prove
const manda = (m, t = []) => postMessage(m, t), stato = (testo, tipo = 'lavoro') => manda({ tipo: 'stato', testo, come: tipo });
const ore_ = o => Object.keys(o).filter(k => /^\d{10}$/.test(k)), chiaveOra = t => new Date(t).toISOString().replace(/\D/g, '').slice(0, 10);
const byteSfondo = async k => salvato ? salvato.sfondi[k].slice(0) : (await scarica(new URL(`sfondo/${k}.bin${indice.corse?.[k] ? '?' + indice.corse[k] : ''}`, DATI), 45000)).arrayBuffer();
async function avvia() {
  stato('Carico il rilievo'); const [t, m, f] = await Promise.all([scarica(new URL('terreno.bin', FISSI)).then(r => r.arrayBuffer()), scarica(new URL('luoghi.json', FISSI)).then(r => r.json()), scarica(new URL('fredde.bin', FISSI)).then(r => r.arrayBuffer())]); M = await Motore.crea(t, m, f);
  stato('Carico il modello'); await leggiIndice(); await leggiQuote();
}
async function leggiIndice() { const prima = indice?.corse; indice = await (await scarica(new URL(`indice.json?${Math.floor(Date.now() / 6e4)}`, DATI), 20000, 'no-store')).json(); if (M) { M.esclusi = indice.esclusi || {}; M.rapporti = indice.rapporti || {}; M.fissi = indice.barometri || {}; for (const k of [...M.file.keys()]) if (prima?.[k] !== indice.corse?.[k]) M.file.delete(k); } }          // un'ora rifatta con una corsa più nuova si rilegge
/** Quote dei livelli del modello: si rileggono solo se cambiano. */
async function leggiQuote() { if (quote === indice.quote) return; await M.quote(await (await scarica(new URL(indice.quote, DATI))).arrayBuffer()); quote = indice.quote; }
/** Le stazioni di Meteotrentino, dal loro file: lo passa il ponte (ponte/ponte.js), perché il loro sito non lo lascia leggere a un'altra pagina. Se il ponte non risponde c'è la copia che GitHub rifà a ogni giro. */
async function trentine() { const buone = daMeteotrentino(await json(PONTE, 8000).catch(() => null), ZONA); if (buone.length > 40) return buone; try { return (await json(new URL(`trentino.json?${Math.floor(Date.now() / 6e4)}`, DATI), 15000)).st; } catch (e) { return []; } }
/** Stazioni in diretta: Meteo4 per tutte, e per quelle ufficiali anche la loro rete, che arriva prima. Basta che risponda qualcuno; se non risponde nessuno, l'ultima lettura salvata su GitHub.
    Se la raccolta dell'ARPAV sta ancora lavorando la pagina torna a leggere dopo 20 secondi, non più di tre volte di fila; a Meteo4 intanto non si chiede di nuovo. */
let ultime = null, quattro = { t: 0, j: null }, subito = 0; const meteo4 = async () => { if (Math.abs(adesso() - quattro.t) > 4 * 6e4) { const j = await json(DIRETTA, 25000); quattro = { t: adesso(), j }; } return daMeteo4(quattro.j, ZONA); }; const copia = async (k, ms = 15000) => (await scarica(new URL(`stazioni/${k}.json`, DATI), ms, 'default', 1)).json(), json = async (u, ms) => (await scarica(u, ms, 'no-store', 1)).json();
const singole = new Map();          // le letture chieste dalla pagina per una stazione sola, quando se ne apre la scheda
async function stazioni() {
  const prima = ultime ?? copia(indice.istantanee.at(-1)).then(o => o.st).catch(() => null);
  const [g, mt, [arpav, bolzano, lavora]] = await Promise.all([meteo4().catch(() => []), trentine(), leggiReti(u => json(u, 8000), ZONA)]); for (const l of [mt, arpav, bolzano]) g.push(...unisci(g, l, true));
  subito = lavora ? subito + 1 : 0; if (lavora && subito < 4) manda({ tipo: 'torna' });
  for (const s of g) { const x = singole.get(s.id); if (x && adesso() - x.t < 36e5) rinnova(s, x); }
  if (g.length > 40) { ultime = conPrima(g, await prima, adesso()); dirette = [...dirette.slice(-15), { t: adesso(), st: ultime }]; return { g: ultime, t: adesso(), viva: true }; }
  const k = indice.istantanee.at(-1); if (!k) throw new Error('nessuna stazione'); const o = await (await scarica(new URL(`stazioni/${k}.json`, DATI))).json(); return { g: o.st, t: o.t, viva: false };
}
/** Aeroporti che hanno guardato il cielo entro 80 minuti da t. */
const scali = t => ((salvato ? salvato.aeroporti : indice?.aeroporti) || []).filter(a => Math.abs(a.t - t) <= 80 * 6e4);
/** Stazioni con il visibilimetro che hanno misurato entro 80 minuti dall'ora di E. */
const visibili = E => (E.grezze || []).filter(s => s.vis != null && Math.abs(E.t - s.tV) <= 80 * 6e4).map(s => ({ nome: s.nome, lat: s.lat, lon: s.lon, z: s.z, t: s.tV, vis: s.vis }));
const viste = new Map(), daChiave = k => Date.UTC(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8), +k.slice(8, 10), +k.slice(10, 12)), inChiave = t => new Date(t).toISOString().replace(/\D/g, '').slice(0, 12);
/** Immagine elaborata su GitHub, o salvata nel file aperto. */
async function elaborata(k) { if (!viste.has(k)) { const b = salvato ? salvato.nubi.find(x => x.k === k).b.slice(0) : await (await scarica(new URL(`nubi/${k}.bin`, DATI), 20000)).arrayBuffer(); while (viste.size > 5) viste.delete(viste.keys().next().value); viste.set(k, await leggiImmagine(b)); } return viste.get(k); }
/** GitHub gira quando può, anche una volta all'ora, e il satellite ha un'immagine nuova ogni 10 minuti: le più nuove si leggono qui, direttamente da EUMETSAT, e si aggiungono alla storia tenuta su GitHub. fresca: l'ultima. */
let fresca = null, leggo = null;
const riquadri = () => (indice?.nubi?.riquadri || []).map(q => ({ t: q[0], lat: q[1], lon: q[2], z: q[3], da: q[4], a: q[5], netto: q[10], r: q[11] ?? .6 }));
async function piuNuove() {
  if (salvato || typeof OffscreenCanvas === 'undefined' || !M) return false; const ora = adesso(), k = indice?.nubi?.tempi?.at(-1), ult = Math.floor((ora - 20 * 6e4) / DIECI) * DIECI; if (fresca && fresca.t >= ult) return false;
  let P = fresca && ora - fresca.t < 3 * 36e5 && (!k || fresca.t >= daChiave(k)) ? fresca : k ? await elaborata(k) : null; if (P && P.t >= ult) return false;
  const una = async t => { try { return await scaricaFoto(t); } catch (e) { return null; } }, ultima = await una(ult) || (P && P.t >= ult - DIECI ? null : await una(ult - DIECI)); if (!ultima) return false;
  // se l'ultima già pronta è di più di 40 minuti prima si guarda anche in mezzo, ogni mezz'ora: così si sa che cosa c'era sotto alle nubi arrivate dopo
  const prima = []; for (let t = ultima.t - 3 * DIECI; P && t > P.t + DIECI && prima.length < 3; t -= 3 * DIECI) prima.unshift(t); const F = [...(await Promise.all(prima.map(una))).filter(Boolean), ultima], R = riquadri();
  for (const f of F) { const S = await M.sfondo(f.t, byteSfondo, indice.sfondi); if (!S?.nubi) continue; const q = guarda(f, S), l = P?.larga; P = elabora(q, P, campoQuota(R.filter(x => Math.abs(f.t - x.t) < 100 * 6e4), quotaDiPartenza(q, S)), luogo(S)); if (l) P.larga = { ...l, z: quotaAttorno(P) }; }
  if (!P || P === fresca || P.t !== ultima.t) return false; fresca = P; return true;
}
/** Una lettura alla volta; chi aspetta non aspetta più di ms, e se arriva dopo la pagina si aggiorna da sola. */
function leggiNuove(ms) { leggo ??= piuNuove().catch(e => { console.warn('satellite:', e.message); return false; }).finally(() => { leggo = null; }); let tardi = false; return Promise.race([leggo, new Promise(poi => setTimeout(() => { tardi = true; poi(false); }, ms))]).then(si => { if (tardi && leggo) leggo.then(x => { if (x) accoda(rifai); }); return si; }); }
/** Le nubi viste dal satellite entrano nello sfondo S che vale all'ora t: per adesso e per dopo si porta avanti l'ultima immagine, per le ore passate si prende la più vicina. Senza immagini restano quelle del modello. Poi quello che si misura da terra (terra.js): g sono le letture delle stazioni a quell'ora, null per le ore dopo. */
async function conNubi(S, t, g = null) {
  const l = salvato ? salvato.nubi?.map(x => x.k) : indice?.nubi?.tempi; if (!S) return S; let k = null; for (const x of l || []) if (k == null || Math.abs(daChiave(x) - t) < Math.abs(daChiave(k) - t)) k = x; const nuova = !salvato && fresca && (k == null || Math.abs(fresca.t - t) < Math.abs(daChiave(k) - t)), eta = nuova ? (t - fresca.t) / 36e5 : k ? (t - daChiave(k)) / 36e5 : 99; if (eta > 12 || eta < -.5) return S;
  try { const P = nuova ? fresca : await elaborata(k); if (!P) return S; const X = posa(applica(S, P, t)); return g ? conTerra(X, prove(g, scali(t), t, M.esclusi)) : piuAvanti(X, E0?.S, (t - E0?.t) / 36e5); } catch (e) { console.warn('satellite:', e.message); return S; }
}
const vento = A => ({ G: { nx: A.G.nx, ny: A.G.ny, nz: A.G.nz, lon0: A.G.lon0, lat0: A.G.lat0, dlon: A.G.dlon, dlat: A.G.dlat, zc: A.G.zc.slice(), vol: A.G.vol.slice(), k0: A.G.k0.slice() }, u: A.u.slice(), v: A.v.slice(), w: A.w.slice() });
function mandaCampi(quale, A, altro = {}) { const tr = trame(A), v = vento(A); manda({ tipo: 'campi', quale, trame: tr, vento: v, scala, ...altro }, [tr.a.buffer, tr.b.buffer, v.u.buffer, v.v.buffer, v.w.buffer, v.G.vol.buffer, v.G.k0.buffer, v.G.zc.buffer]); }
async function calcola(S, g, t, viva, storia) {
  const era = quando, vista = quando < 0 ? E?.t : null; stato('Ricostruisco l\'aria'); futuri.clear(); E0 = null; E = M.istante(S, g, t, viva === 'salvato' ? t : Math.max(t, 0)); E0 = E; E0.viva = viva; E0.storia = storia;
  if (vista != null) { ore(); const l = istanti(), x = l.find(x => x.t === vista) || l.at(-1); if (voluta === era || voluta == null) voluta = x?.h ?? 0; spostata = era; await vai(x?.h ?? 0); spostata = null; return; }          // chi guarda un momento passato resta su quel momento, anche se intanto adesso è andato avanti
  if (quando) { voluta = quando; await vai(quando); return; } mostra();
}
/** Dati non usati adesso: quelli esclusi per la storia della stazione e quelli che in questo momento non tornano con le vicine. */
function esclusi() {
  const g = new Map(E0.grezze.map(s => [s.id, s])), CHE = { UR: 'umidità', T: 'temperatura' }, out = []; for (const [id, e] of Object.entries(M.esclusi)) for (const [k, m] of Object.entries(e)) if (k !== 'nome') out.push({ id, nome: g.get(id)?.nome || e.nome || id, lat: g.get(id)?.lat, lon: g.get(id)?.lon, cosa: CHE[k] || k, motivo: m, storia: true });
  for (const s of E0.st) if (s.fermo || s.guasto || s.ridotta) out.push({ id: s.id, nome: s.nome, lat: s.lat, lon: s.lon, cosa: s.ridotta ? 'velocità' : 'vento', motivo: s.fermo || s.guasto || s.ridotta }); for (const s of E0.st) if (s.senzaUR && !s.scarto) out.push({ id: s.id, nome: s.nome, lat: s.lat, lon: s.lon, cosa: 'umidità', motivo: s.senzaUR }); for (const s of E0.st) if (s.scarto && !s.tolto?.tutto) out.push({ id: s.id, nome: s.nome, lat: s.lat, lon: s.lon, cosa: 'tutto', motivo: s.scarto }); return out.sort((a, b) => (b.storia ? 1 : 0) - (a.storia ? 1 : 0) || a.nome.localeCompare(b.nome));
}
/** Quanto l'aria a 2 m è più fredda o più calda del primo livello del modello, quota del suo terreno, vapore a 2 m e al primo livello: serve per i colori al suolo. */
function pelleModello(S) { const n = S.g.nx * S.g.ny, d = new Uint16Array(n * 4); for (let c = 0; c < n; c++) { d[c * 4] = mezzo(S.t2[c] - S.T[c * S.L]); d[c * 4 + 1] = mezzo(S.hs[c]); d[c * 4 + 2] = mezzo(vapore(S.td2[c], 100, S.p[c * S.L])); d[c * 4 + 3] = mezzo(S.q[c * S.L]); } return { nx: S.g.nx, ny: S.g.ny, d, r: [S.g.lon0 - S.g.dlon / 2, S.g.lat0 - S.g.dlat / 2, 1 / (S.g.nx * S.g.dlon), 1 / (S.g.ny * S.g.dlat)] }; }
/** A che quota viaggiano le nubi alte, misurato nell'ultima ora: quota, cima, vento e, per confronto, la quota che darebbe la sola temperatura. null se non ce ne sono o se il moto non si legge. */
function moto(p) {
  const l = salvato ? null : indice?.nubi?.riquadri; if (!l?.length || !E?.S.sat || E.t - l[l.length - 1][0] > 2 * 36e5) return null; let s = null; const v = p ? l.map(q => [q, Math.hypot((q[1] - p.lat) * 111.2, (q[2] - p.lon) * 77.4)]).filter(x => x[1] < 70).sort((a, b) => a[1] - b[1]).slice(0, 4).map(x => x[0]) : l; if (!v.length) return null;
  const med = i => { const a = v.map(q => q[i]).sort((x, y) => x - y); return a[a.length >> 1]; }; s = { z: med(3), da: med(4), a: med(5), u: med(6), v: med(7), temp: med(8), T: med(9), n: v.length }; const c = colonna(E.S, med(1), med(2)); s.cima = c.veloA > 0 ? c.veloA : velatura(c.z, c.p, c.T, c.z.length, s.z)[1]; return s;
}
/** La temperatura com'è stata letta: per la mappa quella vecchia di mezz'ora si porta a adesso, sull'icona va la misura. */
const misurata = s => s.T == null ? null : s.mis ?? s.T;
/** Tutto quello che la stazione ha misurato, e che cosa non si usa. */
function lettura_(s, g) { if (!g) return null; const e = M.esclusi[s.id] || {}, no = {}; if (s.T == null && g.T != null) no.T = e.T || `segna ${g.T.toFixed(1).replace('.', ',')} °C, il sensore non risponde`; if (s.UR == null && g.UR != null) no.UR = e.UR || s.senzaUR || `segna ${Math.round(g.UR)} %, non credibile`; if (g.W != null && (!s.vento || s.fermo || s.guasto) && (e.vento || s.fermo || s.guasto)) no.W = e.vento || s.fermo || s.guasto; return { t: g.t, T: g.T, UR: g.UR, PR: g.PR > 700 ? g.PR : null, W: g.W, G: g.G, gr: g.gr, P: g.P, R: g.R, tU: g.tU || null, TU: g.TU ?? null, tW: g.tW || null, tR: g.tR || null, ...(g.vis != null && { vis: g.vis, tV: g.tV }), cod: g.cod ?? g.id, seq: g.seq, HS: g.HS ?? null, uff: g.uff, rete: g.rete ?? ultime?.find(x => x.id === s.id)?.rete, no }; }
/** Manda alla pagina l'istante scelto (adesso, un'ora passata o una delle prossime). */
function mostra() {
  scala = { suolo: scale(E.reg) }; for (const q of livelli) scala[q] = scale(E.reg, q);
  const lette = new Map((E.grezze || []).map(s => [s.id, s])), segni = E.st.length ? M.segni(E, quando > 0 ? null : E.storia || []) : {}, st = E.st.map(s => ({ id: s.id, nome: s.nome, lat: s.lat, lon: s.lon, z: s.z, letta: lettura_(s, lette.get(s.id)), segni: segni[s.id], T: misurata(s), UR: s.UR != null ? s.letta ?? s.UR : null, W: s.fermo || s.guasto ? null : s.W, G: s.G, gr: s.gr, q: s.q, u: s.u, v: s.v, vento: s.vento, uff: s.uff, th: s.T != null && s.p ? virtuale(theta(s.T, s.p), s.q ?? 0) - 273.15 : null, scarto: s.scarto, P: s.P }));
  mandaCampi('regione', E.reg, { t: E.t, t0: E0.t, quando, era: spostata, viva: E0.viva, corsa: E.S.corsa, modello: E.S.modello, stazioni: st, esclusi: esclusi(), errori: E0.errori ??= M.errori(E0), accese: E.F, modelli: indice?.modelli || null, miscela: !!mm?.copre(E.t), pelle: pelleModello(E.S), satellite: E.S.sat || null, aeroporti: quando > 0 ? [] : scali(E.t), visibili: quando > 0 ? [] : visibili(E), provaNubi: salvato ? null : indice?.nubi?.prova || null, moto: moto() });
  if (finestra) dettaglio(finestra); if (aperta) sezione(aperta); strati(E); const e = E; accoda(() => temporali(e));
}
/** Pressione, nubi, zero termico e grandezze per i temporali: si calcolano dopo, così la mappa non aspetta. Restano insieme all'ora a cui valgono. */
function temporali(e) {
  if (e !== E) return; if (!e.mp) { const mp = mappe(e.reg, e.S); Object.assign(mp.M, cielo(e.reg, e.S), { p: alMare(e.S, M.G, e.baro, e.rif, e.fP) }); e.mp = mp; }
  manda({ tipo: 'temporali', ...e.mp, quando, satellite: e.S.sat || null });
}
/** Precipitazioni e quota neve all'ora mostrata: radar per adesso e per il passato, modelli per dopo. La quota neve viene sempre dalla colonna di quell'ora, la stessa che si vede nella scheda. */
function strati(e) {
  const t = e.t, h = quando, invia = p => manda({ tipo: 'strati', t, limite: inImmagine(e.qn ??= quotaNeve(e.reg, M.R), e.reg.G), pioggia: p, creato: neve?.creato || null }); e.pioggia = (h <= 0 ? e.radar : dopoRadar(h)) || neve?.pioggia(t) || null; invia(e.pioggia);
  if (h > 0 || e.radar || salvato || typeof OffscreenCanvas === 'undefined') return;
  radar.leggi(t).then(async su => { if (!su) return; const s = await secco(e), o = s ? { ...su, d: portaGiu(su.d, s) } : su; e.alto = su; e.radar = o; if (E === e) { e.pioggia = o; invia(o); if (ultimoPunto) accoda(() => ultimoPunto && punto(ultimoPunto)); } if (e === E0) e.prima = await radar.leggi(o.t - 20 * 6e4); }).catch(() => { /* resta la previsione */ });
}
/** Pioggia misurata dai pluviometri nell'ultima ora: totale del giorno di adesso meno quello della fotografia di circa un'ora fa. Con il freddo i pluviometri amatoriali non sono riscaldati e la neve non la vedono: si lasciano fuori. */
async function pluviometri(e) {
  const q = indice.istantanee.map(k => ({ k, d: Math.abs(e.t - daChiave(k) - 36e5) })).filter(x => x.d < 35 * 6e4).sort((a, b) => a.d - b.d)[0]; if (!q) return []; const giorno = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });
  const prima = new Map((await (await scarica(new URL(`stazioni/${q.k}.json`, DATI))).json()).st.map(s => [s.id, s])), out = []; for (const s of e.grezze) { const p = prima.get(s.id), a = s.tR ?? s.t, da = p?.tR ?? p?.t; if (p?.R == null || s.R == null || !a || !da || e.t - a > 36e5) continue; const min = (a - da) / 6e4, mm = s.R - p.R; if (min < 25 || min > 110 || mm < 0 || mm > 90 || giorno(a - 6e4) !== giorno(da) || (!s.uff && !(s.T >= 2))) continue; out.push({ id: s.id, lat: s.lat, lon: s.lon, mm, da, a }); } return out;
}
/** Zero termico della colonna del modello: la quota più alta dove si passa sopra lo zero. */
function zero(S, lat, lon) { const c = colonna(S, lat, lon); for (let l = c.z.length - 1; l > 0; l--) if (c.T[l] < 0 && c.T[l - 1] >= 0) return c.z[l - 1] + c.T[l - 1] / (c.T[l - 1] - c.T[l]) * (c.z[l] - c.z[l - 1]); return c.hs; }
let fascio = null; const leggiFascio = () => fascio ??= scarica(new URL('fascio.json', FISSI)).then(r => r.json()).catch(x => { fascio = null; throw x; });
/** Aria secca tra il fascio del radar e il suolo all'ora di e; null se manca l'altezza del fascio: allora vale l'intensità in quota. */
async function secco(e) { try { const Q = await leggiFascio(); return e.aria ??= mappaSecco(Q, (a, b) => M.R.h(a, b), e.S); } catch (x) { console.warn('aria sotto il radar:', x.message); return null; } }
/** Pioggia da un'ora fa a un'ora dopo: si prepara la prima volta che serve e vale finché non arrivano dati nuovi. null senza radar, { asciutto } se nell'ultima ora non ha piovuto da nessuna parte. */
function nowcast() {
  const e = E0; if (!e || salvato || typeof OffscreenCanvas === 'undefined') return Promise.resolve(null);
  return e.nowcast ??= (async () => {
    const u = await radar.leggi(e.t); if (!u || e.t - u.t > 25 * 6e4) return null; const altre = await Promise.all([4, 8, 12].map(k => radar.esatta(u.t - k * 3e5))); if (![u, ...altre].some(o => o && piove(o))) return { asciutto: true, t: u.t };
    const [F, Q, P, s] = await Promise.all([radar.serie(u.t, 25), leggiFascio(), pluviometri(e).catch(() => []), secco(e)]); if (F.slice(0, 13).filter(Boolean).length < 7) return null;
    const n = new Nowcast(F, e.t, mappaCaduta(Q, (a, b) => M.R.h(a, b), (a, b) => zero(e.S, a, b)), s); n.tara(P); n.misure = P.filter(p => p.a - p.da > 44 * 6e4 && p.a - p.da < 76 * 6e4).map(p => [p.id, +p.mm.toFixed(1)]); return n;
  })().catch(x => { fascio = null; console.warn('radar:', x.message); return null; });
}
/** Accumulo al suolo negli ultimi (min < 0) o nei prossimi minuti; con 0 solo dove vanno gli echi. */
function accumulo(min) {
  const e = E0; nowcast().then(n => { if (e !== E0 || quando) return; if (!n || n.asciutto) { manda({ tipo: 'accumulo', min, manca: !n, asciutto: !!n, radar: n?.t ?? null }); return; }
    const [da, a] = min < 0 ? [e.t + min * 6e4, e.t] : [e.t, e.t + min * 6e4]; manda({ tipo: 'accumulo', min, da, a, pioggia: min ? n.accumulo(da, a) : null, vento: n.vento, prova: n.prova, misure: min === -60 ? n.misure : [], radar: n.t }); });
}
/** Immagini del radar da far scorrere, con quelle previste in coda. */
function film() { const e = E0; nowcast().then(n => { if (e !== E0 || quando) return; const p = n && !n.asciutto ? n.scorrere().map(o => ({ ...n.foglio(o.d, o.t, {}), vista: o.vista })) : []; manda({ tipo: 'film', passi: p }, p.map(o => o.d.buffer)); }); }
/** Precipitazione tra h ore a partire dal radar di adesso; null se il radar non c'è o l'ora è troppo lontana. */
function dopoRadar(h) { if (!E0?.alto || h > 3) return null; const m = E0.dopoR ??= new Map(); if (!m.has(h)) m.set(h, radar.avanti(E0.alto, E0.prima, h, neve, E0.t + h * 36e5, d => E0.aria ? portaGiu(d, E0.aria) : d)); return m.get(h); }
async function leggiNeve() { const k = indice.neve?.quota || indice.neve?.creato; if (!indice.neve || (neve && neveDa === k && k)) return; try { neve = await Neve.leggi(await (await scarica(new URL(`neve.bin?${k || Math.floor(Date.now() / 36e5)}`, DATI))).arrayBuffer()); neveDa = k; } catch (e) { console.warn('neve:', e.message); } }
/** Miscela dei modelli per le 24 ore: se manca si va avanti con il solo RUC. */
async function leggiMiscela() { const k = indice.futuro; if (!k || (mm && mmDa === k)) return; try { mm = await Miscela.leggi(await (await scarica(new URL(`futuro.bin?${k}`, DATI))).arrayBuffer()); mmDa = k; } catch (e) { console.warn('miscela:', e.message); } }
let lettura = null;          // l'ultima lettura delle stazioni: serve a rifare il conto quando arriva un'immagine nuova
/** Rifà il conto di adesso con le stesse stazioni e le nubi appena arrivate. */
async function rifai() { if (!lettura || salvato) return; const { g, t, viva } = lettura, S = await conNubi(await M.sfondo(t, byteSfondo, indice.sfondi), t, g); if (S) { await calcola(S, g, t, viva, memoria); ore(); stato(viva ? 'In diretta' : 'Diretta non raggiungibile: uso l\'ultima lettura salvata', viva ? 'vivo' : 'avviso'); } }
/** Una fotografia delle letture fatta da GitHub, tenuta in memoria: { t, st }; null se non si legge. */
async function fotografia(k) { if (!foto.has(k)) { const o = await copia(k, 9000).catch(() => null); if (!o) return null; foto.set(k, { t: daMinuto(k), st: o.st }); while (foto.size > 60) foto.delete(foto.keys().next().value); } return foto.get(k); }
const ricordo = f => f.ricordo ??= ricorda(pulisci(f.st, f.t, M.R, null, M.esclusi), f.t);
/** I cambi improvvisi si vedono confrontando con l'ora prima. Chi ha appena aperto la pagina non ha una memoria sua: le letture di prima vengono da GitHub. */
async function semina(t) { memoria.push(...(await Promise.all(semi(indice?.istantanee, memoria, t).map(fotografia))).filter(Boolean).map(ricordo)); memoria.sort((a, b) => a.t - b.t); }
async function aggiorna() {
  if (salvato) quadri.clear(); salvato = null; const mio = ++giro; stato('Leggo le stazioni in diretta'); try { await leggiIndice(); await leggiQuote(); } catch (e) { if (!indice || !quote) throw e; } const nuove = leggiNuove(indice.nubi?.tempi?.length ? 6000 : 12000); await Promise.all([leggiNeve(), leggiMiscela(), semina(adesso())]).catch(() => { /* restano quelle di prima */ }); const { g, t, viva } = await stazioni(); await nuove; if (mio !== giro) return; lettura = { g, t, viva };
  const S = await conNubi(await M.sfondo(t, byteSfondo, indice.sfondi), t, g); if (!S) { stato('Il modello su GitHub è fermo da troppe ore: non posso ricostruire l\'aria.', 'errore'); return; }
  await calcola(S, g, t, viva, memoria); if (viva) { memoria.push(ricorda(E.st, t)); let u = null; memoria = memoria.sort((a, b) => b.t - a.t).filter(x => { const e = (t - x.t) / 6e4; if (e > 185 || (u != null && u - x.t < (e <= 62 ? 24e4 : 168e4))) return false; u = x.t; return true; }).reverse(); manda({ tipo: 'memoria', memoria }); }
  ore(); stato(viva ? 'In diretta' : 'Diretta non raggiungibile: uso l\'ultima lettura salvata', viva ? 'vivo' : 'avviso'); accoda(passato);
}
/** Quante ore indietro si può andare, e da quante ore prima arriva la strada dell'aria. I momenti passati sono i quarti d'ora dell'orologio: una volta rifatti valgono sempre. */
const INDIETRO = 6, MIN = 6e4; let spostata = null, persi = new Set();
/** Dice se di un istante passato ci sono le letture (una fotografia entro 40 minuti) e lo sfondo del modello. */
function copertura() { const l = indice ? indice.istantanee.map(daMinuto).concat(dirette.map(f => f.t)) : [], d = sfondoTra(); return t => l.some(x => Math.abs(x - t) <= 40 * MIN) && d(t); }
function sfondoTra() { const d = (salvato ? ore_(salvato.sfondi) : indice.sfondi).map(oraDi).sort((a, b) => a - b); return t => { const prima = d.filter(x => x <= t).pop(), dopo = d.find(x => x >= t); return !!prima && (dopo ? dopo - prima < 3.1 * 36e5 : t - prima < 36e5); }; }
/** I momenti passati che si possono guardare: [{ h, t }]. */
function istanti() { if (salvato) return salvato.passate.map(p => ({ h: -Math.max(1, Math.round((E0.t - p.t) / 9e5)) / 4, t: p.t })).sort((a, b) => b.t - a.t); const si = copertura(); return quarti(E0.t, INDIETRO).filter(x => si(x.t)); }
/** Le letture di allora, e quelle attorno per vedere i cambi improvvisi. */
async function allora(t) {
  if (salvato) { const p = salvato.passate.find(p => p.t === t); return p ? { g: p.g, storia: [] } : null; }
  await Promise.all(indice.istantanee.filter(k => daMinuto(k) > t - 75 * MIN && daMinuto(k) < t + 45 * MIN).map(fotografia)); const l = [...foto.values(), ...dirette].filter(f => f.t > t - 75 * MIN && f.t < t + 45 * MIN); return l.some(f => Math.abs(f.t - t) <= 40 * MIN) ? { g: vicineA(l, t), storia: l.map(ricordo) } : null;
}
const tonda = t => t % 36e5 === 0, preme = t => Math.abs(E0.t - 3 * 36e5 - t) <= 31 * MIN && (tonda(t) || !!salvato);          // quella di tre ore fa serve per la tendenza della pressione
/** Fa posto per un altro istante: prima si buttano quelli dell'altra sezione, poi i più vecchi. Delle ore tonde resta il vento, che serve per la strada dell'aria. */
function posto(indietro) {
  for (;;) { const pieni = [...quadri.values()].filter(q => q.e); if (futuri.size + pieni.length < tenute) return; const q = pieni.find(q => q.e !== E && !preme(q.t)); if (futuri.size && (indietro || !q)) futuri.delete(futuri.keys().next().value); else if (!q) return; else if (tonda(q.t)) q.e = null; else quadri.delete(q.t); }
}
/** Un momento passato, rifatto dalle letture di allora: { t, reg, e }; null se manca qualcosa. vista: serve anche per guardarlo, non solo per seguire l'aria. */
async function quadro(t, vista = true) {
  const c = quadri.get(t); if (c && (c.e || !vista)) { quadri.delete(t); quadri.set(t, c); return c; }
  const [a, sf] = await Promise.all([allora(t), M.sfondo(t, byteSfondo, salvato ? ore_(salvato.sfondi) : indice.sfondi)]), S = vista && a ? await conNubi(sf, t, a.g) : sf; if (!a || !S) return null; const e = M.istante(S, a.g, t); e.fine = null; e.storia = a.storia; if (vista) posto(true); const q = { t, reg: e.reg, e: vista ? e : null, nato: E0.t }; quadri.set(t, q); return q;
}
const orario = t => new Date(t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
async function vai(h) {
  if (!E0 || (voluta != null && h !== voluta)) return; let e = E0; const prima = E, verso = h > quando ? 1 : -1;
  if (h < 0) { const x = istanti().find(x => x.h === h); e = null; if (x) { if (!quadri.get(x.t)?.e) stato(`Calcolo le ${orario(x.t)}`); e = (await quadro(x.t).catch(() => null))?.e || null; } }
  if (h > 0) { e = futuri.get(h); if (!e) { stato(h === 1 ? "Calcolo la prossima ora" : `Calcolo tra ${h} ore`); const S = await conNubi(await M.sfondo(E0.t + h * 36e5, byteSfondo, salvato ? ore_(salvato.sfondi) : indice.sfondi), E0.t + h * 36e5); if (S) { e = M.futuro(E0, S, h, salvato ? null : mm); posto(false); futuri.set(h, e); } } }
  if (!e) { manda({ tipo: 'manca', quando: h }); if (quando) { quando = 0; E = E0; mostra(); } return; } quando = h; E = e; if (prima && prima !== E) { prima.qui = null; if (prima !== E0) prima.det = null; } mostra(); stato('', 'pronto');
  if (h >= 0 || salvato) return; let n = 0; const accanto = async () => { if (quando !== h || voluta !== h || ++n > (tenute > 4 ? 3 : 1)) return; const x = istanti().find(x => x.h === h + n * verso / 4); if (x) { await quadro(x.t).catch(() => null); accoda(accanto); } }; accoda(accanto);          // intanto si preparano i momenti accanto, dalla parte in cui ci si sta muovendo
}
/** Quali ore si possono mostrare adesso. */
const oraDi = k => Date.UTC(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8), +k.slice(8, 10));
function ore() { const si = sfondoTra(), p = istanti().reverse(), l = p.map(x => x.h); l.push(0); for (let h = 1; h <= 24; h++) if (si(E0.t + h * 36e5)) l.push(h); manda({ tipo: 'ore', ore: l, tempi: Object.fromEntries(p.map(x => [x.h, x.t])) }); }
/** Le ore tonde da t in giù, quante ne servono alla strada dell'aria. */
const oreTonde = t => salvato ? salvato.passate.map(p => p.t).filter(x => x < t) : Array.from({ length: INDIETRO + 1 }, (_, i) => (Math.floor((t - 5 * MIN) / 36e5) - i) * 36e5).filter(x => x > t - (INDIETRO + .95) * 36e5);
/** Le ore passate servono per dire da dove viene l'aria: si calcolano con calma, una alla volta, così chi intanto tocca la mappa non aspetta che finiscano tutte. */
function passato() {
  const mio = giro, l = oreTonde(E0.t); persi.clear(); for (const q of [...quadri.values()]) if (q.e !== E && (q.t < E0.t - 14 * 36e5 || (q.t > q.nato - 35 * MIN && q.t < E0.t - 35 * MIN && !salvato))) quadri.delete(q.t);          // quelli rifatti quando mancavano ancora le letture di dopo si rifanno
  const una = async n => { if (mio !== giro) return; if (n < l.length) await quadro(l[n], tenute > 4 || preme(l[n])).catch(() => null); if (mio !== giro) return; if (n === 2 || n >= l.length) { if (ultimoPunto) punto(ultimoPunto); } if (n < l.length) accoda(() => una(n + 1)); };
  return una(0);
}
/** Guardando un'ora passata la strada dell'aria comincia ancora prima: le ore che mancano si calcolano una alla volta, solo per il vento, e poi la strada si allunga. Quelle che non si possono rifare restano segnate in persi. */
let allungo = null;
function allunga() {
  if (quando >= 0 || salvato || !ultimoPunto || allungo === E.t) return; const io = E.t, si = copertura(), mancano = oreTonde(io).filter(t => !quadri.has(t) && !persi.has(t) && si(t)); if (!mancano.length) return; allungo = io;
  const una = async () => { const t = mancano.shift(); if (E.t !== io || !ultimoPunto || !t) { allungo = null; if (E.t === io && ultimoPunto) punto(ultimoPunto); return; } if (!await quadro(t, false).catch(() => null)) persi.add(t); accoda(una); }; accoda(una);
}
/** Il vento fine segue lo sguardo, la traiettoria no: per il punto aperto si tiene la prima finestra che gli sta attorno, così spostarsi o ingrandire non la cambia. */
const attorno = (f, p) => !!f && Math.abs(f.lat - p.lat) < .13 && Math.abs(f.lon - p.lon) < .19; let aspetta = 0;
function finePer(p) { if (!attorno(E.qui, p)) E.qui = E.det && attorno(E.dove, p) ? { ...E.dove, A: E.det } : null; return E.qui?.A ?? null; }
/** Se si sta guardando altrove la finestra del punto si calcola a parte, quando non c'è altro da fare. */
function poiFine(p) { clearTimeout(aspetta); const e = E; aspetta = setTimeout(() => accoda(() => { if (E !== e || ultimoPunto !== p || finePer(p)) return; const prima = E.det, A = M.dettaglio(E, p.lat, p.lon); E.det = prima; E.qui = { lat: p.lat, lon: p.lon, A }; punto(p); }), 2500); }
function dettaglio(f) { finestra = f; if (!E) return; const g = E.qui && E.qui.lat === f.lat && E.qui.lon === f.lon ? E.qui.A : null, A = g ? (E.det = g) : M.dettaglio(E, f.lat, f.lon); E.dove = { lat: f.lat, lon: f.lon }; mandaCampi('dettaglio', A); }
function punto(p) { ultimoPunto = p; const fine = finePer(p), er = (E0.errori ??= M.errori(E0)).V, r = M.punto({ ...E, det: fine }, [...[...quadri.values()].filter(q => q.t !== E.t), ...(E === E0 ? [] : [{ t: E0.t, reg: E0.reg }]), ...[...futuri.values()].filter(f => f !== E)], p.lat, p.lon, p.quota, { quanti: tenute > 4 ? 96 : 48, peso: quando > 0 ? Math.max(1, er.modello / er.noi || 1) : 1 }); if (!fine) poiFine(p); r.L = r.L.map(l => ({ z: l.z, T: l.T, td: l.td, Tm: l.Tm, u: l.u, v: l.v, ur: l.ur, conta: l.conta, q: l.q, p: l.p, qm: l.qm })); if (r.stazione) r.stazione = (({ nome, d, T, UR, W, gr, vento, P }) => ({ nome, d, T, UR, W, gr, vento, P }))({ ...r.stazione, T: misurata(r.stazione) }); r.neve = quoteIn(E.qn ??= quotaNeve(E.reg, M.R), E.reg.G, p.lat, p.lon); r.mm = E.pioggia && E.pioggia.tipo !== 'modelli' ? radar.mm(E.pioggia, p.lat, p.lon) : neve?.mm(E.t, p.lat, p.lon) ?? null; r.alto = E.alto && E.pioggia === E.radar ? radar.mm(E.alto, p.lat, p.lon) : null; r.dopo = dopo(p);
  for (const l of r.L) { const g = .72 + .28 * Math.min(1, (l.z - r.h - 10) / 60); if (g >= 1) break; l.u *= g; l.v *= g; }
  if (E !== E0 && quando > 0 && r.quota == null) { const f = dueMetri(p); if (f && mm.copre(E.t)) { const v = r.fatti.valori, T = f(E.t), d = T - v.T; for (const l of r.L) { const g = d * Math.exp((r.h + 10 - l.z) / 45); if (Math.abs(g) < .02) break; l.ur = Math.min(100, l.ur * saturo(l.T) / saturo(l.T + g)); l.T += g; l.td = Math.min(l.td, l.T); } v.ur = Math.min(100, v.ur * saturo(v.T) / saturo(T)); v.T = T; v.td = Math.min(v.td, T); v.th += d; } }          // lo stesso numero del grafico
  for (const l of r.L) l.q = vapore(l.td, 100, l.p); r.gelo = r.quota == null ? M.gelo({ ...E, det: fine }, p.lat, p.lon, r.L[0]) : null; const cm = colonna(E.S, p.lat, p.lon); r.temporali = inUnPunto(r.L, r.h, cm); r.cielo = cieloQui(r.L, r.h, cm); if (r.cielo && E.S.sat) { r.cielo.sat = E.S.sat; if (r.cielo.velo) r.cielo.moto = moto(p); } if (r.cielo) { const vicino = l => quando > 0 ? null : l.map(a => ({ ...a, km: Math.hypot((a.lat - p.lat) * 111.2, (a.lon - p.lon) * 77.4) })).filter(a => a.km < 15 && Math.abs(a.z - r.h) < 150).sort((a, b) => a.km - b.km)[0] || null; r.cielo.scalo = vicino(scali(E.t)); r.cielo.visibile = vicino(visibili(E)); } r.inversione = inversione(r.L.map(l => l.z), r.L.map(l => l.T), r.L.length); r.pressione = barometro(p, r.quota == null ? r.h : r.z);
  manda({ tipo: 'punto', ...r, quando }); allunga(); if (E === E0 && !quando && p.quota == null) nowcast().then(n => { if (ultimoPunto === p && !quando && n?.punto) manda({ tipo: 'minuti', lat: p.lat, lon: p.lon, minuti: n.punto(p.lat, p.lon) }); }); }
/** Pressione alla quota z, al livello del mare, e di quanto è cambiata nelle ultime ore (3 se si può). */
function barometro(p, z) {
  const o = M.pressione(E, p.lat, p.lon, z), manca = e => Math.abs((E.t - e.t) / 36e5 - 3), e = [E0, ...[...quadri.values()].map(q => q.e), ...futuri.values()].filter(e => e && manca(e) < 1.6).sort((a, b) => manca(a) - manca(b))[0];
  return e ? { ...o, tende: o.qui - M.pressione(e, p.lat, p.lon, z).qui, ore: Math.round((E.t - e.t) / 36e5) } : o;
}
/** Temperatura a 2 m nelle ore dopo: miscela dei modelli, più lo scarto di adesso che svanisce, più le zone fredde. È la formula provata alle stazioni. */
function dueMetri(p) {
  if (salvato || !mm?.copre(E0.t)) return null; const h0 = M.R.h(p.lat, p.lon), L = M.sondaggio(E0, p.lat, p.lon), modelli = t => mm.punto('T', t, p.lat, p.lon) + .0055 * (mm.dentro(E0.S.hs, p.lat, p.lon) - h0), hs = mm.dentro(E0.S.hs, p.lat, p.lon), f0 = fondo(E0.F, M.R, p.lat, p.lon, hs);
  return t => { const h = (t - E0.t) / 36e5; return modelli(t) + (L[0].T - f0 - modelli(E0.t)) * Math.exp(-h / RIENTRO.T) + fondo(mm.accese(E0.F, E0.t, h), M.R, p.lat, p.lon, hs); };
}
/** Le prossime 24 ore in un punto: temperatura della miscela agganciata a quella di adesso, precipitazione e quota neve ora per ora. */
function dopo(p) {
  if (salvato || (!neve && !mm)) return null; const o = [], ora0 = Math.ceil(E0.t / 36e5) * 36e5, agg = dueMetri(p);
  for (let k = 0; k <= 24; k++) { const t = ora0 + k * 36e5; const hr = Math.round((t - E0.t) / 36e5), vicino = hr >= 1 && hr <= 3 && E0.radar ? dopoRadar(hr) : null; o.push({ t, mm: (vicino ? radar.mm(vicino, p.lat, p.lon) : neve?.mm(t, p.lat, p.lon)) ?? null, neve: neve?.quote(t, p.lat, p.lon) ?? null, T: agg && mm.copre(t) ? agg(t) : null }); } return o.some(x => x.mm != null || x.T != null) ? o : null;
}
/** La sezione aperta si rifà insieme alla mappa, prima dei conti per i temporali: così non resta indietro di qualche secondo. */
let aperta = null;
function sezione(s) { aperta = s; const S = M.sezione(E, s.linea, { nx: s.nx || 260, zmax: s.zmax, sopra: s.sopra, nk: s.nk || 90 }); manda({ tipo: 'sezione', ...S, t: E.t }); }
/** Le letture delle tre ore prima, da mettere nel file salvato. */
async function passate() { const l = []; for (const t of oreTonde(E0.t).slice(0, 3)) { const a = await allora(t); if (a) l.push({ k: inChiave(t), t, g: a.g }); } return l; }
async function salva() { const E = E0, k = new Set(); for (const d of [-3, -2, -1, 0, 1, 2, 3]) for (const e of [0, 1]) k.add(chiaveOra(Math.floor(E.t / 36e5 - d + e) * 36e5)); const sf = {}; for (const x of k) if (salvato ? salvato.sfondi[x] : indice.sfondi.includes(x)) sf[x] = await byteSfondo(x); sf.quote = salvato ? salvato.sfondi.quote.slice(0) : await (await scarica(new URL(indice.quote, DATI))).arrayBuffer(); const nb = []; if (E.S.sat && !salvato) for (const x of indice.nubi.tempi) { const t = daChiave(x); if ([0, 1, 2, 3].some(h => Math.abs(E.t - h * 36e5 - t) < 16 * 6e4) || t === E.S.sat.t) try { nb.push([x, await (await scarica(new URL(`nubi/${x}.bin`, DATI), 20000)).arrayBuffer()]); } catch (e) { /* si salva senza */ } } if (fresca && !salvato && E.S.sat?.t === fresca.t) nb.push([inChiave(fresca.t), await new Response(new Blob([impacca(fresca)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()]); for (const [x, b] of nb) sf['nubi' + x] = b; manda({ tipo: 'salvato', dati: { tipo: 'aria3d', versione: 2, t: E.t, stazioni: E.st.map(({ id, nome, uff, rete, lat, lon, z, T, UR, letta, PR, W, G, gr, P, t, vis, tV, rad, tS }) => ({ id, nome, uff, rete, lat, lon, z, T, UR: letta > UR ? letta : UR, PR, W, G, gr, P, t, vis, tV, rad, tS })), passate: salvato ? salvato.passate : await passate(), memoria, esclusi: M.esclusi, rapporti: M.rapporti, barometri: M.fissi, aeroporti: scali(E.t) }, sfondi: sf }); }
async function apri(d) { await M.quote(d.sfondi.quote.slice(0)); quote = null; lettura = null; salvato = { sfondi: d.sfondi, passate: d.passate || [], aeroporti: d.aeroporti || [], nubi: Object.keys(d.sfondi).filter(k => k.startsWith('nubi')).map(k => ({ k: k.slice(4), b: d.sfondi[k] })) }; viste.clear(); giro++; quadri.clear(); futuri.clear(); quando = 0; M.file.clear(); M.esclusi = d.esclusi || {}; M.rapporti = d.rapporti || {}; M.fissi = d.barometri || {}; const S = await conNubi(await M.sfondo(d.t, byteSfondo, ore_(d.sfondi)), d.t, d.stazioni); if (!S) { stato('Nel file manca il modello.', 'errore'); return; } await calcola(S, d.stazioni, d.t, 'salvato', d.memoria || []); ore(); stato('Momento salvato', 'fermo'); accoda(passato); }
const FARE = { avvia: async m => { memoria = m.memoria || []; sposta = m.sposta || 0; livelli = m.livelli || []; if (m.leggero) tenute = 4; await avvia(); if (m.finestra) finestra = m.finestra; await aggiorna(); }, lettura: m => { singole.set(m.id, m.x); }, aggiorna: async () => { if (!M) await avvia(); M.file.clear(); await aggiorna(); }, dettaglio: m => dettaglio({ lat: m.lat, lon: m.lon }), punto: m => E && punto(m), via: () => { ultimoPunto = null; if (E) E.qui = null; }, sezione: m => E && sezione(m), senzasezione: () => { aperta = null; }, salva: () => E0 && salva(), vai: m => vai(m.h), apri: m => apri(m.dati), accumulo: m => accumulo(m.min), film };
function accoda(f) { coda = coda.then(f).catch(e => { console.error(e); stato(E ? 'Non riesco ad aggiornare, riprovo tra poco' : 'Non riesco a leggere i dati, riprovo tra poco', 'errore'); manda({ tipo: 'inciampo', testo: String(e && e.message || e) }); }); }
onmessage = ({ data: m }) => { if (m.fai === 'vai') voluta = m.h; if (FARE[m.fai]) accoda(() => FARE[m.fai](m)); };
