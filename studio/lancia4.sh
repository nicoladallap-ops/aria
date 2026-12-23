set -u
mkdir -p uscita/nuovi
pip install -q opencv-python-headless 2>&1 | tail -1
timeout 4200 python -u studio/zone10.py 2>&1 | tee uscita/nuovi/zone10.txt
