set -x
mkdir -p uscita
python studio/radar.py 2>&1 | tee uscita/radar.txt
ls -la uscita
