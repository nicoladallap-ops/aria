"""Secondo giro. Letture delle stazioni e sfondo del modello del 27 dicembre 2026, com'erano pubblicati: per rivedere il confronto a pari quota."""
import json, os, urllib.request as u
B = 'https://nicoladallap-ops.github.io/aria/dati/'; O = 'uscita/sera27/'
def prendi(p):
    try:
        with u.urlopen(B + p, timeout=60) as r: b = r.read()
    except Exception as e: print('manca', p, e); return None
    os.makedirs(os.path.dirname(O + p) or O, exist_ok=True); open(O + p, 'wb').write(b); return b
i = json.loads(prendi('indice.json')); print(i['istantanee'], i['sfondi'], i['quote'])
for k in i['istantanee']: prendi(f'stazioni/{k}.json')
prendi(i['quote'])
for k in i['sfondi']:
    if '2026122618' <= k <= '2026122800': prendi(f'sfondo/{k}.bin')
prendi('trentino.json')
