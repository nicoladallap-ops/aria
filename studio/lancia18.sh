set -u
mkdir -p uscita/notte3/grezze uscita/notte3/sfondo
cp -r sito/dati/nubi sito/dati/stazioni sito/dati/indice.json uscita/notte3/ 2>/dev/null
cp cache/satellite/* uscita/notte3/grezze/ 2>/dev/null
for f in $(ls sito/dati/sfondo | grep -E '^2026122[45]|^20261223(20|21|22|23)|quote'); do cp sito/dati/sfondo/$f uscita/notte3/sfondo/; done
sed "s#uscita/notte#uscita/notte3#g" studio/metar4.py > /tmp/metar5.py; python -u /tmp/metar5.py > uscita/notte3/metar.txt 2>&1
ls uscita/notte3/grezze | tail -5
