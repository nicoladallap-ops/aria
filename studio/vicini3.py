"""MeteoHub: la mappa pubblica dei dati osservati da' anche la rete della Lombardia in tempo reale? Poche letture, 28 dicembre 2026."""
import json, os, datetime as D, urllib.request, urllib.parse
O = "uscita/vicini/"; os.makedirs(O, exist_ok=True); UA = {"User-Agent": "aria studio (github.com/nicoladallap-ops/aria, uso personale)", "Accept": "application/json"}; ORA = D.datetime.now(D.timezone.utc); out = {"ora": ORA.isoformat()[:16]}
def prova(n, par):
    u = "https://meteohub.agenziaitaliameteo.it/api/observations?" + urllib.parse.urlencode(par)
    try: r = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=90); b = r.read(); j = json.loads(b)
    except Exception as e: out[n] = [repr(e)[:200], getattr(e, "read", lambda: b"")()[:300].decode("utf8", "replace")]; print(n, out[n], flush=True); return
    d = j.get("data", j) if isinstance(j, dict) else j; t = []; reti = {}
    for s in d if isinstance(d, list) else []:
        reti[s.get("stat", {}).get("net")] = reti.get(s.get("stat", {}).get("net"), 0) + 1
        for p in s.get("prod", []):
            for v in p.get("val", []): t.append(v.get("ref"))
    rit = sorted((ORA - D.datetime.fromisoformat(x.replace("Z", "+00:00")).replace(tzinfo=D.timezone.utc)).total_seconds() / 60 for x in t if x)
    out[n] = {"byte": len(b), "stazioni": len(d) if isinstance(d, list) else None, "reti": reti, "letture": len(rit), "ritardo": [round(rit[int(k * (len(rit) - 1))]) for k in (0, .25, .5, .75, .9)] if rit else None, "campione": b[:500].decode("utf8", "replace")}; print(n, json.dumps(out[n], ensure_ascii=False)[:1500], flush=True)
da, a = (ORA - D.timedelta(hours=3)).strftime("%Y-%m-%d %H:%M"), ORA.strftime("%Y-%m-%d %H:%M"); q = f"reftime: >={da},<={a};product:B12101;license:CCBY_COMPLIANT"
prova("lombardia", dict(q=q, networks="dpcn-lombardia", lonmin=9, latmin=45, lonmax=11.5, latmax=46.6, reliabilityCheck="true", last="true"))
prova("tutto il riquadro", dict(q=q, lonmin=9, latmin=43.8, lonmax=13.9, latmax=47.2, reliabilityCheck="true", last="true"))
json.dump(out, open(O + "esito3.json", "w"), ensure_ascii=False, indent=1)
