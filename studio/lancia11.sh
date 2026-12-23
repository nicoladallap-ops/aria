set -u
mkdir -p uscita/sat
pip install -q h5py 2>&1 | tail -1
python -u studio/sat3.py 2>&1 | tee uscita/sat/registro3.txt
