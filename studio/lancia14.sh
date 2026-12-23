set -u
mkdir -p uscita/radar5
python -u studio/radar4.py 2>&1 | tee uscita/radar5/siti.txt
