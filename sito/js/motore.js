// Mette insieme i pezzi. Lo usano sia la pagina (in un processo a parte) sia i controlli su GitHub.
import { Rilievo, Griglia, espandi } from './rilievo.js';
import { leggiFile, quote, componi, colonna, aQuota } from './sfondo.js';
import { pulisci, ricorda } from './stazioni.js';
import { fattore } from './qualita.js';
import { Percorsi, nelModello } from './analisi.js';
import { Flusso } from './flusso.js';
import { prepara, correzioni, campi, ventoA10, accese } from './ricostruisci.js';
import { Tempo, segui, sondaggio, taglio, sonda, fondo } from './dinamica.js';
import { Luoghi, fattiPunto, fattiSezione, cambi, dist } from './fatti.js';
import { umidita, vapore, theta, virtuale } from './fisica.js';
import { scaleSezione } from './trame.js';
export const REGIONE = { lon0: 10.36, lat0: 44.78, nx: 107, ny: 130, dlon: .026, dlat: .018 }, ZONA = { lat: [44.79, 47.09], lon: [10.37, 13.1] }, FINESTRA = { nx: 128, ny: 128, dlon: .0065, dlat: .0045 };
const rms = a => a.length ? Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length) : null;
export class Motore {
  static async crea(terreno, meta, fredde = null) { const m = new Motore(); m.R = new Rilievo(await espandi(terreno), meta.terreno); if (fredde) m.R.conFredde(await espandi(fredde)); m.luoghi = new Luoghi(meta.luoghi); m.G = new Griglia(REGIONE, m.R, 10); m.perc = new Percorsi(m.G); m.fl = new Flusso(m.G); m.file = new Map(); m.esclusi = {}; m.rapporti = {}; return m; }
  async quote(buf) { this.Q = quote(await leggiFile(buf)); }
  /** Sfondo del modello al tempo t, dalle due ore che lo contengono. prendi(chiave) dà i byte del file AAAAMMGGhh. */
  async sfondo(t, prendi, disponibili) {
    const ore = disponibili.map(k => ({ k, t: Date.UTC(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8), +k.slice(8, 10)) })).sort((a, b) => a.t - b.t); let a = null, b = null; for (const o of ore) { if (o.t <= t) a = o; else if (!b) b = o; }
    if (!a) { a = b; b = null; } if (!a || Math.abs(t - a.t) > 4 * 36e5) return null; const leggi = async o => { if (!this.file.has(o.k)) { if (this.file.size > 9) this.file.delete(this.file.keys().next().value); this.file.set(o.k, await leggiFile(await prendi(o.k))); } return this.file.get(o.k); };
    const A = await leggi(a), B = b && t > a.t && b.t - a.t < 3.1 * 36e5 ? await leggi(b) : null, S = componi(this.Q, A, B, B ? (t - a.t) / (b.t - a.t) : 0); S.eta = (t - Date.parse(S.corsa)) / 36e5; return S;
  }
  /** Cima o cresta: almeno 250 m più in alto del terreno medio nei dintorni. */
  esposta(s) { const k = s.lat + ',' + s.lon, M = this.esp ??= new Map(); if (!M.has(k)) { let m = 0; for (let i = 0; i < 24; i++) { const r = i % 2 ? 2 : 4, a = i * Math.PI / 12; m += this.R.h(s.lat + r * Math.sin(a) / 111.2, s.lon + r * Math.cos(a) / 77.4) / 24; } M.set(k, m); } return s.z - M.get(k) > 250; }
  /** Tutte le letture con il loro valore atteso, comprese quelle che di solito si escludono: serve al controllo qualità per accorgersi se tornano buone. */
  osservate(E, grezze) { let c; const p = s => { c = colonna(E.S, s.lat, s.lon, c); return aQuota(c, s.z, 'p'); }, m = Y => new Map(Y.st.map((s, i) => [s.id, Y.r[0].loo[i]])), T = m(E.sis.T), q = m(E.sis.q), st = pulisci(grezze, E.t, this.R, p).filter(s => this.G.dentro(s.lat, s.lon, 1)); for (const s of st) { s.esposta = this.esposta(s); nelModello(E.S, s); const a = sonda(E.reg, s.lat, s.lon, s.z + 15); s.eT = s.T == null ? null : T.get(s.id) ?? s.T - a.T; s.eq_ = s.q == null ? null : q.get(s.id) ?? s.q - a.q; } return st; }
  /** Tutto quello che si sa al tempo t: stazioni pulite, sistema delle correzioni, campi sulla regione. */
  istante(S, grezze, t, adesso = t) {
    let c; const st = pulisci(grezze, adesso, this.R, s => { c = colonna(S, s.lat, s.lon, c); return aQuota(c, s.z, 'p'); }, this.esclusi).filter(s => this.G.dentro(s.lat, s.lon, 1));
    // anemometro di una cima fermo a zero sotto zero e nell'aria umida, mentre il modello ha vento: con ogni probabilità è ghiacciato
    if (this.ghiaccio !== false) for (const s of st) if (s.vento && s.W < .5 && !(s.G >= 1) && s.T < 0 && s.UR >= 85 && this.esposta(s)) { nelModello(S, s); if (Math.hypot(s.um, s.vm) >= 1.1) { s.vento = false; s.u = s.v = undefined; s.fermo = `0 invece di ${(3.6 * Math.hypot(s.um, s.vm)).toFixed(0)} km/h, a ${s.T.toFixed(0).replace('-', '−')} °C`; } }
    for (const s of st) { s.fat = fattore(s, this.rapporti); s.zf = this.R.fredda(s.lat, s.lon); } let sis = prepara(st, S, this.perc);
    // le stazioni che non tornano con tutte le altre si tolgono e si rifà il conto; le conche fredde invece restano, valgono solo per il loro posto
    let via = 0; for (const [Y, che, min] of [[sis.T, 'T', 5], [sis.q, 'q', 1.9]]) { const e = Y.r[0].loo, d = Y.r[0].dg, m = rms([...e]) || 1; Y.st.forEach((s, i) => { if (Math.abs(e[i]) > Math.max(min, 4 * m)) { via++; if (e[i] < 0 && this.raccoglie(s)) { s.locale = true; return; } const m_ = `${e[i] > 0 ? '+' : '−'}${Math.abs(e[i]).toFixed(1).replace('.', ',')} ${che === 'T' ? '°C' : 'g/kg'} rispetto alle vicine`; if (che === 'T') s.scarto = m_; else { s.q = s.UR = null; s.senzaUR = m_; } } }); }
    if (via) sis = prepara(st, S, this.perc); const C = correzioni(S, this.G, this.perc, sis), reg = campi(S, this.G, C, this.fl); return { t, S, st, sis, C, reg, grezze, F: this.accensione(sis.T) };
  }
  /** Il posto raccoglie aria fredda? Lo dicono il nome, la mappa teorica o il terreno attorno, più alto entro mezzo chilometro. */
  raccoglie(s) { if (s.conca || s.zf < -2.5) return true; let m = 0; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; m += this.R.h(s.lat + .5 * Math.sin(a) / 111.2, s.lon + .5 * Math.cos(a) / 77.4) / 12; } return m - this.R.h(s.lat, s.lon) > 12; }
  /** Quanto sono accese adesso le zone fredde, su una griglia larga: 0 = spente, 1 = notte serena e calma tipica. */
  accensione(Y) { const F = { lon0: 10.36, lat0: 44.78, dlon: .3, dlat: .195, nx: 10, ny: 13, a: new Float32Array(130) }; if (this.R.f) for (let j = 0; j < F.ny; j++) for (let i = 0; i < F.nx; i++) F.a[j * F.nx + i] = Math.max(0, Math.min(1.6, accese(Y, { lat: F.lat0 + j * F.dlat, lon: F.lon0 + i * F.dlon }))); return F; }
  /** Prossime ore: il modello per quell'ora, corretto con gli errori visti adesso, che contano sempre meno col passare del tempo. */
  futuro(E, S, h) { const fT = Math.exp(-h / 5), fV = Math.exp(-h / 2.5), per = (a, f) => a.map(x => x * f), sc = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v * f])), c = E.C, C = { ...c, dT: per(c.dT, fT), dq: per(c.dq, fT), du: per(c.du, fV), dv: per(c.dv, fV), conta: per(c.conta, fT), tend: { T: sc(c.tend.T, fT), q: sc(c.tend.q, fT), u: sc(c.tend.u, fV), v: sc(c.tend.v, fV) } }; return { t: E.t + h * 36e5, S, st: [], sis: E.sis, C, reg: campi(S, this.G, C, this.fl), futuro: h, F: { ...E.F, a: E.F.a.map(x => x * Math.exp(-h / 8)) } }; }
  /** Errore di chi usa solo le stazioni: media pesata delle vicine, più vicine e a quote simili contano di più. */
  soloStazioni(E) {
    const st = E.st.filter(s => !s.scarto), km = (a, b) => dist(a.lat, a.lon, b.lat, b.lon), vicine = (l, s, f) => { let w = 0, r = 0, v = 0; for (const x of l) if (x !== s) { const d = km(s, x); if (d > 60) continue; const k = 1 / (d * d + 4) * Math.exp(-Math.abs(x.z - s.z) / 300), y = f(x, s); w += k; r += k * y[0]; v += k * (y[1] || 0); } return w ? [r / w, v / w] : null; };
    const lT = st.filter(s => s.T != null), lq = st.filter(s => s.q != null), lV = st.filter(s => s.vento && !s.conca), uff = lV.some(s => s.uff), C = { T: [], q: [], V: [] }; for (const s of lT) { const r = vicine(lT, s, (x, a) => [x.T + .0065 * (x.z - a.z)]); if (r) C.T.push(s.T - r[0]); } for (const s of lq) { const r = vicine(lq, s, x => [x.q]); if (r) C.q.push(s.q - r[0]); } for (const s of lV) if (s.uff || !uff) { const r = vicine(lV, s, x => [x.u, x.v]); if (r) C.V.push(Math.hypot(s.u - r[0], s.v - r[1])); }   // il vento si giudica sulle ufficiali, con l'anemometro a 10 m
    return { T: rms(C.T), q: rms(C.q), V: C.V.length ? 3.6 * rms(C.V) : null };
  }
  errori(E) { const { T, q, V } = E.sis, so = this.soloStazioni(E), uff = V.st.map((s, i) => i).filter(i => V.st[i].uff), I = uff.length > 60 ? uff : V.st.map((s, i) => i), f = Y => ({ n: Y.n, modello: rms(Y.st.map((s, i) => Y === T ? s.T - s.Tm : s.q - s.qm)), noi: rms([...Y.r[0].loo]) }); return { T: { ...f(T), stazioni: so.T }, q: { ...f(q), stazioni: so.q }, V: { n: I.length, stazioni: so.V, modello: 3.6 * rms(I.map(i => Math.hypot(V.st[i].u - V.st[i].um, V.st[i].v - V.st[i].vm))), noi: 3.6 * rms(I.map(i => Math.hypot(V.r[0].loo[i], V.r[1].loo[i]) / (V.st[i].fat || 1))), calma: 3.6 * rms(I.map(i => Math.hypot(V.st[i].u, V.st[i].v))) } }; }
  /** Calcolo fine (500 m) in una finestra di 64 km attorno a un punto. */
  dettaglio(E, lat, lon) { const f = FINESTRA, G = new Griglia({ ...f, lon0: Math.max(REGIONE.lon0, Math.min(REGIONE.lon0 + (REGIONE.nx - 1) * REGIONE.dlon - 127 * f.dlon, lon - 63.5 * f.dlon)), lat0: Math.max(REGIONE.lat0, Math.min(REGIONE.lat0 + (REGIONE.ny - 1) * REGIONE.dlat - 127 * f.dlat, lat - 63.5 * f.dlat)) }, this.R, 4); this.fd = new Flusso(G); E.det = campi(E.S, G, E.C, this.fd); return E.det; }
  cambi(E, storia) { return cambi(E.st, storia || [], E.t); }
  sondaggio(E, lat, lon) { const A = E.det && E.det.G.dentro(lat, lon, 1) ? E.det : E.reg; return sondaggio(A, this.R, lat, lon, colonna(E.S, lat, lon), aQuota, fondo(E.F, this.R, lat, lon)); }
  /** quota: metri sul mare, oppure null per l'aria appena sopra il suolo. */
  punto(E, serie, lat, lon, quota = null) {
    const h = this.R.h(lat, lon), z = quota == null ? h + 60 : Math.max(h + 30, quota), alt = z - h, T = new Tempo([...serie.filter(s => s.t < E.t - 6e4), { t: E.t, reg: E.reg, det: E.det }]), ore = -Math.max(1, Math.min(4, (E.t - T.s[0].t) / 36e5)), L = this.sondaggio(E, lat, lon), indietro = segui(T, this.R, ZONA, lat, lon, z, E.t, ore), avanti = segui(T, this.R, ZONA, lat, lon, z, E.t, 1), f = []; for (const [a, b, c] of [[.007, 0, 40], [-.007, 0, -30], [0, .01, 40], [0, -.01, -30], [.005, .007, 80], [-.005, -.007, 0]]) f.push(segui(T, this.R, ZONA, lat + a, lon + b, this.R.h(lat + a, lon + b) + Math.max(15, alt + c), E.t, ore, 120));
    const fine = indietro[indietro.length - 1], sp = f.map(p => { const e = p[p.length - 1]; return dist(e[1], e[2], fine[1], fine[2]); }).sort((a, b) => a - b), sparsi = sp[Math.floor(sp.length / 2)]; let vic = null; for (const s of E.st) { if (s.scarto) continue; const d = dist(lat, lon, s.lat, s.lon); if (d < 6 && Math.abs(s.z - h) < 200 && (!vic || d < vic.d)) vic = { ...s, d }; }
    return { lat, lon, h, z, alt, quota, nome: this.luoghi.nome(lat, lon), tappe: indietro.map((p, i) => i && i % 12 === 0 ? [i, this.luoghi.nome(p[1], p[2])] : null).filter(Boolean), L, indietro, avanti, altri: f, stazione: vic, fredda: this.R.f ? [this.R.fredda(lat, lon), fondo(E.F, this.R, lat, lon)] : null, fatti: fattiPunto({ lat, lon, z, zv: quota == null ? h + 10 : z, L, indietro, sparsi, luoghi: this.luoghi, R: this.R }) };
  }
  sezione(E, linea, opz) { const S = taglio(E, this.R, linea, opz); S.linea = linea; S.capi = [linea[0], linea[linea.length - 1]].map(q => this.luoghi.nome(q[0], q[1])); S.fatti = fattiSezione(S, this.luoghi, i => this.sondaggio(E, S.lat[i], S.lon[i])); S.scala = scaleSezione(S); S.posti = this.posti(S); S.staz = this.stazioniVicine(E, S); return S; }
  posti(S) { const out = []; let ult = -99; const c = []; for (const p of this.luoghi.l) { if (p.t === 'a') continue; let m = 1e9, k = 0; for (let i = 0; i < S.nx; i += 2) { const d = dist(p.la, p.lo, S.lat[i], S.lon[i]); if (d < m) { m = d; k = i; } } const max = typeof p.t === 'number' ? 2.6 : 1.8; if (m < max) c.push({ n: p.n, i: k, t: typeof p.t === 'number' ? 'n' : p.t, z: p.z, peso: (typeof p.t === 'number' ? Math.log10(p.t) : 4.2) - m * .6 }); } c.sort((a, b) => b.peso - a.peso); for (const p of c) { if (out.some(q => Math.abs(q.i - p.i) < S.nx * .075) || out.length > 11) continue; out.push(p); } return out.sort((a, b) => a.i - b.i); }
  stazioniVicine(E, S) { const out = []; for (const s of E.st) { if (s.scarto) continue; let m = 1e9, k = 0; for (let i = 0; i < S.nx; i += 2) { const d = dist(s.lat, s.lon, S.lat[i], S.lon[i]); if (d < m) { m = d; k = i; } } if (m < 3.5 && Math.abs(s.z - S.h[k]) < 260) out.push({ nome: s.nome, i: k, z: s.z, T: s.T, q: s.q, UR: s.UR, W: s.W, th: s.T != null && s.p ? virtuale(theta(s.T, s.p), s.q ?? 0) - 273.15 : null, d: m }); } return out.sort((a, b) => a.d - b.d).slice(0, 24); }
}
export { pulisci, ricorda, ventoA10, sonda, rms, prepara, correzioni, campi, umidita, vapore };
