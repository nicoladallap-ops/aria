set -u
mkdir -p uscita/sat
pip install -q h5py 2>&1 | tail -1
python -u studio/sat2.py 2>&1 | tee uscita/sat/registro2.txt
mkdir -p uscita/nuovi; sed 's/&year2=2026&month2=12&day2=24/\&year2=2026\&month2=12\&day2=25/' studio/metar2.py > /tmp/metar3.py; python -u /tmp/metar3.py | tail -2
