# Mette la versione negli indirizzi di programmi e stile della copia che si pubblica: bash versione.sh <cartella> <versione>
set -e
sed -i -E "s#(from '\./[a-z]+\.js)'#\1?$2'#g; s#(new URL\('\./lavoro\.js)'#\1?$2'#" "$1"/js/*.js
sed -i "s#href=\"stile.css\"#href=\"stile.css?$2\"#; s#src=\"js/app.js\"#src=\"js/app.js?$2\"#" "$1/index.html"
