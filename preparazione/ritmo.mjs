// Il ritmo dei giri su GitHub. Sono chiesti ogni 5 minuti, ma non tutti fanno tutto: uno ogni quarto d'ora è completo (stazioni di Meteo4, controllo degli errori,
// quello che si impara, miscela dei modelli), gli altri sono leggeri e prendono solo quello che nel frattempo è uscito: Meteotrentino, satellite, corsa nuova del modello.
// Così al sito di Meteo4 non si chiede più di prima, e una lettura non conta tre volte solo perché i giri sono più fitti.
import fs from 'fs';
const MIN = 6e4, OGNI = 14, VICINI = 12;
/** Vero se l'ultimo giro completo ha meno di 14 minuti. indice: quello del giro prima. */
export const leggero = (indice, adesso) => { const d = adesso - (indice?.completo || 0); return d >= 0 && d < OGNI * MIN; };
/** I controlli degli errori degli ultimi otto giorni, senza quello rifatto da meno di 12 minuti. */
export const tenuti = (storico, adesso) => storico.filter(r => r.v === 2 && adesso - r.t < 8 * 864e5 && adesso - r.t > VICINI * MIN);
/** Le stazioni di Meteotrentino già note con le letture nuove; quelle che stavolta mancano tengono la loro finché non ha più di un'ora e mezza. */
export const rinfresca = (note, nuove, adesso) => { const n = new Map(nuove.map(s => [s.id, s])); return note.map(s => n.get(s.id) || s).filter(s => adesso - s.t < 90 * MIN); };
// da riga di comando: scrive LEGGERO=1 oppure LEGGERO= (per $GITHUB_ENV)
if (process.argv[1]?.endsWith('ritmo.mjs')) { let i = null; try { i = JSON.parse(fs.readFileSync(new URL('../sito/dati/indice.json', import.meta.url))); } catch (e) { /* prima volta: completo */ } console.log('LEGGERO=' + (leggero(i, Date.now()) ? 1 : '')); }
