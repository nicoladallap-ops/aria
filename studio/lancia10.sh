set -u
python -u studio/verita.py 2>&1 | tee uscita_verita.txt; mkdir -p uscita/verita; mv uscita_verita.txt uscita/verita/registro.txt
