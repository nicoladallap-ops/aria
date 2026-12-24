// Che cosa vedono da terra gli aeroporti: visibilità, nebbia, quanto cielo è coperto e a che altezza. Sono gli unici della zona che misurano la nebbia e la base delle nubi.
// Bollettini METAR, uno ogni mezz'ora (i militari ogni ora), dal servizio meteo per l'aviazione degli Stati Uniti (NOAA, dati pubblici): una sola richiesta a giro per tutti insieme.
const SERVIZIO = 'https://aviationweather.gov/api/data/metar?format=json&hours=2&ids=';
/** Nome, latitudine, longitudine, quota. */
const POSTI = {
  LIPX: ['Verona Villafranca', 45.3957, 10.8885, 73], LIPO: ['Brescia Montichiari', 45.4289, 10.3306, 109], LIPL: ['Ghedi', 45.4322, 10.2677, 102], LIPH: ['Treviso', 45.6484, 12.1944, 18], LIPS: ['Istrana', 45.6849, 12.0829, 42], LIPZ: ['Venezia Tessera', 45.5053, 12.3519, 2],
  LIPA: ['Aviano', 46.0319, 12.5965, 126], LIPI: ['Rivolto', 45.9787, 13.0493, 51], LIPQ: ['Ronchi dei Legionari', 45.8275, 13.4722, 12], LIPB: ['Bolzano', 46.4603, 11.3264, 241], LIPE: ['Bologna', 44.5308, 11.2969, 37], LOWI: ['Innsbruck', 47.2602, 11.344, 581], LIVD: ['Dobbiaco', 46.7283, 12.2178, 1226],
};
/** Da un bollettino a { vis: metri, nebbia, banchi, nubi: [[quanto, metri dal suolo]], sereno, verticale: metri che si vedono in su dentro la nebbia }. null se non dice niente. */
export function leggiMetar(testo) {
  const m = String(testo).split(/\s(?:RMK|TEMPO|BECMG|NOSIG)\b/)[0], o = {}, alt = h => Math.round(h * 100 * .3048), v = m.match(/(?:KT|MPS)(?:\s\d{3}V\d{3})?\s(?:(CAVOK)|(\d{4})(?:NDV)?)(?=\s|$)/); if (v) o.vis = v[1] || v[2] === '9999' ? 10000 : +v[2];
  const tempo = m.match(/(?<=\s)(?:\+|-|VC)?(?:MI|BC|PR|DR|BL|SH|TS|FZ)?(?:DZ|RA|SN|SG|PL|GR|GS|UP|BR|FG|HZ|FU|TS)+(?=\s|$)/g) || [];
  if (o.vis < 1000 && tempo.some(x => /^(FZ)?FG$/.test(x))) o.nebbia = true; else if (tempo.some(x => x.includes('FG') && !x.startsWith('VC'))) o.banchi = true;
  const n = [...m.matchAll(/\b(FEW|SCT|BKN|OVC)(\d{3})/g)].map(x => [x[1], alt(+x[2])]), w = m.match(/\bVV(\d{3})\b/); if (n.length) o.nubi = n; if (w) o.verticale = alt(+w[1]); if (!n.length && !w && /\b(CAVOK|NSC|NCD|SKC|CLR)\b/.test(m)) o.sereno = true; return Object.keys(o).length ? o : null;
}
/** Le ultime osservazioni di ogni aeroporto. vecchie: quelle del giro prima, che restano finché hanno meno di due ore. */
export async function aeroporti(vecchie, adesso) {
  const st = new Map((vecchie || []).map(a => [a.id, a])); try {
    const r = await fetch(SERVIZIO + Object.keys(POSTI), { signal: AbortSignal.timeout(30000), headers: { 'user-agent': 'aria-3d (github.com/nicoladallap-ops/aria, una richiesta a giro)' } }); if (!r.ok) throw new Error(r.status);
    const l = r.status === 204 ? [] : await r.json(); for (const x of l.sort((a, b) => a.obsTime - b.obsTime)) { const o = leggiMetar(x.rawOb || ''), p = POSTI[x.icaoId]; if (o && p && x.obsTime) st.set(x.icaoId, { id: x.icaoId, nome: p[0], lat: p[1], lon: p[2], z: p[3], t: x.obsTime * 1000, ...o }); }
  } catch (e) { console.log('aeroporti:', String(e.message || e)); }
  const out = [...st.values()].filter(a => adesso - a.t < 120 * 6e4); console.log('aeroporti:', out.length, '- con nebbia:', out.filter(a => a.nebbia).map(a => `${a.nome} ${a.vis} m`).join(', ') || 'nessuno'); return out;
}
