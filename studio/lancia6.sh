set -u
mkdir -p uscita/nuovi
python -u studio/nebbia_archivio.py 2>&1 | tee uscita/nuovi/nebbia_archivio.txt
python studio/metar.py > uscita/nuovi/metar.txt 2>&1 || true
