"""Che cosa vedono da terra gli aeroporti della zona: visibilità, nebbia, quanto cielo è coperto e a che altezza. Sono gli unici che misurano la nebbia e la base delle nubi.

Bollettini METAR, ogni mezz'ora (gli aeroporti militari ogni ora), dal servizio meteo per l'aviazione degli Stati Uniti (NOAA, dati pubblici): una sola richiesta a ogni giro, per tutti insieme.
Se il servizio non risponde restano quelli del giro prima, finché hanno meno di due ore."""
import json, os, re, sys, urllib.request
from datetime import datetime, timezone
from pathlib import Path

USCITA = Path(os.environ.get("ARIA_DATI", Path(__file__).resolve().parent.parent / "sito" / "dati")) / "aeroporti.json"
SERVIZIO = "https://aviationweather.gov/api/data/metar?format=json&hours=2&ids="
# nome, latitudine, longitudine, quota
POSTI = {
    "LIPX": ("Verona Villafranca", 45.3957, 10.8885, 73), "LIPO": ("Brescia Montichiari", 45.4289, 10.3306, 109), "LIPL": ("Ghedi", 45.4322, 10.2677, 102), "LIPH": ("Treviso", 45.6484, 12.1944, 18), "LIPS": ("Istrana", 45.6849, 12.0829, 42),
    "LIPZ": ("Venezia Tessera", 45.5053, 12.3519, 2), "LIPA": ("Aviano", 46.0319, 12.5965, 126), "LIPI": ("Rivolto", 45.9787, 13.0493, 51), "LIPQ": ("Ronchi dei Legionari", 45.8275, 13.4722, 12), "LIPB": ("Bolzano", 46.4603, 11.3264, 241),
    "LIPE": ("Bologna", 44.5308, 11.2969, 37), "LOWI": ("Innsbruck", 47.2602, 11.344, 581), "LIVD": ("Dobbiaco", 46.73, 12.22, 1226), "LIVR": ("Passo Rolle", 46.3, 11.78, 2004),
}
PIEDE = .3048


def leggi(testo):
    """Da un bollettino a { vis: metri, nebbia, banchi, nubi: [[quanto, altezza dal suolo in m]], sereno, verticale: m che si vedono in su dentro la nebbia }. None se non dice niente del cielo."""
    m = re.split(r"\s(?:RMK|TEMPO|BECMG|NOSIG)\b", testo)[0]; o = {}
    v = re.search(r"(?:KT|MPS)(?:\s\d{3}V\d{3})?\s(?:(CAVOK)|(\d{4})(?:NDV)?)\b", m)
    if v: o["vis"] = 10000 if v[1] or v[2] == "9999" else int(v[2])
    tempo = re.findall(r"(?<=\s)(?:\+|-|VC)?(?:MI|BC|PR|DR|BL|SH|TS|FZ)?(?:DZ|RA|SN|SG|PL|GR|GS|UP|BR|FG|HZ|FU|TS)+(?=\s|$)", m)
    if any(re.fullmatch(r"(FZ)?FG", x) for x in tempo) and o.get("vis", 0) < 1000: o["nebbia"] = True
    elif any("FG" in x and not x.startswith("VC") for x in tempo): o["banchi"] = True
    n = [[q, round(int(h) * 100 * PIEDE)] for q, h in re.findall(r"\b(FEW|SCT|BKN|OVC)(\d{3})", m)]
    if n: o["nubi"] = n
    w = re.search(r"\bVV(\d{3})\b", m)
    if w: o["verticale"] = round(int(w[1]) * 100 * PIEDE)
    if not n and not w and re.search(r"\b(CAVOK|NSC|NCD|SKC|CLR)\b", m): o["sereno"] = True
    return o if len(o) else None


def principale(adesso=None):
    adesso = adesso or datetime.now(timezone.utc); vecchi = {}
    try: vecchi = {a["id"]: a for a in json.loads(USCITA.read_text())["st"]}
    except (OSError, ValueError, KeyError): pass
    try:
        r = urllib.request.Request(SERVIZIO + ",".join(POSTI), headers={"User-Agent": "aria-3d (github.com/nicoladallap-ops/aria, una richiesta a giro)"}); righe = json.loads(urllib.request.urlopen(r, timeout=30).read() or b"[]")
    except Exception as e: print(f"aeroporti: il servizio non risponde ({type(e).__name__} {e})"); righe = []          # noqa: BLE001 - senza aeroporti si va avanti lo stesso
    for x in sorted(righe, key=lambda x: x.get("obsTime") or 0):
        k, t = x.get("icaoId"), x.get("obsTime"); o = leggi(x.get("rawOb") or "")
        if k in POSTI and t and o: n, la, lo, z = POSTI[k]; vecchi[k] = {"id": k, "nome": n, "lat": la, "lon": lo, "z": z, "t": int(t) * 1000, **o}
    st = [a for a in vecchi.values() if adesso.timestamp() * 1000 - a["t"] < 120 * 6e4]; USCITA.parent.mkdir(parents=True, exist_ok=True); USCITA.write_text(json.dumps({"t": int(adesso.timestamp() * 1000), "st": st}, ensure_ascii=False, separators=(",", ":")))
    print(f"aeroporti: {len(righe)} bollettini, {len(st)} posti; con nebbia", ", ".join(a["nome"] for a in st if a.get("nebbia")) or "nessuno"); return 0


if __name__ == "__main__": sys.exit(principale())
