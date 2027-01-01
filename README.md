# Nowcasting meteo4 (Aria)

Adesso e le prossime 24 ore ad alta risoluzione tra le Alpi e la pianura: stazioni in diretta, radar, più modelli e rilievo uniti in tre dimensioni. https://nicoladallap-ops.github.io/aria/

Il calcolo si rifà ogni 5 minuti nel browser di chi guarda, senza server e senza costi.

## Cosa c'è

- **Quota**: dal suolo a 10 400 m (850, 700, 600, 500, 400, 300, 250 hPa). In quota il colore è un foglio orizzontale: i monti più alti lo bucano, e si vede in quali valli e sopra quali valichi l'aria passa.
- **Livelli**: un pannello solo, con un'icona per ogni grandezza e sotto i colori della sua scala, per scegliere colore e intensità e per accendere stazioni, vento (animato, a frecce o niente), nubi in 3D, curve di livello, nomi. I colori per temporali e masse d'aria stanno in due gruppi chiusi, da aprire quando servono. Le stazioni hanno i colori di temperatura della mappa di Meteo4 e la loro quota; un tocco apre la scheda, con le letture della stazione sopra e i valori calcolati dalla mappa in quel punto sotto, così si confrontano. Da lontano le etichette sono piccole, senza nome, e se ne vedono molte di più: fino a 420 sul computer e 170 sul telefono, togliendo solo quelle che si coprirebbero. Le curve si infittiscono avvicinandosi, da 500 a 20 m.
- **Vento sulla mappa**: scie che scorrono o frecce ferme, una ogni 42 punti dello schermo e più lunghe dove il vento è più forte. Al suolo le scie seguono il terreno, 30 m sopra, e stanno a distanza regolare: ognuna si ferma prima di entrare nello spazio di un'altra ([Jobard e Lefer 1997](https://doi.org/10.1007/978-3-7091-6876-9_5)). Prima erano particelle libere, che si alzavano dal suolo, e sopra una valle si vedevano insieme il vento del fondovalle e quello delle creste. Scie che ne incrociano un'altra, il 25 dicembre 2026: sulla mappa dal 7-12 % in montagna a nessuna, in 3D dal 15-22 all'1-2 %, per il rilievo che le fa passare una davanti all'altra. Con «Riduci movimento» si parte dalle frecce. Con il colore *Vento* le stazioni sono punte di freccia, girate con il vento misurato e colorate per velocità, e un cerchio dove è calma o manca la direzione.
- **Segni sulle stazioni**, accanto alla temperatura. «!» rosso: è la più calda della zona, cioè entro 25 km nessuna, alla stessa quota (al massimo 150 m più in basso) o più in alto, segna di più. Blu: la più fredda, cioè nessuna alla stessa quota o più in basso segna di meno. Si confrontano i numeri scritti sulla mappa, così l'ordine è quello che si vede. In più deve staccarsi di almeno 1,5 °C dalla media delle altre a pari quota (entro 80 km, 6,5 °C per km, esclusi il quarto più caldo e il quarto più freddo; un gruppo fitto conta come un posto solo, perché Verona ne ha una sessantina): è il numero che si legge toccandola. Con la mappa allargata si vedono solo i segni più forti (da 3 °C, poi da 2), avvicinandosi tutti. Freccia: nell'ultima ora è salita o scesa di almeno 1,8 °C in meno di 35 minuti, o 2,2 in più tempo, tolto quello che intanto succede dappertutto. Ci sono anche sulle ore passate, non su quelle previste, e con i colori che scrivono la temperatura. Un tocco dice di quanto. Una stazione che la rete perde per qualche minuto tiene l'ultima lettura, con la sua ora, finché non è vecchia di un'ora.
- **Mappa o 3D**: dall'alto c'è una mappa stradale piatta, quella di OpenStreetMap, con strade, paesi, confini e nomi sotto i colori: serve a capire subito dove si è. Si muove come le mappe di tutti i giorni. In 3D c'è il rilievo, e lo zoom va verso il punto indicato senza cambiare l'inclinazione, fino a 1,5 km. Passando dall'una all'altro si resta sullo stesso posto; anche portando a 0° l'inclinazione si apre la mappa.
- **Zone fredde**: una mappa a parte, fissa, con circa 13 m di dettaglio (vedi sotto).
- **Punto di vista** (in 3D): bussola da trascinare (un tocco rimette il nord in alto), due tasti per ruotare, un cursore per l'inclinazione da 0° a 80°. Anche con il tasto destro del mouse o con due dita.
- **Cerca** (la lente): paesi, cime, valichi, valli e stazioni per nome; scegliendone uno ci si va e si apre la scheda.
- **La "i"**: accanto a ogni colore, alla quota, alla sezione e a ogni grafico della scheda c'è un tasto con definizione, formula, unità, soglie, come la ricava Aria e quanto sbaglia. Per il sondaggio, l'odografo e la sezione c'è un esempio disegnato e numerato.
- **Colore**: temperatura, punto di rugiada, umidità relativa, vento, pressione, precipitazioni; nubi, strati di nubi (quali stanno sopra quali), base e cima delle nubi, quota neve, zero termico, bulbo umido (dove scenderebbe la temperatura se la precipitazione evaporasse nell'aria fino a saturarla: bianco = 0 °C); grandezze per i temporali (vedi sotto); temperatura potenziale (quella virtuale, che dice quanto l'aria è pesante a parità di quota), vapore, inversione (di quanti gradi fa più mite salendo, entro 1500 m), moto verticale, peso delle stazioni. **Le scale sono fisse**: temperatura da −40 a +50 °C con i toni di Meteo4, umidità da 0 a 100 %, zero termico da 0 a 5000 m e così via. Lo stesso colore vuol dire sempre lo stesso valore, a ogni ora, a ogni quota e nelle sezioni. La quota neve ha una fascia rosa dove può cadere pioggia o neve: è larga quanto il margine d'errore, mai meno di 100 m sopra e sotto.
- **Zero termico**: in 3D è un foglio trasparente e ondulato alla quota in cui l'aria passa sotto zero, con le sue curve di livello; i monti che lo bucano sono ghiacciati. Dove nei fondovalle gela sotto aria più mite c'è un secondo foglio viola, il coperchio del freddo. Il vento animato gli scorre sopra.
- **Un tocco su un punto**: i valori di adesso e quattro parti. Tempo: cielo, base delle nubi, pressione e come cambia, prossime 24 ore. Colonna: sondaggio fino a 11 km, inversione, coperchio, condensazione, zero termico, vento che serve per scavalcare il monte davanti. Traiettoria: da dove arriva l'aria nelle ultime 6 ore e dove va nella prossima; con la spunta Incertezza si vedono anche la zona e le quote da cui arriva in due casi su tre. L'aria non si tuffa in un cuscino freddo: attraversa uno strato stabile solo con abbastanza slancio o se il vento la rimescola, altrimenti ci galleggia sopra. Su 4315 traiettorie del 24-31 dicembre 2026 quelle che in un'ora scambiavano più di 2 °C sono passate dal 21 all'8 per cento, e il vapore, che la regola non guarda, si conserva meglio del 20. Temporali: CAPE, shear e gli altri, con l'odografo. La scheda si abbassa con la freccia, o sul telefono trascinandola: resta il nome e si vede la mappa, con la traiettoria tutta dentro.
- **Colonna**: passando sul grafico si leggono temperatura, rugiada, umidità e vento a ogni quota. La linea arancione dice a quanti gradi arriverebbe quell'aria scendendo al suolo, quella blu a che quota condenserebbe salendo. Toccando una quota, o trascinando il cerchio, si sceglie quale aria seguire sulla mappa.
- **Sezione** da A a B, nei primi 1000 m, bassa, fino a 6 km o fino a 11 km; il tasto Sezione nella scheda di un punto la traccia da solo, dalla pianura ai monti o da un versante all'altro. Ombra con il bordo scuro: cuscino d'aria fredda; il bordo è tratteggiato quando il vento lo sta consumando (numero di Richardson del coperchio sotto 4: dal 23 al 28 dicembre 2026 quei cuscini hanno perso più di un terzo del freddo nelle due ore dopo 47 volte su 100, gli altri 19). Vento a frecce (nel piano del taglio) e cerchi (con la x entra nel foglio, con il punto esce), oppure a scie. Frecce: vento che passa sulle creste. Forchette: di quanti gradi deve scaldarsi l'aria al suolo per bucare il coperchio del cuscino, o del fondovalle. Ricci: aria che si rimescola. Linea blu: 0 °C. Bianco: nubi, che si tolgono con il tasto *Nubi* per vedere i colori sotto.
- **Diretta e Previsione**: la stessa mappa con due cursori. Diretta va da sei ore fa ad adesso, rifatta dalle stazioni, dal radar e dal satellite di allora; Previsione da adesso a 24 ore avanti. In Diretta il passo è di un quarto d'ora, in Previsione di un'ora; si scorre a mano o col triangolo, e ogni sezione ritrova il momento a cui era rimasta. Di ogni momento passato si usano le letture vere più vicine, prese dalle fotografie fatte da GitHub prima e dopo: chi misura ogni mezz'ora cambia ogni mezz'ora. Se GitHub ha saltato più di un'ora, qualche passo può mancare. Un momento già rifatto vale sempre, e chi lo sta guardando ci resta anche quando arrivano dati nuovi. La strada dell'aria che arriva in un punto comincia sei ore prima dell'ora che si guarda. I dati di adesso si aggiornano di continuo, la previsione ogni 3 ore.
- **Dati**: da dove viene quello che si vede, quanto conta ogni modello e quanto sbaglia, errore misurato nascondendo le stazioni, stazioni escluse e perché, salvataggio di un momento.

