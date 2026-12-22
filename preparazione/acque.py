"""Laghi e fiumi ricavati dal rilievo: i laghi allagando da un punto noto, i fiumi cercando il fondovalle tra località note."""
import heapq
import numpy as np
LAGHI = [("Garda", 45.60, 10.68), ("Idro", 45.775, 10.52), ("Ledro", 45.877, 10.752), ("Caldonazzo", 46.02, 11.243), ("Levico", 46.012, 11.285), ("Santa Croce", 46.10, 12.342), ("Molveno", 46.125, 10.962), ("Cavedine", 45.997, 10.948), ("Caldaro", 46.378, 11.264), ("Santa Giustina", 46.375, 11.055), ("Resia", 46.80, 10.535), ("Centro Cadore", 46.445, 12.405), ("Fedaia", 46.462, 11.872), ("Barcis", 46.19, 12.555), ("Mis", 46.165, 12.055), ("Santa Caterina", 46.555, 12.43), ("Zoccolo", 46.52, 10.985)]
FIUMI = {
 "Adige": [(46.835, 10.508), (46.67, 10.55), (46.62, 10.78), (46.665, 11.15), (46.47, 11.31), (46.21, 11.11), (46.07, 11.11), (45.885, 11.025), (45.76, 10.99), (45.60, 10.845), (45.485, 10.865), (45.44, 11.00), (45.345, 11.16), (45.19, 11.31), (45.135, 11.75), (45.14, 12.08), (45.155, 12.32)],
 "Isarco": [(47.00, 11.505), (46.895, 11.43), (46.715, 11.655), (46.60, 11.53), (46.485, 11.335), (46.47, 11.31)],
 "Rienza": [(46.73, 12.215), (46.795, 11.935), (46.715, 11.655)],
 "Brenta": [(46.012, 11.29), (46.05, 11.455), (46.005, 11.655), (45.92, 11.73), (45.86, 11.66), (45.77, 11.73), (45.64, 11.76), (45.46, 11.81), (45.40, 11.98), (45.19, 12.31)],
 "Piave": [(46.555, 12.55), (46.42, 12.36), (46.27, 12.305), (46.13, 12.21), (46.045, 11.985), (45.88, 11.99), (45.83, 12.20), (45.63, 12.56), (45.53, 12.73)],
 "Sarca": [(46.16, 10.765), (46.03, 10.73), (46.04, 10.86), (46.05, 10.955), (45.92, 10.885), (45.875, 10.875)],
 "Noce": [(46.35, 10.91), (46.365, 11.03), (46.21, 11.09)], "Avisio": [(46.475, 11.77), (46.375, 11.66), (46.31, 11.60), (46.28, 11.44), (46.19, 11.24), (46.14, 11.10)],
 "Astico": [(45.915, 11.28), (45.80, 11.35), (45.735, 11.52), (45.62, 11.62)], "Cismon": [(46.25, 11.83), (46.17, 11.83), (46.04, 11.76), (45.92, 11.73)], "Cordevole": [(46.49, 11.87), (46.28, 12.035), (46.09, 12.10)], "Boite": [(46.54, 12.135), (46.42, 12.36)],
 "Chiese": [(45.99, 10.62), (45.83, 10.545), (45.74, 10.47), (45.60, 10.41)], "Mincio": [(45.435, 10.70), (45.33, 10.72), (45.17, 10.76), (45.07, 10.98)], "Agno": [(45.70, 11.22), (45.61, 11.31), (45.50, 11.39), (45.31, 11.38)],
 "Po": [(44.92, 10.65), (45.04, 10.87), (45.06, 11.13), (44.95, 11.44), (44.89, 11.61), (44.97, 12.03), (44.96, 12.45)],
}
def laghi(q, ij):
    m = np.zeros(q.shape, bool); ny, nx = q.shape
    for nome, la, lo in LAGHI:
        j, i = ij(la, lo); J, I = np.mgrid[max(0, j - 6):j + 7, max(0, i - 6):i + 7]; w = q[J, I]; v, c = np.unique(w, return_counts=True); z = v[np.argmax(c)]; k = np.argwhere(w == z)[0]; s = (int(J[tuple(k)]), int(I[tuple(k)])); pila, n = [s], 0; m[s] = True
        while pila and n < 40000:
            a, b = pila.pop(); n += 1
            for da, db in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                u, w_ = a + da, b + db
                if 0 <= u < ny and 0 <= w_ < nx and not m[u, w_] and abs(q[u, w_] - z) <= 1: m[u, w_] = True; pila.append((u, w_))
        print(" ", nome, int(z), "m,", round(n * .0265, 1), "km2")
    return m
def mare(q):
    z = q == 0; ny, nx = q.shape; m = np.zeros_like(z); pila = [(j, nx - 1) for j in range(ny) if z[j, nx - 1]]
    for p in pila: m[p] = True
    while pila:
        a, b = pila.pop()
        for da, db in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            u, w = a + da, b + db
            if 0 <= u < ny and 0 <= w < nx and z[u, w] and not m[u, w]: m[u, w] = True; pila.append((u, w))
    return m
def fiume(q, punti, ij):
    """Cammino che resta più in basso possibile tra un punto e il successivo."""
    ny, nx = q.shape; tutto = []
    for (a, b), (c, d) in zip(punti[:-1], punti[1:]):
        s, t = ij(a, b), ij(c, d); m = 40; j0, j1, i0, i1 = max(0, min(s[0], t[0]) - m), min(ny, max(s[0], t[0]) + m), max(0, min(s[1], t[1]) - m), min(nx, max(s[1], t[1]) + m); z = q[j0:j1, i0:i1].astype(float); H, W = z.shape
        # ogni estremo scivola sul punto più basso lì attorno
        def giu(p):
            j, i = p[0] - j0, p[1] - i0; r = 5; w = z[max(0, j - r):j + r + 1, max(0, i - r):i + r + 1]; k = np.unravel_index(np.argmin(w), w.shape); return max(0, j - r) + k[0], max(0, i - r) + k[1]
        s, t = giu(s), giu(t); D = np.full((H, W), np.inf); da = {}; D[s] = 0; coda = [(0.0, s)]; zs = z[s]
        while coda:
            e, p = heapq.heappop(coda)
            if p == t: break
            if e > D[p]: continue
            for dj, di, l in ((1, 0, 1), (-1, 0, 1), (0, 1, 1), (0, -1, 1), (1, 1, 1.414), (1, -1, 1.414), (-1, 1, 1.414), (-1, -1, 1.414)):
                u = (p[0] + dj, p[1] + di)
                if not (0 <= u[0] < H and 0 <= u[1] < W): continue
                v = z[max(0, u[0] - 2):u[0] + 3, max(0, u[1] - 2):u[1] + 3].min(); n = e + l * (1 + .5 * (z[u] - v) + .12 * max(0, z[u] - zs))
                if n < D[u]: D[u] = n; da[u] = p; heapq.heappush(coda, (n, u))
        p, via = t, [t]
        while p != s: p = da[p]; via.append(p)
        tutto += [(y + j0, x + i0) for y, x in reversed(via)][(1 if tutto else 0):]
    return tutto
