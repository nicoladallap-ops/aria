set -x
mkdir -p uscita
ls cache sito/dati | head -40
time python preparazione/previsione.py 2>&1 | tee uscita/previsione.txt
time python preparazione/previsione.py 2>&1 | tee uscita/previsione2.txt
du -sh cache/modelli; cp sito/dati/futuro.bin sito/dati/futuro.json sito/dati/modelli.json uscita/
