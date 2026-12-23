set -u
mkdir -p uscita/sat
pip install -q h5py 2>&1 | tail -1
python -u studio/sat2.py 2>&1 | tee uscita/sat/registro2.txt
sed -i 's/&year2=2026&month2=12&day2=24/\&year2=2026\&month2=12\&day2=25/' studio/metar2.py; mkdir -p uscita/nuovi; python -u studio/metar2.py | tail -2
