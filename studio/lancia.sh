set -x
mkdir -p uscita
python studio/arpav3.py | tee uscita/arpav3.txt
ls -la uscita
