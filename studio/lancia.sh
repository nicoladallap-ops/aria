set -x
mkdir -p uscita/sfondo uscita/stazioni
cp sito/dati/sfondo/*.bin uscita/sfondo/; cp sito/dati/stazioni/*.json uscita/stazioni/; cp sito/dati/qualita.json uscita/
python studio/arpav.py | tee uscita/arpav.txt
ls -la uscita uscita/sfondo
