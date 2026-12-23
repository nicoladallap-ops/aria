set -x
mkdir -p uscita
python studio/radar2.py 2>&1 | tee uscita/radar2.txt
ls -la uscita
