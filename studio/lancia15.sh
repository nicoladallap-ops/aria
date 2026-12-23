set -u
mkdir -p uscita/notte
cp -r sito/dati/nubi sito/dati/stazioni sito/dati/indice.json uscita/notte/ 2>/dev/null
mkdir -p uscita/notte/grezze uscita/notte/sfondo; cp cache/satellite/* uscita/notte/grezze/ 2>/dev/null
for f in $(ls sito/dati/sfondo | grep -E '^20261223(19|20|21|22|23)|^20261224(00|01|02|03)|quote'); do cp sito/dati/sfondo/$f uscita/notte/sfondo/; done
ls -la uscita/notte uscita/notte/grezze | tail -60
