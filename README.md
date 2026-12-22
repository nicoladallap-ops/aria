# Aria

**Cosa sta facendo l'aria, adesso, tra le Alpi e la pianura.** https://nicoladallap-ops.github.io/aria/

Prende le stazioni meteo in diretta, le unisce al modello ICON-RUC e al rilievo, e ricostruisce l'aria in tre dimensioni: temperatura, vapore, vento, moto verso l'alto e verso il basso. Il calcolo si rifà ogni 5 minuti nel browser di chi guarda, senza server e senza costi.

## Cosa si può fare

- **Vista 3D** (o dall'alto) con il vento animato vicino al suolo o alla quota scelta. Blu: l'aria sale. Arancione: scende.
- **Traccia una sezione** dove si vuole: si trascina da un estremo all'altro, poi si spostano A e B. Si vedono terreno, coperchi, aria satura, strati che si mescolano e l'aria che si muove.
- **Tocca un punto**, sulla mappa o nella sezione: da dove viene quell'aria (seguita all'indietro per 3 ore), se è scesa o salita, cosa la trattiene, che spinta le serve per scavalcare il monte davanti, dove va. Sotto c'è il sondaggio simulato, con il modello da solo tratteggiato.
- **Linea del tempo**: da tre ore fa a tre ore avanti. Le ore passate usano le stazioni di allora; le prossime usano ICON-RUC corretto con gli errori visti adesso, che contano sempre meno col passare del tempo.
- **Colori**: temperatura, peso dell'aria, vapore, umidità e nubi, sale e scende, velocità del vento, peso delle stazioni.
- **Salva questo momento** scarica tutto quello che serve per rivederlo. L'indirizzo della pagina ricorda sezione o punto: si può mandare a qualcuno.

Non ci sono nomi di fenomeni: solo cosa fa l'aria e da quali numeri si capisce.

## Come ragiona

1. **Modello.** Ogni ora GitHub scarica ICON-D2-RUC (2 km) su 27 livelli, le ore vicine sempre dalla corsa più recente, dal suolo a 11 km. Se manca usa ICON-D2.
2. **Stazioni.** Ogni stazione dice di quanto il modello sbaglia lì. La correzione si propaga dove c'è la stessa aria: lungo la valle, o oltre il valico se l'aria può arrivarci, a quote simili e senza uno strato stabile in mezzo.
3. **Terreno.** Il vento corretto viene adattato al rilievo in modo che l'aria non entri nella roccia e non si crei né sparisca. Dove è stabile salire costa, quindi gira attorno; dove è rimescolata scavalca. Celle di 2 km su tutta la zona, 500 m in quella inquadrata.
4. **Meccanica.** Dai campi 3D si ricavano la strada dell'aria, i coperchi, la spinta che serve per superare una cresta, gli strati che si arrotolano, i venti che si scontrano, i salti tra due arie.

## Quanto fidarsi

A ogni giro si nascondono le stazioni e si prova a indovinarle. Il 22 dicembre 2026 alle 21:33, con aria calma e umida:

| Errore tipico | modello da solo | stazioni da sole | Aria |
|---|---|---|---|
| Temperatura (562 stazioni) | 1,5 °C | 1,2 °C | 1,1 °C |
| Vapore (509) | 0,65 g/kg | 0,37 g/kg | 0,36 g/kg |
| Vento (270 ufficiali) | 5,8 km/h | 5,3 km/h | 4,8 km/h |

Il numero aggiornato è nella pagina, la media di ogni giorno in `registro_errori.csv`.

**Limiti.** Con vento debole il guadagno è piccolo: dire sempre "calma" sbaglierebbe di 5,4 km/h. L'adattamento del vento al terreno finora non ha migliorato né peggiorato la prova, ma è stato controllato solo con vento debole: le giornate ventose vengono messe da parte (`dati-prova`) per regolarlo su casi veri. Tra una stazione e l'altra e in quota è una ricostruzione, non una misura. Valli più strette di 500 m, raffiche e temporali singoli non ci stanno. Nebbia e nubi basse sono dedotte dall'umidità, non viste.

## Com'è fatto

| | |
|---|---|
| `preparazione/scarica_sfondo.py` | scarica e riduce ICON-RUC |
| `preparazione/giro.mjs` | fotografa le stazioni, controlla gli errori, scrive l'indice |
| `sito/js/` | motore (`analisi`, `ricostruisci`, `flusso`, `dinamica`, `racconto`) e pagina (`vista`, `grafici`, `app`) |
| `sito/fissi/` | rilievo a 160 m, laghi, fiumi, località, libreria 3D, caratteri |
| `prove/prova.mjs` | prove con soluzione nota: `node prove/prova.mjs` |
| `.github/workflows/aggiorna.yml` | aggiornamento due volte l'ora e pubblicazione |

Per tenere le ultime ore delle stazioni ogni 5 minuti per tutti basterebbe che il servizio Meteo4 le conservasse; adesso GitHub ne tiene una ogni mezz'ora.

## Fonti

Stazioni: Meteo4, Meteotrentino, ARPAV, Provincia di Bolzano. Modello: Deutscher Wetterdienst, ICON-D2-RUC. Rilievo: Copernicus DEM. Località: GeoNames (CC BY 4.0). Libreria 3D: three.js (MIT). Carattere: Barlow (OFL).
