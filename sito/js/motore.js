// Mette insieme i pezzi. Lo usano sia la pagina (in un processo a parte) sia i controlli su GitHub.
import { Rilievo, Griglia, espandi } from './rilievo.js';
import { leggiFile, quote, componi, colonna, aQuota } from './sfondo.js';
import { pulisci, ricorda } from './stazioni.js';
import { Percorsi } from './analisi.js';
import { Flusso } from './flusso.js';
import { prepara, correzioni, campi, ventoA10 } from './ricostruisci.js';
import { Tempo, segui, sondaggio, taglio, sonda } from './dinamica.js';
import { Luoghi, raccontaPunto, raccontaSezione, raccontaZona, cambi, dist } from './racconto.js';
import { sole, umidita, vapore } from './fisica.js';
export const REGIONE = { lon0: 10.36, lat0: 44.78, nx: 107, ny: 130, dlon: .026, dlat: .018 }, ZONA = { lat: [44.79, 47.09], lon: [10.37, 13.1] }, FINESTRA = { nx: 128, ny: 128, dlon: .0065, dlat: .0045 };
const rms = a => a.length ? Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length) : null;
export class Motore {
  static async crea(terreno, meta) { const m = new Motore(); m.R = new Rilievo(await espandi(terreno), meta.terreno); m.luoghi = new Luoghi(meta.luoghi); m.G = new Griglia(REGIONE, m.R, 10); m.perc = new Percorsi(m.G); m.fl = new Flusso(m.G); m.file = new Map(); m.ore = new Map(); return m; }
  async quote(buf) { this.Q = quote(await leggiFile(buf)); }
  /** Sfondo del modello al tempo t, dalle due ore che lo contengono. prendi(chiave) dà i byte del file AAAAMMGGhh. */
  async sfondo(t, prendi, disponibili) {
    const ore = disponibili.map(k => ({ k, t: Date.UTC(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8), +k.slice(8, 10)) })).sort((a, b) => a.t - b.t); let a = null, b = null; for (const o of ore) { if (o.t <= t) a = o; else if (!b) b = o; }
    if (!a) { a = b; b = null; } if (!a || Math.abs(t - a.t) > 4 * 36e5) return null; const leggi = async o => { if (!this.file.has(o.k)) { if (this.file.size > 9) this.file.delete(this.file.keys().next().value); this.file.set(o.k, await leggiFile(await prendi(o.k))); } return this.file.get(o.k); };
    const A = await leggi(a), B = b && t > a.t && b.t - a.t < 3.1 * 36e5 ? await leggi(b) : null, S = componi(this.Q, A, B, B ? (t - a.t) / (b.t - a.t) : 0); S.eta = (t - Date.parse(S.corsa)) / 36e5; return S;
  }
  /** Tutto quello che si sa al tempo t: stazioni pulite, sistema delle correzioni, campi sulla regione. */
  istante(S, grezze, t, adesso = t) {
    let c; const st = pulisci(grezze, adesso, this.R, s => { c = colonna(S, s.lat, s.lon, c); return aQuota(c, s.z, 'p'); }).filter(s => this.G.dentro(s.lat, s.lon, 1)); let sis = prepara(st, S, this.perc);
    // le stazioni che non tornano con tutte le altre si tolgono e si rifà il conto
    let via = 0; for (const [Y, che, min] of [[sis.T, 'T', 5], [sis.q, 'q', 1.9]]) { const e = Y.r[0].loo, d = Y.r[0].dg, m = rms([...e]) || 1; Y.st.forEach((s, i) => { if (Math.abs(e[i]) > Math.max(min, 4 * m)) { s.scarto = che === 'T' ? `temperatura diversa di ${Math.abs(e[i]).toFixed(1).replace('.', ',')} °C da quella attesa` : 'umidità molto diversa da quella attesa'; via++; } }); }
    if (via) sis = prepara(st, S, this.perc); const C = correzioni(S, this.G, this.perc, sis), reg = campi(S, this.G, C, this.fl); return { t, S, st, sis, C, reg };
  }
  /** Prossime ore: il modello per quell'ora, corretto con gli errori visti adesso, che contano sempre meno col passare del tempo. */
  futuro(E, S, h) { const fT = Math.exp(-h / 5), fV = Math.exp(-h / 2.5), per = (a, f) => a.map(x => x * f), sc = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v * f])), c = E.C, C = { ...c, dT: per(c.dT, fT), dq: per(c.dq, fT), du: per(c.du, fV), dv: per(c.dv, fV), conta: per(c.conta, fT), tend: { T: sc(c.tend.T, fT), q: sc(c.tend.q, fT), u: sc(c.tend.u, fV), v: sc(c.tend.v, fV) } }; return { t: E.t + h * 36e5, S, st: [], sis: E.sis, C, reg: campi(S, this.G, C, this.fl), futuro: h }; }
  errori(E) { const { T, q, V } = E.sis, uff = V.st.map((s, i) => i).filter(i => V.st[i].uff), I = uff.length > 60 ? uff : V.st.map((s, i) => i), f = Y => ({ n: Y.n, modello: rms(Y.st.map((s, i) => Y === T ? s.T - s.Tm : s.q - s.qm)), noi: rms([...Y.r[0].loo]) }); return { T: f(T), q: f(q), V: { n: I.length, modello: 3.6 * rms(I.map(i => Math.hypot(V.st[i].u - V.st[i].um, V.st[i].v - V.st[i].vm))), noi: 3.6 * rms(I.map(i => Math.hypot(V.r[0].loo[i], V.r[1].loo[i]))), calma: 3.6 * rms(I.map(i => Math.hypot(V.st[i].u, V.st[i].v))) } }; }
  /** Calcolo fine (500 m) in una finestra di 64 km attorno a un punto. */
  dettaglio(E, lat, lon) { const f = FINESTRA, G = new Griglia({ ...f, lon0: Math.max(REGIONE.lon0, Math.min(REGIONE.lon0 + (REGIONE.nx - 1) * REGIONE.dlon - 127 * f.dlon, lon - 63.5 * f.dlon)), lat0: Math.max(REGIONE.lat0, Math.min(REGIONE.lat0 + (REGIONE.ny - 1) * REGIONE.dlat - 127 * f.dlat, lat - 63.5 * f.dlat)) }, this.R, 4); this.fd = new Flusso(G); E.det = campi(E.S, G, E.C, this.fd); return E.det; }
  zona(E, storia) { return raccontaZona(E.reg, this.R, this.luoghi, E.sis, cambi(E.st, storia || [], E.t), E.t); }
  sondaggio(E, lat, lon) { const A = E.det && E.det.G.dentro(lat, lon, 1) ? E.det : E.reg; return sondaggio(A, this.R, lat, lon, colonna(E.S, lat, lon), aQuota); }
  punto(E, serie, lat, lon, alt) {
    const h = this.R.h(lat, lon), z = h + alt, T = new Tempo([...serie.filter(s => s.t < E.t - 6e4), { t: E.t, reg: E.reg, det: E.det }]), ore = -Math.max(1, Math.min(4, (E.t - T.s[0].t) / 36e5)), L = this.sondaggio(E, lat, lon), indietro = segui(T, this.R, ZONA, lat, lon, z, E.t, ore), avanti = segui(T, this.R, ZONA, lat, lon, z, E.t, 1), f = []; for (const [a, b, c] of [[.007, 0, 40], [-.007, 0, -30], [0, .01, 40], [0, -.01, -30], [.005, .007, 80], [-.005, -.007, 0]]) f.push(segui(T, this.R, ZONA, lat + a, lon + b, this.R.h(lat + a, lon + b) + Math.max(15, alt + c), E.t, ore, 120));
    const fine = indietro[indietro.length - 1], sp = f.map(p => { const e = p[p.length - 1]; return dist(e[1], e[2], fine[1], fine[2]); }).sort((a, b) => a - b), sparsi = sp[Math.floor(sp.length / 2)]; let vic = null; for (const s of E.st) { if (s.scarto) continue; const d = dist(lat, lon, s.lat, s.lon); if (d < 6 && Math.abs(s.z - h) < 200 && (!vic || d < vic.d)) vic = { ...s, d }; }
    const giorno = sole(E.t, lat, lon) > 8; return { lat, lon, h, z, alt, nome: this.luoghi.nome(lat, lon), L, indietro, avanti, altri: f, frasi: raccontaPunto({ lat, lon, z, h, L, indietro, avanti, sparsi, stazione: vic, luoghi: this.luoghi, R: this.R, giorno, ore: T.s.length, quando: E.futuro ? 'futuro' : E.passata ? 'passato' : 'adesso' }) };
  }
  sezione(E, linea, opz) { const S = taglio(E, this.R, linea, opz); S.linea = linea; S.frasi = raccontaSezione(S, this.luoghi, i => this.sondaggio(E, S.lat[i], S.lon[i])); S.posti = this.posti(S); S.staz = this.stazioniVicine(E, S); return S; }
  posti(S) { const out = []; let ult = -99; const c = []; for (const p of this.luoghi.l) { if (p.t === 'a') continue; let m = 1e9, k = 0; for (let i = 0; i < S.nx; i += 2) { const d = dist(p.la, p.lo, S.lat[i], S.lon[i]); if (d < m) { m = d; k = i; } } const max = typeof p.t === 'number' ? 2.6 : 1.8; if (m < max) c.push({ n: p.n, i: k, t: typeof p.t === 'number' ? 'n' : p.t, z: p.z, peso: (typeof p.t === 'number' ? Math.log10(p.t) : 4.2) - m * .6 }); } c.sort((a, b) => b.peso - a.peso); for (const p of c) { if (out.some(q => Math.abs(q.i - p.i) < S.nx * .075) || out.length > 11) continue; out.push(p); } return out.sort((a, b) => a.i - b.i); }
  stazioniVicine(E, S) { const out = []; for (const s of E.st) { if (s.scarto) continue; let m = 1e9, k = 0; for (let i = 0; i < S.nx; i += 2) { const d = dist(s.lat, s.lon, S.lat[i], S.lon[i]); if (d < m) { m = d; k = i; } } if (m < 3.5 && Math.abs(s.z - S.h[k]) < 260) out.push({ nome: s.nome, i: k, z: s.z, T: s.T, q: s.q, d: m }); } return out.sort((a, b) => a.d - b.d).slice(0, 24); }
}
export { pulisci, ricorda, ventoA10, sonda, rms, prepara, correzioni, campi, umidita, vapore };
