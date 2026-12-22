set -x
mkdir -p uscita
cp -r sito/dati/stazioni uscita/stazioni 2>/dev/null; cp sito/dati/qualita.json sito/dati/storico.json uscita/ 2>/dev/null
python studio/modelli.py | tee uscita/modelli.txt
python studio/archivio.py | tee uscita/archivio.txt
python studio/ingressi.py | tee uscita/ingressi.txt
ls -la uscita
