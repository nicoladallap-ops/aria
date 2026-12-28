"""Per un'ora, ogni 5 minuti: a che ora arrivano le letture in ciascuna fonte (Meteo4, ARPAV, Alto Adige, Meteotrentino). Serve per sapere di quanto sono piu' fresche quelle dirette."""
import collections, datetime as dt, json, re, time, requests
H = {"user-agent": "aria studio (github.com/nicoladallap-ops/aria, poche richieste)", "Origin": "https://nicoladallap-ops.github.io", "Accept-Encoding": "gzip"}; S = requests.Session(); S.headers.update(H)
A = "https://api.arpa.veneto.it/REST/v1/"; F = {"meteo4": "https://meteo4-proxy.paolo-pao71.workers.dev/", "arpav24": A + "meteo_ultime24ore", "arpavT": A + "meteo_meteogrammi?rete=MGRAMMI&coordcd=18&orario=0", "arpavU": A + "meteo_meteogrammi?rete=MGRAMMI&coordcd=19&orario=0", "bz": "https://geoservices.buergernetz.bz.it/services/meteo/v1/sensors", "mt": "https://www.meteotrentino.it/wp-content/uploads/jsonfiles/mappahome.json"}
def g(k):
    for i in range(2):
        try: r = S.get(F[k], timeout=30); r.raise_for_status(); return r
        except Exception as e: err = type(e).__name__; time.sleep(4)
    print("   ", k, "non risponde", err); return None
def eta(l, ad): e = sorted((ad - t).total_seconds() / 60 for t in l); return "%4.0f min (%s)" % (e[len(e) // 2], ", ".join(f"{k} x{n}" for k, n in collections.Counter(t.strftime("%H:%M") for t in l).most_common(3))) if e else "-"
loc = lambda s: dt.datetime.fromisoformat(s[:19]); tutto = {}
for i in range(13):
    t0 = time.time(); ad = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None) + dt.timedelta(hours=1); print("\n==", ad.strftime("%H:%M:%S"), "locali", flush=True)
    for k in F:
        r = g(k)
        if not r: continue
        if i == 0: print("   ", k, len(r.content) // 1024, "kB, in rete", r.headers.get("content-length"), r.headers.get("content-encoding"), "CORS", r.headers.get("access-control-allow-origin"), "| cache", r.headers.get("cache-control"), "| modificato", r.headers.get("last-modified"))
        j = r.json()
        if k == "meteo4":
            for n, q in (("ARPAV", "ARPAV"), ("Alto Adige", "ALTO ADIGE"), ("Meteotrentino", "METEOTRENTINO")):
                l = [dt.datetime(2000 + int(s["Giorno"][6:]), int(s["Giorno"][3:5]), int(s["Giorno"][:2]), int(s["Ora"][:2]), int(s["Ora"][3:])) for s in j["rete"] if q in (s.get("Strumentazione") or "").upper() and re.match(r"\d\d/\d\d/\d\d$", s.get("Giorno") or "") and re.match(r"\d\d[.:]\d\d$", s.get("Ora") or "")]; print("  Meteo4", n.ljust(14), len(l), eta(l, ad))
        elif k == "arpav24": l = [loc(s["dataora_aggiornamento"]) for s in j["data"] if s.get("ultima_temp_aria") is not None and s.get("dataora_aggiornamento")]; print("  ARPAV ultima T      ", len(l), eta(l, ad))
        elif k.startswith("arpav"): l = [loc(s["dataora"]) for s in j["data"]]; a = [loc(s["aggiornamento"]) for s in j["data"] if s.get("aggiornamento")]; print("  ARPAV oraria", k[-1], "     ", len(l), eta(l, ad), "| elaborata", max(a).strftime("%H:%M:%S") if a else "-")
        elif k == "bz": l = [loc(s["DATE"]) for s in j if s["TYPE"] == "LT" and s.get("DATE")]; print("  Alto Adige diretta  ", len(l), eta(l, ad))
        else: l = [loc(f["properties"]["temperature"]["data"][-1]["datetime"]) for f in j["features"] if (f["properties"].get("temperature") or {}).get("data")]; print("  Meteotrentino file  ", len(l), eta(l, ad), "| modificato", r.headers.get("last-modified"))
    time.sleep(max(0, 300 - (time.time() - t0)))
