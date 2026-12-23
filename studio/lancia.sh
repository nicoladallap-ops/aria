set -x
mkdir -p uscita
timeout 1500 python studio/ripasso_corto.py 2>&1 | tee uscita/ripasso_corto.txt
ls -la uscita
