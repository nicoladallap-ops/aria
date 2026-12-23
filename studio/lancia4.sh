set -u
mkdir -p uscita/nuovi
pip install -q opencv-python-headless 2>&1 | tail -1
timeout 4200 python -u studio/zone10.py 2>&1 | tee uscita/nuovi/zone10.txt

# parametri che ICON-D2-RUC pubblica: interessa se c'e' la visibilita' o la nebbia
curl -s https://opendata.dwd.de/weather/nwp/v1/m/icon-d2-ruc/p/ | grep -o 'href="[^"]*"' | tr '\n' ' ' > uscita/nuovi/parametri_ruc.txt; head -c 3000 uscita/nuovi/parametri_ruc.txt
