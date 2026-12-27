// Segni accanto alla temperatura di una stazione, e il perché a parole. Solo conti: si prova anche fuori dalla pagina.
const num = (x, n = 1) => { const s = x.toFixed(n).replace('.', ',').replace('-', '−'); return /[1-9]/.test(s) ? s : s.replace('−', ''); };
/** Disegni del segno: punto esclamativo, freccia in su, freccia in giù (riquadro 12 x 12). */
export const DISEGNO = { calda: 'M6 2.3v4.2M6 9.5v.1', fredda: 'M6 2.3v4.2M6 9.5v.1', sale: 'M6 10V2.4M2.9 5.4 6 2.3l3.1 3.1', scende: 'M6 2v7.6M2.9 6.6 6 9.7l3.1-3.1' };
const g = (x, n = 1) => num(Math.abs(x), n) + '°', T_ = x => num(x, 1) + '°';
/** Mette insieme confronto con le vicine e cambi improvvisi: { id: [motivi] }, prima i cambi, che durano poco. dove(s): { conca, pendio } del posto. */
export function raccogli(insolite, cambi, dove) {
  const out = {}, dai = (id, m) => (out[id] ??= []).push(m); const forti = cambi.filter(c => c.peso > 1);
  for (const c of forti) dai(c.id, { tipo: c.dT > 0 ? 'sale' : 'scende', dT: c.dT, dq: c.dq, min: c.min, altrove: c.altrove, raffica: c.raffica, fronte: c.fronte, altre: forti.filter(o => o !== c && o.dT * c.dT > 0 && Math.hypot((o.lat - c.lat) * 111, (o.lon - c.lon) * 77) < 20).slice(0, 4).map(o => o.nome) });
  for (const { s, ...x } of insolite) dai(s.id, { ...x, ...dove(s) }); return out;
}
/** Perché è più calda o più fredda delle altre alla stessa altezza. Prima il föhn e il rimescolamento, che si riconoscono da umidità e vento; il sensore si nomina solo se nessuna vicina conferma. */
function causa(m, s, ore) {
  const calda = m.tipo === 'calda', c = m.contro, buio = ore >= 17 || ore < 9, vicina = (m.come || []).find(a => a.km < 10 && a.UR != null), UR = s.UR ?? vicina?.UR, secca = UR != null && UR <= 70 && m.ur != null && m.ur - UR >= 15, pc = x => `${num(x, 0)} %`, il = x => (/^(8|11$)/.test(num(x, 0)) ? "l'" : 'il ') + pc(x), a = `A ${Math.max(1, Math.round(c?.km))} km, ${c?.nome} ha ${T_(c?.T ?? 0)}`;
  if (calda) {
    const lì = c?.UR >= 85 && UR != null && c.UR - UR >= 15 ? ` ${a} e ${il(c.UR)}: lì l'aria fredda resiste.` : '';
    if (secca && m.pendio && !(s.W >= 10)) return `Umidità ${pc(UR)}, attorno ${pc(m.ur)}: il posto è in alto, dentro aria più secca, sopra quella fredda ferma in basso.`;
    if (secca) return `${s.UR == null ? `A ${vicina.nome}, calda uguale, umidità` : 'Umidità'} ${pc(UR)}, attorno ${pc(m.ur)}: di solito è föhn arrivato al suolo, o aria scesa dai monti.${lì}`;
    if (s.W >= 5 && m.vento != null && s.W - m.vento >= 3 && buio) return `Vento ${num(s.W, 0)} km/h, attorno ${m.vento < 1 ? 'calma' : num(m.vento, 0)}: l'aria si rimescola e l'inversione al suolo si rompe.`;
    if (m.pendio) return "È in alto rispetto a quello che ha attorno: di solito resta sopra l'aria fredda ferma in basso.";
    if (!buio) return 'Di giorno può essere il sole.';
    if (m.ur >= 85 && m.come?.length) return `Attorno l'aria fredda e umida (${pc(m.ur)}) è ferma al suolo: qui l'inversione si è rotta, o non si è formata.`;
  } else {
    const secco = c?.UR != null && s.UR != null && s.UR - c.UR >= 20;
    if (s.P > 0) return "Sta piovendo o nevicando: l'aria si raffredda.";
    if (m.dolina) return `Il posto raccoglie l'aria fredda, che scende e resta ferma${c ? `: ${a.replace(/^A/, 'a')}` : ''}.`;
    if (secco) return `${a} e ${il(c.UR)}, qui ${il(s.UR)}: ${c.W >= 5 && c.UR <= 70 ? 'lì il föhn è arrivato al suolo' : "lì l'aria si è rimescolata"}, qui no e l'aria fredda resta ferma.`;
    if (s.UR != null && m.ur != null && s.UR - m.ur >= 15) return `Umidità ${pc(s.UR)}, attorno ${pc(m.ur)}: ${m.ur <= 70 ? 'il föhn qui non è arrivato al suolo' : "lì l'aria si è rimescolata, qui no"} e l'aria fredda resta ferma.`;
    if (m.conca) return "Il posto raccoglie l'aria fredda, che scende e resta ferma.";
    if (s.UR >= 85 && !(s.W >= 8)) return 'Aria umida e quasi ferma: di solito è freddo che ristagna al suolo.';
    if (s.W >= 8) return "C'è vento: di solito è aria più fredda che arriva da fuori.";
  }
  return m.come?.length ? 'Dai dati la causa non è chiara, ma le vicine confermano.' : 'Dai dati la causa non è chiara, e nessuna vicina conferma: può essere il posto o il sensore.';
}
/** Titolo e spiegazione. s: la stazione (T, UR, W, P come misurate); ore: ora locale, per il sole. Le cause sono le più probabili, non certe. */
export function perche(m, s, ore = 0) {
  if (m.tipo === 'calda' || m.tipo === 'fredda') return { titolo: `Tra le più ${m.tipo === 'calda' ? 'calde' : 'fredde'} a pari quota: ${m.d > 0 ? '+' : '−'}${g(m.d)}`, testo: (t => t + (come => come.length ? ` Come ${come.join(', ')}.` : '')(m.come.map(a => a.nome).filter(n => !t.includes(n))))(`${T_(s.T)} contro ${T_(s.T - m.d)}, la media di ${m.n} stazioni entro 60 km e ${m.pari} m di quota. ${causa(m, s, ore)}`) };
  const sole = ore >= 8 && ore < 16;
  const su = m.tipo === 'sale', vento = m.raffica ? ` Raffica a ${num(m.raffica, 0)} km/h.` : '', causa_ = su ? m.dq != null && m.dq <= -.3 ? "È diventata più secca: di solito è föhn che arriva al suolo, o aria che si rimescola con quella più in alto." : sole ? "Può essere l'aria fredda del suolo che si rimescola, o il sole sul sensore." : "Di solito è l'aria fredda del suolo che viene spazzata via."
    : m.fronte ? 'La pressione sale o arriva una raffica: di solito è aria fredda in arrivo, o quella che esce da un rovescio.' : m.dq != null && m.dq >= .3 ? "È diventata più umida: di solito il föhn ha ceduto e l'aria fredda è tornata al suolo." : ore >= 15 || ore < 8 ? "Di solito è l'aria fredda che torna a fermarsi al suolo." : "Può essere una nube, o aria più fredda che arriva.";
  return { titolo: `${su ? 'Salita' : 'Scesa'} di ${g(m.dT)} in ${m.min} minuti`, testo: `Intanto le altre stazioni sono ${Math.abs(m.altrove) < .25 ? 'rimaste quasi ferme' : `${m.altrove > 0 ? 'salite' : 'scese'} di ${g(m.altrove)}`} (valore di mezzo).${vento} ${causa_}${m.altre.length ? ` Lo stesso qui vicino: ${m.altre.join(', ')}.` : ''}` };
}
