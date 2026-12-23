set -u
mkdir -p uscita/sera/sfondo uscita/sera/stazioni
ls sito/dati/stazioni | tail -30; cat cache/formato.txt; echo
python -u preparazione/scarica_sfondo.py 2>&1 | tail -40
cp sito/dati/stazioni/*.json uscita/sera/stazioni/; for f in indice.json qualita.json trentino.json modelli.json futuro.json futuro.bin neve.bin storico.json; do cp sito/dati/$f uscita/sera/ 2>/dev/null; done
cp sito/dati/sfondo/quote_*.bin uscita/sera/sfondo/
adesso=$(date -u +%s); for h in -5 -4 -3 -2 -1 0 1 2 3 4 6 9 12; do f=$(date -u -d "@$((adesso + h * 3600))" +%Y%m%d%H).bin; [ -f sito/dati/sfondo/$f ] && cp sito/dati/sfondo/$f uscita/sera/sfondo/; done
du -sh uscita/sera; ls uscita/sera/sfondo
