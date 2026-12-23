"""Dove sono i radar della rete nazionale (file pubblico SITES della Protezione Civile)."""
import json, requests
B = "https://s3-prod-dpc-radar-webp-cache.s3.eu-south-1.amazonaws.com/SITES"
for q in ("2026/12/20/1200", "2026/12/20/1205", "2026/12/23/2000", "2026/12/23/2100"):
    r = requests.get(f"{B}/{q}/sites.geojson", timeout=20); print(q, r.status_code, len(r.content))
    if r.ok:
        j = r.json(); open("uscita/radar5/sites.json", "w").write(json.dumps(j)); print(json.dumps(j)[:1500])
        for f in j.get("features", []): print(f.get("geometry", {}).get("coordinates"), json.dumps(f.get("properties"), ensure_ascii=False)[:300])
        break
