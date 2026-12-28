"""Stazioni di ARPA Lombardia (dati aperti CC0): quali sensori ci sono e com'e' fatta la serie a 10 minuti."""
import json, os, urllib.parse, urllib.request
O = "uscita/lombardia/"; os.makedirs(O, exist_ok=True); UA = {"User-Agent": "aria studio (uso personale)"}
def g(u, **q): return json.loads(urllib.request.urlopen(urllib.request.Request(u + "?" + urllib.parse.urlencode(q), headers=UA), timeout=120).read())
try: s = g("https://www.dati.lombardia.it/resource/nf78-nj6b.json", **{"$limit": 5000}); json.dump(s, open(O + "sensori.json", "w")); print(len(s), s[:2])
except Exception as e: print("sensori", repr(e)[:200])
for d in ("647i-nhxk",):
    try: i = [x["idsensore"] for x in s if "emperatura" in x.get("tipologia", "")][:1]; print(i, g(f"https://www.dati.lombardia.it/resource/{d}.json", **{"$where": f"idsensore='{i[0]}'", "$order": "data DESC", "$limit": 5})); print(g(f"https://www.dati.lombardia.it/resource/{d}.json", **{"$select": "min(data),max(data),count(*)", "$where": f"idsensore='{i[0]}'"}))
    except Exception as e: print("dati", repr(e)[:200])
