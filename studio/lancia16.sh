set -u
mkdir -p uscita/notte
python -u studio/metar4.py 2>&1 | tee uscita/notte/metar.txt
