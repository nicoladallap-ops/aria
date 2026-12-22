// Lettura delle stazioni in diretta (formato Meteo4) e prima pulizia.
import { vapore, mediana } from './fisica.js';
import { togli } from './qualita.js';
const DIR = { N: 0, NNE: 22.5, NE: 45, ENE: 67.5, E: 90, ESE: 112.5, SE: 135, SSE: 157.5, S: 180, SSW: 202.5, SW: 225, WSW: 247.5, W: 270, WNW: 292.5, NW: 315, NNW: 337.5 };
const num = v => { if (v == null || v === '') return null; const x = parseFloat(String(v).replace(',', '.')); return Number.isFinite(x) ? x : null; };
export const gradi = d => { if (d == null) return null; const s = String(d).trim().toUpperCase().replace(/O/g, 'W'); return s in DIR ? DIR[s] : null; };
const SEGNI = { agrave: 'à', egrave: 'è', eacute: 'é', igrave: 'ì', ograve: 'ò', ugrave: 'ù', amp: '&', quot: '"', '#39': "'" };
export const nomePulito = n => String(n || '').replace(/&([a-z#0-9]+)[;,]?/gi, (x, k) => SEGNI[k] || '').replace(/\s*ARPAV$/i, '').replace(/''/g, '"').replace(/\s+/g, ' ').trim();
const UFF = /arpav|meteotrentino|alto adige/i, CONCHE = /campoluzzo|dolina|marcesina|val formica/i;       // conche del freddo: vere ma solo locali
/** Dal JSON di Meteo4 alle letture grezze (compatte, si possono salvare così). */
export function daMeteo4(j, zona) {
  const out = [];
  for (const s of j.rete || []) {
    const lat = num(s.Lat), lon = num(s.Long), z = num(s.Altezza); if (lat == null || lon == null || z == null || lat < zona.lat[0] || lat > zona.lat[1] || lon < zona.lon[0] || lon > zona.lon[1]) continue;
    const m = /^(\d+)\/(\d+)\/(\d+)$/.exec(s.Giorno || ''), o = /^(\d+)[.:](\d+)$/.exec(s.Ora || '');
    out.push({ id: String(s.ID), nome: nomePulito(s.Paese), uff: UFF.test(s.Strumentazione || '') || / ARPAV$/i.test(s.Paese || ''), lat, lon, z, T: num(s.T), UR: num(s.UR), PR: num(s.PR), W: num(s.WIND), G: num(s.RAFF), gr: gradi(s.WIND_DIR), P: num(s.RAINR), t: m && o ? oraRoma(2000 + (+m[3] % 100), +m[2], +m[1], +o[1], +o[2]) : null });
  }
  return out;
}
/** Ora locale italiana → millisecondi, senza dipendere dal fuso di chi guarda. */
export function oraRoma(a, me, g, h, mi) {
  const utc = Date.UTC(a, me - 1, g, h, mi), ult = m => { const d = new Date(Date.UTC(a, m + 1, 0)); return Date.UTC(a, m, d.getUTCDate() - d.getUTCDay(), 1); };
  const t = utc - 3600e3; return t >= ult(2) && t < ult(9) ? utc - 7200e3 : t;
}
/** Toglie i sensori rotti e le letture vecchie; calcola vapore e componenti del vento (m/s, verso est e verso nord). */
export function pulisci(grezze, adesso, R, pres, esclusi = {}) {
  const st = [];
  for (const g of grezze) {
    const s = togli({ ...g }, esclusi[g.id]); s.eta = adesso != null && s.t != null ? (adesso - s.t) / 6e4 : 0; if (s.eta > 85 || s.eta < -25) continue;
    if (s.T != null && (s.T < -40 || s.T > 46)) s.T = null; if (s.T === 0 && !s.UR) s.T = null;
    if (s.UR != null && (s.UR < 4 || s.UR > 101)) s.UR = null; if (s.UR > 100) s.UR = 100;
    if (s.W != null && (s.W < 0 || s.W > 230)) s.W = null; if (s.G != null && (s.G < 0 || s.G > 260 || (s.W != null && s.G < s.W * .8))) s.G = null;
    s.hd = R ? R.h(s.lat, s.lon) : s.z; if (Math.abs(s.hd - s.z) > 260) { s.scarto = `quota ${Math.round(s.z)} m, rilievo ${Math.round(s.hd)} m`; }
    s.conca = CONCHE.test(s.nome);
    s.vento = s.W != null && (s.W < .5 || s.gr != null);
    if (s.vento) { const r = (s.gr || 0) * Math.PI / 180, w = s.W < .5 ? 0 : s.W / 3.6; s.u = -Math.sin(r) * w; s.v = -Math.cos(r) * w; }
    s.p = pres ? pres(s) : null; if (s.T != null && s.UR != null && s.p) { s.q = vapore(s.T, s.UR, s.p); s.eq = Math.max(.1, s.q * Math.hypot(4 / s.UR, .035)); }
    if (s.T != null || s.vento) st.push(s);
  }
  return st;
}
/** Lettura compatta da ricordare: { t, st: { id: [T, UR, PR, W, G, gradi, minuto della misura] } } */
export const ricorda = (st, t) => ({ t, st: Object.fromEntries(st.filter(s => s.T != null).map(s => [s.id, [s.T, s.UR, s.PR, s.W, s.G, s.gr, s.t ? Math.round(s.t / 6e4) : null]])) });
export { mediana };
