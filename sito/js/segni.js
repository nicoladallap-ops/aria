// Segni accanto alla temperatura di una stazione, e il perché a parole. Solo conti: si prova anche fuori dalla pagina.
const num = (x, n = 1) => { const s = x.toFixed(n).replace('.', ',').replace('-', '−'); return /[1-9]/.test(s) ? s : s.replace('−', ''); };
/** Disegni del segno: punto esclamativo, freccia in su, freccia in giù (riquadro 12 x 12). */
export const DISEGNO = { calda: 'M6 2.3v4.2M6 9.5v.1', fredda: 'M6 2.3v4.2M6 9.5v.1', sale: 'M6 10V2.4M2.9 5.4 6 2.3l3.1 3.1', scende: 'M6 2v7.6M2.9 6.6 6 9.7l3.1-3.1' };
const g = (x, n = 1) => num(Math.abs(x), n) + '°', T_ = x => num(x, 1) + '°', tondo = z => Math.round(z / 10) * 10;
/** Mette insieme confronto con le vicine e cambi improvvisi: { id: [motivi] }, prima i cambi, che durano poco. dove(s): { conca, pendio } del posto. */
export function raccogli(insolite, cambi, dove) {
  const out = {}, dai = (id, m) => (out[id] ??= []).push(m); const forti = cambi.filter(c => c.peso > 1);
  for (const c of forti) dai(c.id, { tipo: c.dT > 0 ? 'sale' : 'scende', dT: c.dT, dq: c.dq, min: c.min, altrove: c.altrove, raffica: c.raffica, fronte: c.fronte, altre: forti.filter(o => o !== c && o.dT * c.dT > 0 && Math.hypot((o.lat - c.lat) * 111, (o.lon - c.lon) * 77) < 20).slice(0, 4).map(o => o.nome) });
  for (const x of insolite) dai(x.s.id, { tipo: x.tipo, d: x.d, n: x.n, da: x.da, a: x.a, ur: x.ur, altre: x.altre.slice(0, 4), ...dove(x.s) }); return out;
}
/** Titolo e spiegazione. s: la stazione (T, UR, W, P come misurate); ore: ora locale, per il sole. Le cause sono le più probabili, non certe. */
export function perche(m, s, ore = 0) {
  const secca = m.ur != null && s.UR != null && m.ur - s.UR >= 15, umida = s.UR >= 85, sole = ore >= 8 && ore < 16;
  if (m.tipo === 'calda' || m.tipo === 'fredda') {
    const d = m.d, calda = m.tipo === 'calda', causa = calda ? secca ? `L'aria è più secca che attorno (${num(s.UR, 0)} % contro ${num(m.ur, 0)} %): di solito è föhn, o aria scesa dai monti.` : m.pendio ? "È in alto rispetto a quello che ha attorno: di solito resta sopra l'aria fredda ferma in basso." : sole ? 'Dai dati la causa non è chiara: può essere il sole, un posto riparato o il sensore.' : 'Dai dati la causa non è chiara: può essere un posto riparato o il sensore.'
      : s.P > 0 ? "Sta piovendo o nevicando: l'aria si raffredda." : m.conca ? "Il posto raccoglie l'aria fredda, che scende e resta ferma." : umida && !(s.W >= 8) ? 'Aria umida e quasi ferma: di solito è freddo che ristagna al suolo.' : s.W >= 8 ? "C'è vento: di solito è aria più fredda che arriva da fuori." : 'Dai dati la causa non è chiara: può essere aria fredda ferma o il sensore.';
    return { titolo: `${g(d)} più ${m.tipo} delle vicine a pari quota`, testo: `${T_(s.T)} contro ${T_(s.T - d)}: è il valore di mezzo di ${m.n} stazioni entro 60 km, tra ${tondo(m.da)} e ${tondo(m.a)} m, riportate alla sua altezza. ${causa}${m.altre.length ? ` Lo stesso qui attorno: ${m.altre.join(', ')}.` : ''}` };
  }
  const su = m.tipo === 'sale', vento = m.raffica ? ` Raffica a ${num(m.raffica, 0)} km/h.` : '', causa = su ? m.dq != null && m.dq <= -.3 ? "È diventata più secca: di solito è föhn che arriva al suolo, o aria che si rimescola con quella più in alto." : sole ? "Può essere l'aria fredda del suolo che si rimescola, o il sole sul sensore." : "Di solito è l'aria fredda del suolo che viene spazzata via."
    : m.fronte ? 'La pressione sale o arriva una raffica: di solito è aria fredda in arrivo, o quella che esce da un rovescio.' : m.dq != null && m.dq >= .3 ? "È diventata più umida: di solito il föhn ha ceduto e l'aria fredda è tornata al suolo." : ore >= 15 || ore < 8 ? "Di solito è l'aria fredda che torna a fermarsi al suolo." : "Può essere una nube, o aria più fredda che arriva.";
  return { titolo: `${su ? 'Salita' : 'Scesa'} di ${g(m.dT)} in ${m.min} minuti`, testo: `Intanto le altre stazioni sono ${Math.abs(m.altrove) < .25 ? 'rimaste quasi ferme' : `${m.altrove > 0 ? 'salite' : 'scese'} di ${g(m.altrove)}`} (valore di mezzo).${vento} ${causa}${m.altre.length ? ` Lo stesso qui vicino: ${m.altre.join(', ')}.` : ''}` };
}
