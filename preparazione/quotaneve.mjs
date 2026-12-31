// Quota neve delle prossime ore, dalla stessa colonna che la pagina mostra a quell'ora (fusione.js): sulla griglia delle precipitazioni, un'ora alla volta e senza il vento, che qui non serve.
import { quotaNeve, quoteIn } from '../sito/js/fusione.js';
import { Miscela } from '../sito/js/miscela.js';
const MANCA = 255, byte = x => Math.max(0, Math.min(254, Math.round(x)));
/** M, E: motore e aria di adesso. prendi(chiave): sfondo di un'ora. disp: ore che ci sono. futuro: byte di futuro.bin o null. tempi: istanti voluti; g: griglia (da nord a sud).
    Ritorna { lim, su, giu }: un Buffer per istante, 255 dove manca (le ore già passate le rifà la pagina). null se non viene neanche un'ora. */
export async function quoteDopo({ M, E }, prendi, disp, futuro, tempi, g) {
  let mm = null; if (futuro) try { mm = await Miscela.leggi(futuro); } catch (e) { console.log('miscela non letta:', String(e.message || e)); }
  const N = g.nx * g.ny, o = { lim: [], su: [], giu: [] }; let fatte = 0;
  for (const t of tempi) {
    const [l, s, d] = ['lim', 'su', 'giu'].map(k => { const b = Buffer.alloc(N, MANCA); o[k].push(b); return b; }), h = (t - E.t) / 36e5; if (h < -.5) continue; const S = h > .02 ? await M.sfondo(t, prendi, disp) : E.S; if (!S) continue;
    const A = h > .02 ? M.futuro(E, S, h, mm, true).reg : E.reg, r = quotaNeve(A, M.R); for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) { const [a, m, z] = quoteIn(r, A.G, g.lat_n - j * g.dlat, g.lon0 + i * g.dlon), k = j * g.nx + i; l[k] = byte(m / 20); s[k] = byte((a - m) / 10); d[k] = byte((m - z) / 10); } fatte++;
  }
  return fatte ? { ...o, fatte } : null;
}
