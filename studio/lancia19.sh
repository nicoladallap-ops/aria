set -u
d=uscita/$1; mkdir -p $d/grezze $d/sfondo
cp -r sito/dati/nubi sito/dati/stazioni sito/dati/indice.json sito/dati/trentino.json $d/ 2>/dev/null
cp cache/satellite/* $d/grezze/ 2>/dev/null
for f in $(ls sito/dati/sfondo | grep -E '^20261224|^2026122500|quote'); do cp sito/dati/sfondo/$f $d/sfondo/; done
if [ "$1" = sera ]; then sed "s#uscita/notte#$d#g" studio/metar4.py > /tmp/metar5.py; python -u /tmp/metar5.py > $d/metar.txt 2>&1; cp sito/dati/futuro.bin sito/dati/futuro.json sito/dati/modelli.json sito/dati/neve.bin sito/dati/qualita.json sito/dati/storico.json $d/ 2>/dev/null; fi
echo "== $1"; ls $d/grezze | tr '\n' ' '; ls $d/nubi | tr '\n' ' '; ls $d/sfondo | tr '\n' ' '
