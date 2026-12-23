// Rilievo a 160 m e griglie di calcolo che lo rispettano.
export const KM_LAT = 111.2, kmLon = lat => 111.32 * Math.cos(lat * Math.PI / 180);
/** Scarica un file. Un intoppo passeggero della rete o del sito (errori 5xx) si riprova da solo dopo poco. */
export async function scarica(u, ms = 30000, cache = 'default', prove = 3) {
  for (let k = 1; ; k++) {
    const a = new AbortController(), t = setTimeout(() => a.abort(), ms); let fermo = false;
    try { const r = await fetch(u, { signal: a.signal, cache }); if (r.ok) return r; fermo = r.status < 500 && r.status !== 429; throw new Error(`${r.status} ${u}`); }
    catch (e) { if (fermo || k >= prove) throw e; } finally { clearTimeout(t); }
    await new Promise(f => setTimeout(f, 900 * k));
  }
}
export async function espandi(buf) {
  if (typeof DecompressionStream === 'undefined') throw new Error('browser troppo vecchio');
  return new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
/** Annulla la differenza dai vicini (sinistra + sopra − diagonale). */
export function ricomponi(d, nx, ny, maschera = null) {
  for (let i = 1; i < nx; i++) d[i] += d[i - 1];
  for (let j = 1; j < ny; j++) { const r = j * nx; d[r] += d[r - nx]; for (let i = 1; i < nx; i++) d[r + i] += d[r + i - 1] + d[r + i - nx] - d[r + i - nx - 1]; }
  if (maschera) for (let k = 0; k < d.length; k++) d[k] &= maschera;
  return d;
}
export class Rilievo {
  constructor(byte, meta) {
    Object.assign(this, meta); const n = this.nx * this.ny, z = new Int32Array(n);
    for (let k = 0; k < n; k++) { const v = byte[k] | byte[n + k] << 8; z[k] = v & 1 ? -(v + 1) / 2 : v / 2; }
    this.z = Int16Array.from(ricomponi(z, this.nx, this.ny));
  }
  /** Zone fredde in teoria: °C rispetto alla campagna aperta in una notte serena e calma, un byte per cella (0,2 °C) sulla stessa griglia. */
  conFredde(byte) { this.f = ricomponi(byte, this.nx, this.ny); return this; }
  fredda(lat, lon) {
    if (!this.f) return 0; const x = Math.max(0, Math.min(this.nx - 1.001, (lon - this.lon0) / this.dlon)), y = Math.max(0, Math.min(this.ny - 1.001, (this.latN - lat) / this.dlat)), i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * this.nx + i, f = this.f;
    return ((f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + this.nx] * (1 - a) + f[k + this.nx + 1] * a) * b) * .2 - 15;
  }
  /** Quota in metri (interpolata). */
  h(lat, lon) {
    const x = Math.max(0, Math.min(this.nx - 1.001, (lon - this.lon0) / this.dlon)), y = Math.max(0, Math.min(this.ny - 1.001, (this.latN - lat) / this.dlat)); if (this.fini) { const a = Math.floor(x / 128) * 128, b = Math.floor(y / 128) * 128, f = this.fini.get(b * 4096 + a); if (f) { const u = (x - a) * 3, v = (y - b) * 3, i = u | 0, j = v | 0, p = u - i, q = v - j, k = j * f.n + i, H = f.H; return (H[k] * (1 - p) + H[k + 1] * p) * (1 - q) + (H[k + f.n] * (1 - p) + H[k + f.n + 1] * p) * q; } }          // dove è arrivato il terreno fine si usa quello
    const i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * this.nx + i, z = this.z;
    return (z[k] * (1 - a) + z[k + 1] * a) * (1 - b) + (z[k + this.nx] * (1 - a) + z[k + this.nx + 1] * a) * b;
  }
}
// Bordi degli strati di calcolo, in metri sul mare: fitti in basso, larghi in alto.
export const BORDI = [-20, 80, 160, 240, 320, 400, 500, 600, 700, 800, 900, 1000, 1120, 1240, 1360, 1480, 1600, 1750, 1900, 2050, 2200, 2400, 2600, 2800, 3000, 3250, 3500, 3800, 4600, 5100, 5900, 6500, 7900, 8700, 9700, 11100, 12300];
/** Griglia regolare in gradi; l'indice corre prima in verticale: c = (j*nx + i)*nz + k, con j da sud a nord. */
export class Griglia {
  constructor({ lon0, lat0, nx, ny, dlon, dlat }, rilievo, sotto = 4) {
    Object.assign(this, { lon0, lat0, nx, ny, dlon, dlat, nz: BORDI.length - 1, sotto }); const nz = this.nz, n = nx * ny * nz;
    this.ze = Float64Array.from(BORDI); this.zc = new Float64Array(nz); this.dz = new Float64Array(nz);
    for (let k = 0; k < nz; k++) { this.zc[k] = (BORDI[k] + BORDI[k + 1]) / 2; this.dz[k] = BORDI[k + 1] - BORDI[k]; }
    this.dy = dlat * KM_LAT * 1000; this.dx = Float64Array.from({ length: ny }, (_, j) => dlon * kmLon(lat0 + j * dlat) * 1000);
    this.dxs = Float64Array.from({ length: ny + 1 }, (_, j) => dlon * kmLon(lat0 + (j - .5) * dlat) * 1000);       // lunghezza dei bordi sud di ogni riga
    // parte libera (non roccia) di celle e facce
    this.vol = new Float32Array(n); this.ax = new Float32Array((nx + 1) * ny * nz); this.ay = new Float32Array(nx * (ny + 1) * nz); this.az = new Float32Array(nx * ny * (nz + 1));
    this.hs = new Float32Array(nx * ny); this.hmin = new Float32Array(nx * ny); this.hbassa = new Float32Array(nx * ny); this.k0 = new Uint8Array(nx * ny);
    const S = sotto, h = new Float64Array(S * S), ord = new Float64Array(S * S);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const c = j * nx + i, la = lat0 + j * dlat, lo = lon0 + i * dlon; let m = 0;
      for (let a = 0, p = 0; a < S; a++) for (let b = 0; b < S; b++, p++) { h[p] = rilievo.h(la + ((a + .5) / S - .5) * dlat, lo + ((b + .5) / S - .5) * dlon); m += h[p]; }
      ord.set(h); ord.sort(); this.hs[c] = m / (S * S); this.hmin[c] = ord[0]; this.hbassa[c] = ord[Math.floor(S * S * .2)];
      for (let k = 0; k < nz; k++) { let v = 0, t = 0; for (let p = 0; p < S * S; p++) { v += Math.max(0, Math.min(1, (BORDI[k + 1] - h[p]) / this.dz[k])); if (h[p] < BORDI[k + 1]) t++; } v /= S * S; this.vol[c * nz + k] = v < .02 ? 0 : v; this.az[c * (nz + 1) + k + 1] = v < .02 ? 0 : t / (S * S); }
      let k = 0; while (k < nz - 1 && this.vol[c * nz + k] === 0) k++; this.k0[c] = k;
    }
    const T = Math.max(6, S), lib = (hf, k) => { let v = 0; for (let p = 0; p < T; p++) v += Math.max(0, Math.min(1, (BORDI[k + 1] - hf[p]) / this.dz[k])); return v / T; }, hf = new Float64Array(T);
    for (let j = 0; j < ny; j++) for (let i = 0; i <= nx; i++) { const lo = lon0 + (i - .5) * dlon; for (let p = 0; p < T; p++) hf[p] = rilievo.h(lat0 + (j + (p + .5) / T - .5) * dlat, lo);
      for (let k = 0; k < nz; k++) { const L = i > 0 ? this.vol[(j * nx + i - 1) * nz + k] : 1, D = i < nx ? this.vol[(j * nx + i) * nz + k] : 1; this.ax[(j * (nx + 1) + i) * nz + k] = L > 0 && D > 0 ? lib(hf, k) : 0; } }
    for (let j = 0; j <= ny; j++) for (let i = 0; i < nx; i++) { const la = lat0 + (j - .5) * dlat; for (let p = 0; p < T; p++) hf[p] = rilievo.h(la, lon0 + (i + (p + .5) / T - .5) * dlon);
      for (let k = 0; k < nz; k++) { const L = j > 0 ? this.vol[((j - 1) * nx + i) * nz + k] : 1, D = j < ny ? this.vol[(j * nx + i) * nz + k] : 1; this.ay[(j * nx + i) * nz + k] = L > 0 && D > 0 ? lib(hf, k) : 0; } }
  }
  /** Posizione in celle (centro della cella = numero intero). */
  xy(lat, lon) { return [(lon - this.lon0) / this.dlon, (lat - this.lat0) / this.dlat]; }
  dentro(lat, lon, m = 0) { const [x, y] = this.xy(lat, lon); return x >= m && y >= m && x <= this.nx - 1 - m && y <= this.ny - 1 - m; }
  strato(z) { let a = 0, b = this.nz - 1; while (a < b) { const m = (a + b + 1) >> 1; if (this.ze[m] <= z) a = m; else b = m - 1; } return a; }
}
