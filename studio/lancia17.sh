set -u
mkdir -p uscita/notte2/grezze uscita/notte2/sfondo
ARIA_DATI=uscita/notte2 python -u studio/aeroporti.py 2>&1 | tee uscita/notte2/aeroporti.txt
python -c "import json; [print(a) for a in json.load(open('uscita/notte2/aeroporti.json'))['st']]" | tee -a uscita/notte2/aeroporti.txt
sed -i 's#uscita/notte/#uscita/notte2/#g; s#"uscita/notte"#"uscita/notte2"#' studio/metar4.py; python -u studio/metar4.py > uscita/notte2/metar.txt 2>&1
cp -r sito/dati/nubi sito/dati/stazioni sito/dati/indice.json sito/dati/trentino.json uscita/notte2/ 2>/dev/null
cp cache/satellite/* uscita/notte2/grezze/ 2>/dev/null
for f in $(ls sito/dati/sfondo | grep -E '^2026122[45]|^20261223(20|21|22|23)|quote'); do cp sito/dati/sfondo/$f uscita/notte2/sfondo/; done
ls uscita/notte2 uscita/notte2/grezze uscita/notte2/nubi | tail -80
