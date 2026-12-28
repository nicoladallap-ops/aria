// Il ponte: un piccolo programma sul Cloudflare di Nicola, https://ponte-stazioni.nicola-dallap.workers.dev/trentino
// Meteotrentino pubblica le ultime letture di tutte le sue stazioni in un file aperto (CC BY 4.0), rifatto ogni quarto d'ora, ma il suo sito non lascia che un'altra pagina lo legga.
// Il ponte lo passa così com'è alla pagina «Nowcasting meteo4», e solo a lei. Al sito di Meteotrentino lo chiede al massimo una volta ogni due minuti, per quanti siano i visitatori.
// Legge soltanto quel file: non prende indirizzi da fuori, non salva niente, non registra chi lo usa.
const FILE = 'https://www.meteotrentino.it/wp-content/uploads/jsonfiles/mappahome.json', SITO = 'https://nicoladallap-ops.github.io';
const dai = (corpo, status, altre = {}) => new Response(corpo, { status, headers: { 'access-control-allow-origin': SITO, vary: 'Origin', ...altre } });
export default {
  async fetch(richiesta) {
    if (new URL(richiesta.url).pathname !== '/trentino') return dai('niente qui', 404);
    if (richiesta.method !== 'GET') return dai('si legge soltanto', 405, { allow: 'GET' });
    if (richiesta.headers.get('origin') !== SITO) return dai('solo per il sito Nowcasting meteo4', 403);
    try {
      const r = await fetch(FILE, { cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 120, '300-599': 0 } }, headers: { 'user-agent': 'ponte-stazioni (github.com/nicoladallap-ops/aria, al massimo ogni 2 minuti)' }, signal: AbortSignal.timeout(12000) });
      if (!r.ok) { await r.body?.cancel(); return dai(`Meteotrentino risponde ${r.status}`, 502); }
      return dai(r.body, 200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60', 'x-file-del': r.headers.get('last-modified') || '', 'access-control-expose-headers': 'x-file-del' });
    } catch (e) { return dai(`Meteotrentino non risponde: ${e.name}`, 504); }
  }
};
