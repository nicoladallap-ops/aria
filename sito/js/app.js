// La pagina: collega dati, scena 3D, sezioni e schede. Solo numeri e grafici.
import { Rilievo, espandi } from './rilievo.js';
import { Vista, tavolozza, limiti } from './vista.js';
import { Sezione, sondaggio, strada, num, ROSSO, VERDE } from './grafici.js';
import { daDove } from './fisica.js';
const $ = q => document.querySelector(q), el = (t, a = {}, ...f) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) k === 'su' ? e.onclick = v : k in e ? e[k] = v : e.setAttribute(k, v); e.append(...f.flat().filter(x => x != null)); return e; }, ora = t => new Date(t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
const COLORI = [['', 'Solo rilievo'], ['T', 'Temperatura'], ['th', 'Temperatura potenziale'], ['q', 'Vapore'], ['ur', 'Umidità relativa'], ['V', 'Vento'], ['w', 'Moto verticale'], ['conta', 'Peso delle stazioni']];
/** Quote della mappa: metri sul mare e superficie di pressione vicina (atmosfera standard). */
const QUOTE = [[10400, 250], [9200, 300], [7200, 400], [5500, 500], [4200, 600], [3000, 700], [2000], [1500, 850], [1000], [500], [null]], CIME = [[null, 'bassa'], [6000, '6 km'], [11500, '11 km']];
const metri = z => { const s = String(Math.round(z)); return (s.length > 4 ? s.slice(0, -3) + '\u202f' + s.slice(-3) : s) + ' m'; }, circa = (z, p = 10) => metri(Math.round(z / p) * p), segno = (x, n = 1) => { const s = num(x, n); return x > 0 && /[1-9]/.test(s) ? '+' + s : s; }, ROSA = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'], da = (u, v) => ROSA[Math.round(daDove(u, v) / 22.5) % 16];
const leggi = (k, d) => { try { return JSON.parse(localStorage.getItem('aria3d.' + k)) ?? d; } catch (e) { return d; } }, scrivi = (k, v) => { try { localStorage.setItem('aria3d.' + k, JSON.stringify(v)); } catch (e) { /* senza memoria si va avanti */ } };
let V, W, sez, quando = 0, possibili = [0], dati = null, P = null, S = null, quota = null, cima = null, alto = false, timer = null, det = null, attesaPunto = false, partenza = [], fermo = false;
const stretto = () => matchMedia('(max-width:720px)').matches;

function velo(t) { if (t) $('#velotesto').textContent = t; else $('#velo').classList.add('via'); }
function aiuto(t) { $('#aiuto').textContent = t || ''; $('#aiuto').hidden = !t; }
function stato() {
  if (!dati) return; const n = dati.stazioni.filter(s => !s.scarto).length, h = dati.quando, m = dati.modello === 'icon-d2-ruc' ? 'RUC' : 'ICON-D2', vecchia = !h && dati.viva === false, e = $('#stato'), p = (t, c = '') => el('span', { textContent: t, className: c });
  e.className = vecchia || (h <= 0 && n < 60) ? 'avviso' : ''; e.replaceChildren(el('b', { textContent: (dati.viva === 'salvato' ? new Date(dati.t).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', timeZone: 'Europe/Rome' }) + ' ' : '') + ora(dati.t) }), ...(h > 0 ? [p('previsione')] : [p(`${n} stazioni`)]), p(`${m} ${ora(Date.parse(dati.corsa))}`, 'corsa'), ...(vecchia ? [p('diretta non raggiungibile')] : []));
}
// ---- colori e legenda
const lim = () => dati?.scala[quota ?? 'suolo'];
function legenda(e, nome, l) {
  e.style.visibility = nome && l ? '' : 'hidden'; if (!nome || !l) return; const [a, b] = limiti(nome, l), t = tavolozza(nome, [a, b]), st = []; for (let k = 0; k <= 24; k++) { const o = Math.round(k / 24 * 255) * 4; st.push(`rgba(${t[o]},${t[o + 1]},${t[o + 2]},${t[o + 3] / 255})`); }
  const m = (a + b) / 2, x = v => (v - a) / (b - a), t3 = k => [[0, num(a, k)], [.5, num(m, k)], [1, num(b, k)]], [unita, tac] = { T: ['°C', t3(0)], th: ['°C', t3(0)], q: ['g/kg', t3(1)], ur: ['%', a < 30 ? [[0, num(a, 0)], [x(40), '40'], [x(70), '70'], [1, '100']] : [[0, num(a, 0)], [x(70), '70'], [x(90), '90'], [1, '100']]], w: ['m/s', [[0, num(-b)], [.25, num(-b / 4)], [.5, '0'], [.75, segno(b / 4)], [1, segno(b)]]], V: ['km/h', [[0, '0'], [.25, num(b * .9, 0)], [.5, num(b * 1.8, 0)], [.75, num(b * 2.7, 0)], [1, num(b * 3.6, 0)]]], conta: ['%', [[0, '0'], [.5, '50'], [1, '100']]] }[nome];
  const i = el('i'); i.style.backgroundImage = `linear-gradient(90deg,${st.join(',')})`; e.replaceChildren(i, el('small', { textContent: unita }), el('div', {}, tac.map(([x, s]) => { const q = el('span', { textContent: s }); q.style.left = x * 100 + '%'; return q; })));
}
function colora() { const n = $('#colore').value; V.colora(n, lim()); legenda($('#legenda'), n, lim()); }
function scegliQuota(q) { quota = q; $('#quota').value = q ?? ''; const r = document.querySelector(`#quote input[value="${q ?? ''}"]`); if (r) r.checked = true; V.aQuota(q); colora(); if (P) chiediPunto({ lat: P.lat, lon: P.lon }); }

// ---- scheda di un punto
const riga = (n, v, b) => el('tr', {}, el('th', { scope: 'row', textContent: n }), el('td', {}, b ? el('b', { textContent: b }) : null, v ? (b ? ' ' : '') + v : null)), svg = (d, g = 0) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.style.transform = `rotate(${g}deg)`; s.innerHTML = `<path d="${d}"/>`; return s; }, FRECCIA = 'M4 12h16M14 6l6 6-6 6';
const vento = (u, v) => { const U = Math.hypot(u, v) * 3.6; return U < 1 ? ['calma'] : [svg(FRECCIA, Math.atan2(-v, u) * 180 / Math.PI), `${Math.round(U)}`, el('small', { textContent: `km/h da ${da(u, v)}` })]; };
const chiudi = f => el('button', { className: 'chiudi', 'aria-label': 'Chiudi', textContent: '×', su: f }), dato = (n, v, u, c = '') => el('div', { className: c }, el('dt', { textContent: n }), el('dd', {}, v, u ? el('small', { textContent: u }) : null)), serie = (c, t, tr) => { const i = el('i'); i.style.borderColor = c; if (tr) i.style.borderTopStyle = 'dashed'; return el('span', {}, i, t); };
function disegnaPunto() {
  if (!P) return; const f = P.fatti, a = f.valori, g = f.viaggio, s = P.stazione, sc = $('#scheda'), su = sc.scrollTop, c1 = el('canvas', { 'aria-label': "Quota dell'aria nel tempo" }), c2 = el('canvas', { 'aria-label': 'Temperatura e punto di rugiada con la quota' }), w = Math.abs(a.w) < .02 ? 0 : a.w;
  const vicina = s && P.z - P.h < 400;
  const strad = [riga('Percorso', `in ${num(g.ore, g.ore % 1 ? 1 : 0)} h, ±${num(g.sparsi, 0)} km`, `${num(g.km, 0)} km`), g.scesa > 60 ? riga('Discesa', `→ ${segno(g.scesa * .0098)} °C`, circa(g.scesa)) : null, g.salita > 60 ? riga('Salita', `→ ${segno(-g.salita * .0098)} °C`, circa(g.salita)) : null, riga('Calore scambiato', '°C', segno(g.dth)), riga('Vapore scambiato', 'g/kg', segno(g.dq)), g.cresta ? riga('Cresta superata', g.cresta.nome || '', metri(g.cresta.h)) : null];
  const col = [f.coperchio ? riga('Coperchio', `tra ${circa(f.coperchio.da, 50)} e ${circa(f.coperchio.a, 50)}`, `${segno(f.coperchio.salto)} °C`) : riga('Coperchio', '', 'nessuno'), riga('Rimescolata fino a', '', circa(f.rimescolata, 50)), riga('Condensa a', '', f.cond != null ? circa(f.cond, 50) : '–'), riga('Zero termico', '', f.zero != null ? circa(f.zero, 50) : 'al suolo'), riga('CAPE, CIN', 'J/kg', `${num(f.cape, 0)}, ${f.cin != null ? num(f.cin, 0) : '–'}`), f.mescola ? riga('Strati che si mescolano', '', `${circa(f.mescola.a, 50)} – ${circa(f.mescola.b, 50)}`) : null, f.ostacolo ? riga(`Per scavalcare ${f.ostacolo.nome || 'il monte davanti'}, ${metri(f.ostacolo.h)}`, `km/h, ne ha ${num(f.ostacolo.ha * 3.6, 0)}`, num(f.ostacolo.serve * 3.6, 0)) : null];
  sc.replaceChildren(...[el('div', { className: 'capo' }, el('div', {}, el('h2', { textContent: P.nome }), el('p', { textContent: `suolo ${metri(P.h)}, aria a ${circa(P.z)}` })), chiudi(chiudiPunto)),
    el('dl', { className: 'valori' }, dato('Temperatura', num(a.T), '°C'), dato('Potenziale', num(a.th - 273.15), '°C'), dato('Umidità', num(a.ur, 0), '%'), dato('Vapore', num(a.q, a.q < 1 ? 2 : 1), 'g/kg'), dato('Vento', vento(a.u, a.v), null, 'due'), dato('Verticale', w ? [svg(FRECCIA, w > 0 ? -90 : 90), num(Math.abs(w), 2)] : '0', 'm/s', w > .03 ? 'sale' : w < -.03 ? 'scende' : ''), dato('Stazioni', num(a.conta * 100, 0), '%')),
    vicina ? el('table', { className: 'righe' }, riga(`${s.nome}, a ${num(s.d)} km`, '', [s.T != null ? num(s.T) + ' °C' : null, s.UR != null ? num(s.UR, 0) + ' %' : null, s.W != null ? `${num(s.W, 0)} km/h${s.gr != null && s.W >= 1 ? ' ' + ROSA[Math.round(s.gr / 22.5) % 16] : ''}` : null].filter(Boolean).join(', '))) : null,
    el('figure', {}, el('figcaption', {}, el('h3', { textContent: "Strada dell'aria" })), c1), el('table', { className: 'righe' }, strad),
    el('figure', {}, el('figcaption', {}, el('h3', { textContent: 'Colonna' }), el('div', { className: 'gruppo', role: 'group', 'aria-label': 'Altezza del sondaggio' }, [[false, 'bassa'], [true, '11 km']].map(([k, t]) => el('button', { textContent: t, 'aria-pressed': alto === k, su: () => { alto = k; disegnaPunto(); } }))), el('div', { className: 'chiavi' }, serie(ROSSO, 'temperatura'), serie(VERDE, 'punto di rugiada'), serie('#7c898f', 'solo RUC', true))), c2), el('table', { className: 'righe' }, col)].filter(Boolean));
  strada(c1, P); sondaggio(c2, P.L, P.h, f, alto, P.z); sc.scrollTop = su;
}
function chiudiPunto() { P = null; V.percorso(null); W.postMessage({ fai: 'via' }); $('#scheda').hidden = true; $('#scena').classList.remove('conscheda'); if (S && stretto()) $('#cassetto').hidden = false; segna(); }
// ---- sezione
const titolo = () => `${S.capi[0]} – ${S.capi[1]}, ${num(S.lungo, 0)} km`;
function coloraSez() { const n = $('#coloresez').value; V.coloraParete(n, S.scala); legenda($('#legendasez'), n, S.scala); sez.mostra(S, n, S.scala); }
function chiudiSez() { $('#cassetto').hidden = true; sez.chiudi(); V.parete(null); S = null; segna(); }
function tastiCima() { $('#cimasez').replaceChildren(...CIME.map(([z, t]) => el('button', { textContent: t, 'aria-pressed': cima === z, su: () => { cima = z; tastiCima(); if (S) chiediSezione(S.linea); } }))); }
// ---- dati, errori, stazioni escluse
function disegnaDati() {
  if (!dati) return; const e = dati.errori, r = (n, x, k) => el('tr', {}, el('th', { scope: 'row', textContent: n }), ['noi', 'modello', 'stazioni'].map(c => el('td', { textContent: x[c] != null ? num(x[c], k) : '–' })), el('td', { textContent: x.n })), sc = dati.esclusi;
  $('#dati').replaceChildren(el('div', { className: 'capo' }, el('div', {}, el('h2', { textContent: 'Dati' })), chiudi(() => apriDati(false))),
    el('h3', { textContent: 'Errore nascondendo ogni stazione a turno' }), el('table', { className: 'errori' }, el('thead', {}, el('tr', {}, ['', 'Aria', 'solo RUC', 'solo stazioni', 'quante'].map(t => el('th', { textContent: t })))), el('tbody', {}, r('Temperatura, °C', e.T, 1), r('Vapore, g/kg', e.q, 2), r('Vento, km/h', e.V, 1))),
    el('h3', { textContent: `Stazioni con dati esclusi: ${new Set(sc.map(x => x.id)).size}` }), el('table', { className: 'escluse' }, sc.map(x => el('tr', { su: () => { if (x.lat == null) return; V.inquadra('', false, x.lat, x.lon, 38); if (stretto()) apriDati(false); } }, el('th', { scope: 'row', textContent: x.nome }), el('td', { textContent: x.cosa }), el('td', { textContent: x.motivo })))),
    el('p', { className: 'azioni' }, el('button', { id: 'salva', textContent: 'Salva questo momento', su: e => { e.target.disabled = true; W.postMessage({ fai: 'salva' }); } }), el('button', { textContent: fermo ? 'Torna in diretta' : 'Apri un momento', su: () => { if (fermo) { fermo = false; aggiorna(); } else $('#file').click(); } })),
    el('p', { className: 'fonti', textContent: 'Stazioni: Meteo4, Meteotrentino, ARPAV, Provincia di Bolzano. Modello: ICON-D2-RUC, DWD. Rilievo: Copernicus. Località: GeoNames.' }));
}
function apriDati(si) { $('#dati').hidden = !si; $('#scena').classList.toggle('condati', si); $('#apridati').setAttribute('aria-expanded', si); if (si) disegnaDati(); if (stretto()) { $('#scheda').hidden = si || !P; $('#cassetto').hidden = si || !S || !!P; } }
/** L'indirizzo ricorda punto e sezione: si può mandare a qualcuno. */
function segna() { const f = x => +x.toFixed(4), h = [S ? 's=' + S.linea.map(q => q.map(f).join(',')).join(';') : null, P ? `p=${f(P.lat)},${f(P.lon)}${P.quota != null ? ',' + Math.round(P.quota) : ''}` : null].filter(Boolean).join('&'); history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); }

// ---- azioni
function chiediPunto(q) { W.postMessage({ fai: 'punto', lat: q.lat, lon: q.lon, quota: q.quota === undefined ? quota : q.quota }); }
function tocca(q, vola) { attesaPunto = true; chiediPunto(q); if (vola) V.inquadra('', false, q.lat, q.lon, 60); chiediDettaglio(q); }
function chiediSezione(linea) { W.postMessage({ fai: 'sezione', linea, zmax: cima, nk: cima > 7000 ? 130 : 95, nx: Math.min(460, Math.max(200, Math.round(innerWidth * .4))) }); }
function traccia(linea) { strumento(false); const m = [0, 1].map(k => (linea[0][k] + linea[linea.length - 1][k]) / 2); V.parete(linea, false); if (stretto() && P) chiudiPunto(); chiediDettaglio({ lat: m[0], lon: m[1] }); S = { linea, nuova: true }; chiediSezione(linea); }
/** Il calcolo fine segue lo sguardo: si rifà solo se ci si sposta davvero. */
function chiediDettaglio(q) { if (det && Math.abs(q.lat - det.lat) < .13 && Math.abs(q.lon - det.lon) < .19) return; det = { lat: q.lat, lon: q.lon }; W.postMessage({ fai: 'dettaglio', ...det }); }
function strumento(si) { const b = $('#traccia'); b.setAttribute('aria-pressed', si); b.textContent = si ? 'Annulla' : 'Sezione'; V.strumento(si ? 'sezione' : 'guarda'); aiuto(si ? 'Trascina da A a B' : ''); }
function tempo() { $('#tempo').replaceChildren(...[-3, -2, -1, 0, 1, 2, 3].map(h => el('button', { textContent: h ? `${h > 0 ? '+' : '−'}${Math.abs(h)} h` : 'Adesso', disabled: !possibili.includes(h), 'aria-pressed': h === quando, su: () => { quando = h; tempo(); W.postMessage({ fai: 'vai', h }); } }))); }
function aggiorna() { clearTimeout(timer); timer = setTimeout(aggiorna, 5 * 60e3); if (!document.hidden && !fermo) W.postMessage({ fai: 'aggiorna' }); }

const RICEVI = {
  stato(m) { $('#testa').classList.toggle('lavoro', m.come === 'lavoro' && !!dati); if (!dati) { if (m.testo) velo(m.testo); } else if (m.come === 'errore') { $('#stato').className = 'errore'; $('#stato').textContent = m.testo; } else if (m.come !== 'lavoro') stato(); },
  ore(m) { possibili = m.ore; tempo(); }, manca() { quando = 0; tempo(); },
  campi(m) {
    V.campi(m.quale, m.trame, m.vento); if (m.quale === 'regione') {
      dati = m; quando = m.quando || 0; tempo(); V.stazioni(m.stazioni); V.allarmi = m.cambi.filter(c => c.peso > 1).map(c => ({ n: `${segno(c.dT)}° in ${c.min} min${c.raffica ? `, ${num(c.raffica, 0)} km/h` : ''}`, p: V.punto(c.lat, c.lon, c.z + 60), cl: 'allarme' })); velo(''); colora(); stato(); if (!$('#dati').hidden) disegnaDati(); if (!det) chiediDettaglio(V.centro()); partenza.splice(0).forEach(f => f());
    }
    if (P) chiediPunto({ lat: P.lat, lon: P.lon, quota: P.quota }); if (S && !S.nuova) chiediSezione(S.linea);
  },
  punto(m) { if (!P && !attesaPunto) return; const nuovo = attesaPunto; attesaPunto = false; P = m; if (m.z > m.h + 3400) alto = true; V.percorso(m); if (nuovo) { if (stretto()) { $('#cassetto').hidden = true; apriDati(false); } $('#scheda').hidden = false; $('#scena').classList.add('conscheda'); $('#scheda').scrollTop = 0; } disegnaPunto(); segna(); },
  sezione(m) { if (!S || JSON.stringify(m.linea) !== JSON.stringify(S.linea)) return; const nuova = S.nuova; S = m; if (nuova) { if (stretto()) apriDati(false); $('#cassetto').hidden = false; } $('#titolosez').textContent = titolo(); V.parete(m.linea, true, m.zmax); coloraSez(); segna(); },
  memoria(m) { scrivi('memoria', m.memoria); }, inciampo(m) { console.warn(m.testo); clearTimeout(timer); timer = setTimeout(aggiorna, 60e3); if (!dati) velo('Non riesco a leggere i dati. Riprovo tra un minuto.'); },
  async salvato(m) { const b64 = async b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(new Blob([b])); }), d = { ...m.dati, sfondi: {} }; for (const [k, b] of Object.entries(m.sfondi)) d.sfondi[k] = await b64(b); const z = await new Response(new Blob([JSON.stringify(d)]).stream().pipeThrough(new CompressionStream('gzip'))).blob(), t = new Date(d.t), n = x => String(x).padStart(2, '0'), a = el('a', { href: URL.createObjectURL(z), download: `aria_${t.getFullYear()}-${n(t.getMonth() + 1)}-${n(t.getDate())}_${n(t.getHours())}${n(t.getMinutes())}.aria` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); const s = $('#salva'); if (s) s.disabled = false; },
};
/** Bussola, tasti e cursore: ruotano la mappa e ne cambiano l'inclinazione. */
function puntoDiVista() {
  const b = $('#bussola'), inc = $('#inc'); let g = null; const ang = e => { const r = b.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; };
  V.su('vista', v => { $('#ago').style.transform = `rotate(${v.az.toFixed(1)}deg)`; const i = Math.round(v.inc); if (+inc.value !== i) inc.value = i; $('#gradi').textContent = i + '°'; }); inc.oninput = () => V.guarda({ inc: +inc.value });
  b.onpointerdown = e => { b.setPointerCapture(e.pointerId); g = { a: ang(e), az: V.verso().az, mosso: false }; }; b.onpointermove = e => { if (!g) return; const d = ang(e) - g.a; if (Math.abs(d) > 3) g.mosso = true; if (g.mosso) V.guarda({ az: g.az + d }); }; b.onpointerup = b.onpointercancel = () => { if (g && !g.mosso) V.guarda({ az: 0 }, true); g = null; }; b.onclick = e => { if (!e.detail) V.guarda({ az: 0 }, true); };
  for (const [q, s] of [['#giras', -1], ['#girad', 1]]) { const k = $(q), scatto = () => V.guarda({ az: Math.round((V.verso().az + s * 30) / 15) * 15 }, true); let t0 = 0; k.onpointerdown = e => { k.setPointerCapture(e.pointerId); t0 = performance.now(); V.gira = s; V.giraDa = t0 + 260; }; k.onpointerup = k.onpointercancel = () => { if (!V.gira) return; V.gira = 0; if (performance.now() - t0 < 260) scatto(); }; k.onclick = e => { if (!e.detail) scatto(); }; }
}
async function via() {
  if (typeof DecompressionStream === 'undefined' || !document.createElement('canvas').getContext('webgl2')) { velo('Questo browser è troppo vecchio per la vista 3D. Prova con una versione recente di Chrome, Safari, Firefox o Edge.'); return; }
  $('#colore').append(...COLORI.map(([v, t]) => new Option(t, v))); $('#colore').value = leggi('colore', 'th'); $('#coloresez').append(...COLORI.slice(1).map(([v, t]) => new Option(t, v))); $('#coloresez').value = 'th'; tastiCima();
  for (const [z, p] of QUOTE) { const i = el('input', { type: 'radio', name: 'quota', value: z ?? '', checked: z == null }); i.onchange = () => scegliQuota(z); $('#quote').append(el('label', {}, i, el('span', { textContent: z == null ? 'suolo' : metri(z) }), p ? el('small', { textContent: p + ' hPa' }) : null)); $('#quota').append(new Option(z == null ? 'Suolo' : metri(z) + (p ? ` (${p} hPa)` : ''), z ?? '')); } $('#quota').value = '';
  W = new Worker(new URL('./lavoro.js', import.meta.url), { type: 'module' }); const attesa = []; W.onmessage = ({ data: m }) => { if (V || m.tipo === 'stato' || m.tipo === 'inciampo') RICEVI[m.tipo]?.(m); else attesa.push(m); }; W.onerror = e => { console.error(e); velo('Qualcosa non ha funzionato nel calcolo. Ricarica la pagina.'); }; W.postMessage({ fai: 'avvia', memoria: leggi('memoria', []), sposta: window.ARIA_SPOSTA || 0, livelli: QUOTE.map(q => q[0]).filter(q => q != null) }); timer = setTimeout(aggiorna, 5 * 60e3);
  const [t, m, a] = await Promise.all(['terreno.bin', 'luoghi.json', 'acqua.bin'].map(async f => { const r = await fetch('fissi/' + f); if (!r.ok) throw new Error(f); return f.endsWith('json') ? r.json() : espandi(await r.arrayBuffer()); })), vista = window.vista = new Vista($('#scena'), new Rilievo(t, m.terreno), a, m);
  V = vista; puntoDiVista(); sez = new Sezione($('#sezferma'), $('#sezmossa'), $('#sezscritte'), $('#lettura')); sez.tocco = q => tocca({ lat: q.lat, lon: q.lon, quota: q.quota }); tempo(); V.su('punto', q => tocca(q)).su('sezione', l => traccia(l)).su('fermo', c => { if (c.dist < 130) chiediDettaglio(c); });
  $('#colore').onchange = () => { colora(); scrivi('colore', $('#colore').value); if ($('#colore').value && S && !S.nuova) { $('#coloresez').value = $('#colore').value; coloraSez(); } }; $('#coloresez').onchange = () => { if (S && !S.nuova) coloraSez(); }; $('#quota').onchange = e => scegliQuota(e.target.value === '' ? null : +e.target.value);
  $('#traccia').onclick = () => strumento($('#traccia').getAttribute('aria-pressed') !== 'true'); $('#chiudisez').onclick = chiudiSez; $('#apridati').onclick = () => apriDati($('#dati').hidden);
  $('#file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const d = JSON.parse(new TextDecoder().decode(await espandi(await f.arrayBuffer()))); if (d.tipo !== 'aria3d' || !d.sfondi.quote) throw 0; for (const k in d.sfondi) d.sfondi[k] = Uint8Array.from(atob(d.sfondi[k]), c => c.charCodeAt(0)).buffer; fermo = true; W.postMessage({ fai: 'apri', dati: d }); } catch (x) { $('#stato').className = 'errore'; $('#stato').textContent = 'File non leggibile'; } };
  addEventListener('keydown', e => { if (e.key !== 'Escape') return; if ($('#traccia').getAttribute('aria-pressed') === 'true') strumento(false); else if (!$('#dati').hidden) apriDati(false); else if (P) chiudiPunto(); else if (S) chiudiSez(); }); document.addEventListener('visibilitychange', () => { if (!document.hidden && !fermo && dati && Date.now() - dati.t0 > 5 * 60e3) aggiorna(); }); let rid; addEventListener('resize', () => { clearTimeout(rid); rid = setTimeout(() => { if (P && !$('#scheda').hidden) disegnaPunto(); }, 150); });
  const nn = s => s.split(',').map(Number); for (const h of location.hash.slice(1).split('&')) { if (h.startsWith('s=')) { const l = h.slice(2).split(';').map(nn).filter(q => q.length === 2 && q.every(Number.isFinite)); if (l.length > 1) partenza.push(() => { traccia(l); V.inquadra('', false, (l[0][0] + l[l.length - 1][0]) / 2, (l[0][1] + l[l.length - 1][1]) / 2, 75); }); } else if (h.startsWith('p=')) { const q = nn(h.slice(2)); if (q.length >= 2 && q.every(Number.isFinite)) partenza.push(() => tocca({ lat: q[0], lon: q[1], quota: q[2] ?? null }, true)); } }
  attesa.splice(0).forEach(m => RICEVI[m.tipo]?.(m));
}
via().catch(e => { console.error(e); velo('Non riesco a caricare la mappa. Ricarica la pagina.'); });
