"""Cerca i dati giornalieri ARPAV degli ultimi 60 giorni e degli ultimi anni."""
import re, requests, json
from pathlib import Path
s = requests.Session(); s.headers["User-Agent"] = "aria-3d (studio, uso personale)"; OUT = Path("uscita")
def g(u):
    try: r = s.get(u, timeout=40); print("\n###", u, r.status_code, len(r.text), r.headers.get("content-type")); return r.text
    except Exception as e: print("\n###", u, type(e).__name__, str(e)[:160]); return ""
t = g("https://www.arpa.veneto.it/dati-ambientali/dati-storici/meteo-idro-nivo/ultimi_anni"); L = sorted(set(re.findall(r'(?:href|src|action)="([^"]+)"', t))); print(len(L)); print([x for x in L if re.search(r"csv|zip|meteo|storic|stazion|api|dati", x, re.I)][:80]); print(sorted(set(re.findall(r'https?://[^"\\ <]+', t)))[:80])
for u in ("https://www.arpa.veneto.it/bollettini/meteo60gg/Staz_123.htm", "https://www.arpa.veneto.it/bollettini/meteo60gg/Mappa_TEMP.htm", "https://api.arpa.veneto.it/REST/v1/meteo_storici_tabella?anno=2026&codicestaz=123", "https://api.arpa.veneto.it/REST/v1/meteo_storici?codicestaz=123&anno=2026", "https://api.arpa.veneto.it/REST/v1/"):
    x = g(u); print(re.sub(r"\s+", " ", x)[:900])
