set -u
mkdir -p uscita/nuovi
python -u studio/sonde2.py > uscita/nuovi/rivolto.txt 2>&1 || true
