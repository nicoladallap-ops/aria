set -u
mkdir -p uscita/radar5
python -u studio/radar3.py 2>&1 | tee uscita/radar5/registro.txt
