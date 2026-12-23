// La pagina: collega dati, scena 3D, sezioni e schede. Solo numeri e grafici.
import { Rilievo, espandi, scarica } from './rilievo.js';
import { Vista, leggero } from './vista.js';
import { tavolozza, posto, SUOLO, COLONNE } from './colori.js';
import { Sezione, Colonna, strada, prossime, odografa, FASCE, verso, num, ROSSO, VERDE } from './grafici.js';
import { INFO, tastoInfo, chiudiInfo, conErrori } from './spiega.js';
import { daDove, bulboUmido, pressioneStd, thetaEda } from './fisica.js';
import { Luoghi } from './fatti.js';
import { Cerca, elenco } from './cerca.js';
const $ = q => document.querySelector(q), el = (t, a = {}, ...f) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) k === 'su' ? e.onclick = v : k in e ? e[k] = v : e.setAttribute(k, v); e.append(...f.flat().filter(x => x != null)); return e; }, ora = t => new Date(t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
const GRUPPI = ['Tempo', 'Nubi, neve e gelo', 'Temporali', "Masse d'aria"], COLORI = [['T', 'Temperatura', 0], ['td', 'Punto di rugiada', 0], ['ur', 'Umidità', 0], ['V', 'Vento', 0], ['p', 'Pressione', 0], ['pr', 'Precipitazioni', 0],
  ['nubi', 'Nubi', 1], ['base', 'Base delle nubi', 1], ['neve', 'Quota neve', 1], ['z0', 'Zero termico', 1], ['tw', 'Bulbo umido', 1],
  ['cape', 'CAPE', 2], ['cin', 'CIN', 2], ['li', 'Lifted index', 2], ['te', 'Theta-e', 2], ['conv', 'Convergenza', 2], ['lcl', 'Condensazione', 2], ['shear', 'Shear 0-6 km', 2], ['srh', 'Elicità 0-3 km', 2], ['wms', 'WMAXSHEAR', 2], ['grad', 'Gradiente in quota', 2], ['acqua', 'Acqua precipitabile', 2],
  ['th', 'Temp. potenziale', 3], ['q', 'Vapore', 3], ['inv', 'Inversione', 3], ['w', 'Moto verticale', 3], ['conta', 'Peso delle stazioni', 3], ['', 'Nessun colore', 3]];
/** Quello che si accende e si spegne sopra ai colori. */
const SOPRA = [['stazioni', 'Stazioni'], ['vento', 'Scie del vento'], ['nubi', 'Nubi'], ['curve', 'Curve di livello'], ['nomi', 'Nomi dei luoghi']];
/** Gruppi aperti nel pannello: i primi due, gli altri si aprono toccandoli. Quello del colore scelto è sempre aperto. */
const aperti = new Set([0, 1]), ASSAGGIO = { 2: 'CAPE, shear, elicità…', 3: 'vapore, inversione…' };
const scelte = (dove, l) => dove.append(...GRUPPI.map((g, i) => { const o = l.filter(c => c[2] === i); return o.length ? el('optgroup', { label: g }, o.map(([v, t]) => new Option(t, v))) : null; }).filter(Boolean));
/** Quote della mappa: metri sul mare e superficie di pressione vicina (atmosfera standard). */
const QUOTE = [[10400, 250], [9200, 300], [7200, 400], [5500, 500], [4200, 600], [3000, 700], [2000], [1500, 850], [1000], [500], [null]], CIME = [[null, 'bassa'], [6000, '6 km'], [11500, '11 km']];
const metri = z => { const s = String(Math.round(z)); return (s.length > 4 ? s.slice(0, -3) + '\u202f' + s.slice(-3) : s) + ' m'; }, circa = (z, p = 10) => metri(Math.round(z / p) * p), segno = (x, n = 1) => { const s = num(x, n); return x > 0 && /[1-9]/.test(s) ? '+' + s : s; }, da = (u, v) => verso(daDove(u, v));
const leggi = (k, d) => { try { return JSON.parse(localStorage.getItem('aria3d.' + k)) ?? d; } catch (e) { return d; } }, scrivi = (k, v) => { try { localStorage.setItem('aria3d.' + k, JSON.stringify(v)); } catch (e) { /* senza memoria si va avanti */ } };
let V, W, sez, quando = 0, possibili = [0], dati = null, P = null, S = null, quota = null, cima = null, alto = false, timer = null, det = null, attesaPunto = false, partenza = [], fermo = false;
const stretto = () => matchMedia('(max-width:720px)').matches;

function velo(t) { if (t) $('#velotesto').textContent = t; else $('#velo').classList.add('via'); }
function aiuto(t) { $('#aiuto').textContent = t || ''; $('#aiuto').hidden = !t; delete $('#aiuto').dataset.primo; }
/** Un avviso che sparisce da solo. */
let zittisci = null; function avviso(t, ms = 5000) { clearTimeout(zittisci); aiuto(t); zittisci = setTimeout(() => { if ($('#aiuto').textContent === t) aiuto(''); }, ms); }
/** A chi apre la pagina per la prima volta: che cosa si può fare con la mappa. */
let daSalutare = true; function primaVolta() { if (leggi('visto', false) || leggi('colore', null) || P || S || !$('#aiuto').hidden) return; aiuto('Tocca un punto della mappa per sapere com\'è l\'aria'); $('#aiuto').dataset.primo = 1; setTimeout(() => { if ($('#aiuto').dataset.primo) aiuto(''); }, 14e3); }
/** Da dove viene quello che si vede, in due parole. I modelli, uno per uno, stanno in Dati. */
let strat = null; const quanti = () => dati.modelli ? Object.keys(dati.modelli).length : 0;
function fonte(h, n) {
  const c = $('#colore').value, m = quanti() || 6; if (c === 'neve') return `${m} modelli`; if (c === 'pr' && strat?.tipo) return { radar: `radar ${ora(strat.t)}`, modelli: `${m} modelli` }[strat.tipo] || strat.tipo;
  return h > 0 ? (quota == null && dati.miscela ? `${m} modelli` : '1 modello') : `${n} stazioni`;
}
function stato() {
  if (V?.quale === 'zone') { $('#stato').className = ''; $('#stato').textContent = 'mappa fissa, circa 13 m'; return; } if (!dati) return; const n = dati.stazioni.filter(s => !s.scarto).length, h = dati.quando, vecchia = !h && dati.viva === false, eta = (Date.now() + (window.ARIA_SPOSTA || 0) - dati.t) / 36e5, e = $('#stato'), p = (t, c = '') => el('span', { textContent: t, className: c });
  e.className = vecchia || (h <= 0 && n < 60) ? 'avviso' : ''; e.replaceChildren(el('b', { textContent: (dati.viva === 'salvato' ? new Date(dati.t).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', timeZone: 'Europe/Rome' }) + ' ' : '') + ora(dati.t) }), ...(vecchia ? [p(eta < 1.5 ? 'diretta assente' : eta < 47 ? `dati di ${Math.round(eta)} ore fa` : `dati di ${Math.round(eta / 24)} giorni fa`)] : []), ...(h > 0 ? [p('previsione')] : []), p(fonte(h, n)));
}
// ---- colori e legenda
const lim = () => dati?.scala[quota ?? 'suolo'];
/** Unità e numeri scritti sotto ai colori. Le scale sono fisse: non cambiano con quello che c'è sulla mappa. */
const TACCHE = { T: ['°C', [-40, -20, 0, 20, 50]], td: ['°C', [-40, -20, 0, 10, 20, 30]], p: ['hPa', [970, 990, 1010, 1030, 1050]], nubi: ['%', [0, 25, 50, 75, 100]], inv: ['°C', [0, 3, 6, 9, 12, 15]], base: ['m sul mare', [0, 1000, 2000, 3000, 4500, 6000]], th: ['°C', [-20, 0, 20, 40, 60, 80]], te: ['°C', [-20, 0, 20, 40, 60, 90]], q: ['g/kg', [0, 1, 4, 8, 13, 20]], ur: ['%', [0, 25, 50, 75, 100]], w: ['m/s', [-1.2, -.3, 0, .3, 1.2]], V: ['km/h', [0, 10, 30, 60, 100, 200]], conta: ['%', [0, .5, 1]], zf: ['°C', [-15, -10, -5, 0, 5]], pr: ['mm/h', [.1, 1, 5, 15, 50]], tw: ['°C', [-20, -10, 0, 10, 20, 30]], z0: ['m', [0, 1000, 2000, 3000, 4000, 5000]],
  cape: ['J/kg', [0, 500, 1000, 2000, 3000]], cin: ['J/kg', [0, 50, 100, 150, 250]], li: ['°C', [-8, -4, 0, 4, 8, 14]], shear: ['m/s', [0, 10, 20, 30, 40]], srh: ['m²/s²', [0, 100, 200, 300, 400]], acqua: ['mm', [0, 10, 20, 30, 40, 50]], lcl: ['m dal suolo', [0, 1000, 2000, 3000]], grad: ['°C/km', [4, 5, 6, 7, 8, 9]], wms: ['m²/s²', [0, 300, 500, 800, 1500]], conv: ['10⁻⁴/s', [-8, -4, 0, 4, 8]] };
function legenda(e, nome, l) {
  e.hidden = !(nome && l); if (e.hidden) return; const t = tavolozza(nome), st = []; for (let k = 0; k <= 72; k++) { const o = Math.round(k / 72 * 255) * 4; st.push(`rgba(${t[o]},${t[o + 1]},${t[o + 2]},${t[o + 3] / 255})`); }
  const scritta = v => nome === 'conta' ? num(v * 100, 0) : nome === 'w' || nome === 'zf' ? (v ? segno(v, nome === 'w' ? 1 : 0) : '0') : num(v, v % 1 ? 1 : 0), [unita, tac] = nome === 'neve' ? ['scuro: precipita', [[.13, 'pioggia'], [.5, 'mista'], [.88, 'neve']]] : [TACCHE[nome][0], TACCHE[nome][1].map(v => [posto(nome, nome === 'V' ? v / 3.6 : v), scritta(v)])];
  const i = el('i'); i.style.backgroundImage = `linear-gradient(90deg,${st.join(',')})`; e.replaceChildren(i, el('small', { textContent: unita }), el('div', {}, tac.map(([x, s]) => { const q = el('span', { textContent: s }); q.style.left = x * 100 + '%'; return q; })));
}
const nomeDi = n => COLORI.find(c => c[0] === n)?.[1] || '';
function colora() {
  const n = $('#colore').value, zone = V.quale === 'zone'; if (!zone) V.colora(n, lim()); legenda($('#legenda'), zone ? 'zf' : n, zone ? {} : lim()); nota(); { const solo = !zone && SUOLO.includes(n); $('#scena').classList.toggle('solosuolo', solo); $('#quote').title = solo ? `${nomeDi(n)}: solo al suolo` : ''; } $('#nomecolore').textContent = zone ? 'Zone fredde' : nomeDi(n); infoColore(zone ? 'zone' : n); stato(); if (!$('#livelli').hidden) disegnaLivelli();
}
function infoColore(chi) { const v = $('#infocolore'); if (v.dataset.chi === chi) return; const b = tastoInfo(chi) || el('span'); b.id = 'infocolore'; b.dataset.chi = chi; chiudiInfo(false); v.replaceWith(b); }
/** Accanto ai colori, in due parole: tra che valori sta adesso la grandezza scelta. D'inverno il CAPE è quasi sempre zero e va detto. */
let estremi = null;
function nota() {
  const n = $('#colore').value, e = $('#notazone'); if (V.quale === 'zone') { e.textContent = 'Teorica: notte serena e calma, rispetto alla campagna'; return; } const x = estremi?.[n], si = COLONNE.includes(n) && quota == null; $('#scena').classList.toggle('connota', si); if (!si) return;
  const k = v => metri(v).slice(0, -2), u = { z0: ['m', 50], li: ['°C', 1], shear: ['m/s', 1], srh: ['m²/s²', 10], acqua: ['mm', 1], lcl: ['m', 50], grad: ['°C/km', .1], cape: ['J/kg', 10], cin: ['J/kg', 5], wms: ['m²/s²', 10], p: ['hPa', .1], nubi: ['%', 5], base: ['m', 50], inv: ['°C', 1] }[n], t = v => u[1] < 1 ? num(v, 1) : k(Math.round(v / u[1]) * u[1]).replace('-', '−');
  const dp = n === 'p' && x ? V.diMappa('p', 46.4983, 11.3548) - V.diMappa('p', 45.4384, 10.9917) : 0;
  e.textContent = !x ? 'Lo sto calcolando' : n === 'p' ? `Una linea ogni ${num(V.passoP, V.passoP % 1 ? 1 : 0)} hPa. Bolzano rispetto a Verona: ${segno(dp)}` : n === 'nubi' ? (V.piana ? 'In 3D si vedono alla loro quota' : 'Lo strato più basso, alla sua quota') : n === 'base' ? (x[2] ? 'Senza colore: poche nubi, o solo velature' : 'Adesso nessuna nube sotto i 7000 m') : n === 'inv' ? (x[1] < .5 ? 'Adesso non ce n\'è' : `Fino a +${t(x[1])} °C sopra al suolo`) : n === 'conv' ? "Blu: l'aria si ammassa e sale. Arancio: si allarga e scende" : n === 'cape' ? (x[1] < 15 ? 'Adesso è zero dappertutto' : `Massimo ${t(x[1])} J/kg`) : n === 'cin' ? (x[2] ? `Da ${t(x[0])} a ${t(x[1])} J/kg, solo dove c'è CAPE` : "Senza CAPE non c'è niente da frenare") : n === 'wms' ? (x[1] < 30 ? 'Adesso è zero dappertutto' : `Massimo ${t(x[1])}`) : n === 'z0' && !x[2] ? 'Gela già al suolo dappertutto' : `Da ${t(x[0])} a ${t(x[1])} ${u[0]}`;
}
// ---- livelli: che cosa si vede e sopra a cosa
const campione = n => { if (!n) return 'linear-gradient(135deg,#e4e6de,#fbfbf9)'; const t = tavolozza(n), c = [.06, .3, .55, .8, .97].map(k => { const o = Math.round(k * 255) * 4; return `rgba(${t[o]},${t[o + 1]},${t[o + 2]},${Math.max(.25, t[o + 3] / 255)})`; }); return `linear-gradient(135deg,${c.join(',')})`; };
function disegnaLivelli() {
  const a = V.acceso, zone = V.quale === 'zone', ora_ = $('#colore').value, box = $('#livelli'), su = box.scrollTop, qui = document.activeElement?.id, tinta = ([v, t]) => { const r = el('input', { type: 'radio', name: 'tinta', id: 'tinta-' + (v || 'no'), checked: v === ora_ }); r.onchange = () => scegliColore(v); const i = el('i'); i.style.background = campione(v); return el('div', { className: 'voce' }, el('label', { title: INFO[v]?.d[0] || '' }, r, i, el('span', { textContent: t })), tastoInfo(v)); };
  const leva = ([k, t]) => { const r = el('input', { type: 'checkbox', role: 'switch', id: 'leva-' + k, checked: a[k] }); r.onchange = () => accendi(k, r.checked); return el('label', { className: 'chip' }, r, el('span', { textContent: t })); }, forza = el('input', { type: 'range', id: 'forza', min: .2, max: 1, step: .05, value: a.forza ?? V.forzaDi(zone), 'aria-label': 'Intensità del colore' }); forza.oninput = () => accendi('forza', +forza.value, true);
  box.replaceChildren(...[el('div', { className: 'capo' }, el('div', {}, el('h2', { textContent: 'Livelli' })), chiudi(() => apriLivelli(false))),
    el('fieldset', { className: zone ? 'chips due' : 'chips' }, el('legend', { textContent: 'Sopra la mappa' }), SOPRA.filter(([k]) => (!zone || k === 'curve' || k === 'nomi') && !(V.piana && (k === 'nomi' || k === 'nubi'))).map(leva)),
    ...(zone ? [] : GRUPPI.map((g, i) => { const suo = COLORI.find(c => c[0] === ora_)?.[2] === i, d = el('details', { open: suo || aperti.has(i) }, el('summary', {}, g, ASSAGGIO[i] ? el('small', { textContent: ASSAGGIO[i] }) : null), el('div', { className: 'tinte', role: 'radiogroup', 'aria-label': g }, COLORI.filter(c => c[2] === i).map(tinta))); d.ontoggle = () => { if (d.open) aperti.add(i); else aperti.delete(i); }; return d; })),
    el('label', { className: 'leva forza' }, el('span', { textContent: 'Intensità del colore' }), forza)]);
  box.scrollTop = su; if (qui && !box.contains(document.activeElement)) document.getElementById(qui)?.focus?.({ preventScroll: true });
}
function accendi(k, v, zitto) { V.accendi(k, v); scrivi('livelli', { ...V.acceso, forza: null }); if (!zitto) disegnaLivelli(); }
function apriLivelli(si) { if (si && !$('#dati').hidden) apriDati(false); $('#livelli').hidden = !si; for (const q of ['#aprilivelli', '#nomecolore']) $(q).setAttribute('aria-expanded', si); $('#scena').classList.toggle('conlivelli', si); if (si) disegnaLivelli(); if (stretto()) { $('#scheda').hidden = si || !(P || Z); $('#cassetto').hidden = si || !S || !!P; } }
function scegliColore(v) { $('#colore').value = v; $('#colore').onchange(); }
/** Passa dalla mappa in diretta a quella fissa delle zone fredde e viceversa. */
function mappa(quale) {
  if (V.quale === quale) return; const zone = quale === 'zone'; if (zone) scorri(false); if (P) chiudiPunto(); if (Z) chiudiZona(); if (S && zone) chiudiSez(); if (zone && quota != null) scegliQuota(null); if (zone && !$('#dati').hidden) apriDati(false); V.mappa(quale); $('#scena').classList.toggle('zone', zone); for (const b of document.querySelectorAll('#mappe button')) b.setAttribute('aria-pressed', b.dataset.mappa === quale); colora(); segna();
}
// ---- scheda delle zone fredde
let Z = null, luoghi = null, giroZ = 0;
async function zona(q, vola) {
  const mio = ++giroZ, h = V.R.h(q.lat, q.lon); if (vola) V.inquadra('', false, q.lat, q.lon, 14, scoperto()); V.segniZona = [{ n: '', p: V.punto(q.lat, q.lon, h), cl: 'qui' }]; V.mosso = true;
  disegnaZona(q, h, null); if (stretto()) $('#livelli').hidden = true; segna(); const a = await V.zon.attorno(q.lat, q.lon, 300); if (mio === giroZ && V.quale === 'zone') disegnaZona(q, h, a);
}
/** a: valori della mappa fine attorno al punto; finché non arrivano vale quella a 160 m. */
function disegnaZona(q, h, a) {
  const g = v => v * .12 - 20, mezzo = v => Math.round(v * 2) / 2, f = a?.v.length ? a.v.reduce((x, y) => y[1] < x[1] ? y : x) : null, v = a?.qui != null ? g(a.qui) : V.R.fredda(q.lat, q.lon), sc = $('#scheda'); Z = { ...q, h, v };
  sc.replaceChildren(el('div', { className: 'capo' }, el('div', {}, el('h2', { textContent: luoghi.nome(q.lat, q.lon) }), el('p', { textContent: metri(h) })), chiudi(chiudiZona)), el('dl', { className: 'valori' }, dato('Rispetto alla campagna', segno(mezzo(v)), '°C', 'due'), f && f[0] > 25 && g(f[1]) < v - .6 ? dato('Più freddo vicino', segno(mezzo(g(f[1]))), `°C, a ${Math.round(f[0] / 10) * 10} m verso ${verso((Math.atan2(f[2], f[3]) * 180 / Math.PI + 360) % 360)}`, 'due') : null));
  sc.classList.remove('attesa'); sc.hidden = false; $('#scena').classList.add('conscheda');
}
function chiudiZona() { giroZ++; Z = null; V.segniZona = null; V.mosso = true; $('#scheda').hidden = true; $('#scena').classList.remove('conscheda'); segna(); }
function scegliQuota(q) { quota = q; if (q != null && SUOLO.includes($('#colore').value)) { avviso(`${nomeDi($('#colore').value)}: solo al suolo. A ${metri(q)} mostro la temperatura`); $('#colore').value = 'T'; } $('#quota').value = q ?? ''; const r = document.querySelector(`#quote input[value="${q ?? ''}"]`); if (r) r.checked = true; V.aQuota(q); colora(); if (P) chiediPunto({ lat: P.lat, lon: P.lon }); }

// ---- scheda di un punto
const riga = (n, v, b) => el('tr', {}, el('th', { scope: 'row', textContent: n }), el('td', {}, b ? el('b', { textContent: b }) : null, v ? (b ? ' ' : '') + v : null)), svg = (d, g = 0) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.style.transform = `rotate(${g}deg)`; s.innerHTML = `<path d="${d}"/>`; return s; }, FRECCIA = 'M4 12h16M14 6l6 6-6 6';
const vento = (u, v) => { const U = Math.hypot(u, v) * 3.6; return U < 1 ? ['calma'] : [svg(FRECCIA, Math.atan2(-v, u) * 180 / Math.PI), `${Math.round(U)}`, el('small', { textContent: `km/h da ${da(u, v)}` })]; };
const chiudi = f => el('button', { className: 'chiudi', 'aria-label': 'Chiudi', textContent: '×', su: f }), dato = (n, v, u, c = '') => el('div', { className: c }, el('dt', { textContent: n }), el('dd', {}, v, u ? el('small', { textContent: u }) : null)), serie = (c, t, tr) => { const i = el('i'); i.style.borderColor = c; if (tr) i.style.borderTopStyle = 'dashed'; return el('span', {}, i, t); };
/** La colonna resta la stessa da un aggiornamento all'altro: così non si perde il dito, il mouse o il tasto che la sta muovendo. */
const colonna = new Colonna(); colonna.scelta = z => { if (P) chiediPunto({ lat: P.lat, lon: P.lon, quota: z }); }; colonna.guarda = z => V?.asta(z == null || !P ? null : { lat: P.lat, lon: P.lon, h: P.h, z, n: circa(z) });
/** Le quattro parti della scheda: se ne vede una alla volta e si ricorda l'ultima scelta. */
const PARTI = [['tempo', 'Tempo'], ['colonna', 'Colonna'], ['percorso', 'Percorso'], ['temporali', 'Temporali']]; let parte = 'tempo';
function scegliParte(k, fuoco) { parte = k; disegnaPunto(); if (fuoco) $('#parte-' + k)?.focus({ preventScroll: true }); }
const testa = (chi, t, ...altro) => el('figcaption', {}, el('h3', { textContent: t }), tastoInfo(chi), ...altro), tabella = (...r) => { const l = r.flat().filter(Boolean); return l.length ? el('table', { className: 'righe' }, l) : null; };
/** Il cielo in poche parole: quanto è coperto e a che altezza comincia la nube. */
function cielo(c, h, mm) {
  if (c?.nubi == null) return null; const n = c.nubi, b = c.base, quanto = `, ${num(Math.round(n / 5) * 5, 0)}`; if (mm >= .1 && n < 88) return [riga('Cielo', '', 'nubi che precipitano')];          // il radar vede la pioggia, il modello no: vale il radar
  const che = n < 12 ? 'sereno' : n < 40 ? 'poco nuvoloso' : n < 62 ? 'in parte nuvoloso' : n < 88 ? 'molto nuvoloso' : 'coperto'; if (b == null || n < 50) return [riga('Cielo', '%', che + quanto)];
  return [riga('Cielo', '%', (b > 7000 ? 'velato' : che) + quanto), riga('Base delle nubi', b - h < 60 ? '' : b > 7000 ? 'nubi alte' : `dal suolo, a quota ${circa(b, 50)}`, b - h < 60 ? (h > 800 ? 'qui si è dentro' : 'al suolo: foschia o nebbia') : circa(b > 7000 ? b : b - h, b > 7000 ? 500 : 50))];
}
/** Quanto si sente freddo o caldo: vento gelido sotto i 10 °C (formula di Environment Canada), afa sopra i 24 (humidex). null se cambia poco. */
function percepita(T, td, v) { const k = v * 3.6, s = T <= 10 && k >= 5 ? 13.12 + .6215 * T - 11.37 * k ** .16 + .3965 * T * k ** .16 : T >= 24 ? T + 5 / 9 * (6.112 * Math.exp(17.67 * td / (td + 243.5)) - 10) : null; return s != null && Math.abs(s - T) >= 1 ? s : null; }
/** Quanto cade nelle prossime 24 ore, e quanta è neve: circa 1 cm per ogni mm. */
function totale(D, h) { let mm = 0, cm = 0; for (const d of D.slice(1)) if (d.mm > .02) { mm += d.mm; if (d.lim != null) cm += d.mm * Math.max(0, Math.min(1, (h - d.lim + 100) / 200)); } return mm < .3 ? null : riga('Nelle prossime 24 ore', `mm${cm >= 1 ? `, circa ${num(cm, 0)} cm di neve` : ''}`, num(mm, mm < 10 ? 1 : 0)); }
/** Che cosa ci si può aspettare se nasce un temporale. Soglie usate di solito in Europa e negli Stati Uniti. */
function giudizio(t) { const c = Math.max(t.ml.cape, t.mu.cape); return c < 50 ? 'Manca la spinta (CAPE): adesso temporali e supercelle non possono nascere.' : `Se nascono: ${t.s6 >= 18 && c >= 500 && t.srh3 >= 100 ? 'temporali forti, anche supercelle' : t.s6 >= 12 && c >= 200 ? 'temporali organizzati, più lunghi' : 'temporali isolati e brevi'}${(t.ml.cin ?? 0) > 100 ? ', ma il freno è forte' : ''}.`; }
const PARTE = {
  tempo(a, s) {
    const suolo = P.quota == null, pr = P.pressione, bagna = suolo && P.mm != null, sente = suolo ? percepita(a.T, a.td, Math.hypot(a.u, a.v)) : null, c = el('canvas', { role: 'img', 'aria-label': 'Temperatura, precipitazione e quota neve nelle prossime 24 ore' });
    return { corpo: [tabella(sente != null ? riga('Percepita', '°C', num(sente, 0)) : null, cielo(P.cielo, P.h, suolo ? P.mm : null), bagna ? riga('Precipitazione', 'mm/h', num(P.mm, 1)) : null, suolo && P.dopo && !quando ? totale(P.dopo, P.h) : null, suolo && P.neve != null ? riga(P.mm >= .05 ? 'Quota neve' : 'Quota neve, se precipita', `± ${Math.round(P.fascia / 50) * 50 || 100} m`, circa(P.neve, 50)) : null, pr ? riga('Pressione al mare', pr.tende != null ? `hPa, ${segno(pr.tende)} in ${pr.ore} h` : 'hPa', num(pr.mare, 1)) : null,
        suolo && P.fredda && Math.abs(P.fredda[0]) >= .5 ? riga(P.fredda[0] < 0 ? 'Zona fredda' : 'Zona mite', `°C nelle notti serene, ${segno(P.fredda[1])} ${quando ? "a quest'ora" : 'adesso'}`, segno(P.fredda[0])) : null,
        s && P.z - P.h < 400 ? riga(`${s.nome}, a ${num(s.d)} km${quando > 0 ? `, letta alle ${ora(dati.t0)}` : ''}`, '', [s.T != null ? num(s.T) + ' °C' : null, s.UR != null ? num(s.letta ?? s.UR, 0) + ' %' : null, s.W != null ? `${num(s.W, 0)} km/h${s.gr != null && s.W >= 1 ? ' da ' + verso(s.gr) : ''}` : null, s.HS >= 1 ? `neve ${num(s.HS, 0)} cm` : null].filter(Boolean).join(', ')) : null),
      P.dopo ? el('figure', {}, testa('tempo', 'Prossime 24 ore'), c) : null], disegna() { if (P.dopo) prossime(c, P.dopo, P.h, quando > 0 ? quando : null); } };
  },
  colonna(a, s, f, t) {
    return { corpo: [el('figure', {}, testa('colonna', 'Aria sopra il punto', el('div', { className: 'gruppo', role: 'group', 'aria-label': 'Altezza del sondaggio' }, [[false, 'bassa'], [true, '11 km']].map(([k, n]) => el('button', { textContent: n, 'aria-pressed': alto === k, su: () => { alto = k; disegnaPunto(); } }))), el('div', { className: 'chiavi' }, serie(ROSSO, 'temperatura'), serie(VERDE, 'rugiada'), serie('#7c898f', 'modello', true), t && Math.max(t.ml.cape, t.mu.cape) >= 15 ? serie('#16262e', 'bolla che sale', true) : null)), colonna.el),
      tabella(P.inversione?.[0] >= .5 ? riga('Inversione', `°C, più mite a ${circa(P.inversione[1], 50)}`, segno(P.inversione[0])) : riga('Inversione', '', 'nessuna'), f.coperchio ? riga('Coperchio', `tra ${circa(f.coperchio.da, 50)} e ${circa(f.coperchio.a, 50)}`, `${segno(f.coperchio.salto)} °C`) : riga('Coperchio', '', 'nessuno'), riga('Rimescolata fino a', '', circa(f.rimescolata, 50)), riga('Se sale, condensa a', '', f.cond != null ? circa(f.cond, 50) : '–'), riga('Zero termico', '', f.zero != null ? circa(f.zero, 50) : 'al suolo'), f.mescola ? riga('Strati che si mescolano', '', `${circa(f.mescola.a, 50)} – ${circa(f.mescola.b, 50)}`) : null, f.ostacolo ? riga(`Per scavalcare ${f.ostacolo.nome || 'il monte davanti'}, ${metri(f.ostacolo.h)}`, `km/h, ne ha ${num(f.ostacolo.ha * 3.6, 0)}`, num(f.ostacolo.serve * 3.6, 0)) : null,
        riga('Temperatura potenziale', '°C', num(a.th - 273.15)), riga('Theta-e', '°C', num(thetaEda(a.T, a.q, a.th) - 273.15)), riga('Bulbo umido', '°C', num(bulboUmido(a.T, a.ur, pressioneStd(P.quota == null ? P.h : P.z)))), riga('Peso delle stazioni', '%', num(a.conta * 100, 0)))], disegna() { colonna.mostra(P.L, P.h, { ...f, strati: P.cielo?.strati }, alto, P.quota == null ? null : P.z, t); } };
  },
  percorso(a, s, f) {
    const g = f.viaggio, c = el('canvas', { role: 'img', 'aria-label': "Quota dell'aria nel tempo" });
    return { corpo: [el('figure', {}, testa('percorso', "Da dove arriva l'aria"), c), tabella(riga('Strada fatta', `in ${num(g.ore, g.ore % 1 ? 1 : 0)} h, ±${num(g.sparsi, 0)} km`, `${num(g.km, 0)} km`), g.scesa > 60 ? riga('Discesa', `→ ${segno(g.scesa * .0098)} °C`, circa(g.scesa)) : null, g.salita > 60 ? riga('Salita', `→ ${segno(-g.salita * .0098)} °C`, circa(g.salita)) : null, riga('Calore scambiato', '°C', segno(g.dth)), riga('Vapore scambiato', 'g/kg', segno(g.dq)), g.cresta ? riga('Cresta superata', g.cresta.nome || '', metri(g.cresta.h)) : null)], disegna() { strada(c, P); } };
  },
  temporali(a, s, f, t) {
    if (!t) return { corpo: [], disegna() {} }; const c = el('canvas', { role: 'img', 'aria-label': "Odografo: come cambia il vento salendo, e come si muoverebbe un'eventuale supercella" }), due = (...x) => x.filter(v => v != null).join(' / '), cin = x => x == null ? '–' : num(x, 0), ag = z => z == null ? '–' : circa(z - P.h, 50), ms = v => num(v, 0), spinta = t.sb.cape > 0 || t.ml.cape > 0 || t.mu.cape > 0;
    return { corpo: [el('figure', {}, testa('temporali', 'Se nascesse un temporale'), el('p', { className: 'nota', textContent: giudizio(t) }), tabella(riga('CAPE, SB / ML / MU', 'J/kg', due(num(t.sb.cape, 0), num(t.ml.cape, 0), num(Math.max(t.sb.cape, t.ml.cape, t.mu.cape), 0))), spinta ? riga('CIN, SB / ML / MU', 'J/kg', due(cin(t.sb.cin), cin(t.ml.cin), cin(t.mu.cin))) : null, riga('Lifted index, ML / MU', '°C', due(num(t.ml.li, 1), num(Math.min(t.ml.li, t.mu.li ?? 99), 1))), riga('Condensazione (LCL)', 'dal suolo', ag(t.ml.lcl)), t.ml.cape >= 15 ? riga('Spinta libera', 'dal suolo', `${ag(t.ml.lfc)} – ${ag(t.ml.el)}`) : null,
        riga('Shear 0-1 / 0-3 / 0-6 km', 'm/s', due(ms(t.s1), ms(t.s3), ms(t.s6))), riga('Elicità 0-1 / 0-3 km', 'm²/s²', due(num(t.srh1, 0), num(t.srh3, 0))), t.wms >= 30 ? riga('WMAXSHEAR', 'm²/s²', num(t.wms, 0)) : null, t.mu.cape >= 100 && t.dcape != null ? riga('DCAPE', 'J/kg', num(t.dcape, 0)) : null, t.mu.cape >= 100 && t.innesco != null ? riga('Si innesca da solo con', '°C al suolo', num(t.innesco - 273.15, 0)) : null, riga('Gradiente 700-500 hPa', '°C/km', t.grad == null ? '–' : num(t.grad, 1)), riga('Acqua precipitabile', 'mm', num(t.acqua, 0)), riga('Zero termico', t.z1 != null ? `e sotto ${circa(t.z1, 50)}, nel fondovalle` : '', t.z0 != null ? circa(t.z0, 50) : 'al suolo'))),
      el('figure', {}, testa('odografo', 'Odografo', el('div', { className: 'chiavi' }, FASCE.map(([, , c, n]) => serie(c, n)), serie('#16262e', 'shear 0-6', true), el('span', {}, el('i', { className: 'area' }), 'elicità'))), c)], disegna() { odografa(c, t); } };
  },
};
function disegnaPunto() {
  if (!P || colonna.tira) return; const f = P.fatti, a = f.valori, sc = $('#scheda'), su = sc.scrollTop, fuoco = document.activeElement === colonna.presa, attivo = sc.contains(document.activeElement) ? document.activeElement.id : '', w = Math.abs(a.w) < .02 ? 0 : a.w, pr = P.pressione, { corpo, disegna } = PARTE[parte](a, P.stazione, f, P.temporali);
  const tasti = el('div', { className: 'gruppo parti', role: 'tablist', 'aria-label': 'Che cosa mostrare' }, PARTI.map(([k, t]) => el('button', { id: 'parte-' + k, role: 'tab', 'aria-selected': k === parte, 'aria-controls': 'parte', tabIndex: k === parte ? 0 : -1, textContent: t, su: () => scegliParte(k) }))); tasti.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); scegliParte(PARTI[(PARTI.findIndex(p => p[0] === parte) + d + PARTI.length) % PARTI.length][0], true); };
  colonna.fermoFuoco = true; sc.replaceChildren(el('div', { className: 'capo' }, el('div', {}, el('h2', { textContent: P.nome }), el('p', { textContent: P.quota == null ? `suolo, ${metri(P.h)}` : `aria a ${circa(P.z)}, suolo a ${metri(P.h)}` })), chiudi(chiudiPunto)),
    el('dl', { className: 'valori' }, dato('Temperatura', num(a.T), '°C'), dato('Rugiada', num(a.td), '°C'), dato('Umidità', num(a.ur, 0), '%'), dato('Vapore', num(a.q, a.q < 1 ? 2 : 1), 'g/kg'), dato('Vento', vento(a.u, a.v), null, 'due'), dato(w > .03 ? "L'aria sale" : w < -.03 ? "L'aria scende" : 'Moto verticale', w ? [svg(FRECCIA, w > 0 ? -90 : 90), num(Math.abs(w), 2)] : '0', 'm/s', w > .03 ? 'sale' : w < -.03 ? 'scende' : ''), pr ? dato('Pressione qui', num(pr.qui, 0), 'hPa') : null),
    tasti, el('div', { id: 'parte', role: 'tabpanel', 'aria-labelledby': 'parte-' + parte }, ...corpo.filter(Boolean)));
  disegna(); sc.scrollTop = su; if (fuoco && parte === 'colonna') colonna.presa.focus({ preventScroll: true }); else if (attivo) document.getElementById(attivo)?.focus({ preventScroll: true }); colonna.fermoFuoco = false;
}
function chiudiPunto() { colonna.cursore(null); P = null; V.percorso(null); W.postMessage({ fai: 'via' }); $('#scheda').hidden = true; $('#scena').classList.remove('conscheda'); if (S && stretto()) $('#cassetto').hidden = false; segna(); }
// ---- sezione
const titolo = () => `${S.capi[0]} – ${S.capi[1]}, ${num(S.lungo, 0)} km`;
function coloraSez() { const n = $('#coloresez').value; legenda($('#legendasez'), n, S.scala); sez.mostra(S, n, S.scala); }
function chiudiSez() { $('#cassetto').hidden = true; sez.chiudi(); V.tracciato(null); S = null; segna(); }
function tastiCima() { $('#cimasez').replaceChildren(...CIME.map(([z, t]) => el('button', { textContent: t, 'aria-pressed': cima === z, su: () => { cima = z; tastiCima(); if (S) chiediSezione(S.linea); } }))); }
// ---- dati, errori, stazioni escluse
function disegnaDati() {
  if (!dati) return; const e = dati.errori, r = (n, x, k) => el('tr', {}, el('th', { scope: 'row', textContent: n }), ['noi', 'modello', 'stazioni'].map(c => el('td', { textContent: x[c] != null ? num(x[c], k) : '–' })), el('td', { textContent: x.n })), sc = dati.esclusi;
  $('#dati').replaceChildren(el('div', { className: 'capo' }, el('div', {}, el('h2', {}, 'Dati ', tastoInfo('aria'))), chiudi(() => apriDati(false))),
    ...origini(), ...modelli_(), el('h3', { textContent: 'Errore nascondendo ogni stazione a turno' }), el('table', { className: 'errori' }, el('thead', {}, el('tr', {}, ['', 'Aria', 'solo modello', 'solo stazioni', 'quante'].map(t => el('th', { textContent: t })))), el('tbody', {}, r('Temperatura, °C', e.T, 1), r('Vapore, g/kg', e.q, 2), r('Vento, km/h', e.V, 1), e.P ? r('Pressione, hPa', e.P, 2) : null)),
    el('h3', { textContent: `Stazioni con dati esclusi: ${new Set(sc.map(x => x.id)).size}` }), el('table', { className: 'escluse' }, sc.map(x => el('tr', { su: () => { if (x.lat == null) return; V.inquadra('', false, x.lat, x.lon, 38); if (stretto()) apriDati(false); } }, el('th', { scope: 'row', textContent: x.nome }), el('td', { textContent: x.cosa }), el('td', { textContent: x.motivo })))),
    el('p', { className: 'azioni' }, el('button', { id: 'salva', textContent: 'Salva questo momento', su: e => { e.target.disabled = true; W.postMessage({ fai: 'salva' }); } }), el('button', { textContent: fermo ? 'Torna in diretta' : 'Apri un momento', su: () => { if (fermo) { fermo = false; aggiorna(); } else $('#file').click(); } })),
    fonti());
}
/** Da chi vengono i dati, con le licenze. */
function fonti() {
  const a = (t, h) => el('a', { href: h, target: '_blank', rel: 'noopener', textContent: t }), r = (n, ...x) => el('p', { className: 'fonti' }, el('b', { textContent: n + ' ' }), ...x);
  return el('div', {}, el('h3', { textContent: 'Fonti' }), r('Stazioni', a('Meteo4', 'https://www.meteo4.com/'), ' (con ARPAV e Provincia di Bolzano); ', a('Meteotrentino', 'https://www.meteotrentino.it/'), ', Provincia autonoma di Trento, ', a('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/deed.it'), '. Letture controllate ed elaborate da Aria.'),
    r('Modelli', 'ICON-D2-RUC e ICON-D2 (DWD), ICON-CH1 (MeteoSvizzera), ICON-2I (ItaliaMeteo-ARPAE), AROME (Météo-France), C-LAEF (GeoSphere Austria), via Open-Meteo.'), r('Radar', 'Dipartimento della Protezione Civile, CC BY-SA.'), r('Rilievo', 'Copernicus; Italia a 10 m ', a('TINITALY 1.1', 'https://doi.org/10.13127/tinitaly/1.1'), ', INGV, CC BY 4.0.'), r('Mappa dall\'alto', '© ', a('OpenStreetMap', 'https://www.openstreetmap.org/copyright'), ' e chi vi contribuisce, licenza ODbL; mossa con ', a('Leaflet', 'https://leafletjs.com'), '.'), r('Località', 'GeoNames.'));
}
/** Chi c'è dietro a quello che si vede, e quanto conta ogni modello nella previsione. */
const MODELLI = { icon_d2_ruc: ['ICON-D2-RUC', 'Germania'], icon_d2: ['ICON-D2', 'Germania'], meteoswiss_icon_ch1: ['ICON-CH1', 'Svizzera'], italia_meteo_arpae_icon_2i: ['ICON-2I', 'Italia'], meteofrance_arome_france0025: ['AROME', 'Francia'], geosphere_claef_austria: ['C-LAEF', 'Austria'] };
function origini() {
  const m = quanti(), n = dati.stazioni.filter(s => !s.scarto).length, base = dati.modello === 'icon-d2-ruc' ? 'ICON-D2-RUC' : 'ICON-D2', r = (a, b, c) => el('tr', {}, el('th', { scope: 'row', textContent: a }), el('td', { textContent: b }), el('td', { textContent: c }));
  return [el('h3', { textContent: 'Da dove viene' }), el('table', { className: 'origini' }, el('thead', {}, el('tr', {}, ['', 'Adesso', 'Prossime 24 ore'].map(t => el('th', { textContent: t })))), el('tbody', {},
    r('Al suolo', `${n} stazioni; tra una e l'altra ${base} delle ${ora(Date.parse(dati.corsa))}`, m ? `${m} modelli, partendo dalle stazioni` : base), r('In quota', `${base}, corretto dalle stazioni in montagna`, base), r('Precipitazioni', 'radar', `radar per 3 ore, poi ${m || 6} modelli`), r('Quota neve', `${m || 6} modelli e stazioni`, `${m || 6} modelli`)))];
}
function modelli_() {
  const m = dati.modelli; if (!m) return []; const p = x => { const v = Math.round(100 * x), b = el('i'); b.style.width = Math.max(x > 0 ? 2 : 0, v) + '%'; return el('td', {}, x ? `${v} %` : '–', el('span', {}, b)); };
  return [el('h3', { textContent: 'Quanto conta ogni modello' }), el('p', { className: 'nota', textContent: 'Conta di più chi sbaglia meno alle stazioni. Il conto si rifà a ogni giro.' }), el('table', { className: 'pesi' }, el('thead', {}, el('tr', {}, ['', 'errore', '+3 h', '+12 h', '+24 h'].map(t => el('th', { textContent: t })))), el('tbody', {}, Object.entries(m).sort((a, b) => b[1][2][1] - a[1][2][1]).map(([k, [corsa, e, w]]) => el('tr', {}, el('th', { scope: 'row' }, (MODELLI[k] || [k])[0], el('small', { textContent: `${(MODELLI[k] || ['', ''])[1]}, delle ${ora(Date.parse(corsa))}` })), el('td', { textContent: Number.isFinite(e?.[2]) ? num(e[2], 1) + '°' : '–' }), w.map(p)))))];
}
function apriDati(si) { if (si && !$('#livelli').hidden) apriLivelli(false); $('#dati').hidden = !si; $('#scena').classList.toggle('condati', si); $('#apridati').setAttribute('aria-expanded', si); if (si) disegnaDati(); if (stretto()) { $('#scheda').hidden = si || !P; $('#cassetto').hidden = si || !S || !!P; } }
/** L'indirizzo ricorda punto e sezione: si può mandare a qualcuno. */
function segna() { const f = x => +x.toFixed(4), h = V?.quale === 'zone' ? ['zone', Z ? `p=${f(Z.lat)},${f(Z.lon)}` : null].filter(Boolean).join('&') : [S ? 's=' + S.linea.map(q => q.map(f).join(',')).join(';') : null, P ? `p=${f(P.lat)},${f(P.lon)}${P.quota != null ? ',' + Math.round(P.quota) : ''}` : null].filter(Boolean).join('&'); history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); }

// ---- azioni
function chiediPunto(q) { W.postMessage({ fai: 'punto', lat: q.lat, lon: q.lon, quota: q.quota === undefined ? quota : q.quota }); }
/** Casella per cercare un posto: portarcisi e aprire la scheda è un gesto solo. */
let cerca = null; function apriCerca(si) { if (!cerca) return; $('#apricerca').setAttribute('aria-expanded', si); if (si) { cerca.l = elenco(luoghi.l, V.quale === 'zone' ? [] : dati?.stazioni.filter(s => !s.scarto)); cerca.apri(); } else if (!$('#cerca').hidden) { $('#cerca').hidden = true; cerca.campo.blur(); } }
function tocca(q, vola) { if ($('#aiuto').dataset.primo) aiuto(''); if (!leggi('visto', false)) scrivi('visto', true); if (V.quale === 'zone') { zona(q, vola); return; } attesaPunto = true; chiediPunto(q); if (vola) V.inquadra('', false, q.lat, q.lon, 60, scoperto()); chiediDettaglio(q); }
/** Metà della scheda, che su uno schermo largo copre la parte destra della mappa. */
const scoperto = () => stretto() ? 0 : Math.min(199, innerWidth * .22);
function chiediSezione(linea) { W.postMessage({ fai: 'sezione', linea, zmax: cima, nk: cima > 7000 ? 130 : 95, nx: Math.min(460, Math.max(200, Math.round(innerWidth * .4))) }); }
function traccia(linea) { strumento(false); const m = [0, 1].map(k => (linea[0][k] + linea[linea.length - 1][k]) / 2); V.tracciato(linea); if (stretto() && P) chiudiPunto(); chiediDettaglio({ lat: m[0], lon: m[1] }); S = { linea, nuova: true }; chiediSezione(linea); }
/** Il calcolo fine segue lo sguardo: si rifà solo se ci si sposta davvero. */
function chiediDettaglio(q) { if (det && Math.abs(q.lat - det.lat) < .13 && Math.abs(q.lon - det.lon) < .19) return; det = { lat: q.lat, lon: q.lon }; W.postMessage({ fai: 'dettaglio', ...det }); }
function strumento(si) { const b = $('#traccia'); b.setAttribute('aria-pressed', si); b.textContent = si ? 'Annulla' : 'Sezione'; V.strumento(si ? 'sezione' : 'guarda'); aiuto(si ? 'Trascina da A a B' : ''); }
/** Linea del tempo: da 3 ore fa a 24 ore avanti, a scatti di un'ora. */
const vicina_ = h => possibili.reduce((a, b) => Math.abs(b - h) < Math.abs(a - h) ? b : a, 0), oraDi = h => new Date((dati?.t0 ?? Date.now()) + h * 36e5);
function tempo(h = quando) {
  $('#ore').value = h; $('#adesso').setAttribute('aria-pressed', h === 0); $('#quando').replaceChildren(el('b', { textContent: h ? oraDi(h).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' }) : ora(dati?.t ?? Date.now()) }), el('span', { textContent: h ? `${h > 0 ? '+' : '−'}${Math.abs(h)} h` : 'adesso' }));
  const da0 = Math.min(...possibili), a0 = Math.max(...possibili), p = x => (x + 3) / 27 * 100; $('#linea').style.setProperty('--da', p(da0) + '%'); $('#linea').style.setProperty('--a', p(a0) + '%'); $('#linea').style.setProperty('--ora', p(0) + '%');
  const t = []; for (let k = -3; k <= 24; k++) { const d = oraDi(k), o = +d.toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Europe/Rome' }) % 24; if (o % 6 === 0) { const s = el('span', { textContent: o ? String(o) : d.toLocaleDateString('it-IT', { weekday: 'short', timeZone: 'Europe/Rome' }) }); s.style.left = p(k - d.getUTCMinutes() / 60) + '%'; t.push(s); } } $('#tacche').replaceChildren(...t);
}
/** Le ore scorrono da sole: ognuna resta finché la successiva non è pronta. Toccare il tempo le ferma. */
let scorre = null;
function scorri(si) { clearTimeout(scorre?.t); scorre = si ? { t: null } : null; const b = $('#scorri'), t = si ? 'Ferma le ore' : 'Fai scorrere le ore'; b.setAttribute('aria-pressed', si); b.setAttribute('aria-label', t); b.title = t; if (si) { if (possibili.some(h => h > quando)) passa(0); else vaiA(0); } }
function passa(ms = 700) { if (!scorre) return; clearTimeout(scorre.t); scorre.t = setTimeout(() => { const h = possibili.find(h => h > quando); if (h == null) scorri(false); else vaiA(h); }, ms); }
let attesaOra = null; function vaiA(h) { h = vicina_(h); if (h !== quando) $('#scheda').classList.add('attesa'); quando = h; tempo(); clearTimeout(attesaOra); attesaOra = setTimeout(() => W.postMessage({ fai: 'vai', h }), 160); }
function aggiorna() { clearTimeout(timer); timer = setTimeout(aggiorna, 5 * 60e3); if (!document.hidden && !fermo) W.postMessage({ fai: 'aggiorna' }); }

const RICEVI = {
  stato(m) { $('#testa').classList.toggle('lavoro', m.come === 'lavoro' && !!dati); if (!dati) { if (m.testo) velo(m.testo); } else if (m.come === 'errore') { $('#stato').className = 'errore'; $('#stato').textContent = m.testo; } else if (m.come !== 'lavoro') stato(); },
  ore(m) { possibili = m.ore; tempo(); }, manca(m) { scorri(false); $('#scheda').classList.remove('attesa'); if (m.quando === quando) { quando = 0; tempo(); } },
  campi(m) {
    V.campi(m.quale, m.trame, m.vento); if (m.quale === 'regione') {
      dati = m; V.accese(m.accese); V.pelle(m.pelle); if (attesaOra == null || quando === (m.quando || 0)) quando = m.quando || 0; tempo(); V.stazioni(m.stazioni); V.allarmi = m.cambi.filter(c => c.peso > 1).map(c => ({ n: `${segno(c.dT)}° in ${c.min} min${c.raffica ? `, ${num(c.raffica, 0)} km/h` : ''}`, p: V.punto(c.lat, c.lon, c.z + 60), cl: 'allarme' })); velo(''); colora(); stato(); if (!$('#dati').hidden) disegnaDati(); if (!det) chiediDettaglio(V.centro()); if (partenza.length) partenza.splice(0).forEach(f => f()); else if (daSalutare) primaVolta(); daSalutare = false;
    }
    if (P) chiediPunto({ lat: P.lat, lon: P.lon, quota: P.quota }); if (S && !S.nuova) chiediSezione(S.linea);
  },
  temporali(m) { estremi = {}; for (const [k, v] of Object.entries(m.M)) { let a = Infinity, b = -Infinity, c = 0; for (const x of v) if (Number.isFinite(x) && !(k === 'base' && x > 7000)) { c++; if (x < a) a = x; if (x > b) b = x; } estremi[k] = [a, b, c]; } V.temporali(m); if (COLONNE.includes($('#colore').value)) colora(); if ((m.quando || 0) === quando) passa(); },
  strati(m) { V.strati(m); strat = { tipo: m.pioggia?.tipo, t: m.pioggia?.t, creato: m.creato }; if (dati) stato(); }, punto(m) { if ((!P && !attesaPunto) || V.quale === 'zone') return; const nuovo = attesaPunto; attesaPunto = false; if (m.quando === quando) $('#scheda').classList.remove('attesa'); P = m; if (m.z > m.h + 3400) alto = true; if (nuovo && quota == null && COLORI.find(c => c[0] === $('#colore').value)?.[2] === 2) parte = 'temporali'; V.percorso(m); if (nuovo) { if (stretto()) { $('#cassetto').hidden = true; apriDati(false); $('#livelli').hidden = true; } $('#scheda').hidden = false; $('#scena').classList.add('conscheda'); $('#scheda').scrollTop = 0; } disegnaPunto(); segna(); },
  sezione(m) { if (!S || JSON.stringify(m.linea) !== JSON.stringify(S.linea)) return; const nuova = S.nuova; S = m; if (nuova) { if (stretto()) apriDati(false); $('#cassetto').hidden = false; } $('#titolosez').textContent = titolo(); V.tracciato(m.linea); coloraSez(); segna(); },
  memoria(m) { scrivi('memoria', m.memoria); }, inciampo(m) { console.warn(m.testo); clearTimeout(timer); timer = setTimeout(aggiorna, dati ? 60e3 : 12e3); if (!dati) velo('Non riesco a leggere i dati. Riprovo tra poco.'); },
  async salvato(m) { const b64 = async b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(new Blob([b])); }), d = { ...m.dati, sfondi: {} }; for (const [k, b] of Object.entries(m.sfondi)) d.sfondi[k] = await b64(b); const z = await new Response(new Blob([JSON.stringify(d)]).stream().pipeThrough(new CompressionStream('gzip'))).blob(), t = new Date(d.t), n = x => String(x).padStart(2, '0'), a = el('a', { href: URL.createObjectURL(z), download: `aria_${t.getFullYear()}-${n(t.getMonth() + 1)}-${n(t.getDate())}_${n(t.getHours())}${n(t.getMinutes())}.aria` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); const s = $('#salva'); if (s) s.disabled = false; },
};
/** Mappa stradale vista dall'alto, oppure rilievo in 3D: si resta sullo stesso posto. */
let voluta = false, inGiro = false; const segnaModo = p => { for (const b of document.querySelectorAll('#modo button')) b.setAttribute('aria-pressed', (b.dataset.modo === 'mappa') === p); };
async function vista(piana) {
  voluta = piana; segnaModo(piana); if (inGiro) return; inGiro = true; while (voluta !== V.piana) { const v = voluta, p = await V.piatto(v); if (p !== v) voluta = p; } inGiro = false; segnaModo(V.piana); scrivi('piana', V.piana); nota(); if (!$('#livelli').hidden) disegnaLivelli();
}
/** Bussola, tasti e cursore: ruotano la mappa e ne cambiano l'inclinazione. */
function puntoDiVista() {
  const b = $('#bussola'), inc = $('#inc'); let g = null; const ang = e => { const r = b.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; };
  V.su('vista', v => { $('#ago').style.transform = `rotate(${v.az.toFixed(1)}deg)`; const i = Math.round(v.inc); if (+inc.value !== i) inc.value = i; $('#gradi').textContent = i + '°'; }); inc.oninput = () => { if (+inc.value < 2) vista(true); else V.guarda({ inc: +inc.value }); };
  for (const m of document.querySelectorAll('#modo button')) m.onclick = () => vista(m.dataset.modo === 'mappa'); $('#piu').onclick = () => V.avvicina(1); $('#meno').onclick = () => V.avvicina(-1); V.su('piana', x => { if (x === 'rotta' || x === 'muta') avviso(x === 'rotta' ? 'La mappa stradale non si carica' : 'La mappa stradale adesso non risponde', 6000); });
  b.onpointerdown = e => { b.setPointerCapture(e.pointerId); g = { a: ang(e), az: V.verso().az, mosso: false }; }; b.onpointermove = e => { if (!g) return; const d = ang(e) - g.a; if (Math.abs(d) > 3) g.mosso = true; if (g.mosso) V.guarda({ az: g.az + d }); }; b.onpointerup = b.onpointercancel = () => { if (g && !g.mosso) V.guarda({ az: 0 }, true); g = null; }; b.onclick = e => { if (!e.detail) V.guarda({ az: 0 }, true); };
  for (const [q, s] of [['#giras', -1], ['#girad', 1]]) { const k = $(q), scatto = () => V.guarda({ az: Math.round((V.verso().az + s * 30) / 15) * 15 }, true); let t0 = 0; k.onpointerdown = e => { k.setPointerCapture(e.pointerId); t0 = performance.now(); V.gira = s; V.giraDa = t0 + 260; }; k.onpointerup = k.onpointercancel = () => { if (!V.gira) return; V.gira = 0; if (performance.now() - t0 < 260) scatto(); }; k.onclick = e => { if (!e.detail) scatto(); }; }
}
async function via() {
  if (typeof DecompressionStream === 'undefined' || !document.createElement('canvas').getContext('webgl2')) { velo('Qui manca la grafica 3D del browser (WebGL2). Serve Chrome, Safari, Firefox o Edge aggiornato, con l\'accelerazione grafica accesa.'); return; }
  scelte($('#colore'), COLORI); $('#colore').value = leggi('colore', 'T'); if ($('#colore').selectedIndex < 0) $('#colore').value = 'T'; scelte($('#coloresez'), COLORI.filter(c => c[0] && c[0] !== 'tw' && !SUOLO.includes(c[0]))); $('#coloresez').value = 'th'; tastiCima();
  for (const [z, p] of QUOTE) { const i = el('input', { type: 'radio', name: 'quota', value: z ?? '', checked: z == null }); i.onchange = () => scegliQuota(z); $('#quote').append(el('label', {}, i, el('span', { textContent: z == null ? 'suolo' : metri(z) }), p ? el('small', { textContent: p + ' hPa' }) : null)); $('#quota').append(new Option(z == null ? 'Suolo' : metri(z) + (p ? ` (${p} hPa)` : ''), z ?? '')); } $('#quota').value = '';
  W = new Worker(new URL('./lavoro.js', import.meta.url), { type: 'module' }); const attesa = []; W.onmessage = ({ data: m }) => { if (V || m.tipo === 'stato' || m.tipo === 'inciampo') RICEVI[m.tipo]?.(m); else attesa.push(m); }; W.onerror = e => { console.error(e); velo('Qualcosa non ha funzionato nel calcolo. Ricarica la pagina.'); }; W.postMessage({ fai: 'avvia', leggero: leggero(), memoria: leggi('memoria', []), sposta: window.ARIA_SPOSTA || 0, livelli: QUOTE.map(q => q[0]).filter(q => q != null) }); timer = setTimeout(aggiorna, 5 * 60e3);
  const [t, m, a, fr] = await Promise.all(['terreno.bin', 'luoghi.json', 'acqua.bin', 'fredde.bin'].map(async f => { const r = await scarica('fissi/' + f); return f.endsWith('json') ? r.json() : espandi(await r.arrayBuffer()); })), aperta = window.vista = new Vista($('#scena'), new Rilievo(t, m.terreno).conFredde(fr), a, m);
  V = aperta; puntoDiVista(); sez = new Sezione($('#sezferma'), $('#sezmossa'), $('#sezscritte'), $('#lettura')); sez.tocco = q => tocca({ lat: q.lat, lon: q.lon, quota: q.quota }); tempo(); $('#ore').oninput = () => { scorri(false); vaiA(+$('#ore').value); }; $('#adesso').onclick = () => { scorri(false); vaiA(0); }; $('#scorri').onclick = () => scorri(!scorre); V.su('punto', q => tocca(q)).su('stazione', s => tocca({ lat: s.lat, lon: s.lon, quota: null })).su('sezione', l => traccia(l)).su('fermo', c => { if (c.dist < 130) chiediDettaglio(c); });
  $('#colore').onchange = () => { if (SUOLO.includes($('#colore').value) && quota != null) { avviso(`${nomeDi($('#colore').value)}: si torna al suolo`); scegliQuota(null); } else colora(); scrivi('colore', $('#colore').value); if ($('#colore').value && $('#colore').value !== 'tw' && !SUOLO.includes($('#colore').value) && S && !S.nuova) { $('#coloresez').value = $('#colore').value; coloraSez(); } }; $('#coloresez').onchange = () => { if (S && !S.nuova) coloraSez(); }; $('#quota').onchange = e => scegliQuota(e.target.value === '' ? null : +e.target.value);
  luoghi = new Luoghi(m.luoghi); conErrori(() => dati?.errori); $('#infosez').replaceWith(tastoInfo('sezione')); $('#infoaria').replaceWith(tastoInfo('aria')); $('#quote legend').after(tastoInfo('quote', 'chiaro')); { const l = leggi('livelli', null); if (l) for (const [k] of SOPRA) if (typeof l[k] === 'boolean') V.accendi(k, l[k]); }
  if (leggi('piana', false) === true) vista(true); $('#nomecolore').textContent = nomeDi($('#colore').value); legenda($('#legenda'), $('#colore').value, {}); $('#velo').classList.add('chiaro');          // la mappa si vede subito, i colori arrivano appena pronti
  $('#aprilivelli').onclick = $('#nomecolore').onclick = () => apriLivelli($('#livelli').hidden); for (const b of document.querySelectorAll('#mappe button')) b.onclick = () => mappa(b.dataset.mappa);
  $('#traccia').onclick = () => strumento($('#traccia').getAttribute('aria-pressed') !== 'true'); $('#chiudisez').onclick = chiudiSez; cerca = new Cerca($('#cerca'), p => { apriCerca(false); tocca({ lat: p.lat, lon: p.lon, quota: null }, true); }); $('#apricerca').onclick = () => apriCerca($('#cerca').hidden); addEventListener('pointerdown', e => { if (!$('#cerca').hidden && !e.target.closest?.('#cerca,#apricerca')) apriCerca(false); }, true); $('#apridati').onclick = () => apriDati($('#dati').hidden);
  $('#file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const d = JSON.parse(new TextDecoder().decode(await espandi(await f.arrayBuffer()))); if (d.tipo !== 'aria3d' || !d.sfondi.quote) throw 0; for (const k in d.sfondi) d.sfondi[k] = Uint8Array.from(atob(d.sfondi[k]), c => c.charCodeAt(0)).buffer; fermo = true; W.postMessage({ fai: 'apri', dati: d }); } catch (x) { $('#stato').className = 'errore'; $('#stato').textContent = 'File non leggibile'; } };
  addEventListener('keydown', e => { if (e.key !== 'Escape' || chiudiInfo()) return; if (!$('#cerca').hidden) { apriCerca(false); $('#apricerca').focus(); } else if ($('#traccia').getAttribute('aria-pressed') === 'true') strumento(false); else if (!$('#livelli').hidden) apriLivelli(false); else if (!$('#dati').hidden) apriDati(false); else if (Z) chiudiZona(); else if (P) chiudiPunto(); else if (S) chiudiSez(); }); document.addEventListener('visibilitychange', () => { if (!document.hidden && !fermo && dati && Date.now() - dati.t0 > 5 * 60e3) aggiorna(); }); let rid; addEventListener('resize', () => { clearTimeout(rid); rid = setTimeout(() => { if (P && !$('#scheda').hidden) disegnaPunto(); }, 150); });
  const nn = s => s.split(',').map(Number); const pezzi = location.hash.slice(1).split('&'); if (pezzi.includes('zone')) mappa('zone'); for (const h of pezzi) { if (h.startsWith('s=')) { const l = h.slice(2).split(';').map(nn).filter(q => q.length === 2 && q.every(Number.isFinite)); if (l.length > 1) partenza.push(() => { traccia(l); V.inquadra('', false, (l[0][0] + l[l.length - 1][0]) / 2, (l[0][1] + l[l.length - 1][1]) / 2, 75); }); } else if (h.startsWith('p=')) { const q = nn(h.slice(2)); if (q.length >= 2 && q.every(Number.isFinite)) if (V.quale === 'zone') zona({ lat: q[0], lon: q[1] }, true); else partenza.push(() => tocca({ lat: q[0], lon: q[1], quota: q[2] ?? null }, true)); } }
  attesa.splice(0).forEach(m => RICEVI[m.tipo]?.(m));
}
via().catch(e => { console.error(e); velo('Non riesco a caricare la mappa. Ricarica la pagina.'); });
