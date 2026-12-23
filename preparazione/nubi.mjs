// Nubi dal satellite, a ogni giro: raddrizza le immagini nuove, misura a che quota viaggiano le nubi alte, tiene a mente che cosa si è visto sotto e quanto il modello ci prende.
import fs from 'fs';
import zlib from 'zlib';
import { leggiImmagine, conQuota, elabora, quotaDalMoto, campoQuota, quotaDiPartenza, verifica, impacca } from '../sito/js/satellite.js';
const MIN = 6e4, ab = f => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, elenco = d => fs.existsSync(d) ? fs.readdirSync(d).filter(f => /^\d{12}\.bin$/.test(f)).map(f => f.slice(0, 12)).sort() : [], tempo = k => Date.UTC(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8), +k.slice(8, 10), +k.slice(10, 12)), mediana = a => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : null;
/** M: motore con le quote già lette; prendi, sfondi: come per Motore.sfondo. Ritorna quello che va nell'indice, o null se non ci sono immagini recenti. */
export async function nubi({ M, prendi, sfondi, cache, dati, adesso }) {
  const da = cache + 'satellite/', a = dati + 'nubi/'; for (const d of [da, a]) fs.mkdirSync(d, { recursive: true }); let st = { riquadri: [], prove: [] }; try { st = JSON.parse(fs.readFileSync(da + 'stato.json')); } catch (e) { /* prima volta */ }
  const grezze = elenco(da), pronte = elenco(a), viste = new Map(), immagine = async k => { if (!viste.has(k)) viste.set(k, await leggiImmagine(ab(da + k + '.bin'))); return viste.get(k); }; let prima = pronte.length ? await leggiImmagine(ab(`${a}${pronte[pronte.length - 1]}.bin`)) : null, nuove = 0; if (prima && adesso - prima.t > 5 * 60 * MIN) prima = null;
  for (const k of grezze) {
    const t = tempo(k); if ((prima && t <= prima.t) || adesso - t > 5 * 60 * MIN) continue; const S = await M.sfondo(t, prendi, sfondi); if (!S?.nubi) continue; const F = []; for (const x of grezze.filter(x => t - tempo(x) >= 0 && t - tempo(x) <= 51 * MIN).reverse()) { const i = await immagine(x); if (!i.cth) conQuota(i, S); F.push(i); } const q = F[0];
    const R = quotaDalMoto(F, S); st.riquadri = st.riquadri.filter(x => t - x.t < 45 * MIN && t > x.t).concat(R); prima = elabora(q, prima, campoQuota(st.riquadri, quotaDiPartenza(q, S))); const v = verifica(S, prima);
    st.prove = st.prove.filter(x => t - x.t < 24.5 * 60 * MIN && x.t < t).concat({ t, ...v, z: mediana(R.map(x => x.z)), temp: mediana(R.map(x => x.temp)), n: R.length }); fs.writeFileSync(`${a}${k}.bin`, zlib.gzipSync(impacca(prima), { level: 9 })); nuove++;
  }
  // si tengono un'immagine ogni 10 minuti nell'ultima ora e mezza, poi una ogni mezz'ora
  const fatte = elenco(a), ult = fatte.length ? tempo(fatte[fatte.length - 1]) : 0; for (const k of fatte) { const t = tempo(k); if (adesso - t > 260 * MIN || (ult - t > 90 * MIN && new Date(t).getUTCMinutes() % 30)) fs.unlinkSync(`${a}${k}.bin`); }
  fs.writeFileSync(da + 'stato.json', JSON.stringify(st)); const tempi = elenco(a); console.log('nubi:', nuove, 'immagini nuove elaborate,', tempi.length, 'pronte; ultima', tempi[tempi.length - 1], 'riquadri con il moto', st.riquadri.length, 'quota', mediana(st.riquadri.map(x => x.z)), 'invece di', mediana(st.riquadri.map(x => x.temp)));
  if (!tempi.length || adesso - tempo(tempi[tempi.length - 1]) > 200 * MIN) return null; const g = st.prove.filter(x => x.tutte), m = (che, c) => { const l = g.filter(x => x[che]); return l.length ? Math.round(l.reduce((s, x) => s + x[che][c], 0) / l.length) : null; }, P = x => ({ uguali: m(x, 'uguali'), troppe: m(x, 'troppe'), mancano: m(x, 'mancano') });
  return { tempi, riquadri: st.riquadri.map(x => [x.t, +x.lat.toFixed(2), +x.lon.toFixed(2), x.z, x.da, x.a, +x.u.toFixed(1), +x.v.toFixed(1), x.temp, +x.T.toFixed(0), x.netto]), prova: g.length ? { ore: Math.max(1, Math.round((g[g.length - 1].t - g[0].t) / (60 * MIN))), n: g.length, tutte: P('tutte'), basse: P('basse'), adesso: g[g.length - 1].tutte } : null };
}
