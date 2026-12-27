// Segni accanto alla temperatura di una stazione, e che cosa dicono. Solo conti: si prova anche fuori dalla pagina.
const num = (x, n = 1) => { const s = x.toFixed(n).replace('.', ',').replace('-', '−'); return /[1-9]/.test(s) ? s : s.replace('−', ''); };
/** Disegni del segno: punto esclamativo, freccia in su, freccia in giù (riquadro 12 x 12). */
export const DISEGNO = { calda: 'M6 2.3v4.2M6 9.5v.1', fredda: 'M6 2.3v4.2M6 9.5v.1', sale: 'M6 10V2.4M2.9 5.4 6 2.3l3.1 3.1', scende: 'M6 2v7.6M2.9 6.6 6 9.7l3.1-3.1' };
/** Mette insieme confronto con le altre e cambi improvvisi: { id: [segni] }, prima i cambi, che durano poco. Di cambi dello stesso verso ne resta uno, il più forte, ogni 12 km, e al massimo dodici per verso. */
export function raccogli(insolite, cambi) {
  const out = {}, dai = (id, m) => (out[id] ??= []).push(m), forti = [], quanti = {}; for (const c of cambi) { const su = c.dT > 0; if (forti.some(o => o.dT > 0 === su && Math.hypot((o.lat - c.lat) * 111, (o.lon - c.lon) * 77) < 12) || (quanti[su] = (quanti[su] || 0) + 1) > 12) continue; forti.push(c); dai(c.id, { tipo: su ? 'sale' : 'scende', dT: c.dT, min: c.min }); }
  for (const x of insolite) dai(x.s.id, { tipo: x.tipo, d: x.d }); return out;
}
/** Il segno a parole. */
export const motivo = m => m.dT != null ? `${m.dT > 0 ? 'Salita' : 'Scesa'} di ${num(Math.abs(m.dT))}° in ${m.min} minuti` : `Tra le più ${m.tipo === 'calda' ? 'calde' : 'fredde'} a parità di quota: ${m.d > 0 ? '+' : '−'}${num(Math.abs(m.d))}°`;
