// Il ponte: un piccolo programma sul Cloudflare di Nicola, https://ponte-stazioni.nicola-dallap.workers.dev
// Dà alla pagina «Nowcasting meteo4», e solo a lei, le letture che da sola non potrebbe avere, o avrebbe tardi (dati CC BY 4.0):
//   /trentino  il file di Meteotrentino con le ultime letture di tutte le sue stazioni, che il loro sito non lascia leggere a un'altra pagina. Al massimo una volta ogni due minuti, più una appena lo rifà (minuti 2, 17, 32 e 47).
//   /arpav     vento, umidità, visibilità e radiazione dell'ARPAV. Di tutte le stazioni insieme l'ARPAV li dà solo all'ora piena; ogni 10 minuti li dà una stazione alla volta, in una tabella di due giorni.
//              La raccolta legge quelle tabelle una volta per tutti, appena l'ARPAV le ha rifatte e solo mentre qualcuno guarda la pagina, e ne tiene le ultime righe.
// Legge soltanto da lì: non prende indirizzi da fuori e non registra chi lo usa.
import { DurableObject } from 'cloudflare:workers';
const SITO = 'https://nicoladallap-ops.github.io', TRENTINO = 'https://www.meteotrentino.it/wp-content/uploads/jsonfiles/mappahome.json', ARPAV = 'https://api.arpa.veneto.it/REST/v1/';
const CHI = { 'user-agent': 'ponte-stazioni (github.com/nicoladallap-ops/aria)' }, TESTO = { 'content-type': 'application/json; charset=utf-8' }, M = 6e4, ZONA = { lat: [44.79, 47.09], lon: [10.37, 13.1] };
const dai = (corpo, status, altre = {}) => new Response(corpo, { status, headers: { 'access-control-allow-origin': SITO, vary: 'Origin', ...altre } });
export default {
  async fetch(richiesta, env) {
    const via = new URL(richiesta.url).pathname;
    if (via !== '/trentino' && via !== '/arpav') return dai('niente qui', 404);
    if (richiesta.method !== 'GET') return dai('si legge soltanto', 405, { allow: 'GET' });
    if (richiesta.headers.get('origin') !== SITO) return dai('solo per il sito Nowcasting meteo4', 403);
    try {
      if (via === '/arpav') return dai(await env.RACCOLTA.getByName('arpav', { locationHint: 'weur' }).leggi(), 200, { ...TESTO, 'cache-control': 'no-store' });
      const manca = (1025 - Date.now() / 1000 % 900) % 900;          // secondi al prossimo file: la copia che si tiene non dura oltre
      const r = await fetch(TRENTINO, { cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': Math.ceil(Math.min(120, manca)), '300-599': 0 } }, headers: CHI, signal: AbortSignal.timeout(12000) });
      if (!r.ok) { await r.body?.cancel(); return dai(`Meteotrentino risponde ${r.status}`, 502); }
      return dai(r.body, 200, { ...TESTO, 'cache-control': 'no-store', 'x-file-del': r.headers.get('last-modified') || '', 'access-control-expose-headers': 'x-file-del' });
    } catch (e) { console.log(via, e.name, e.message); return dai(`non risponde: ${e.name}`, 504); }
  }
};
// l'ARPAV scrive sempre l'ora solare, senza dirlo: 2026-12-29T09:30:00
const leggiOra = s => Date.parse(`${s}+01:00`) || 0, scriviOra = t => new Date(t + 60 * M).toISOString().slice(0, 19), SERVE = /^(Temperatura aria|Umidit|Velocit|Direzione vento|Precipitazione|Visibilit|Radiazione solare globale)/;
const json = async via => { const r = await fetch(ARPAV + via, { headers: CHI, signal: AbortSignal.timeout(10000) }); if (!r.ok) { await r.body?.cancel(); throw new Error(`l'ARPAV risponde ${r.status}`); } return (await r.json()).data || []; };
/** Di una stazione le righe degli ultimi 20 minuti di ogni sensore che serve, [sensore, ora, valore], e quando l'ARPAV ha rifatto la sua tabella. */
async function tabella(seq) {
  const R = (await json(`meteo_meteogrammi_tabella?codseqst=${seq}`)).filter(x => x.dataora && SERVE.test(x.nome_sensore)), da = {}, vecchie = scriviOra(Date.now() - 180 * M); let fatta = '';
  for (const x of R) { if (!(da[x.nome_sensore] >= x.dataora)) da[x.nome_sensore] = x.dataora; if (x.aggiornamento > fatta) fatta = x.aggiornamento; }
  for (const k in da) da[k] = scriviOra(leggiOra(da[k]) - 20 * M);
  return { fatta: leggiOra(fatta), righe: R.filter(x => x.dataora > da[x.nome_sensore] && x.dataora > vecchie).map(x => [x.nome_sensore.trim(), x.dataora.slice(0, 16), x.valore]) };
}
/** Le stazioni della nostra zona che misurano umidità o vento: [numero della tabella, codice della stazione]. */
async function elenco() {
  const S = new Map(), dentro = (v, [a, b]) => v !== '' && v != null && +v >= a && +v <= b;
  for (const l of await Promise.all([19, 12].map(c => json(`meteo_meteogrammi?rete=MGRAMMI&coordcd=${c}&orario=0`)))) for (const x of l) if (dentro(x.latitudine, ZONA.lat) && dentro(x.longitudine, ZONA.lon)) S.set(x.codseqst, x.codice_stazione);
  if (S.size < 60) throw new Error(`nell'elenco solo ${S.size} stazioni`); return [...S];
}
const LOTTO = 44, INSIEME = 6, QUI = 7 * M;          // il piano gratuito permette 50 richieste per ogni sveglia, sei alla volta. Chi guarda la pagina chiede ogni 4-6 minuti: dopo 7 non c'è più nessuno
/** La raccolta lavora a sveglie: ognuna legge un lotto di stazioni e punta la prossima. Finito il giro si riparte dopo il prossimo aggiornamento dell'ARPAV, se c'è ancora qualcuno; se no si dorme. */
export class Raccolta extends DurableObject {
  /** Le ultime righe di ogni stazione, e com'è andato l'ultimo giro. lavora: ne sta facendo un altro, conviene tornare tra poco. */
  async leggi() {
    const S = this.ctx.storage, ora = Date.now(), c = await S.get(['st', 'fatto', 'dopo', 'visto', 'giro']), dopo = c.get('dopo') ?? 0, lavora = c.has('giro') || ora >= dopo;
    if (ora - (c.get('visto') ?? 0) > M) await S.put('visto', ora);
    if (!this.desta && await S.getAlarm() == null) await S.setAlarm(lavora ? ora : dopo);
    return JSON.stringify({ fatto: c.get('fatto') ?? null, lavora, st: c.get('st') ?? {} });
  }
  async alarm() {
    const S = this.ctx.storage; this.desta = true;
    try {
      const poi = await this.passo().catch(async e => { console.log('raccolta interrotta:', e.message); const dopo = Date.now() + 3 * M; await S.delete('giro'); await S.put('dopo', dopo); return dopo; });
      if (await S.get('giro') || Date.now() - (await S.get('visto') ?? 0) < QUI) await S.setAlarm(poi);
    } finally { this.desta = false; }
  }
  /** Un lotto. Restituisce quando svegliarsi per il prossimo. giro: { da: quando è cominciato, i: stazioni già chieste, bis: è la ripetizione di uno capitato a metà, fatte: di ognuna quando l'ARPAV ha rifatto la tabella, e il suo numero }. */
  async passo() {
    const S = this.ctx.storage, ora = Date.now(), c = await S.get(['st', 'dopo', 'giro', 'spia', 'elenco', 'bis', 'visto']), spia = c.get('spia'), st = c.get('st') ?? {}; let giro = c.get('giro'), l = c.get('elenco');
    if (!giro) {
      if (ora < (c.get('dopo') ?? 0) || ora - (c.get('visto') ?? 0) > QUI) return c.get('dopo');
      // l'ARPAV rifà le tabelle ogni 10 minuti, una stazione dopo l'altra in un minuto: si guarda quella che l'ultima volta è stata rifatta per ultima, e se è ancora la stessa si aspetta. Dopo sei attese (20 minuti) si va comunque: può essersi fermata solo quella
      const attese = (spia?.attese || 0) + 1; if (spia && attese <= 6 && (await tabella(spia.seq)).fatta <= spia.fatta) { const dopo = ora + Math.min(attese, 5) * M; await S.put({ spia: { ...spia, attese }, dopo }); return dopo; }
      if (!l || ora - l.t > 24 * 60 * M) try { l = { t: ora, st: await elenco() }; await S.put('elenco', l); } catch (e) { if (!l) throw e; }
      giro = { da: ora, i: 0, bis: c.get('bis') ?? false, fatte: [] };
    }
    const coda = l.st.slice(giro.i, giro.i + LOTTO); let bene = 0, male = 0, motivo = '';
    await Promise.all(Array.from({ length: INSIEME }, async () => { for (let s; (s = coda.shift()) && (bene || male < 12);) try { const r = await tabella(s[0]); bene++; giro.fatte.push([r.fatta, s[0]]); if (r.righe.length) st[s[1]] = r.righe; else delete st[s[1]]; } catch (e) { male++; motivo = e.message; } }));
    if (!bene) throw new Error(motivo); giro.i += LOTTO; if (male) console.log('raccolta:', male, 'stazioni non lette:', motivo);
    if (giro.i < l.st.length) { await S.put({ st, giro }); return Date.now(); }
    // se il giro è capitato mentre l'ARPAV le stava rifacendo, una parte è ancora quella di prima: si ripete tra un minuto, una volta sola
    const fine = Date.now(), [fatta, seq] = giro.fatte.reduce((a, b) => b[0] > a[0] ? b : a, [0]), bis = !giro.bis && giro.fatte.filter(x => x[0] < fatta - 5 * M).length > 9, dopo = bis ? fine + M : fatta ? Math.max(fine + M, fatta + 10 * M + 20e3) : fine + 10 * M;
    await S.delete('giro'); await S.put({ st, dopo, bis, spia: bis || !fatta ? null : { seq, fatta }, fatto: { t: fine, lette: giro.fatte.length, su: l.st.length, secondi: Math.round((fine - giro.da) / 1000) } }); return dopo;
  }
}
