// Vento che rispetta il terreno: si cambia il meno possibile il vento di partenza in modo che l'aria non entri nella roccia
// e non si crei né sparisca. Dove l'aria è stabile salire costa, quindi gira attorno; dove è rimescolata può scavalcare.
// Si risolve un'equazione per la spinta λ con gradiente coniugato e multigriglia (colonna per colonna in verticale).
class Livello {
  constructor(nx, ny, nz) { this.nx = nx; this.ny = ny; this.nz = nz; const n = nx * ny * nz; this.cx = new Float64Array((nx + 1) * ny * nz); this.cy = new Float64Array(nx * (ny + 1) * nz); this.cz = new Float64Array(n); this.dg = new Float64Array(n); this.f = new Float64Array(n); this.g = new Float64Array(n); this.x = new Float64Array(n); this.b = new Float64Array(n); this.r = new Float64Array(n); }
  /** Diagonale e fattori delle colonne (cz[c] = legame tra c e la cella sopra). */
  prepara() {
    const { nx, ny, nz, cx, cy, cz, dg, f, g } = this;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = (j * nx + i) * nz, w = (j * (nx + 1) + i) * nz, s = (j * nx + i) * nz, no = ((j + 1) * nx + i) * nz; let p = 0;
      for (let k = 0; k < nz; k++) { const up = cz[c + k], d = cx[w + k] + cx[w + nz + k] + cy[s + k] + cy[no + k] + up + (k ? cz[c + k - 1] : 0); dg[c + k] = d; const den = d - (k ? cz[c + k - 1] * p : 0); f[c + k] = d > 0 ? 1 / den : 0; p = d > 0 && k < nz - 1 ? up / den : 0; g[c + k] = p; } }
  }
  colonna(i, j, x, b) {
    const { nx, ny, nz, cx, cy, cz, f, g } = this, c = (j * nx + i) * nz, w = (j * (nx + 1) + i) * nz, s = c, no = ((j + 1) * nx + i) * nz; let y = 0;
    for (let k = 0; k < nz; k++) { let v = b[c + k]; if (i > 0) v += cx[w + k] * x[c - nz + k]; if (i < nx - 1) v += cx[w + nz + k] * x[c + nz + k]; if (j > 0) v += cy[s + k] * x[c - nx * nz + k]; if (j < ny - 1) v += cy[no + k] * x[c + nx * nz + k]; if (k) v += cz[c + k - 1] * y; y = v * f[c + k]; x[c + k] = y; }
    for (let k = nz - 2; k >= 0; k--) x[c + k] += g[c + k] * x[c + k + 1];
  }
  liscia(x, b, colore) { const { nx, ny } = this; for (let j = 0; j < ny; j++) for (let i = (j + colore) & 1; i < nx; i += 2) this.colonna(i, j, x, b); }
  /** r = b − A x */
  residuo(x, b, r) {
    const { nx, ny, nz, cx, cy, cz, dg } = this;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = (j * nx + i) * nz, w = (j * (nx + 1) + i) * nz, no = ((j + 1) * nx + i) * nz; for (let k = 0; k < nz; k++) { const q = c + k; let v = b[q] - dg[q] * x[q]; if (i > 0) v += cx[w + k] * x[q - nz]; if (i < nx - 1) v += cx[w + nz + k] * x[q + nz]; if (j > 0) v += cy[q] * x[q - nx * nz]; if (j < ny - 1) v += cy[no + k] * x[q + nx * nz]; if (k) v += cz[q - 1] * x[q - 1]; if (k < nz - 1) v += cz[q] * x[q + 1]; r[q] = v; } }
  }
}
export class Flusso {
  constructor(G) { this.G = G; this.liv = []; let nx = G.nx, ny = G.ny; for (;;) { this.liv.push(new Livello(nx, ny, G.nz)); if (nx <= 5 && ny <= 5) break; nx = (nx + 1) >> 1; ny = (ny + 1) >> 1; } const n = G.nx * G.ny * G.nz; this.lam = new Float64Array(n); this.D = new Float64Array(n); this.z = new Float64Array(n); this.p = new Float64Array(n); this.Ap = new Float64Array(n); this.r = new Float64Array(n); }
  /** costo[c] = quanto costa muoversi in verticale rispetto all'orizzontale (1 = libero, grande = stabile), per cella. */
  prepara(costo) {
    const G = this.G, { nx, ny, nz } = G, A = this.liv[0]; A.cx.fill(0); A.cy.fill(0); A.cz.fill(0);
    for (let j = 0; j < ny; j++) { const ar = G.dy / G.dx[j]; for (let i = 0; i <= nx; i++) { const w = (j * (nx + 1) + i) * nz, m = i === 0 || i === nx ? 2 : 1; for (let k = 0; k < nz; k++) A.cx[w + k] = G.ax[w + k] * ar * G.dz[k] * m; } }
    for (let j = 0; j <= ny; j++) { const ar = G.dxs[j] / G.dy, m = j === 0 || j === ny ? 2 : 1; for (let i = 0; i < nx; i++) { const s = (j * nx + i) * nz; for (let k = 0; k < nz; k++) A.cy[s + k] = G.ay[s + k] * ar * G.dz[k] * m; } }
    // ai bordi laterali chi è fuori vale zero: il termine resta solo nella diagonale. Vale anche in cima (uscita libera).
    for (let j = 0; j < ny; j++) { const area = G.dx[j] * G.dy; for (let i = 0; i < nx; i++) { const c = (j * nx + i) * nz, a = (j * nx + i) * (nz + 1); for (let k = 0; k < nz; k++) { const d = k < nz - 1 ? G.zc[k + 1] - G.zc[k] : G.dz[k] / 2, g = k < nz - 1 ? (costo[c + k] + costo[c + k + 1]) / 2 : costo[c + k]; A.cz[c + k] = G.az[a + k + 1] * area / (d * g); } } }
    this.pesoZ = A.cz;
    for (let l = 0; l + 1 < this.liv.length; l++) { const F = this.liv[l], C = this.liv[l + 1]; C.cx.fill(0); C.cy.fill(0); C.cz.fill(0);
      for (let j = 0; j < F.ny; j++) for (let i = 0; i <= F.nx; i++) { const bordo = i === F.nx; if (!bordo && (i & 1)) continue; const I = bordo ? C.nx : i >> 1, a = (j * (F.nx + 1) + i) * nz, b = ((j >> 1) * (C.nx + 1) + I) * nz; for (let k = 0; k < nz; k++) C.cx[b + k] += F.cx[a + k] / 2; }
      for (let j = 0; j <= F.ny; j++) { const bordo = j === F.ny; if (!bordo && (j & 1)) continue; const J = bordo ? C.ny : j >> 1; for (let i = 0; i < F.nx; i++) { const a = (j * F.nx + i) * nz, b = (J * C.nx + (i >> 1)) * nz; for (let k = 0; k < nz; k++) C.cy[b + k] += F.cy[a + k] / 2; } }
      for (let j = 0; j < F.ny; j++) for (let i = 0; i < F.nx; i++) { const a = (j * F.nx + i) * nz, b = ((j >> 1) * C.nx + (i >> 1)) * nz; for (let k = 0; k < nz; k++) C.cz[b + k] += F.cz[a + k]; } }
    for (const L of this.liv) L.prepara();
  }
  ciclo(l, x, b) {
    const F = this.liv[l], nz = F.nz; x.fill(0);
    if (l === this.liv.length - 1) { for (let g = 0; g < 6; g++) { F.liscia(x, b, 0); F.liscia(x, b, 1); } for (let g = 0; g < 6; g++) { F.liscia(x, b, 1); F.liscia(x, b, 0); } return; }
    F.liscia(x, b, 0); F.liscia(x, b, 1); F.residuo(x, b, F.r); const C = this.liv[l + 1]; C.b.fill(0);
    for (let j = 0; j < F.ny; j++) for (let i = 0; i < F.nx; i++) { const a = (j * F.nx + i) * nz, q = ((j >> 1) * C.nx + (i >> 1)) * nz; for (let k = 0; k < nz; k++) C.b[q + k] += F.r[a + k]; }
    this.ciclo(l + 1, C.x, C.b);
    for (let j = 0; j < F.ny; j++) for (let i = 0; i < F.nx; i++) { const a = (j * F.nx + i) * nz, q = ((j >> 1) * C.nx + (i >> 1)) * nz; for (let k = 0; k < nz; k++) if (F.dg[a + k] > 0) x[a + k] += C.x[q + k]; }
    F.liscia(x, b, 1); F.liscia(x, b, 0);
  }
  /** Flussi alle facce (velocità normali) da un vento al centro delle celle; poi correzione. Ritorna { u, v, w } al centro e le facce. */
  risolvi(uc, vc, w0, tol = 2e-3, max = 40) {
    const G = this.G, { nx, ny, nz } = G, U = this.U ??= new Float32Array((nx + 1) * ny * nz), V = this.V ??= new Float32Array(nx * (ny + 1) * nz), W = this.W ??= new Float32Array(nx * ny * (nz + 1)), vol = G.vol, A = this.liv[0], D = this.D;
    for (let j = 0; j < ny; j++) for (let i = 0; i <= nx; i++) { const w = (j * (nx + 1) + i) * nz, a = (j * nx + Math.max(0, i - 1)) * nz, b = (j * nx + Math.min(nx - 1, i)) * nz; for (let k = 0; k < nz; k++) U[w + k] = G.ax[w + k] > 0 ? (uc[a + k] + uc[b + k]) / 2 : 0; }
    for (let j = 0; j <= ny; j++) for (let i = 0; i < nx; i++) { const s = (j * nx + i) * nz, a = (Math.max(0, j - 1) * nx + i) * nz, b = (Math.min(ny - 1, j) * nx + i) * nz; for (let k = 0; k < nz; k++) V[s + k] = G.ay[s + k] > 0 ? (vc[a + k] + vc[b + k]) / 2 : 0; }
    for (let c = 0; c < nx * ny; c++) { W[c * (nz + 1)] = 0; for (let k = 0; k < nz; k++) W[c * (nz + 1) + k + 1] = w0 && G.az[c * (nz + 1) + k + 1] > 0 ? (w0[c * nz + k] + w0[c * nz + Math.min(nz - 1, k + 1)]) / 2 : 0; }
    const div = this.divergenza(D); let b2 = 0; for (let q = 0; q < D.length; q++) { D[q] = -D[q]; if (!(A.dg[q] > 0)) D[q] = 0; b2 += D[q] * D[q]; }
    // A λ = −(uscita netta): λ corregge le facce con u += Δλ/Δx
    const { lam: x, r, z, p, Ap } = this; x.fill(0); r.set(D); for (let q = 0; q < r.length; q++) r[q] = -r[q];
    this.ciclo(0, z, r); p.set(z); let rz = 0; for (let q = 0; q < r.length; q++) rz += r[q] * z[q]; let it = 0, r2 = b2; const zero = this.zero ??= new Float64Array(r.length);
    for (; it < max && r2 > tol * tol * b2; it++) { A.residuo(p, zero, Ap); let pa = 0; for (let q = 0; q < p.length; q++) { Ap[q] = -Ap[q]; pa += p[q] * Ap[q]; } const al = rz / pa; r2 = 0; for (let q = 0; q < p.length; q++) { x[q] += al * p[q]; r[q] -= al * Ap[q]; r2 += r[q] * r[q]; } if (r2 <= tol * tol * b2) { it++; break; } this.ciclo(0, z, r); let n = 0; for (let q = 0; q < r.length; q++) n += r[q] * z[q]; const be = n / rz; rz = n; for (let q = 0; q < p.length; q++) p[q] = z[q] + be * p[q]; }
    for (let j = 0; j < ny; j++) for (let i = 0; i <= nx; i++) { const w = (j * (nx + 1) + i) * nz, c = (j * nx + i) * nz, m = i === 0 || i === nx ? 2 : 1; for (let k = 0; k < nz; k++) if (G.ax[w + k] > 0) U[w + k] += m * ((i < nx ? x[c + k] : 0) - (i > 0 ? x[c - nz + k] : 0)) / G.dx[j]; }
    for (let j = 0; j <= ny; j++) for (let i = 0; i < nx; i++) { const s = (j * nx + i) * nz, m = j === 0 || j === ny ? 2 : 1; for (let k = 0; k < nz; k++) if (G.ay[s + k] > 0) V[s + k] += m * ((j < ny ? x[s + k] : 0) - (j > 0 ? x[s - nx * nz + k] : 0)) / G.dy; }
    for (let j = 0; j < ny; j++) { const area = G.dx[j] * G.dy; for (let i = 0; i < nx; i++) { const c = (j * nx + i) * nz, a = (j * nx + i) * (nz + 1); for (let k = 0; k < nz; k++) if (G.az[a + k + 1] > 0) W[a + k + 1] += A.cz[c + k] * ((k < nz - 1 ? x[c + k + 1] : 0) - x[c + k]) / (G.az[a + k + 1] * area); } }
    const n = nx * ny * nz, u = new Float32Array(n), v = new Float32Array(n), w = new Float32Array(n);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = (j * nx + i) * nz, a = (j * (nx + 1) + i) * nz, no = c + nx * nz, h = (j * nx + i) * (nz + 1); for (let k = 0; k < nz; k++) { if (!(vol[c + k] > 0)) continue; const a0 = G.ax[a + k], a1 = G.ax[a + nz + k], b0 = G.ay[c + k], b1 = G.ay[no + k], g0 = G.az[h + k], g1 = G.az[h + k + 1]; u[c + k] = a0 + a1 > 0 ? (a0 * U[a + k] + a1 * U[a + nz + k]) / (a0 + a1) : 0; v[c + k] = b0 + b1 > 0 ? (b0 * V[c + k] + b1 * V[no + k]) / (b0 + b1) : 0; w[c + k] = (g0 * W[h + k] + g1 * W[h + k + 1]) / Math.max(vol[c + k], (g0 + g1) / 2, 1e-6) / 2 * (g0 > 0 && g1 > 0 ? 1 : 1); } }
    return { u, v, w, giri: it, resto: Math.sqrt(r2 / (b2 || 1)), prima: div };
  }
  /** Uscita netta di ogni cella (m³/s) dalle velocità alle facce. */
  divergenza(D) {
    const G = this.G, { nx, ny, nz } = G, { U, V, W } = this; let s = 0;
    for (let j = 0; j < ny; j++) { const area = G.dx[j] * G.dy; for (let i = 0; i < nx; i++) { const c = (j * nx + i) * nz, a = (j * (nx + 1) + i) * nz, no = c + nx * nz, h = (j * nx + i) * (nz + 1); for (let k = 0; k < nz; k++) { if (!(G.vol[c + k] > 0)) { D[c + k] = 0; continue; } const d = (G.ax[a + nz + k] * U[a + nz + k] - G.ax[a + k] * U[a + k]) * G.dy * G.dz[k] + (G.ay[no + k] * V[no + k] * G.dxs[j + 1] - G.ay[c + k] * V[c + k] * G.dxs[j]) * G.dz[k] + (G.az[h + k + 1] * W[h + k + 1] - G.az[h + k] * W[h + k]) * area; D[c + k] = d; s += d * d; } } }
    return Math.sqrt(s / D.length);
  }
}
