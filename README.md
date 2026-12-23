# Aria

Adesso e le prossime 24 ore ad alta risoluzione tra le Alpi e la pianura: stazioni in diretta, radar, più modelli e rilievo uniti in tre dimensioni. https://nicoladallap-ops.github.io/aria/

Il calcolo si rifà ogni 5 minuti nel browser di chi guarda, senza server e senza costi.

## Cosa c'è

- **Quota**: dal suolo a 10 400 m (850, 700, 600, 500, 400, 300, 250 hPa). In quota il colore è un foglio orizzontale: i monti più alti lo bucano, e si vede in quali valli e sopra quali valichi l'aria passa.
- **Punto di vista**: bussola da trascinare (un tocco rimette il nord in alto), due tasti per ruotare, un cursore per l'inclinazione da 0° a 80°. Anche con il tasto destro del mouse o con due dita.
- **Colore**: temperatura, temperatura potenziale (quella virtuale, che dice quanto l'aria è pesante a parità di quota), vapore, umidità relativa, vento, moto verticale, precipitazioni, quota neve, zone fredde, peso delle stazioni. La quota neve ha una fascia rosa dove può cadere pioggia o neve: è larga quanto il margine d'errore, mai meno di 100 m sopra e sotto.
- **Un tocco su un punto**: valori, prossime 24 ore, strada dell'aria nelle ultime 3 ore e nella prossima, sondaggio fino a 11 km, coperchio, condensazione, zero termico, vento che serve per scavalcare il monte davanti.
- **Colonna**: passando sul grafico si leggono temperatura, rugiada, umidità e vento a ogni quota. La linea arancione dice a quanti gradi arriverebbe quell'aria scendendo al suolo, quella blu a che quota condenserebbe salendo. Toccando una quota, o trascinando il cerchio, si sceglie quale aria seguire sulla mappa.
- **Sezione** da A a B, bassa, fino a 6 km o fino a 11 km. Frecce: vento che passa sulle creste. Forchette: di quanti gradi il coperchio chiude i fondovalle. Tratteggio: strati che si mescolano.
- **Ora**: da tre ore fa a 24 ore avanti. I dati di adesso si aggiornano di continuo, la previsione ogni 3 ore.
- **Dati**: da dove viene quello che si vede, quanto conta ogni modello e quanto sbaglia, errore misurato nascondendo le stazioni, stazioni escluse e perché, salvataggio di un momento.

Blu: l'aria sale. Arancione: scende. Al suolo temperatura e umidità sono a 2 m e il vento a 10 m, come li misurano le stazioni.

## Controllo qualità delle stazioni

**A mano**: nel file [`esclusioni.json`](esclusioni.json) si scrive il nome della stazione e cosa non usare. Si modifica direttamente su GitHub (matita in alto a destra) e vale dopo pochi minuti.

```json
{
  "Marcellise": { "direzione": "segna sempre nord" },
  "Un'altra stazione": { "T": "in pieno sole", "vento": "riparata" }
}
```

Si può scrivere `direzione`, `vento`, `T`, `UR` o `tutto`, ognuno con il motivo. `"tieni": true` ferma invece il controllo automatico su quella stazione.

**Automatico**, a ogni giro:

| Cosa | Quando si esclude |
|---|---|
| Direzione bloccata | da almeno 36 ore il 95 % delle letture è nello stesso ventaglio di 22,5°, mentre il vento atteso gira |
| Anemometro ghiacciato | cima a zero con temperatura sotto zero e umidità alta, mentre il modello ha vento |
| Anemometro fermo | su una cima: a zero mentre dovrebbero passare 60 km di vento; altrove: sempre a zero per 48 ore |
| Anemometro guasto | velocità impossibile: più di 50 km/h oltre il triplo di quella attesa (138 km/h con 11 attorno a Passo Sant'Antonio, 23 dicembre 2026) |
| Velocità fuori misura | non si esclude: si tiene la direzione, e la velocità oltre una volta e mezza quella attesa conta per un quarto. Se una vicina a quota simile la conferma, resta |
| Temperatura o umidità ferma | stesso valore per 5 o 8 ore mentre dovrebbe cambiare (il 95-100 % di nebbia non conta) |
| Sensore storto | per almeno 4 giorni 3 °C o più dalle vicine, di giorno e di notte allo stesso modo |
| Lettura fuori posto | in quel momento 5 °C o più dalle vicine, o quota dichiarata lontana da quella del rilievo |

Le conche che tengono il freddo non si escludono: restano sulla mappa e valgono solo per il loro posto. Quando una stazione torna a posto rientra da sola.

## Zone fredde

È la mappa teorica della provincia di Verona (v8) allargata a tutto il territorio. In più tiene conto dell'aria fredda che scivola e riempie le valli: una simulazione di 8 ore di notte serena su tutto il rilievo. Il peso di ogni regola è stato scelto sulle minime vere di 292 stazioni (ARPAV 2025-2026, Alto Adige 2026), poi controllato su zone lasciate fuori dalla scelta. Dentro la provincia di Verona il dettaglio fine resta quello della v8. Attorno alle stazioni (circa 12 km, a quote simili) la mappa è poi avvicinata alle minime misurate.

Vale solo per notti serene e calme, quindi non è mai sommata così com'è: a ogni giro le stazioni dicono quanto è accesa, zona per zona. 0 = spenta, 1 = notte serena e calma tipica. La parte mite (coste e cime) non si aggiunge dove il posto sporge dal terreno del modello, che lì è già nell'aria libera.

| Errore sulla minima in una stazione nascosta | senza | con |
|---|---|---|
| 77 notti serene | 2,3 °C | 1,8 °C |
| 88 notti intermedie | 1,9 °C | 1,6 °C |
| 91 notti coperte | 1,3 °C | 1,1 °C |

In diretta, nella notte tra il 22 e il 23 dicembre 2026 con cielo in parte coperto (sei momenti, circa 560 stazioni nascoste una alla volta): da 1,5 a 1,4 °C, con ICON-D2-RUC da solo a 1,9. Nelle 10 stazioni in conca: da 1,8 a 1,3 °C.

## Come ragiona

1. **Modello.** Ogni ora GitHub scarica ICON-D2-RUC (2 km) su 30 livelli dal suolo a 12 km, l'ora in corso e le due dopo sempre dalla corsa più recente. Se manca usa ICON-D2. Ogni 3 ore rifà anche lo sfondo delle 24 ore successive.
2. **Stazioni.** Ogni stazione dice di quanto il modello sbaglia lì. La correzione si propaga dove c'è la stessa aria: lungo la valle, o oltre il valico se l'aria può arrivarci, a quote simili e senza uno strato stabile in mezzo.
3. **Terreno.** Il vento corretto viene adattato al rilievo in modo che l'aria non entri nella roccia e non si crei né sparisca. Dove è stabile salire costa, quindi gira attorno; dove è rimescolata scavalca. Celle di 2 km su tutta la zona, 500 m in quella inquadrata. Vicino al suolo l'ultima parola è degli anemometri: la mappa passa entro circa 1 km/h da ogni misura. Lo stesso per la temperatura, entro un paio di km e a quota simile: scarto tipico 0,4 °C in pianura, 0,6 in collina, 1,7 oltre i 1000 m (conche comprese).
4. **Meccanica.** Dai campi 3D si ricavano la strada dell'aria, i coperchi, la spinta che serve per superare una cresta, gli strati che si arrotolano.

## Le 24 ore dopo

- **Temperatura, vapore, vento, nuvole al suolo**: sei modelli (ICON-D2-RUC, ICON-D2, ICON-CH1, ICON-2I, AROME, C-LAEF). Ognuno pesa in base all'errore che fa alle stazioni a quell'anticipo: chi sbaglia meno pesa molto di più. I pesi si aggiornano a ogni giro e si leggono nella scheda Dati. La previsione parte dal valore di adesso e in circa 12 ore passa ai modelli.
- **In quota**: ICON-D2-RUC.

Errore tipico su 20 previsioni partite tra il 17 e il 22 dicembre 2026, in circa 100-300 stazioni:

| Ore dopo | 2 | 5 | 8 | 11 | 17 | 23 |
|---|---|---|---|---|---|---|
| solo ICON-D2-RUC | 1,2 | 1,3 | 1,2 | 1,4 | 1,5 | 1,6 °C |
| sei modelli pesati | 1,1 | 1,1 | 1,1 | 1,2 | 1,4 | 1,6 °C |
| sei modelli, partendo dalla stazione | 0,6 | 0,8 | 1,0 | 1,1 | 1,3 | 1,5 °C |
| umidità relativa, solo ICON-D2-RUC | 12 | 11 | 12 | 12 | 12 | 13 % |
| umidità relativa, sei modelli partendo dalla stazione | 4 | 6 | 7 | 8 | 9 | 12 % |

Le righe "partendo dalla stazione" valgono dove c'è una stazione; più lontano il vantaggio si riduce.

- **Zone fredde**: nelle ore dopo conta solo il freddo in più che i modelli non hanno già. Contro 14 000 letture del 17-22 dicembre 2026 ne resta circa un decimo di quello teorico nelle notti nuvolose e due decimi di giorno. Per le notti serene si parte da 0,35, che è una stima: il giro su GitHub la corregge da solo con le stazioni (`preparazione/fredde.py`).
- **Quota neve e precipitazioni**: le stesse della [mappa della neve](https://nicoladallap-ops.github.io/neve-nord-italia/).
- **Precipitazioni di adesso**: radar della Protezione Civile, intensità al suolo. La scala (0,25 mm/h per unità) è stata misurata su 1829 ore di pluviometri. Per le 3 ore dopo il radar viene portato avanti, metà spostato e metà fermo, e mescolato sempre di più ai modelli: a un'ora la somiglianza con il radar vero è 0,53 invece di 0,42 (42 momenti del 18-20 dicembre 2026).

## Quanto fidarsi

Il 22 dicembre 2026 alle 21:33, con aria calma e umida:

| Errore tipico | modello da solo | stazioni da sole | Aria |
|---|---|---|---|
| Temperatura (562 stazioni) | 1,5 °C | 1,2 °C | 1,1 °C |
| Vapore (509) | 0,65 g/kg | 0,37 g/kg | 0,36 g/kg |
| Vento (270 ufficiali) | 5,8 km/h | 5,3 km/h | 4,8 km/h |

Il numero aggiornato è nella pagina, la media di ogni giorno in `registro_errori.csv`.

**Limiti.** Sopra i 3000 m non ci sono quasi stazioni: lì è ICON-RUC, e il peso delle stazioni lo dice. Con vento debole il guadagno è piccolo: dire sempre "calma" sbaglierebbe di 5,4 km/h. L'adattamento del vento al terreno finora non ha migliorato né peggiorato la prova, ma è stato controllato solo con vento debole: le giornate ventose vengono messe da parte (`dati-prova`) per regolarlo su casi veri. Tra una stazione e l'altra è una ricostruzione, non una misura. Valli più strette di 500 m, raffiche e temporali singoli non ci stanno. Nebbia e nubi sono dedotte dall'umidità, non viste.

## Com'è fatto

| | |
|---|---|
| `preparazione/scarica_sfondo.py` | scarica e riduce ICON-RUC |
| `preparazione/previsione.py`, `modelli.py`, `fredde.py`, `modelli.json` | previsione al suolo a più modelli, lettore dei file, zone fredde imparate, errori di partenza |
| `preparazione/giro.mjs` | fotografa le stazioni, ne controlla la qualità, misura gli errori, scrive l'indice |
| `esclusioni.json`, `qualita.json` | esclusioni scritte a mano; quello che il controllo automatico ha imparato |
| `sito/js/` | motore (`analisi`, `ricostruisci`, `flusso`, `dinamica`, `fatti`, `qualita`, `miscela`, `pioggia`, `moto`) e pagina (`vista`, `trame`, `grafici`, `app`) |
| `sito/fissi/` | rilievo e zone fredde a 160 m, laghi, fiumi, località, libreria 3D, caratteri |
| `prove/prova.mjs` | prove con soluzione nota: `node prove/prova.mjs` |
| `.github/workflows/aggiorna.yml` | aggiornamento due volte l'ora e pubblicazione |

## Fonti

Stazioni: Meteo4, Meteotrentino, ARPAV, Provincia di Bolzano. Modelli: Deutscher Wetterdienst (ICON-D2, ICON-D2-RUC), MeteoSvizzera (ICON-CH1), ItaliaMeteo-ARPAE (ICON-2I), Météo-France (AROME), GeoSphere Austria (C-LAEF), via Open-Meteo dove indicato. Radar: Dipartimento della Protezione Civile (CC BY-SA 4.0). Copertura del suolo: ESA WorldCover (CC BY 4.0). Rilievo: Copernicus DEM. Località: GeoNames (CC BY 4.0). Libreria 3D: three.js (MIT). Carattere: Barlow (OFL).
