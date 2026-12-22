set -x
mkdir -p uscita
python studio/arpav2.py | tee uscita/arpav2.txt
ls -la uscita
