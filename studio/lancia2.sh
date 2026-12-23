set -x
rm -rf uscita; mkdir -p uscita/dati
cp -r sito/dati/. uscita/dati/
du -sh uscita/dati; ls uscita/dati uscita/dati/stazioni | head -60
