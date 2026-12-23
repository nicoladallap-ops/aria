set -u
mkdir -p uscita/dati uscita/nuovi
U=https://nicoladallap-ops.github.io/aria/dati
# dati pubblicati adesso, per le prove
curl -sf "$U/indice.json" -o uscita/dati/indice.json
curl -sf "https://www.meteotrentino.it/wp-content/uploads/jsonfiles/mappahome.json" -A "aria (prova; github.com/nicoladallap-ops/aria)" -o uscita/nuovi/mt.json -D uscita/nuovi/mt_intestazioni.txt; echo "meteotrentino $?"; ls -la uscita/nuovi
(cp -r sito/dati/. uscita/dati/ 2>/dev/null; true)
python studio/metar.py > uscita/nuovi/metar.txt 2>&1 || true
python studio/tinitaly.py > uscita/nuovi/tinitaly.txt 2>&1 || true
cat uscita/nuovi/*.txt | tail -60