Blu: l'aria sale. Arancione: scende. Al suolo temperatura e umidità sono a 2 m e il vento a 10 m, come li misurano le stazioni.

## Pressione

**Pressione.** Parte dal modello e si corregge con i barometri delle stazioni (circa 220). Un barometro amatoriale sbaglia facilmente di mezzo hPa, in montagna di più, ma quasi sempre uguale: a ogni giro GitHub impara l'errore fisso di ciascuno e lo toglie, e quello che resta dice dove il modello sbaglia adesso. Nascondendo i barometri a turno l'errore passa da 0,44 a 0,31 hPa (23 dicembre 2026). Contro sette aeroporti, che non entrano nel calcolo, 132 confronti il 22 e 23 dicembre: 0,5 hPa, di cui 0,3 solo perché gli aeroporti danno numeri interi; il modello da solo fa 0,6. Sulla mappa la pressione è portata al livello del mare con una sola colonna d'aria, la media della regione: così le differenze tra un posto e l'altro sono vere e non dipendono dall'aria immaginata sotto i monti. È lisciata su circa 5 km.

## Nubi, con il satellite

Dove ci sono nubi lo dice il satellite MTG, con le immagini che EUMETSAT pubblica ogni 10 minuti (servizio [EUMETView](https://view.eumetsat.int/)): infrarosso a 10,5 micron sempre, «Cloud Type» con la luce, «Fog» al buio. Un'immagine è pronta una ventina di minuti dopo la sua ora. **Le più nuove le legge direttamente la pagina** (`lavoro.js`), così le nubi non aspettano il prossimo giro di GitHub, che a volte salta un'ora; GitHub tiene la storia delle ultime sette ore, che serve per il moto e per la memoria. Che cosa si vede in ogni casella lo decide `foto.js`, lo stesso programma da tutte e due le parti; `satellite.js` e `nubi.js` ne fanno strati con una quota.

- **Uno strato alla volta.** Nubi alte, medie e basse sono tre piani distinti, ognuno con la sua memoria: quando sopra la nebbia passano dei cumuli o una velatura, la nebbia resta. Il livello *Strati di nubi* dà un colore a ogni piano, a strisce dove si sovrappongono; in 3D ogni strato sta alla sua quota; la scheda di un punto li elenca dall'alto in basso e dice da dove si sa di ciascuno.
- **Di giorno.** A 1,38 micron il vapore nasconde suolo e nubi basse e restano solo i cirri. A 1,6 le gocce riflettono, il ghiaccio e la neve molto meno. Sotto un velo: più è freddo più è spesso, e più è chiaro a 0,6 micron; se è più chiaro di quanto spieghi la sua temperatura, sotto c'è un'altra nube. Nel dubbio non si dice niente.
- **Di notte.** 10,5 meno 3,8 micron riconosce le gocce, 12,3 meno 10,5 i cirri sottili. Questa seconda differenza la fa anche il vapore: la soglia scende con il punto di rugiada, altrimenti in una notte afosa sembrerebbe tutto coperto. La neve in quota somiglia a una nube di gocce, e lì ci vuole un segnale più netto. Sotto una nube spessa di notte non si vede niente: valgono la memoria, sempre meno con le ore, e poi il modello.
- **Il suolo nudo di notte brilla da solo** (`nudo.js`, `livello` e `pulita` in `foto.js`). Un poco di quella prima differenza la danno anche sabbia, ghiaia e campi asciutti: niente l'acqua, poco le città, sulle colline moreniche del Garda quanto una nebbia sottile. `preparazione/suolo_nudo.py` lo ricava da 161 immagini notturne dal 1 ottobre al 21 dicembre 2026: due metà indipendenti delle notti si somigliano al 92 % attorno al Garda, al 90 tra i monti, al 33 nella bassa pianura, e dove si ripete poco conta poco. Il livello cambia anche da una notte all'altra (da 12 a 45 su 255) e lo dice l'immagine stessa, un terzo per volta: dove arriva una velatura il livello cala di colpo, e crederci del tutto farebbe comparire nubi al suo bordo. Tolto il suolo, quanto segnale serve per dire nube dipende dall'aria del modello: meno se è satura.
- **Una nube bassa che di notte non si vede più** (`resiste`, in `terra.js`). C'è ancora, troppo sottile per il satellite, o si è sciolta? Dipende da quanto tempo è passato (dopo 20 minuti c'era ancora 9 volte su 10, dopo due ore una su 10), da quanto è vicina quella che si vede ancora (a meno di 3 km 8 volte su 10, oltre 12 una su 20) e da quanto manca alla saturazione al suolo. 343 casi agli aeroporti e ai visibilimetri. La sera del 29 dicembre 2026 una nube si è formata sulla sponda est del Garda verso le 20 e si è sciolta verso le 21:50; la pagina alle 22:20 la teneva ancora.
- **Monti gelati che sembrano nubi.** Di notte una nube di ghiaccio tra 3000 e 6000 m si riconosce solo dal freddo, ma con un'inversione monti e conche innevate sono 5-7 °C più freddi dell'aria del modello, e una velatura quasi invisibile ne aggiunge 3-4: la sera del 29 dicembre 2026, dopo le 22:40, la soglia dei 9 °C faceva comparire nubi medie su mezzo Trentino. Sotto i 18 °C vale come nube solo se a quella quota l'aria del modello è almeno al 75 %: lo era in tutte e 13 le volte che un aeroporto riportava nubi medie o alte, quella sera stava al 60.
- **Alba e tramonto.** Fino a 5° di sole si guarda l'immagine al buio, poi quella con la luce, riportata alla luce piena. Con il sole basso una nube alta fa ombra a decine di chilometri, e la nebbia in ombra è scura come il suolo: lì un sereno non vale.
- **Nebbia al tramonto e di notte.** Con il sole sotto i 12° la nebbia riflette sempre meno, e nel cambio tra le due immagini il segnale delle gocce si annulla: il 29 dicembre 2026 la pagina la toglieva da Vigasio alle 15:45 e da quasi tutta la bassa pianura alle 16, mentre avanzava verso nord (a Villafranca la visibilità è scesa da 7 km a 1500 m tra le 16:20 e le 16:50, con vento da sud). Bastava un solo sguardo sbagliato per dimenticarla. Adesso di giorno è sereno solo il suolo davvero scuro (a 0,6 micron sotto 65, non 90: tra 65 e 90 una volta su quattro c'era nebbia; da febbraio ad agosto, 1561 cieli sereni agli aeroporti, il suolo sta sotto 65 98 volte su 100), al buio solo dove il segnale delle gocce manca del tutto, e dal tramonto in poi per togliere una nube bassa già vista ci vogliono due immagini di fila in cui si vede il suolo. Di notte la nebbia spariva 0,20 volte l'ora, e metà delle volte tornava entro un'ora e mezza; adesso 0,10, e torna quattro volte su dieci.
- **Posizione.** Il satellite sta sopra l'equatore e guarda di sbieco: una nube a 10 km appare 13,6 km più a nord-est di dov'è. Ogni nube si rimette al suo posto.
- **Quota delle nubi alte, dal moto.** Per ogni quota il vento di ICON-RUC dice di quanto una nube si sarebbe spostata; si prende la quota che fa combaciare meglio i bordi in un'ora di immagini, un riquadro di circa 75 km alla volta. Servono bordi da seguire e un vento che cambi salendo. È la quota a cui viaggiano, e da sola può sbagliare di un chilometro o due, soprattutto quando la nube sta quasi ferma sopra i monti.
- **Base e cima delle nubi alte, dall'umidità (`posa`, in `nubi.js`).** Una nube di ghiaccio sta solo dove l'aria è quasi satura rispetto al ghiaccio: vale lo strato umido di ICON-RUC (almeno il 95 %) più vicino alla quota del moto, d'accordo con quelli attorno entro 25 km. Prima la nube era un tanto sopra e sotto la quota del moto, e un terzo delle volte finiva tutta in aria secca. Contro 10 soffitti degli aeroporti militari l'errore medio della base passa da 1130 a 760 m; in sei radiosondaggi (24, 25 e 29 dicembre 2026) la parte della nube disegnata che sta in aria davvero satura passa dal 49 al 76 %.
- **Umidità dentro le nubi alte.** Dove il satellite vede la nube e il modello ha l'aria secca si corregge il modello: dentro la nube, sopra i 3000 m, l'aria diventa satura rispetto al ghiaccio. Così umidità, rugiada e vapore tornano con la nube disegnata. La percentuale è rispetto all'acqua, come ovunque: a −27 °C l'aria satura sul ghiaccio segna 77 %, perciò sotto −10 °C c'è accanto anche il valore sul ghiaccio. Contro gli stessi radiosondaggi l'umidità in quota sbaglia come prima (10 punti).
- **Quanto sono spesse le velature.** Una velatura sottile lascia passare il calore del suolo: quanto, lo dice la temperatura vista dal satellite, a confronto con quella della quota a cui viaggia. Nel cielo coperto conta così (se nell'infrarosso ferma il 6 % copre il 14, se ferma il 60 l'89), sulla mappa degli strati ha una tinta tenue e in 3D quasi non si vede. Controprova con la luce, in pianura dal 23 al 25 dicembre: la chiarezza a 0,6 micron, che nel conto non entra, sale da 68 dove lo spessore è sotto il 10 % a 159 dove è sopra il 90.
- **Quota delle nubi basse, dalla temperatura.** Sono quasi ferme e il moto non dice niente. La cima è dove la colonna di Aria ha la temperatura vista dal satellite ed è satura: con un'inversione la stessa temperatura si trova a più quote, e a scegliere è l'umidità. Se due quote vanno quasi altrettanto bene vale la più bassa. Quando la nube si intuisce soltanto, sotto un velo, la quota è quella dello strato di ICON-RUC.
- **Nebbia o nube media.** Di solito basta la temperatura: più fredda dell'aria a 3000 m vuol dire media. Con un'inversione forte no: il 26 dicembre 2026 a 3000 m c'era +1 °C, più che nella nebbia, e la nebbia della pianura risultava una nube a 3100 m con la base a 800. Se tra 2500 e 5000 m l'aria è asciutta vale come bassa finché non sembra 14 °C più fredda dell'aria vicino al suolo: sotto una velatura la cima della nebbia sembra più fredda di com'è, e dal 22 al 29 dicembre tra 4 e 14 °C era sempre una nube bassa (45 bollettini su 45). Per la quota della cima se ne contano al massimo 4, se il satellite lì non vede bene.
- **Base delle basse.** Dal satellite non si vede: è il primo livello saturo della colonna, con l'umidità corretta dalle stazioni vicino al suolo. Dove non è nebbia non comincia sotto la quota a cui l'aria del suolo, salendo, condensa: contro 99 soffitti degli aeroporti l'errore medio passa da 137 a 124 m.
- **Nebbia: la decide anche quello che si misura da terra (`terra.js`).** Di notte è fredda quasi come il suolo, e sotto altre nubi il satellite non la vede. La mattina del 29 dicembre 2026, sotto un velo spesso, la mappa metteva nebbia su quasi mezza regione mentre c'era solo in Polesine, nella bassa pianura e in Valbelluna. Adesso in ogni casella si parte da una probabilità: quella vista dal satellite (sempre meno con le ore), le nubi di ICON-RUC nei primi 160 m e i gradi che mancano alla saturazione nelle stazioni ufficiali vicine. I pesi sono una via di mezzo tra due misure: i sei giorni di nebbia di fine dicembre, con il satellite, e due inverni di aeroporti con ICON-D2 (69 000 ore), dove con aria satura e nebbia nel modello la nebbia c'era davvero 4 volte su 10. Poi si guarda dove la nebbia si misura: 12 visibilimetri dell'ARPAV, ogni 10 minuti, e gli aeroporti. Dove la misura non è d'accordo si corregge anche attorno (interpolazione ottimale degli scarti, solo alla stessa quota: più di metà entro 20 km, il resto è il tipo di giornata e vale per tutta la pianura); dove è d'accordo non cambia niente. Proprio dove si misura vale la misura, e nei 5-6 km attorno decide lo strumento. Nelle ore dopo la correzione svanisce: ne resta il 63 % dopo un'ora, il 46 dopo due, il 33 dopo tre.
- **Nebbia o nube bassa.** Da sopra sono uguali: il satellite vede solo la cima. La sera del 29 dicembre 2026 a Tribano e a Legnaro, a 20 km di distanza, il segnale era lo stesso (gocce, cima a 1-3 °C) e ICON-RUC metteva in tutti e due i posti una nube tra 400 e 700 m; ma a Tribano la visibilità era di 146 m, a Legnaro di 14 km, e la mappa scriveva nube bassa anche a Tribano. Adesso vicino a uno strumento decide lui, qualunque sia la base del modello. Conta anche quanto la cima è più fredda dell'aria al suolo, dove il satellite vede bene: sotto i 4 °C c'era nebbia 178 volte su 194, da 5 in su 5 su 72. Come regola unica però non fa meglio di quella che c'è (prende 97 nebbie su 100 invece di 92, ma ne mette di false 24 volte invece di 16): si usa solo per non chiamare nebbia una nube con la cima troppo fredda, come quel giorno a Portogruaro, dove si vedeva a 32 km. In quattordici notti d'autunno (5 novembre - 16 dicembre 2026) è lo stesso: con più di 6 °C c'era nebbia 19 volte su 512, con meno di 4 232 su 315. Sotto una cima fredda la nebbia resta solo dove è più probabile che no per tutto il resto.
- **Nube fredda che il modello non ha.** Nella notte sul 30 dicembre sul Garda e sul Veronese è arrivata una nube con la cima a -5 °C mentre ICON-RUC aveva l'aria asciutta: la mappa la metteva al suolo, gli aeroporti davano la base a 1200 m. Adesso in quel caso la quota viene dal freddo della cima: 550 m, più 55 per ogni grado di differenza con l'aria al suolo. Ricavata da 881 soffitti delle quattordici notti (errore medio 385 m) e provata su 14 del 29 sera, mai usati: 262 m.
- **Igrometri amatoriali.** Vicino alla saturazione possono segnare anche dieci punti in meno (in due giorni di nebbia uno su quattro non ha mai superato il 94 %), quindi non dicono dove l'aria è satura. Dicono dove è asciutta: con almeno 2 °C tra temperatura e rugiada la nebbia misurata entro 6 km c'era una volta su 61. Il 29 sera a Garda, sulla riva, ne mancavano 2,3 mentre le stazioni ufficiali sulle colline erano sature, e la nebbia la mappa la metteva lo stesso. Sulle 623 misure del 28 e 29 dicembre il risultato non cambia: giusta 87 volte su 100.
- **Nubi basse che il satellite non vede bene.** Se un velo le nasconde contano anche gli aeroporti e, con il sole sopra gli 8°, i 226 radiometri delle tre reti: dove arriva almeno tre quarti della radiazione del cielo sereno non ci sono (sotto il 55 % non dice niente, in mezzo conta un po'). Poca luce può essere un velo spesso, o l'ombra di un monte. Dove da 100 m dal suolo a 3000 m l'aria sta sotto l'88 % di umidità una nube non ci può stare: se il satellite l'ha vista, adesso o da poco, e al suolo l'aria è umida, allora è nebbia (lo era 31 volte su 33); se l'ha solo intuita sotto un velo, non c'è.
- **Nebbia sottile.** Quella che c'è ma il satellite non vede è segnata a parte in 3D, con un velo a righe, e non conta come cielo coperto.
- **Avanti nel tempo.** Le nubi alte si spostano con il vento alla loro quota, medie e basse restano ferme, e il modello conta sempre di più. Contro una catena di monti però le nubi alte non arrivano: salendo si formano, scendendo si dissolvono, e il bordo resta sulla cresta anche con 100 km/h. Perciò a ogni immagine si guarda se nell'ultima ora sono arrivate dove il vento le avrebbe portate: dove no, non si portano avanti. Lo stesso al contrario per le **nubi d'onda**: sottovento alle Alpi l'aria risale e una distesa di nubi alte comincia di netto e resta lì, perché si riforma di continuo ([EUMeTrain](https://resources.eumetrain.org/satmanu/CMs/LeeCl/print.htm), [Aeronautica Militare](https://www.meteoam.it/it/in-primo-piano/il-fenomeno-del-salto-idraulico-sulle-alpi)). Dove nell'ultima ora il vento non le ha portate via, restano: caselle giuste dopo 40 minuti da 87,7 a 89,5 %, dopo due ore da 80,8 a 83,2 (22-25 e 29 dicembre 2026); il 29, con l'onda, da 78 a 86 e da 55 a 76. Con vento forte arriva sulla mappa anche quello che sta oltre il bordo dell'immagine: lì vale il bordo, sempre meno, e subentra il modello.
- **Vento, temperatura e umidità in quota non si spostano con le nubi.** Provato il 29 dicembre 2026: corse di ICON-RUC di 3-12 ore prima, spostate finché le loro nubi alte coincidono con quelle viste, e confrontate con la corsa nuova tra 5 e 9 km. Peggiora sempre: con quella di 3 ore prima il vento da 0,6 a 0,9 m/s, la temperatura da 0,17 a 0,51 °C, il moto verticale medio su 8 km da 0,023 a 0,046 m/s. L'onda è legata ai monti e il modello la mette al posto giusto: in 24 ore con nubi alte spesse (24-25 e 29 dicembre) tra 4,5 e 11,5 km la sua aria era satura rispetto al ghiaccio, e al bordo sopravvento saliva 20 volte su 21. Anche i centri meteo che correggono il modello con le nubi del satellite cambiano acqua, vapore e temperatura, non il vento ([HRRR](https://repository.library.noaa.gov/view/noaa/53029/noaa_53029_DS1.pdf)).
- **Moto verticale in quota, tutti i punti del modello.** Le strisce dell'onda sono larghe 10-15 km: con un punto ogni 7 km e tre sole quote, nella sezione tra 5 e 9,5 km restava il 59-71 % della loro forza e la somiglianza con il modello era 0,62-0,90; leggendolo intero 82-89 % e 0,93-0,98 (tre momenti del 29 dicembre 2026). È più fedele al modello, non per forza alla realtà: tra una corsa e l'altra le strisce si spostano di 2-4 km, l'errore rispetto alla corsa di due ore dopo passa solo da 0,141 a 0,136 m/s, e con il disegno fine delle nubi viste dal satellite non combaciano in modo riconoscibile né prima né dopo.
- **Aeroporti e visibilimetri.** Visibilità, nebbia e base delle nubi dai bollettini METAR (`aeroporti.mjs`), e le visibilità dell'ARPAV, scritte sulla mappa sopra i colori delle nubi.

Controlli dal 22 al 25 dicembre 2026, con un'immagine di 25-34 minuti prima e senza le stazioni, che nella pagina correggono l'umidità vicino al suolo:

| | solo ICON-RUC | con il satellite |
|---|---|---|
| Aeroporti, 614 osservazioni: nube bassa o nebbia, sì o no | 81 % | 87 % |
| Lo stesso, distinguendo nebbia, nube bassa e sereno | 68 % | 73 % |
| Senza altre nubi sopra (310) | 87 % | 95 % |
| Con altre nubi sopra (304) | 76 % | 78 % |
| Soffitto oltre i 1500 m scritto dagli aeroporti militari (47): uno strato a quella quota | 19 % | 66 % |
| Nubi alte al posto giusto dopo 2 ore (area in comune su area totale) | 55 % | 73 % (66 % lasciandole ferme) |

Le regole sono state scelte in parte su questi stessi giorni. Per questo sono state provate anche su 13 giorni tra febbraio e agosto 2026, uno ogni due settimane, contro gli aeroporti, guardando la sola immagine:

| | ha ragione |
|---|---|
| Di giorno, sotto un velo, dice che c'è una nube | 474 volte su 559 |
| Di giorno, sotto un velo, dice che si vede il suolo | 279 su 302 (altre 280 volte non si pronuncia) |
| Di giorno, senza veli, dice nube | 272 su 285 |
| Di giorno, senza veli, dice sereno | 1561 su 1625 |
| Di notte, senza veli, dice nube | 352 su 379 |
| Di notte, senza veli, dice sereno | 1381 su 1405 |

La soglia del vapore, di notte, è stata scelta proprio su quei giorni: con quella di dicembre quattro notti serene su dieci sembravano velate, d'estate nove su dieci; adesso 3 su cento.

Con le misure da terra, dal 22 al 29 dicembre 2026 (sei giorni, 1247 controlli agli aeroporti e ai visibilimetri), togliendo ogni volta la stazione dove si controlla:

| | prima | con le misure da terra |
|---|---|---|
| Nebbia sì o no, giusta | 78 % | 87 % |
| Nebbia dove non c'è | 22 % | 10 % |
| Nebbia vera presa | 77 % | 81 % |
| Con altre nubi sopra: giusta | 69 % | 85 % |
| Con altre nubi sopra: nebbia dove non c'è | 37 % | 14 % |
| Nube bassa o nebbia, sì o no (800, solo aeroporti) | 85 % | 90 % |

Quella settimana la nebbia era ovunque e non si muoveva. In quattordici notti con la nebbia a pezzi e il cielo aperto sopra, dal 5 novembre al 16 dicembre 2026, solo satellite e memoria contro gli aeroporti (1665 controlli; ogni notte giudicata con le soglie scelte sulle altre tredici):

| | prima | senza il suolo nudo, e dimenticando a ragion veduta |
|---|---|---|
| Nube bassa o nebbia sì o no, giusta | 93 % | 96 % |
| Messa dove non c'è | 6 % | 3 % |
| Vera presa | 91,5 % | 92,5 % |

Con la stazione compresa, la mappa disegna 95 nebbie misurate su 100, e ne mette una dove si vede oltre i 3 km 3 volte su 100: quasi sempre è cambiata tra una lettura e l'altra.

Dal 22 al 25 le letture delle stazioni non ci sono più: al loro posto valgono temperatura e rugiada dello stesso aeroporto. Con pesi ricavati solo dai sei giorni si prendeva l'81 % delle nebbie, ma su due inverni, senza satellite, la nebbia detta era vera meno di una volta su due; così è vera 6 volte su 10.

**Limiti.** Una nebbia su cinque manca ancora. L'immagine del satellite ha 20-30 minuti: una nube che si scioglie resta sulla mappa almeno per quel tempo. Quanto brilla il suolo è misurato in autunno, e con la neve in pianura cambierà. Le regole per il tramonto sono provate davvero su un pomeriggio solo, il 29 dicembre 2026: nelle altre sere del confronto la nebbia stava quasi tutta sotto nubi alte. Lontano dai visibilimetri (Valbelluna, Trentino, Alto Adige) decidono umidità, satellite e modello: la mattina del 29 in Valbelluna dava nubi basse a 150 m dal suolo dove c'era nebbia. Le quote degli strati alti e medi sbagliano spesso di molte centinaia di metri.

Quota delle velature: la banda della sera del 23 dicembre viaggiava, secondo il moto, a 9300-10 000 m dalle 17:30 alle 20:20 (mediana dei riquadri, 18 immagini). Controprova: a quella quota la colonna è in media 1,4 °C più fredda della temperatura mediana della banda vista dal satellite, cioè circa 200 m. Per le nubi basse, cinque radiosondaggi: entro 50 m con il profilo del pallone, 60-160 m troppo bassa con quello del modello (tre casi), mentre la sola temperatura sbagliava di 250-850 m in quattro casi su cinque.

La scheda **Dati** dice a ogni giro quanto ICON-RUC va d'accordo con il satellite e la quota delle nubi alte nei due modi. Senza immagini si torna alle nubi del modello.

**EUMETSAT.** Le immagini elaborate degli strumenti ottici di MTG (composizioni a colori e singoli canali) sono dati "Core": libere, CC BY 4.0, senza chiave ([politica dei dati](https://www-cdn.eumetsat.int/files/2026-01/45173%20-%20Data_Policy.pdf), art. 4 e 5, allegato II). La pagina chiede due o tre immagini piccole ogni 10 minuti, mai la stessa due volte; GitHub una alla volta. Fino al 25 dicembre 2026 la fonte era il prodotto MTG-CPP di KNMI, che ha una quota oraria comune a tutti e spesso rifiutava.

## Radar: l'ora prima e l'ora dopo

Nel livello Precipitazioni si sceglie la pioggia caduta negli ultimi 15, 30, 45 o 60 minuti e quella attesa nei prossimi; il triangolo fa scorrere le immagini da un'ora fa a un'ora dopo. Nella scheda di un punto ci sono le barre ogni 5 minuti e gli stessi accumuli (`nowcast.js`, `moto.js`). La Protezione Civile dà una cumulata di un'ora, rifatta ogni ora; questa si rifà a ogni immagine.

- **Quanto arriva davvero** (`sito/js/suolo.js`). Sotto il fascio, dove l'aria è secca, gocce e fiocchi evaporano: √I al suolo = √I al fascio − 0,16 · D, con D i g/m³ che mancano alla saturazione sommati sui km dal fascio al suolo (colonne del modello). Una pioggia debole sparisce, una forte arriva. Il 24 dicembre 2026, 828 ore con eco su pluviometri dell'Alto Adige e del Veneto: con D > 1 dice bene se piove nel 78 % delle ore in Alto Adige (prima 60) e nel 72 % in Veneto (prima 55); ore di pioggia inesistente 42 invece di 111, ore di pioggia mancate 24 invece di 4. Lo stesso numero va bene per le due reti prese separate. Con aria umida, e il 18-20 dicembre, non cambia quasi niente. È un solo giorno di aria secca: da ricontrollare.
- **Tempo di caduta.** Il radar vede la pioggia in quota. In Alto Adige quello che vede arriva al pluviometro circa 10 minuti dopo entro 30 km dal radar del Macaion e circa 25 oltre i 45 (da 15 a 40), dove il fascio passa più alto. L'altezza del fascio si calcola dal rilievo e dalla posizione dei radar (`preparazione/fascio.mjs`); la neve scende a 1,5 m/s fino allo zero termico, la pioggia a 5,5. Errore sul ritardo 6 minuti, contro 8,5 di un ritardo uguale per tutti.
- **Pluviometri vicini.** Il rapporto tra quanto hanno misurato nell'ultima ora e quanto ha visto il radar sopra di loro corregge la mappa attorno, su una quindicina di chilometri. Conta quanto è fresca la lettura: dopo mezz'ora aiuta ancora, dopo un'ora non più. Si scartano i pluviometri che non vanno d'accordo con i vicini e, sotto i 2 °C, quelli amatoriali, che non sono riscaldati e non vedono la neve.
- **Moto degli echi.** Prima di cercarlo si toglie la media dell'ultima ora, cioè la pioggia che insiste sui rilievi: quella ferma inganna il confronto e il 20 dicembre, per otto ore, dava 0 km/h con gli echi che andavano a 80.
- **Ora dopo.** La parte ferma resta, l'altra si sposta. Quanto conta la parte ferma lo decide la mezz'ora appena passata: con i rovesci isolati si sposta tutto.

Controlli sulle piogge del 18-20 dicembre 2026, con 494 immagini e 61 pluviometri dell'Alto Adige che misurano ogni 5 minuti, nascosti uno alla volta. Volte su 100 in cui l'accumulo era tra la metà e il doppio del vero (quando ne erano caduti almeno 0,2 mm):

| | 15 min | 30 | 45 | 60 |
|---|---|---|---|---|
| Caduti, solo radar | 62 | 61 | 62 | 63 |
| Caduti, con i vicini appena letti | 72 | 72 | 74 | 76 |
| Caduti, con i vicini letti 25 minuti prima | 66 | 67 | 69 | 72 |
| Attesi, con la regola di prima (metà fermo e metà spostato) | 61 | 58 | 57 | 56 |
| Attesi, adesso, vicini appena letti | 68 | 65 | 66 | 67 |
| Attesi, adesso, vicini letti 25 minuti prima | 65 | 63 | 64 | 65 |

Errore tipico a un'ora: caduti da 0,47 a 0,33 mm, attesi da 0,52 a 0,42.

"Arriva verso le", nella scheda di un punto, contro il radar vero (7567 annunci): se dice entro 20 minuti arriva 85 volte su 100, tra 20 e 40 minuti 72, oltre 50, e allora scrive "forse". Sul minuto sbaglia di solito di 5. Delle piogge arrivate davvero ne aveva annunciate 70 su 100. "Smette verso le": giusto 86 volte su 100.

Sono due piogge larghe d'inverno in montagna: con i temporali e in pianura non è ancora provato, e le regole sono state scelte e controllate sugli stessi giorni.

## Temporali

Dai profili ricostruiti (stazioni in basso, ICON-D2-RUC in quota, fino a 15 km) si calcolano, casella per casella ogni 2 km e per ogni ora mostrata:

| | |
|---|---|
| CAPE, CIN | spinta e freno di una bolla d'aria. ML: aria media dei primi 500 m, quella della mappa. MU: la più instabile dei primi 3 km. SB, solo nella scheda: l'aria al suolo, come la misurano le stazioni |
| Lifted index | quanto la bolla è più calda dell'aria attorno a 500 hPa, con il segno meno. Sulla mappa la bolla più instabile. Dice qualcosa anche quando il CAPE è zero |
| Theta-e | temperatura potenziale equivalente: calore e vapore insieme. Si vede a ogni quota e nelle sezioni; dove cala salendo l'aria è pronta a rovesciarsi |
| Convergenza | dove l'aria dei primi 500 m si ammassa e deve salire: è lì che un temporale può partire. Lisciata su circa 6 km |
| Condensazione (LCL) | dove condensa l'aria dei primi 500 m se qualcosa la spinge su, in metri dal suolo. Teorica: non dice che lì c'è una nube |
| Shear 0-6 km (DLS) | differenza di vento tra 6 km e il suolo: sopra 15-20 m/s il temporale può organizzarsi. Nella scheda anche 0-1 (LLS) e 0-3 km |
| Elicità 0-3 km (SRH) | quanto il vento gira salendo rispetto a un'eventuale supercella che si muove secondo Bunkers. Nella scheda anche 0-1 km e l'odografo: il cerchio bianco è come si muoverebbe un'eventuale supercella |
| WMAXSHEAR | radice di 2 × CAPE (MU) per lo shear 0-6 km |
| Gradiente 700-500 hPa | di quanti gradi scende la temperatura ogni km in quota |
| Acqua precipitabile | tutto il vapore della colonna, in mm |
| DCAPE, solo nella scheda | spinta verso il basso di un rovescio: aria tra 700 e 500 hPa raffreddata dalla pioggia. Alto vuol dire raffiche forti |
| Temperatura d'innesco, solo nella scheda | quella che serve al suolo perché l'aria salga da sola fino a fare la nube |

I conti usano la temperatura virtuale e una salita satura senza ghiaccio. Controlli fatti:

- cinque sondaggi noti (4 maggio 1999 in Oklahoma e quelli teorici di Weisman e Klemp) contro MetPy: CAPE entro il 3 %, CIN entro 7 J/kg, lifted index entro 0,1 °C, elicità entro il 4 %, DCAPE entro l'1 %;
- 5200 profili di ICON-D2 in tre giornate di temporali (15 e 16 luglio 2026, 6 luglio 2025) contro il CAPE calcolato dal modello stesso: correlazione 0,95-0,98, ma qui viene più alto di circa 200-250 J/kg in media; zero termico entro una ventina di metri;
- radiosondaggio di Rivolto del 23 dicembre 2026 alle 13 contro la colonna di Aria di un'ora e mezza prima: zero termico 1701 e 1610 m, acqua 10,6 e 11,5 mm, lifted index 7,1 e 6,1 °C, shear 9,9 e 11,1 m/s.

Dicono se l'ambiente è adatto, non dove e quando scoppia il temporale. Con valori estivi veri, misurati dalle stazioni, non sono ancora stati provati.

## Stazioni

Un elenco unico: la rete Meteo4, che comprende le amatoriali, ARPAV, Alto Adige e una parte di Meteotrentino, e per quelle ufficiali anche la loro rete, letta alla fonte. A parità di ora i valori sono gli stessi (28 dicembre 2026: temperatura uguale in 212 stazioni su 212 dell'ARPAV, 90 su 90 dell'Alto Adige, 39 su 39 di Meteotrentino): cambia quando arrivano. Di ogni grandezza vale la lettura più recente, con la sua ora.

| Rete | Chi la legge | Che cosa dà |
|---|---|---|
| ARPAV | la pagina, a ogni aggiornamento; umidità, vento, visibilità e radiazione attraverso la raccolta | tutto, ogni 10 minuti |
| Meteo Alto Adige | la pagina, a ogni aggiornamento | tutto, ogni 10 minuti |
| Meteotrentino | la pagina, attraverso il ponte: il suo sito non permette a un'altra pagina di leggere il file con tutte le stazioni | tutto, quasi sempre ogni 30 minuti |

Il ponte è un piccolo programma su Cloudflare (`ponte/ponte.js`): passa quel file così com'è, solo a questa pagina, e lo chiede a Meteotrentino al massimo ogni due minuti. Se non risponde c'è la copia che GitHub fa a ogni giro.

La raccolta sta nello stesso programma. Umidità, vento, visibilità e radiazione di tutte le stazioni insieme ARPAV li dà solo all'ora piena; ogni 10 minuti li dà una stazione alla volta, in una tabella di due giorni da mezzo megabyte, che rifà tra il minuto 3 e il minuto 5 di ogni decina con le letture di 5-15 minuti prima. La raccolta legge le 185 tabelle appena sono rifatte, una volta per tutti i visitatori e solo mentre qualcuno guarda la pagina: ci mette una decina di secondi e ne passa le ultime righe, meno di 10 KB in tutto. Chi arriva quando non c'è nessun altro vede per una ventina di secondi i valori dell'ora piena; se la raccolta non risponde restano quelli. A parità di ora i valori sono gli stessi: alle 9 del 29 dicembre 2026 vento uguale in 159 stazioni su 159, umidità in 173 su 173.

La pagina rilegge tutto due volte ogni 10 minuti, subito dopo che le reti hanno pubblicato. Al minuto 2:20 di ogni decina: l'Alto Adige ha pronto il suo elenco al minuto 1, Meteotrentino il file al 2, ogni quarto d'ora. Al 6:40: le tabelle di ARPAV sono pronte al minuto 4:40 e l'elenco delle temperature al 6:30 (orari misurati il 29 dicembre 2026).

Alle 00:33 del 29 dicembre l'età mediana delle letture era 13 minuti per ARPAV, 13 per l'Alto Adige e 3 per Meteotrentino; in Meteo4, nello stesso momento, 32 minuti per tutte e tre. Umidità e vento di ARPAV, alle 10:27, avevano 17 minuti, e 7 dove la stazione aveva già mandato la lettura dopo; nell'elenco dell'ora piena 27, che crescono fino a 75 prima di quello nuovo. Quando si apre la scheda di una stazione di Meteotrentino si chiede alla rete l'ultima lettura di quella sola, che arriva ogni 10-15 minuti; per una dell'ARPAV si fa solo se la raccolta non ha risposto.

L'umidità misurata a un'altra ora non si mette insieme alla temperatura di adesso: resta il vapore di allora, e l'umidità si ricalcola. Dalle reti entrano anche le stazioni che in Meteo4 non ci sono: 63 trentine (nei loro posti, il 23 dicembre, la mappa sbagliava di 1,8 °C) e una dozzina tra ARPAV e Alto Adige, quasi tutte in quota. La stessa stazione si riconosce da posto, quota e nome e non entra due volte; il codice resta quello di Meteo4, perché la storia della stazione è sotto quello. Dodici stazioni che in Meteo4 sono nel posto o alla quota sbagliata (Cittadella a 8 km, Crosara a 20 m invece di 429) prendono quelli dati dalla loro rete. Se Meteo4 non risponde si va avanti con le reti. Una stazione ufficiale non torna a una lettura più vecchia di quella che aveva: serve ogni notte, perché dopo mezzanotte l'elenco delle ultime temperature di ARPAV riparte vuoto per circa un quarto d'ora.

**Umidità.** Il valore usato non supera mai il 97 %, come nella mappa della neve. Vicino alla saturazione i sensori non sono confrontabili: in cinque giorni di dicembre metà delle Davis non ha mai superato 97, mentre quasi tutte le ufficiali sono arrivate a 100. E 100 è troppo: quando una stazione lo segna, gli aeroporti vicini misurano in media 96-98 %. Con il tetto lo scarto dagli aeroporti passa da +1,4 a +0,2 % e le stazioni vanno più d'accordo tra loro (vapore a stazione nascosta da 0,390 a 0,377 g/kg); nella nebbia vera però si sta un po' bassi, di circa 1 %. Sulle icone resta la lettura originale.

I giri di GitHub sono chiesti ogni 5 minuti, il minimo, perché GitHub ne fa slittare o saltare parecchi: a chiederne quattro all'ora, tra il 26 e il 28 dicembre 2026 ne sono partiti due. Uno ogni quarto d'ora è completo; gli altri sono leggeri e prendono solo quello che è appena uscito (Meteotrentino, satellite, corsa nuova del modello), così a Meteo4 non si chiede più di prima e una lettura non conta tre volte. Oltre 85 minuti una lettura non si usa. Una lettura vecchia di più di 12 minuti si porta a adesso con parte del cambiamento visto dal modello: su letture di 30-70 minuti, in una notte, l'errore passa da 0,68 a 0,61 °C.

## Controllo qualità delle stazioni

**Troppo diverse dalle vicine.** Una temperatura oltre 5 °C diversa da quella attesa (o quattro volte l'errore tipico) non si toglie: conta poco per i dintorni, ma la stazione resta e la mappa la segue per un paio di km, alla stessa altezza. Quasi sempre è vera: il 27 dicembre 2026 Gargazzone era a 3,2 °C e 100 % con il föhn già arrivato a Merano (11,6). Si toglie solo oltre i 12 °C. Nascondendo le stazioni, 5649 letture dal 22 al 24 dicembre, l'errore altrove resta 1,35 °C.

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

Ce ne sono due versioni. Quella che si guarda, nella scheda **Zone fredde**, è fissa e fine: circa 13 m, dal terreno TINITALY a 10 m, con le conche chiuse calcolate una per una: circa 3000 sono profonde più di 5 m. Dentro la provincia di Verona il dettaglio è quello della mappa v8, dal terreno LiDAR; dove ci sono entrambe le forme più piccole di 400 m si somigliano (correlazione 0,82), ma le doline qui sono un po' meno fredde (-7,6 °C dove la v8 ne dà -10,1). Il terreno a 10 m non vede le doline più piccole. Quella che entra nella ricostruzione in diretta è a 160 m, descritta qui sotto.

È la mappa teorica della provincia di Verona (v8) allargata a tutto il territorio. In più tiene conto dell'aria fredda che scivola e riempie le valli: una simulazione di 8 ore di notte serena su tutto il rilievo. Il peso di ogni regola è stato scelto sulle minime vere di 292 stazioni (ARPAV 2025-2026, Alto Adige 2026), poi controllato su zone lasciate fuori dalla scelta. Dentro la provincia di Verona il dettaglio fine resta quello della v8. Attorno alle stazioni (circa 12 km, a quote simili) la mappa è poi avvicinata alle minime misurate.

Vale solo per notti serene e calme, quindi non è mai sommata così com'è: a ogni giro le stazioni dicono quanto è accesa, zona per zona. 0 = spenta, 1 = notte serena e calma tipica. La parte mite (coste e cime) non si aggiunge dove il posto sporge dal terreno del modello, che lì è già nell'aria libera.

| Errore sulla minima in una stazione nascosta | senza | con |
|---|---|---|
| 77 notti serene | 2,3 °C | 1,8 °C |
| 88 notti intermedie | 1,9 °C | 1,6 °C |
| 91 notti coperte | 1,3 °C | 1,1 °C |

In diretta, nella notte tra il 22 e il 23 dicembre 2026 con cielo in parte coperto (sei momenti, circa 560 stazioni nascoste una alla volta): da 1,5 a 1,4 °C, con ICON-D2-RUC da solo a 1,9. Nelle 10 stazioni in conca: da 1,8 a 1,3 °C.

## Come ragiona

1. **Modello.** Ogni ora GitHub scarica ICON-D2-RUC (2 km) su 32 livelli dal suolo a 15 km (sopra i 4000 m un punto ogni tre; il moto verticale invece intero, a tutte le quote fino a 14 km), l'ora in corso e le due dopo sempre dalla corsa più recente. Se manca usa ICON-D2. Ogni 3 ore rifà anche lo sfondo delle 24 ore successive.
2. **Stazioni.** Ogni stazione dice di quanto il modello sbaglia lì. La correzione si propaga dove c'è la stessa aria: lungo la valle, o oltre il valico se l'aria può arrivarci, a quote simili e senza uno strato stabile in mezzo.
3. **Terreno.** Il vento corretto viene adattato al rilievo in modo che l'aria non entri nella roccia e non si crei né sparisca. Dove è stabile salire costa, quindi gira attorno; dove è rimescolata scavalca. Celle di 2 km su tutta la zona, 500 m in quella inquadrata. Vicino al suolo l'ultima parola è degli anemometri: la mappa passa entro circa 1 km/h da ogni misura. **Con vento debole** velocità e direzione si leggono a parte (`quiete`): la prima non supera quella delle stazioni vicine, zeri compresi, la seconda in pianura è quella degli anemometri che girano. Prima, tra stazioni ferme, restava un avanzo del conto di 1-3 km/h con una direzione che nessuno misurava. Nascondendo le stazioni in otto momenti del 23 e 24 dicembre 2026 l'errore resta uguale (3,6 km/h in pianura, direzione da 24° a 23°) e le frecce che nessun anemometro vicino conferma si dimezzano quasi, dall'1,2 allo 0,7 %. Lo stesso per la temperatura, entro un paio di km e a quota simile: scarto tipico 0,4 °C in pianura, 0,6 in collina, 1,7 oltre i 1000 m (conche comprese).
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
- **Precipitazioni**: le stesse della [mappa della neve](https://nicoladallap-ops.github.io/neve-nord-italia/).
- **Quota neve** (`sito/js/fusione.js`): non più una soglia fissa di bulbo umido, ma quanta neve fonde lungo la colonna che si vede nella scheda, per adesso, per le ore passate e per quelle dopo (il grafico delle 24 ore lo prepara il giro su GitHub, `preparazione/quotaneve.mjs`). Energia di fusione sul bulbo umido, metà fusa a 4 J/kg: con il gradiente normale è come +1,1 °C, ma in una colonna quasi isoterma o sotto una lama calda la neve sparisce anche con mezzo grado. La mattina del 31 dicembre 2026 in Val di Non la soglia fissa dava neve fino a 300-500 m con 0,5-1 °C da 650 a 1300 m, cioè pioggia o mista. Controllo con i sensori della neve al suolo, dalle 4 a mezzogiorno di quel giorno: dove i due metodi danno un risultato diverso di almeno 1 cm il nuovo è più vicino in 10 stazioni su 11 (la neve a terra si assesta e un po' fonde, quindi la prova è indicativa). La fascia rosa va dal 20 all'80 % fuso, di solito 130 m di dislivello: è la mista vera, senza il margine d'errore (0,3 °C spostano la quota di 50 m con aria normale, fino a 300 m quando la colonna è quasi isoterma). La parte fusa si media sulle colonne attorno (cadendo, il fiocco si sposta di qualche chilometro), ma solo dove lì c'è aria e non montagna: così la mappa segue la colonna della scheda con uno scarto tipico del 9 %. È rosso dove quello che è fuso, tutto o in parte, trova al suolo un bulbo umido sotto zero e quindi gela; non sulle cime che sporgono dal terreno del modello, che stanno già nella loro aria libera (`Motore.gelo`). Colore pieno dove precipita (da 0,1 mm/h circa), un velo dove è asciutto.
- **Radar** (`sito/js/eco.js`): riflettività massima sulla verticale (VMI) della Protezione Civile, 0-255 = 0-60 dBZ, letta dal browser dalle stesse tessere (livello 7, circa 0,85 km: più fini non ce ne sono). La scheda grafica le interpola con una curva di Mitchell e colora a scatti di 5 dBZ con la scala NWS. La Protezione Civile taglia tutto sotto i 10 dBZ: attorno agli echi si ricostruisce un pendio sotto il taglio, così il bordo non esce a gradini. Fondo scuro: la mappa stradale si rovescia e la scena ci si somma sopra.
- **Precipitazioni di adesso**: radar della Protezione Civile, intensità al suolo. La scala (0,294 mm/h per unità sotto il fascio) viene dai pluviometri, e poi si toglie quello che evapora prima del suolo. Per le 3 ore dopo il radar viene portato avanti, metà spostato e metà fermo, e mescolato sempre di più ai modelli: a un'ora la somiglianza con il radar vero è 0,53 invece di 0,42 (42 momenti del 18-20 dicembre 2026). L'ora prima e l'ora dopo, di 5 minuti in 5 minuti, seguono le regole qui sotto.

## Quanto fidarsi

Il 22 dicembre 2026 alle 21:33, con aria calma e umida:

| Errore tipico | modello da solo | stazioni da sole | Aria |
|---|---|---|---|
| Temperatura (562 stazioni) | 1,5 °C | 1,2 °C | 1,1 °C |
| Vapore (509) | 0,65 g/kg | 0,37 g/kg | 0,36 g/kg |
| Vento (270 ufficiali) | 5,8 km/h | 5,3 km/h | 4,8 km/h |

Il numero aggiornato è nella pagina, la media di ogni giorno in `registro_errori.csv`.

**Limiti.** Sopra i 3000 m non ci sono quasi stazioni: lì è ICON-RUC, e il peso delle stazioni lo dice. Con vento debole il guadagno è piccolo: dire sempre "calma" sbaglierebbe di 5,4 km/h. L'adattamento del vento al terreno finora non ha migliorato né peggiorato la prova, ma è stato controllato solo con vento debole: le giornate ventose vengono messe da parte (`dati-prova`) per regolarlo su casi veri. Tra una stazione e l'altra è una ricostruzione, non una misura. Valli più strette di 500 m, raffiche e temporali singoli non ci stanno. Una mappa della nebbia non c'è perché non reggerebbe: dal 1° al 23 dicembre 2026, su 5710 ore in dodici aeroporti, ICON-D2 ha preso il 57 % delle ore con meno di 1 km di visibilità, ma il 71 % dei suoi avvisi era falso. Quattro modelli insieme danno invece una probabilità sensata: se nessuno la vede c'è nell'1 % dei casi, se la vedono in tre nel 38 %, in quattro nel 66 %.

## Com'è fatto

| | |
|---|---|
| `preparazione/scarica_sfondo.py` | scarica e riduce ICON-RUC |
| `preparazione/previsione.py`, `modelli.py`, `fredde.py`, `modelli.json` | previsione al suolo a più modelli, lettore dei file, zone fredde imparate, errori di partenza |
| `preparazione/satellite.py` | scarica le immagini del satellite che mancano; le ultime le legge la pagina |
| `preparazione/giro.mjs`, `nubi.mjs`, `aeroporti.mjs` | fotografa le stazioni, ne controlla la qualità, misura gli errori, elabora le immagini del satellite, legge i bollettini degli aeroporti, scrive l'indice |
| `preparazione/versione.sh` | mette la versione negli indirizzi dei programmi, così dopo un aggiornamento il browser non mescola pezzi vecchi e nuovi |
| `preparazione/barometri.json` | errore fisso di partenza di 228 barometri, misurato il 22 e 23 dicembre 2026 |
| `esclusioni.json`, `qualita.json` | esclusioni scritte a mano; quello che il controllo automatico ha imparato |
| `sito/js/` | lettura delle stazioni (`stazioni`, `reti`), motore (`analisi`, `ricostruisci`, `flusso`, `dinamica`, `fatti`, `qualita`, `miscela`, `pioggia`, `moto`, `temporali`, `pressione`, `foto`, `nubi`, `terra`, `satellite`) e pagina (`vista`, `nuvole`, `teli`, `trame`, `grafici`, `icone`, `spiega`, `cerca`, `app`) |
| `preparazione/zone_fini.py` | fatto una volta: zone fredde a 13 m e rilievo a 55 m dal terreno a 10 m |
| `sito/fissi/` | rilievo e zone fredde a 160 m, `rilievo/` a 55 m e `zone/` a 13 m a riquadri, laghi, fiumi, località, libreria 3D, caratteri |
| `ponte/ponte.js` | il ponte per il file di Meteotrentino e la raccolta delle tabelle ARPAV: sta sul Cloudflare di Nicola, con il nome `ponte-stazioni`; questo è il testo pubblicato lì |
| `prove/prova.mjs` | prove con soluzione nota: `node prove/prova.mjs` |
| `.github/workflows/aggiorna.yml` | aggiornamento (un giro chiesto ogni 5 minuti) e pubblicazione; quali giri sono completi lo decide `preparazione/ritmo.mjs` |

## Diritti

© 2026-2027 Nicola Dalla Pegorara. Tutti i diritti riservati su codice, testi e grafica originali: per riusarli serve il suo permesso scritto ([LICENSE](LICENSE)). Dati, librerie e caratteri di altri mantengono le loro licenze, elencate qui sotto.

## Fonti

Stazioni: Meteo4; ARPAV e Meteotrentino, Provincia autonoma di Trento (CC BY 4.0); Meteo Alto Adige, Provincia autonoma di Bolzano (CC0). Letture controllate ed elaborate. Modelli: Deutscher Wetterdienst (ICON-D2, ICON-D2-RUC), MeteoSvizzera (ICON-CH1), ItaliaMeteo-ARPAE (ICON-2I), Météo-France (AROME), GeoSphere Austria (C-LAEF), via Open-Meteo dove indicato. Radar: Dipartimento della Protezione Civile (CC BY-SA 4.0). Nubi: immagini MTG di EUMETSAT ([EUMETView](https://view.eumetsat.int/), CC BY 4.0), elaborate da Aria; contiene dati Meteosat di EUMETSAT modificati, 2026. Aeroporti: bollettini METAR da NOAA Aviation Weather Center (dati pubblici). Copertura del suolo: ESA WorldCover (CC BY 4.0). Rilievo: Copernicus DEM; TINITALY 1.1, INGV (CC BY 4.0, doi:10.13127/tinitaly/1.1). Mappa dall'alto: © OpenStreetMap e chi vi contribuisce (ODbL), riquadri di tile.openstreetmap.org, chiesti solo per la zona che si sta guardando. Località: GeoNames (CC BY 4.0). Librerie: three.js (MIT), Leaflet (BSD 2). Carattere: Barlow (OFL).
