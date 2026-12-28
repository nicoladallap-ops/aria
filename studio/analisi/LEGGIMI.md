# Analisi del 28 dicembre 2026

Script usati sui dati scaricati dagli studi di questo ramo (cartelle locali `/tmp/sd`, da cambiare per rifarli).

- `margini.py`: temperatura delle stazioni di pianura della Lombardia secondo la distanza dal bordo della nebbia vista dal satellite. 54 istanti di 23 notti tra ottobre e dicembre 2026. Vicino al bordo (da 6 km fuori a 4 dentro) 1,40 ± 0,84 °C meno che oltre 15 km fuori, a pari quota (18 notti su 21); 1,41 ± 0,50 °C meno che oltre 12 km dentro, tolto il solito di ogni stazione nelle notti serene (14 su 16).
- `palloni.py`: 4062 sondaggi notturni con aria satura al suolo (6 stazioni, IGRA, 2000-2026). Il punto più freddo della nebbia è in alto, di almeno 0,2 °C, nell'1-3 % dei casi se è spessa meno di 50 m, 9 % tra 50 e 80, 31 % tra 80 e 120, 58 % tra 120 e 170, 72 % tra 170 e 250, 80 % tra 250 e 400, 93 % oltre.
- `tetti_milano.py`: la stazione sul tetto di Brera rispetto alle altre di Milano, con nebbia a Linate (36 istanti) e senza (20): nessuna differenza misurabile.
- `coperchio.mjs`, `coperchio.py`: numero di Richardson del coperchio e freddo perso dal cuscino nelle due ore dopo. 336 casi, nove tagli, 23-28 dicembre: sotto 4 cala di oltre un terzo nel 47 % dei casi, sopra nel 19 % (differenza tra 16 e 42 punti).
