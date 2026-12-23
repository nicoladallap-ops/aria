set -u
mkdir -p uscita/nuovi uscita/dati
timeout 1500 python -u studio/nebbia_ruc.py 2>&1 | tee uscita/nuovi/nebbia_ruc.txt
python studio/metar.py > uscita/nuovi/metar.txt 2>&1 || true
cp -r sito/dati/. uscita/dati/ 2>/dev/null; true
