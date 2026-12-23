// La pagina: collega dati, scena 3D, sezioni e schede. Solo numeri e grafici.
import { Rilievo, espandi, scarica } from './rilievo.js';
import { Vista, leggero } from './vista.js';
import { tavolozza, posto, SUOLO, COLONNE } from './colori.js';
import { Sezione, Colonna, strada, prossime, odografa, FASCE, num, ROSSO, VERDE } from './grafici.js';
import { daDove, bulboUmido, pressioneStd } from './fisica.js';
import { Luoghi } from './fatti.js';
const $ = q => document.querySelector(q), el = (t, a = {}, ...f) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) k === 'su' ? e.onclick = v : k in e ? e[k] = v : e.setAttribute(k, v); e.append(...f.flat().filter(x => x != null)); return e; }, ora = t => new Date(t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
const GRUPPI = ['Tempo', 'Temporali', "Masse d'aria", 'Altro'], COLORI = [['T', 'Temperatura', 0], ['ur', 'Umidità', 0], ['V', 'Vento', 0], ['pr', 'Precipitazioni', 0], ['neve', 'Quota neve', 0], ['z0', 'Zero termico', 0], ['tw', 'Bulbo umido', 0],
  ['cape', 'CAPE', 1], ['cin', 'CIN', 1], ['li', 'Lifted index', 1], ['te', 'Theta-e', 1], ['conv', 'Convergenza', 1], ['lcl', 'Base delle nubi', 1], ['shear', 'Shear 0-6 km', 1], ['srh', 'Elicità 0-3 km', 1], ['wms', 'WMAXSHEAR', 1], ['grad', 'Gradiente in quota', 1], ['acqua', 'Acqua precipitabile', 1],
  ['th', 'Temperatura potenziale', 2], ['q', 'Vapore', 2], ['w', 'Moto verticale', 2], ['conta', 'Peso delle stazioni', 3], ['', 'Nessun colore', 3]];
/** Quello che si accende e si spegne sopra ai colori. */
const SOPRA = [['stazioni', 'Stazioni'], ['vento', 'Vento'], ['curve', 'Curve'], ['nomi', 'Nomi']];
const scelte = (dove, l) => dove.append(...GRUPPI.map((g, i) => { const o = l.filter(c => c[2] === i); return o.length ? el('optgroup', { label: g }, o.map(([v, t]) => new Option(t, v))) : null; }).filter(Boolean));
/** Quote della mappa: metri sul mare e superficie di pressione vicina (atmosfera standard). */
const QUOTE = [[10400, 250], [9200, 300], [7200, 400], [5500, 500], [4200, 600], [3000, 700], [2000], [1500, 850], [1000], [500], [null]], CIME = [[null, 'bassa'], [6000, '6 km'], [11500, '11 km']];
const metri = z => { const s = String(Math.round(z)); return (s.length > 4 ? s.slice(0, -3) + '\u202f' + s.slice(-3) : s) + ' m'; }, circa = (z, p = 10) => metri(Math.round(z / p) * p), segno = (x, n = 1) => { const s = num(x, n); return x > 0 && /[1-9]/.test(s) ? '+' + s : s; }, ROSA = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'], da = (u, v) => ROSA[Math.round(daDove(u, v) / 22.5) % 16];
const leggi = (k, d) => { try { return JSON.parse(localStorage.getItem('aria3d.' + k)) ?? d; } catch (e) { return d; } }, scrivi = (k, v) => { try { localStorage.setItem('aria3d.' + k, JSON.stringify(v)); } catch (e) { /* senza memoria si va avanti */ } };
let V, W, sez, quando = 0, possibili = [0], dati = null, P = null, S = null, quota = null, cima = null, alto = false, timer = null, det = null, attesaPunto = false, partenza = [], fermo = false;
const stretto = () => matchMedia('(max-width:720px)').matches;

function velo(t) { if (t) $('#velotesto').textContent = t; else $('#velo').classList.add('via'); }
function aiuto(t) { $('#aiuto').textContent = t || ''; $('#aiuto').hidden = !t; }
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
const TACCHE = { T: ['°C', [-40, -20, 0, 20, 50]], th: ['°C', [-20, 0, 20, 40, 60, 80]], te: ['°C', [-20, 0, 20, 40, 60, 90]], q: ['g/kg', [0, 1, 4, 8, 13, 20]], ur: ['%', [0, 25, 50, 75, 100]], w: ['m/s', [-1.2, -.3, 0, .3, 1.2]], V: ['km/h', [0, 10, 30, 60, 100, 200]], conta: ['%', [0, .5, 1]], zf: ['°C', [-15, -10, -5, 0, 5]], pr: ['mm/h', [.1, 1, 5, 15, 50]], tw: ['°C', [-20, -10, 0, 10, 20, 30]], z0: ['m', [0, 1000, 2000, 3000, 4000, 5000]],
  cape: ['J/kg', [0, 500, 1000, 2000, 3000]], cin: ['J/kg', [0, 50, 100, 150, 250]], li: ['°C', [-8, -4, 0, 4, 8, 14]], shear: ['m/s', [0, 10, 20, 30, 40]], srh: ['m²/s²', [0, 100, 200, 300, 400]], acqua: ['mm', [0, 10, 20, 30, 40, 50]], lcl: ['m dal suolo', [0, 1000, 2000, 3000]], grad: ['°C/km', [4, 5, 6, 7, 8, 9]], wms: ['m²/s²', [0, 300, 500, 800, 1500]], conv: ['10⁻⁴/s', [-8, -4, 0, 4, 8]] };
function legenda(e, nome, l) {
  e.hidden = !(nome && l); if (e.hidden) return; const t = tavolozza(nome), st = []; for (let k = 0; k <= 72; k++) { const o = Math.round(k / 72 * 255) * 4; st.push(`rgba(${t[o]},${t[o + 1]},${t[o + 2]},${t[o + 3] / 255})`); }
  const scritta = v => nome === 'conta' ? num(v * 100, 0) : nome === 'w' || nome === 'zf' ? (v ? segno(v, nome === 'w' ? 1 : 0) : '0') : num(v, v % 1 ? 1 : 0), [unita, tac] = nome === 'neve' ? ['scuro: precipita', [[.13, 'pioggia'], [.5, 'mista'], [.88, 'neve']]] : [TACCHE[nome][0], TACCHE[nome][1].map(v => [posto(nome, nome === 'V' ? v / 3.6 : v), scritta(v)])];
  const i = el('i'); i.style.backgroundImage = `linear-gradient(90deg,${st.join(',')})`; e.replaceChildren(i, el('small', { textContent: unita }), el('div', {}, tac.map(([x, s]) => { const q = el('span', { textContent: s }); q.style.left = x * 100 + '%'; return q; })));
}
const nomeDi = n => COLORI.find(c => c[0] === n)?.[1] || '';
function colora() {
  const n = $('#colore').value, zone = V.quale === 'zone'; if (!zone) V.colora(n, lim()); legenda($('#legenda'), zone ? 'zf' : n, zone ? {} : lim()); nota(); $('#nomecolore').textContent = zone ? 'Zone fredde' : nomeDi(n); stato(); if (!$('#livelli').hidden) disegnaLivelli();
}
/** Accanto ai colori, in due parole: tra che valori sta adesso la grandezza scelta. D'inverno il CAPE è quasi sempre zero e va detto. */
let estremi = null;
function nota() {
  const n = $('#colore').value, e = $('#notazone'); if (V.quale === 'zone') { e.textContent = 'Teorica: notte serena e calma, rispetto alla campagna'; return; } const x = estremi?.[n], si = COLONNE.includes(n) && quota == null; $('#scena').classList.toggle('connota', si); if (!si) return;
  const k = v => metri(v).slice(0, -2), u = { z0: ['m', 50], li: ['°C', 1], shear: ['m/s', 1], srh: ['m²/s²', 10], acqua: ['mm', 1], lcl: ['m', 50], grad: ['°C/km', .1], cape: ['J/kg', 10], cin: ['J/kg', 5], wms: ['m²/s²', 10] }[n], t = v => u[1] < 1 ? num(v, 1) : k(Math.round(v / u[1]) * u[1]).replace('-', '−');
  e.textContent = !x ? 'Lo sto calcolando' : n === 'conv' ? "Blu: l'aria si ammassa e sale. Arancio: si allarga e scende" : n === 'cape' ? (x[1] < 15 ? 'Adesso è zero dappertutto' : `Massimo ${t(x[1])} J/kg`) : n === 'cin' ? (x[2] ? `Da ${t(x[0])} a ${t(x[1])} J/kg, solo dove c'è CAPE` : "Senza CAPE non c'è niente da frenare") : n === 'wms' ? (x[1] < 30 ? 'Adesso è zero dappertutto' : `Massimo ${t(x[1])}`) : n === 'z0' && !x[2] ? 'Gela già al suolo dappertutto' : `Da ${t(x[0])} a ${t(x[1])} ${u[0]}`;
}
// ---- livelli: che cosa si vede e sopra a cosa
const campione = n => { if (!n) return 'linear-gradient(135deg,#e4e6de,#fbfbf9)'; const t = tavolozza(n), c = [.06, .3, .55, .8, .97].map(k => { const o = Math.round(k * 255) * 4; return `rgba(${t[o]},${t[o + 1]},${t[o + 2]},${Math.max(.25, t[o + 3] / 255)})`; }); return `linear-gradient(135deg,${c.join(',')})`; };
function disegnaLivelli() {
  const a = V.acceso, zone = V.quale === 'zone', ora_ = $('#colore').value, box = $('#livelli'), su = box.scrollTop, qui = document.activeElement?.id, tinta = ([v, t]) => { const r = el('input', { type: 'radio', name: 'tinta', id: 'tinta-' + (v || 'no'), checked: v === ora_ }); r.onchange = () => scegliColore(v); const i = el('i'); i.style.background = campione(v); return el('label', {}, r, i, el('span', { textContent: t })); };
  const leva = ([k, t]) => { const r = el('input', { type: 'checkbox', role: 'switch', id: 'leva-' + k, checked: a[k] }); r.onchange = () => accendi(k, r.checked); return el('label', { className: 'chip' }, r, el('span', { textContent: t })); }, forza = el('input', { type: 'range', id: 'forza', min: .2, max: 1, step: .05, value: a.forza ?? V.forzaDi(zone), 'aria-label': 'Intensità del colore' }); forza.oninput = () => accendi('forza', +forza.value, true);
  box.replaceChildren(...[el('div', { className: 'capo' }, el('div', {}, el('h2', { textContent: 'Livelli' })), chiudi(() => apriLivelli(false))),
    el('fieldset', { className: 'chips' }, el('legend', { textContent: 'Sopra la mappa' }), SOPRA.filter(([k]) => (!zone || k === 'curve' || k === 'nomi') && !(V.piana && k === 'nomi')).map(leva)),
    ...(zone ? [] : GRUPPI.slice(0, 3).map((g, i) => el('fieldset', { className: 'tinte' }, el('legend', { textContent: i ? g : 'Colore' }), COLORI.filter(c => c[2] === i || (i === 2 && c[2] === 3)).map(tinta)))),
    el('label', { className: 'leva forza' }, el('span', { textContent: 'Intensità del colore' }), forza)]);
  box.scrollTop = su; if (qui && !box.contains(document.activeElement)) document.getElementById(qui)?.focus?.({ preventScroll: true });
}
function accendi(k, v, zitto) { V.accendi(k, v); scrivi('livelli', { ...V.acceso, forza: null }); if (!zitto) disegnaLivelli(); }
function apriLivelli(si) { if (si && !$('#dati').hidden) apriDati(false); $('#livelli').hidden = !si; for (const q of ['#aprilivelli', '#nomecolore']) $(q).setAttribute('aria-expanded', si); $('#scena').classList.toggle('conlivelli', si); if (si) disegnaLivelli(); if (stretto()) { $('#scheda').hidden = si || !(P || Z); $('#cassetto').hidden = si || !S || !!P; } }
function scegliColore(v) { $('#colore').value = v; $('#colore').onchange(); }
/** Passa dalla mappa in diretta a quella fissa delle zone fredde e viceversa. */
function mappa(quale) {
  if (V.quale === quale) return; const zone = quale === 'zone'; if (P) chiudiPunto(); if (Z) chiudiZona(); if (S && zone) chiudiSez(); if (zone && quota != null) scegliQuota(null); if (zone && !$('#dati').hidden) apriDati(false); V.mappa(quale); $('#scena').classList.toggle('zone', zone); for (const b of document.querySelectorAll('#mappe button')) b.setAttribute('aria-pressed', b.dataset.mappa === quale); colora(); segna();
}
// ---- scheda delle zone fredde
let Z = null, luoghi = null, giroZ = 0;
async function zona(q, vola) {
  const mio = ++giroZ, h = V.R.h(q.lat, q.lon); if (vola) V.inquadra('', false, q.lat, q.lon, 14); V.segniZona = [{ n: '', p: V.punto(q.lat, q.lon, h), cl: 'qui' }]; V.mosso = true;
  disegnaZona(q, h, null); if (stretto()) $('#livelli').hidden = true; segna(); const a = await V.zon.attorno(q.lat, q.lon, 300); if (mio === giroZ && V.quale === 'zone') disegnaZona(q, h, a);
}
/** a: valori della mappa fine attorno al punto; finché non arrivano vale quella a 160 m. */
function disegnaZona(q, h, a) {
  const g = v => v * .12 - 20, mezzo = v => Math.round(v * 2) / 2, f = a?.v.length ? a.v.reduce((x, y) => y[1] < x[1] ? y : x) : null, v = a?.qui != null ? g(a.qui) : V.R.fredda(q.lat, q.lon), sc = $('#scheda'); Z = { ...q, h, v };
  sc.replaceChildren(el('div', { className: 'capo' }, el('div', {}, el('h2', { textContent: luoghi.nome(q.lat, q.lon) }), el('p', { textContent: metri(h) })), chiudi(chiudiZona)), el('dl', { className: 'valori' }, dato('Rispetto alla campagna', segno(mezzo(v)), '°C', 'due'), f && f[0] > 25 && g(f[1]) < v - .6 ? dato('Più freddo vicino', segno(mezzo(g(f[1]))), `°C, a ${Math.round(f[0] / 10) * 10} m verso ${ROSA[Math.round((Math.atan2(f[2], f[3]) * 180 / Math.PI + 360) / 22.5) % 16]}`, 'due') : null));
  sc.classList.remove('attesa'); sc.hidden = false; $('#scena').classList.add('conscheda');
}
function chiudiZona() { giroZ++; Z = null; V.segniZona = null; V.mosso = true; $('#scheda').hidden = true; $('#scena').classList.remove('conscheda'); segna(); }
function scegliQuota(q) { quota = q; if (q != null && SUOLO.includes($('#colore').value)) $('#colore').value = 'T'; $('#quota').value = q ?? ''; const r = document.querySelector(`#quote input[value="${q ?? ''}"]`); if (r) r.checked = true; V.aQuota(q); colora(); if (P) chiediPunto({ lat: P.lat, lon: P.lon }); }

// ---- scheda di un punto
const riga = (n, v, b) => el('tr', {}, el('th', { scope: 'row', textContent: n }), el('td', {}, b ? el('b', { textContent: b }) : null, v ? (b ? ' ' : '') + v : null)), svg = (d, g = 0) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.style.transform = `rotate(${g}deg)`; s.innerHTML = `<path d="${d}"/>`; return s; }, FRECCIA = 'M4 12h16M14 6l6 6-6 6';
const vento = (u, v) => { const U = Math.hypot(u, v) * 3.6; return U < 1 ? ['calma'] : [svg(FRECCIA, Math.atan2(-v, u) * 180 / Math.PI), `${Math.round(U)}`, el('small', { textContent: `km/h da ${da(u, v)}` })]; };
const chiudi = f => el('button', { className: 'chiudi', 'aria-label': 'Chiudi', textContent: '×', su: f }), dato = (n, v, u, c = '') => el('div', { className: c }, el('dt', { textContent: n }), el('dd', {}, v, u ? el('small', { textContent: u }) : null)), serie = (c, t, tr) => { const i = el('i'); i.style.borderColor = c; if (tr) i.style.borderTopStyle = 'dashed'; return el('span', {}, i, t); };
/** La colonna resta la stessa da un aggiornamento all'altro: così non si perde il dito, il mouse o il tasto che la sta muovendo. */
const colonna = new Colonna(); colonna.scelta = z => { if (P) chiediPunto({ lat: P.lat, lon: P.lon, quota: z }); }; colonna.guarda = z => V?.asta(z == null || !P ? null : { lat: P.lat, lon: P.lon, h: P.h, z, n: circa(z) });
function disegnaPunto() {
  if (!P || colonna.tira) return; const f = P.fatti, a = f.valori, g = f.viaggio, s = P.stazione, sc = $('#scheda'), su = sc.scrollTop, c1 = el('canvas', { 'aria-label': "Quota dell'aria nel tempo" }), fuoco = document.activeElement === colonna.presa, c3 = el('canvas', { 'aria-label': 'Temperatura, precipitazione e quota neve nelle prossime 24 ore' }), w = Math.abs(a.w) < .02 ? 0 : a.w;
  const vicina = s && P.z - P.h < 400;
  const strad = [riga('Percorso', `in ${num(g.ore, g.ore % 1 ? 1 : 0)} h, ±${num(g.sparsi, 0)} km`, `${num(g.km, 0)} km`), g.scesa > 60 ? riga('Discesa', `→ ${segno(g.scesa * .0098)} °C`, circa(g.scesa)) : null, g.salita > 60 ? riga('Salita', `→ ${segno(-g.salita * .0098)} °C`, circa(g.salita)) : null, riga('Calore scambiato', '°C', segno(g.dth)), riga('Vapore scambiato', 'g/kg', segno(g.dq)), g.cresta ? riga('Cresta superata', g.cresta.nome || '', metri(g.cresta.h)) : null];
  const col = [f.coperchio ? riga('Coperchio', `tra ${circa(f.coperchio.da, 50)} e ${circa(f.coperchio.a, 50)}`, `${segno(f.coperchio.salto)} °C`) : riga('Coperchio', '', 'nessuno'), riga('Rimescolata fino a', '', circa(f.rimescolata, 50)), riga('Condensa a', '', f.cond != null ? circa(f.cond, 50) : '–'), riga('Zero termico', '', f.zero != null ? circa(f.zero, 50) : 'al suolo'), f.mescola ? riga('Strati che si mescolano', '', `${circa(f.mescola.a, 50)} – ${circa(f.mescola.b, 50)}`) : null, f.ostacolo ? riga(`Per scavalcare ${f.ostacolo.nome || 'il monte davanti'}, ${metri(f.ostacolo.h)}`, `km/h, ne ha ${num(f.ostacolo.ha * 3.6, 0)}`, num(f.ostacolo.serve * 3.6, 0)) : null];
  const t = P.temporali, c4 = el('canvas', { role: 'img', 'aria-label': 'Odografa: come cambia il vento salendo' }), sopra = COLONNE.includes($('#colore').value) && quota == null, due = (a, b, u = '') => `${a} / ${b}${u}`, ag = z => z == null ? '–' : circa(z - P.h, 50), ms = v => num(v, 0), tem = t ? [el('figure', {}, el('figcaption', {}, el('h3', { textContent: 'Temporali' })), el('table', { className: 'righe' }, [
      riga('CAPE, ML / MU', 'J/kg', due(num(t.ml.cape, 0), num(Math.max(t.ml.cape, t.mu.cape), 0))), t.ml.cape > 0 || t.mu.cape > 0 ? riga('CIN, ML / MU', 'J/kg', due(t.ml.cin == null ? '–' : num(t.ml.cin, 0), t.mu.cin == null ? '–' : num(t.mu.cin, 0))) : null, riga('Lifted index, ML / MU', '°C', due(num(t.ml.li, 1), num(Math.min(t.ml.li, t.mu.li ?? 99), 1))), riga('Base delle nubi', 'dal suolo', ag(t.ml.lcl)), t.ml.cape >= 15 ? riga('Spinta libera', 'dal suolo', `${ag(t.ml.lfc)} – ${ag(t.ml.el)}`) : null,
      riga('Shear 0-1 / 0-3 / 0-6 km', 'm/s', `${ms(t.s1)} / ${ms(t.s3)} / ${ms(t.s6)}`), riga('Elicità 0-1 / 0-3 km', 'm²/s²', due(num(t.srh1, 0), num(t.srh3, 0))), t.wms >= 30 ? riga('WMAXSHEAR', 'm²/s²', num(t.wms, 0)) : null, t.mu.cape >= 100 && t.dcape != null ? riga('DCAPE', 'J/kg', num(t.dcape, 0)) : null, t.mu.cape >= 100 && t.innesco != null ? riga('Si innesca da solo con', '°C al suolo', num(t.innesco - 273.15, 0)) : null, riga('Gradiente 700-500 hPa', '°C/km', t.grad == null ? '–' : num(t.grad, 1)), riga('Acqua precipitabile', 'mm', num(t.acqua, 0)), riga('Zero termico', t.z1 != null ? `e sotto ${circa(t.z1, 50)}, nel fondovalle` : '', t.z0 != null ? circa(t.z0, 50) : 'al suolo')]), el('figcaption', { className: 'sotto' }, el('div', { className: 'chiavi' }, FASCE.map(([, , c, n]) => serie(c, n)))), c4)] : [];
  colonna.fermoFuoco = true; sc.replaceChildren(...[el('div', { className: 'capo' }, el('div', {}, el('h2', { textContent: P.nome }), el('p', { textContent: P.quota == null ? metri(P.h) : `suolo ${metri(P.h)}, aria a ${circa(P.z)}` })), chiudi(chiudiPunto)),
    el('dl', { className: 'valori' }, dato('Temperatura', num(a.T), '°C'), dato('Potenziale', num(a.th - 273.15), '°C'), dato('Umidità', num(a.ur, 0), '%'), dato('Vapore', num(a.q, a.q < 1 ? 2 : 1), 'g/kg'), dato('Vento', vento(a.u, a.v), null, 'due'), dato('Verticale', w ? [svg(FRECCIA, w > 0 ? -90 : 90), num(Math.abs(w), 2)] : '0', 'm/s', w > .03 ? 'sale' : w < -.03 ? 'scende' : ''), dato('Stazioni', num(a.conta * 100, 0), '%')),
    P.quota == null && P.fredda && Math.abs(P.fredda[0]) >= .5 ? el('table', { className: 'righe' }, riga(P.fredda[0] < 0 ? 'Zona fredda' : 'Zona mite', `°C nelle notti serene, ${segno(P.fredda[1])} ${quando ? 'a quest\'ora' : 'adesso'}`, segno(P.fredda[0]))) : null,
    P.quota == null && (P.mm != null || P.neve != null) ? el('table', { className: 'righe' }, P.mm != null ? riga('Precipitazione', 'mm/h', num(P.mm, 1)) : null, P.neve != null || P.mm != null ? riga('Bulbo umido', '°C', num(bulboUmido(a.T, a.ur, pressioneStd(P.h)))) : null, P.neve != null ? riga('Quota neve', `± ${Math.round(P.fascia / 50) * 50 || 100} m`, circa(P.neve, 50)) : null) : null,
    vicina ? el('table', { className: 'righe' }, riga(`${s.nome}, a ${num(s.d)} km${quando > 0 ? `, letta alle ${ora(dati.t0)}` : ''}`, '', [s.T != null ? num(s.T) + ' °C' : null, s.UR != null ? num(s.letta ?? s.UR, 0) + ' %' : null, s.W != null ? `${num(s.W, 0)} km/h${s.gr != null && s.W >= 1 ? ' ' + ROSA[Math.round(s.gr / 22.5) % 16] : ''}` : null, s.HS >= 1 ? `neve ${num(s.HS, 0)} cm` : null].filter(Boolean).join(', '))) : null,
    ...(sopra ? tem : []), P.dopo ? el('figure', {}, el('figcaption', {}, el('h3', { textContent: 'Prossime 24 ore' })), c3) : null,
    el('figure', {}, el('figcaption', {}, el('h3', { textContent: "Strada dell'aria" })), c1), el('table', { className: 'righe' }, strad),
    el('figure', {}, el('figcaption', {}, el('h3', { textContent: 'Colonna' }), el('div', { className: 'gruppo', role: 'group', 'aria-label': 'Altezza del sondaggio' }, [[false, 'bassa'], [true, '11 km']].map(([k, t]) => el('button', { textContent: t, 'aria-pressed': alto === k, su: () => { alto = k; disegnaPunto(); } }))), el('div', { className: 'chiavi' }, serie(ROSSO, 'temperatura'), serie(VERDE, 'rugiada'), serie('#7c898f', 'modello', true), t && Math.max(t.ml.cape, t.mu.cape) >= 15 ? serie('#16262e', 'bolla che sale', true) : null)), colonna.el), el('table', { className: 'righe' }, col), ...(sopra ? [] : tem)].filter(Boolean));
  if (P.dopo) prossime(c3, P.dopo, P.h, quando > 0 ? quando : null); strada(c1, P); colonna.mostra(P.L, P.h, f, alto, P.quota == null ? null : P.z, t); if (t) odografa(c4, t); sc.scrollTop = su; if (fuoco) colonna.presa.focus({ preventScroll: true }); colonna.fermoFuoco = false;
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
  $('#dati').replaceChildren(el('div', { className: 'capo' }, el('div', {}, el('h2', { textContent: 'Dati' })), chiudi(() => apriDati(false))),
    ...origini(), ...modelli_(), el('h3', { textContent: 'Errore nascondendo ogni stazione a turno' }), el('table', { className: 'errori' }, el('thead', {}, el('tr', {}, ['', 'Aria', 'solo modello', 'solo stazioni', 'quante'].map(t => el('th', { textContent: t })))), el('tbody', {}, r('Temperatura, °C', e.T, 1), r('Vapore, g/kg', e.q, 2), r('Vento, km/h', e.V, 1))),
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
function tocca(q, vola) { if (V.quale === 'zone') { zona(q, vola); return; } attesaPunto = true; chiediPunto(q); if (vola) V.inquadra('', false, q.lat, q.lon, 60); chiediDettaglio(q); }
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
let attesaOra = null; function vaiA(h) { h = vicina_(h); if (h !== quando) $('#scheda').classList.add('attesa'); quando = h; tempo(); clearTimeout(attesaOra); attesaOra = setTimeout(() => W.postMessage({ fai: 'vai', h }), 160); }
function aggiorna() { clearTimeout(timer); timer = setTimeout(aggiorna, 5 * 60e3); if (!document.hidden && !fermo) W.postMessage({ fai: 'aggiorna' }); }

const RICEVI = {
  stato(m) { $('#testa').classList.toggle('lavoro', m.come === 'lavoro' && !!dati); if (!dati) { if (m.testo) velo(m.testo); } else if (m.come === 'errore') { $('#stato').className = 'errore'; $('#stato').textContent = m.testo; } else if (m.come !== 'lavoro') stato(); },
  ore(m) { possibili = m.ore; tempo(); }, manca(m) { $('#scheda').classList.remove('attesa'); if (m.quando === quando) { quando = 0; tempo(); } },
  campi(m) {
    V.campi(m.quale, m.trame, m.vento); if (m.quale === 'regione') {
      dati = m; V.accese(m.accese); V.pelle(m.pelle); if (attesaOra == null || quando === (m.quando || 0)) quando = m.quando || 0; tempo(); V.stazioni(m.stazioni); V.allarmi = m.cambi.filter(c => c.peso > 1).map(c => ({ n: `${segno(c.dT)}° in ${c.min} min${c.raffica ? `, ${num(c.raffica, 0)} km/h` : ''}`, p: V.punto(c.lat, c.lon, c.z + 60), cl: 'allarme' })); velo(''); colora(); stato(); if (!$('#dati').hidden) disegnaDati(); if (!det) chiediDettaglio(V.centro()); partenza.splice(0).forEach(f => f());
    }
    if (P) chiediPunto({ lat: P.lat, lon: P.lon, quota: P.quota }); if (S && !S.nuova) chiediSezione(S.linea);
  },
  temporali(m) { estremi = {}; for (const [k, v] of Object.entries(m.M)) { let a = Infinity, b = -Infinity, c = 0; for (const x of v) if (Number.isFinite(x)) { c++; if (x < a) a = x; if (x > b) b = x; } estremi[k] = [a, b, c]; } V.temporali(m); if (COLONNE.includes($('#colore').value)) colora(); },
  strati(m) { V.strati(m); strat = { tipo: m.pioggia?.tipo, t: m.pioggia?.t, creato: m.creato }; if (dati) stato(); }, punto(m) { if ((!P && !attesaPunto) || V.quale === 'zone') return; const nuovo = attesaPunto; attesaPunto = false; if (m.quando === quando) $('#scheda').classList.remove('attesa'); P = m; if (m.z > m.h + 3400) alto = true; V.percorso(m); if (nuovo) { if (stretto()) { $('#cassetto').hidden = true; apriDati(false); $('#livelli').hidden = true; } $('#scheda').hidden = false; $('#scena').classList.add('conscheda'); $('#scheda').scrollTop = 0; } disegnaPunto(); segna(); },
  sezione(m) { if (!S || JSON.stringify(m.linea) !== JSON.stringify(S.linea)) return; const nuova = S.nuova; S = m; if (nuova) { if (stretto()) apriDati(false); $('#cassetto').hidden = false; } $('#titolosez').textContent = titolo(); V.tracciato(m.linea); coloraSez(); segna(); },
  memoria(m) { scrivi('memoria', m.memoria); }, inciampo(m) { console.warn(m.testo); clearTimeout(timer); timer = setTimeout(aggiorna, dati ? 60e3 : 12e3); if (!dati) velo('Non riesco a leggere i dati. Riprovo tra poco.'); },
  async salvato(m) { const b64 = async b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(new Blob([b])); }), d = { ...m.dati, sfondi: {} }; for (const [k, b] of Object.entries(m.sfondi)) d.sfondi[k] = await b64(b); const z = await new Response(new Blob([JSON.stringify(d)]).stream().pipeThrough(new CompressionStream('gzip'))).blob(), t = new Date(d.t), n = x => String(x).padStart(2, '0'), a = el('a', { href: URL.createObjectURL(z), download: `aria_${t.getFullYear()}-${n(t.getMonth() + 1)}-${n(t.getDate())}_${n(t.getHours())}${n(t.getMinutes())}.aria` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); const s = $('#salva'); if (s) s.disabled = false; },
};
/** Mappa stradale vista dall'alto, oppure rilievo in 3D: si resta sullo stesso posto. */
let voluta = false, inGiro = false; const segnaModo = p => { for (const b of document.querySelectorAll('#modo button')) b.setAttribute('aria-pressed', (b.dataset.modo === 'mappa') === p); };
async function vista(piana) {
  voluta = piana; segnaModo(piana); if (inGiro) return; inGiro = true; while (voluta !== V.piana) { const v = voluta, p = await V.piatto(v); if (p !== v) voluta = p; } inGiro = false; segnaModo(V.piana); scrivi('piana', V.piana); if (!$('#livelli').hidden) disegnaLivelli();
}
/** Bussola, tasti e cursore: ruotano la mappa e ne cambiano l'inclinazione. */
function puntoDiVista() {
  const b = $('#bussola'), inc = $('#inc'); let g = null; const ang = e => { const r = b.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; };
  V.su('vista', v => { $('#ago').style.transform = `rotate(${v.az.toFixed(1)}deg)`; const i = Math.round(v.inc); if (+inc.value !== i) inc.value = i; $('#gradi').textContent = i + '°'; }); inc.oninput = () => { if (+inc.value < 2) vista(true); else V.guarda({ inc: +inc.value }); };
  for (const m of document.querySelectorAll('#modo button')) m.onclick = () => vista(m.dataset.modo === 'mappa'); $('#piu').onclick = () => V.avvicina(1); $('#meno').onclick = () => V.avvicina(-1); let zitto; V.su('piana', x => { if (x !== 'rotta' && x !== 'muta') return; clearTimeout(zitto); aiuto(x === 'rotta' ? 'La mappa stradale non si carica' : 'La mappa stradale adesso non risponde'); zitto = setTimeout(() => aiuto(''), 6000); });
  b.onpointerdown = e => { b.setPointerCapture(e.pointerId); g = { a: ang(e), az: V.verso().az, mosso: false }; }; b.onpointermove = e => { if (!g) return; const d = ang(e) - g.a; if (Math.abs(d) > 3) g.mosso = true; if (g.mosso) V.guarda({ az: g.az + d }); }; b.onpointerup = b.onpointercancel = () => { if (g && !g.mosso) V.guarda({ az: 0 }, true); g = null; }; b.onclick = e => { if (!e.detail) V.guarda({ az: 0 }, true); };
  for (const [q, s] of [['#giras', -1], ['#girad', 1]]) { const k = $(q), scatto = () => V.guarda({ az: Math.round((V.verso().az + s * 30) / 15) * 15 }, true); let t0 = 0; k.onpointerdown = e => { k.setPointerCapture(e.pointerId); t0 = performance.now(); V.gira = s; V.giraDa = t0 + 260; }; k.onpointerup = k.onpointercancel = () => { if (!V.gira) return; V.gira = 0; if (performance.now() - t0 < 260) scatto(); }; k.onclick = e => { if (!e.detail) scatto(); }; }
}
async function via() {
  if (typeof DecompressionStream === 'undefined' || !document.createElement('canvas').getContext('webgl2')) { velo('Qui manca la grafica 3D del browser (WebGL2). Serve Chrome, Safari, Firefox o Edge aggiornato, con l\'accelerazione grafica accesa.'); return; }
  scelte($('#colore'), COLORI); $('#colore').value = leggi('colore', 'T'); if ($('#colore').selectedIndex < 0) $('#colore').value = 'T'; scelte($('#coloresez'), COLORI.filter(c => c[0] && c[0] !== 'tw' && !SUOLO.includes(c[0]))); $('#coloresez').value = 'th'; tastiCima();
  for (const [z, p] of QUOTE) { const i = el('input', { type: 'radio', name: 'quota', value: z ?? '', checked: z == null }); i.onchange = () => scegliQuota(z); $('#quote').append(el('label', {}, i, el('span', { textContent: z == null ? 'suolo' : metri(z) }), p ? el('small', { textContent: p + ' hPa' }) : null)); $('#quota').append(new Option(z == null ? 'Suolo' : metri(z) + (p ? ` (${p} hPa)` : ''), z ?? '')); } $('#quota').value = '';
  W = new Worker(new URL('./lavoro.js', import.meta.url), { type: 'module' }); const attesa = []; W.onmessage = ({ data: m }) => { if (V || m.tipo === 'stato' || m.tipo === 'inciampo') RICEVI[m.tipo]?.(m); else attesa.push(m); }; W.onerror = e => { console.error(e); velo('Qualcosa non ha funzionato nel calcolo. Ricarica la pagina.'); }; W.postMessage({ fai: 'avvia', leggero: leggero(), memoria: leggi('memoria', []), sposta: window.ARIA_SPOSTA || 0, livelli: QUOTE.map(q => q[0]).filter(q => q != null) }); timer = setTimeout(aggiorna, 5 * 60e3);
  const [t, m, a, fr] = await Promise.all(['terreno.bin', 'luoghi.json', 'acqua.bin', 'fredde.bin'].map(async f => { const r = await scarica('fissi/' + f); return f.endsWith('json') ? r.json() : espandi(await r.arrayBuffer()); })), aperta = window.vista = new Vista($('#scena'), new Rilievo(t, m.terreno).conFredde(fr), a, m);
  V = aperta; puntoDiVista(); sez = new Sezione($('#sezferma'), $('#sezmossa'), $('#sezscritte'), $('#lettura')); sez.tocco = q => tocca({ lat: q.lat, lon: q.lon, quota: q.quota }); tempo(); $('#ore').oninput = () => vaiA(+$('#ore').value); $('#adesso').onclick = () => vaiA(0); V.su('punto', q => tocca(q)).su('stazione', s => tocca({ lat: s.lat, lon: s.lon, quota: null })).su('sezione', l => traccia(l)).su('fermo', c => { if (c.dist < 130) chiediDettaglio(c); });
  $('#colore').onchange = () => { if (SUOLO.includes($('#colore').value) && quota != null) scegliQuota(null); else colora(); scrivi('colore', $('#colore').value); if ($('#colore').value && $('#colore').value !== 'tw' && !SUOLO.includes($('#colore').value) && S && !S.nuova) { $('#coloresez').value = $('#colore').value; coloraSez(); } }; $('#coloresez').onchange = () => { if (S && !S.nuova) coloraSez(); }; $('#quota').onchange = e => scegliQuota(e.target.value === '' ? null : +e.target.value);
  luoghi = new Luoghi(m.luoghi); { const l = leggi('livelli', null); if (l) for (const k of ['stazioni', 'vento', 'curve', 'nomi']) if (typeof l[k] === 'boolean') V.accendi(k, l[k]); }
  if (leggi('piana', false) === true) vista(true);
  $('#aprilivelli').onclick = $('#nomecolore').onclick = () => apriLivelli($('#livelli').hidden); for (const b of document.querySelectorAll('#mappe button')) b.onclick = () => mappa(b.dataset.mappa);
  $('#traccia').onclick = () => strumento($('#traccia').getAttribute('aria-pressed') !== 'true'); $('#chiudisez').onclick = chiudiSez; $('#apridati').onclick = () => apriDati($('#dati').hidden);
  $('#file').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const d = JSON.parse(new TextDecoder().decode(await espandi(await f.arrayBuffer()))); if (d.tipo !== 'aria3d' || !d.sfondi.quote) throw 0; for (const k in d.sfondi) d.sfondi[k] = Uint8Array.from(atob(d.sfondi[k]), c => c.charCodeAt(0)).buffer; fermo = true; W.postMessage({ fai: 'apri', dati: d }); } catch (x) { $('#stato').className = 'errore'; $('#stato').textContent = 'File non leggibile'; } };
  addEventListener('keydown', e => { if (e.key !== 'Escape') return; if ($('#traccia').getAttribute('aria-pressed') === 'true') strumento(false); else if (!$('#livelli').hidden) apriLivelli(false); else if (!$('#dati').hidden) apriDati(false); else if (Z) chiudiZona(); else if (P) chiudiPunto(); else if (S) chiudiSez(); }); document.addEventListener('visibilitychange', () => { if (!document.hidden && !fermo && dati && Date.now() - dati.t0 > 5 * 60e3) aggiorna(); }); let rid; addEventListener('resize', () => { clearTimeout(rid); rid = setTimeout(() => { if (P && !$('#scheda').hidden) disegnaPunto(); }, 150); });
  const nn = s => s.split(',').map(Number); const pezzi = location.hash.slice(1).split('&'); if (pezzi.includes('zone')) mappa('zone'); for (const h of pezzi) { if (h.startsWith('s=')) { const l = h.slice(2).split(';').map(nn).filter(q => q.length === 2 && q.every(Number.isFinite)); if (l.length > 1) partenza.push(() => { traccia(l); V.inquadra('', false, (l[0][0] + l[l.length - 1][0]) / 2, (l[0][1] + l[l.length - 1][1]) / 2, 75); }); } else if (h.startsWith('p=')) { const q = nn(h.slice(2)); if (q.length >= 2 && q.every(Number.isFinite)) if (V.quale === 'zone') zona({ lat: q[0], lon: q[1] }, true); else partenza.push(() => tocca({ lat: q[0], lon: q[1], quota: q[2] ?? null }, true)); } }
  attesa.splice(0).forEach(m => RICEVI[m.tipo]?.(m));
}
via().catch(e => { console.error(e); velo('Non riesco a caricare la mappa. Ricarica la pagina.'); });
