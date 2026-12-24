"""Tessere pubbliche della piattaforma radar: massimo sulla verticale (VMI) durante le piogge del 18-20 dicembre, fulmini e celle temporalesche negli ultimi mesi."""
import io, json, struct, time
from datetime import datetime, timedelta, timezone
from concurrent.futures import ThreadPoolExecutor
import numpy as np, requests
exec(open("studio/radar3.py").read().split("F = [(datetime")[0].replace("import sys", "import sys").replace('sys.path.insert(0, "studio"); import nni_dati as D', "").replace("/SRI\"", "/VMI\"").replace("sri.webp", "vmi.webp"))
C = "https://s3-prod-dpc-radar-webp-cache.s3.eu-south-1.amazonaws.com"; O = {"Origin": "https://nicoladallap-ops.github.io"}
ms = lambda t: int(t.timestamp() * 1000); ora = datetime.now(UTC).replace(minute=0, second=0, microsecond=0)
def lgt(t):
    r = S.get(f"{C}/LGT/lgt_5min_{ms(t)}.bin", headers=O, timeout=20)
    if r.status_code != 200: return r.status_code, None
    b = r.content; n = struct.unpack(">H", b[1:3])[0]; k = 3; P = []
    for _ in range(n):
        a, c, d, e = struct.unpack(">HHBB", b[k:k + 6]); a += (d >> 6 & 3) * 65536; c += (d >> 4 & 3) * 65536; x = None
        if e < 255: k += 6
        else: x = struct.unpack(">H", b[k + 6:k + 8])[0]; k += 8
        P.append((round(c * 180 / 262144 - 90, 3), round(a * 360 / 262144 - 180, 3), d & 15, e, x))
    return 200, P
def hrd(t):
    r = S.get(f"{C}/HRD/hrd_5min_{ms(t)}.bin", headers=O, timeout=20)
    if r.status_code != 200: return r.status_code, None
    b = r.content; m, v, n = struct.unpack(">BBH", b[:4]); k = 4; L = []
    for _ in range(n):
        q, f = struct.unpack(">BH", b[k:k + 3]); k += 3; bb = struct.unpack(">4i", b[k:k + 16]); k += 16; A = {}
        for i, g in enumerate(["SRI", "POH", "HRI", "VMI", "VIL", "Vel", "Dir", "Area"]):
            if f >> i & 1: A[g] = struct.unpack(">h" if g == "Vel" else ">H", b[k:k + 2])[0] / (10 if g == "Area" else 100); k += 2
        for _ in range(q): s = struct.unpack(">H", b[k:k + 2])[0]; k += 2 + 4 * s
        A["lon"] = round((bb[0] + bb[2]) / 2 * 360 / 262144 - 180, 2); A["lat"] = round((bb[1] + bb[3]) / 2 * 180 / 262144 - 90, 2); L.append(A)
    return 200, L
dentro = lambda la, lo: 44.8 < la < 47.1 and 10.3 < lo < 13.1
print("adesso", "fulmini", [(m, lgt(ora - timedelta(minutes=m))[0]) for m in (0, 5, 10, 15, 60, 1440)], "celle", [(m, hrd(ora - timedelta(minutes=m))[0]) for m in (0, 5, 10, 15, 60, 1440)], flush=True)
E = []
for g in range(1, 230):
    t = ora.replace(hour=16) - timedelta(days=g); a, P = lgt(t); b, L = hrd(t); E.append((t.strftime("%m-%d"), a, len(P or []), sum(dentro(p[0], p[1]) for p in P or []), b, len(L or []), [q for q in (L or []) if dentro(q["lat"], q["lon"])]))
    if g in (1, 30, 60, 120, 200) and P: print(P[:5])
print("giorni con file fulmini", sum(e[1] == 200 for e in E), "celle", sum(e[4] == 200 for e in E), "primo giorno mancante", next((e[0] for e in E if e[1] != 200), None))
for e in E:
    if e[3] or e[6]: print(e[0], "fulmini", e[2], "in zona", e[3], "celle", e[5], json.dumps(e[6][:4]))
F = [(datetime(2026, 12, 18, 5, tzinfo=UTC), datetime(2026, 12, 18, 20, tzinfo=UTC)), (datetime(2026, 12, 19, 17, tzinfo=UTC), datetime(2026, 12, 20, 19, tzinfo=UTC))]
T = [a + timedelta(minutes=10 * k) for a, b in F for k in range(int((b - a).total_seconds() / 600) + 1)]
with ThreadPoolExecutor(6) as ex: R = list(ex.map(imm, T))
ok = [i for i, r in enumerate(R) if r is not None]; A = np.array([R[i] for i in ok]); np.savez_compressed("uscita/dpc/vmi.npz", t=np.array([T[i].timestamp() for i in ok]), a=A); print("VMI", len(ok), "di", len(T), np.percentile(A[(A > 0) & (A < 255)], [1, 25, 50, 75, 99]), (A == 255).mean())
