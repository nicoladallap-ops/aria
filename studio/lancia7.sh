set -u
mkdir -p uscita/nuovi
python -u studio/cape.py 2>&1 | tee uscita/nuovi/cape.txt
python -u studio/sonde.py > uscita/nuovi/sonde.txt 2>&1 || true
