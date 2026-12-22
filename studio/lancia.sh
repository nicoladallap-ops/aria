set -x
mkdir -p uscita
python studio/ripasso24.py 2>&1 | tee uscita/ripasso24.txt
ls -la uscita
