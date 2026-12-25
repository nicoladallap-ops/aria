// Il vento sulla mappa, solo i conti. Scie: linee di corrente a distanza regolare l'una dall'altra, su cui scorrono tratti che sfumano. Una linea si ferma prima di entrare nello spazio di un'altra, quindi non si incrociano (Jobard e Lefer, 1997).
// Frecce: ferme, su una maglia regolare, più lunghe dove il vento è più forte.
// I punti stanno nello spazio della scena (x verso est, y quota, z verso sud, in km); le distanze tra le linee si misurano in punti dello schermo, come se il terreno fosse piatto: così anche in 3D una linea dietro un monte non toglie il posto a quelle davanti.
/** Secondi di coda di un tratto e ogni quanti secondi ne passa un altro sulla stessa linea. */
export const CODA = 1.1; const RITMO = [1.9, 2.7], CALMA = .15, BORDO = 26, PIU_LUNGO = 1.5, ORA = () => performance.now();
const caso = (a, b) => a + Math.random() * (b - a);
export class Scie {
  /** aria(x, z, y, o): vento in un punto; y null alla partenza. Scrive in o velocità verso est, nord e alto (m/s) e la quota a cui passa la linea (km); false dove non c'è. */
  constructor(aria, leggero = false) {
    this.aria = aria; this.minimo = leggero ? 17 : 15; this.sep = this.minimo; this.stretto = .55 * this.sep; this.passo = 4.5; this.N = leggero ? 700 : 2400; this.K = 40; this.ms = leggero ? 5 : 7; this.o = [0, 0, 0, 0]; this.vtip = 2; this.d = 100;
    const n = this.N * this.K; for (const a of ['X', 'Y', 'Z', 'T', 'S', 'U', 'V']) this[a] = new Float32Array(n);          // T secondi dalla partenza, S aria che sale, U e V posto sullo schermo
    this.prossimo = new Int32Array(n); this.quanti = new Uint8Array(this.N); this.nata = new Float64Array(this.N); this.muore = new Float64Array(this.N); this.fase = new Float32Array(this.N); this.ritmo = new Float32Array(this.N); this.fuori = new Uint8Array(this.N);
    this.t = Object.fromEntries(['X', 'Y', 'Z', 'T', 'S', 'U', 'V'].map(a => [a, new Float32Array(2 * this.K + 1)]));
    // quello che va alla scheda grafica: un pezzo di linea per volta. aA e aB: estremi; aT: tempo ai due estremi, fase, ritmo (0: segno fermo); aV: nascita, fine, aria che sale, spessore; aE: quanto si vede ai due estremi
    this.posti = leggero ? 16000 : 56000; this.g = { aA: new Float32Array(this.posti * 3), aB: new Float32Array(this.posti * 3), aT: new Float32Array(this.posti * 4), aV: new Float32Array(this.posti * 4), aE: new Float32Array(this.posti * 2) }; this.n = 0; this.piena = false; this.ultimo = -1e9; this.da = 0;
  }
  /** Punto di vista. M: matrice che porta dalla scena allo schermo (16 numeri per colonne); W, H: misure; y: quota del piano su cui si misurano le distanze (km); d: distanza della camera; c: centro { x, z }; r: quanto lontano dal centro si disegna (km); m: quanto oltre il bordo dello schermo, in su e in giù. */
  vista(M, W, H, y, d, c, r, m = BORDO) {
    m = BORDO * Math.ceil(m / BORDO);
    const a = W / 2, b = H / 2, w = [M[3], M[11], M[7] * y + M[15]], h = [a * M[0] + a * w[0], a * M[8] + a * w[1], a * (M[4] * y + M[12]) + a * w[2], b * w[0] - b * M[1], b * w[1] - b * M[9], b * w[2] - b * (M[5] * y + M[13]), ...w];
    const [A, B, C, D, E, F, G, I, L] = h, det = A * (E * L - F * I) - B * (D * L - F * G) + C * (D * I - E * G); if (!(Math.abs(det) > 1e-12)) return false;
    const prima = this.h, q = prima && [[0, 0], [r * .5, 0], [0, r * .5], [-r * .4, -r * .4]].map(([x, z]) => { const p = this.dove(c.x + x, c.z + z), s = this.dove(c.x + x, c.z + z, h); return p && s ? Math.hypot(p[0] - s[0], p[1] - s[1]) : 1e3; }); const mossa = !prima || Math.max(...q) > .75 || W !== this.W || H !== this.H || m !== this.m;
    if (!mossa) return false; this.h = h; this.inv = [E * L - F * I, C * I - B * L, B * F - C * E, F * G - D * L, A * L - C * G, C * D - A * F, D * I - E * G, B * G - A * I, A * E - B * D].map(v => v / det); this.d = d; this.c = c; this.r = r; this.fuoco = b * Math.hypot(M[1], M[9], M[5] / (this.esa || 1)); this.spostata = true;
    if (W !== this.W || H !== this.H || m !== this.m) {
      // sugli schermi grandi le linee stanno un po' più larghe, perché bastino per tutto
      this.W = W; this.H = H; this.m = m; const A = W + 2 * BORDO, B = H + 2 * m; this.sep = this.minimo * Math.max(1, Math.sqrt(A * B / (this.minimo * 80 * this.N))); this.stretto = .55 * this.sep;
      const l = this.stretto, e = .95 * this.sep, i = Math.ceil(A / e), j = Math.ceil(B / e); this.nx = Math.ceil(A / l) + 1; this.ny = Math.ceil(B / l) + 1; this.capo = new Int32Array(this.nx * this.ny); this.si = i; this.da = 0; this.semi = Uint32Array.from({ length: i * j }, (_, k) => k); for (let k = this.semi.length - 1; k > 0; k--) { const q = Math.random() * (k + 1) | 0, x = this.semi[k]; this.semi[k] = this.semi[q]; this.semi[q] = x; }
    }
    return true;
  }
  /** Posto sullo schermo di un punto del piano, con la profondità; null se sta dietro. */
  dove(x, z, h = this.h) { const w = h[6] * x + h[7] * z + h[8]; return w > 1e-6 ? [(h[0] * x + h[1] * z + h[2]) / w, (h[3] * x + h[4] * z + h[5]) / w, w] : null; }
  /** Il contrario: che punto del piano si vede lì. */
  sotto(u, v) { const i = this.inv, w = i[6] * u + i[7] * v + i[8]; if (Math.abs(w) < 1e-12) return null; const x = (i[0] * u + i[1] * v + i[2]) / w, z = (i[3] * u + i[4] * v + i[5]) / w; return this.h[6] * x + this.h[7] * z + this.h[8] > 1e-6 && Math.hypot(x - this.c.x, z - this.c.z) < this.r ? [x, z] : null; }
  /** Velocità con cui i tratti si muovono sulla mappa (km al secondo): il vento debole va un po' più del vero, altrimenti la direzione non si legge. */
  corre(V) { const k = Math.max(CALMA, V), t = Math.max(.6, this.vtip); return k * Math.max(70, Math.min(3200, this.d * 27 / (1.2 + this.vtip))) / 1000 * Math.min(2.4, (k / t) ** -.4); }
  libero(u, v, r) { const l = this.stretto, a = (u + BORDO) / l, b = (v + this.m) / l, k = Math.ceil(r / l), x0 = Math.max(0, (a | 0) - k), x1 = Math.min(this.nx - 1, (a | 0) + k), y0 = Math.max(0, (b | 0) - k), y1 = Math.min(this.ny - 1, (b | 0) + k), q = r * r; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) for (let p = this.capo[y * this.nx + x]; p >= 0; p = this.prossimo[p]) { const e = this.U[p] - u, f = this.V[p] - v; if (e * e + f * f < q) return false; } return true; }
  dentro(u, v) { return u > -BORDO && v > -this.m && u < this.W + BORDO && v < this.H + this.m; }
  segna(p) { const u = this.U[p], v = this.V[p]; if (!this.dentro(u, v)) return; const k = ((v + this.m) / this.stretto | 0) * this.nx + ((u + BORDO) / this.stretto | 0); this.prossimo[p] = this.capo[k]; this.capo[k] = p; }
  /** Rimette al loro posto le linee vive. Se la vista è cambiata, quelle finite fuori, troppo vicine tra loro o disegnate per un altro ingrandimento lasciano il posto. */
  riordina(t) {
    this.capo.fill(-1); const K = this.K, mossa = this.spostata; this.spostata = false;
    for (let i = 0; i < this.N; i++) { const n = this.quanti[i]; if (!n) continue; if (this.muore[i] <= t) { this.quanti[i] = 0; continue; } if (this.fuori[i]) continue; const a = i * K;
      if (mossa) { let vede = 0, urta = 0, lungo = 0; for (let j = 0; j < n; j++) { const p = a + j, q = this.dove(this.X[p], this.Z[p]); this.U[p] = q ? q[0] : -1e4; this.V[p] = q ? q[1] : -1e4; if (j) lungo += Math.hypot(this.U[p] - this.U[p - 1], this.V[p] - this.V[p - 1]); if (q && this.dentro(q[0], q[1])) { vede++; if (!this.libero(q[0], q[1], .7 * this.stretto)) urta += this.libero(q[0], q[1], .5 * this.stretto) ? 1 : n; } } const f = lungo / ((n - 1) * this.passo); if (!vede || urta > .2 * n || f > 1.7 || f < .55) { this.via(i, t, vede ? .3 : 0); continue; } }
      for (let j = 0; j < n; j++) this.segna(a + j); }
  }
  /** Una linea che se ne va: sfuma in s secondi e intanto non occupa più posto. */
  via(i, t, s) { if (!s) { this.quanti[i] = 0; return; } this.fuori[i] = 1; this.muore[i] = Math.min(this.muore[i], t + s); }
  /** È cambiata l'aria: le linee si rifanno, un po' per volta oppure subito (altra quota). */
  cambia(t, subito = false) { for (let i = 0; i < this.N; i++) if (this.quanti[i]) { if (subito) this.via(i, t, .2); else this.muore[i] = Math.min(this.muore[i], t + caso(.05, .9)); } this.piena = false; this.da = 0; this.ultimo = -1e9; }
  /** Metà di una linea: da metà array in avanti (verso 1) o all'indietro (-1). Ritorna quanti punti. */
  meta(verso, quanti) {
    const t = this.t, m = this.K, o = this.o; let x = t.X[m], z = t.Z[m], y = t.Y[m], s = 0, u0 = t.U[m], v0 = t.V[m], gira = 0, pa = null, n = 0; if (!this.aria(x, z, y, o)) return 0;
    for (; n < quanti; n++) { const V = Math.hypot(o[0], o[1]); if (V < CALMA) break; let dx = verso * o[0] / V, dz = -verso * o[1] / V; const e = this.dove(x + dx * .02, z + dz * .02), k = this.dove(x, z); if (!e || !k) break; const ds = Math.min(PIU_LUNGO, this.passo / Math.max(.5, Math.hypot(e[0] - k[0], e[1] - k[1]) / .02)), a = Math.atan2(dz, dx); if (pa != null) { let g = a - pa; if (g > Math.PI) g -= 2 * Math.PI; else if (g < -Math.PI) g += 2 * Math.PI; gira += g; if (Math.abs(gira) > 5.2 || Math.abs(g) > 1.3) break; } pa = a;
      // passo con il vento di metà strada: tra valli e creste la direzione cambia in poche centinaia di metri
      const sale = verso * o[2] / V; if (this.aria(x + dx * ds / 2, z + dz * ds / 2, y + sale * ds / 2, o)) { const w = Math.hypot(o[0], o[1]); if (w > CALMA) { dx = verso * o[0] / w; dz = -verso * o[1] / w; } }
      const y1 = y + sale * ds; x += dx * ds; z += dz * ds; const q = this.dove(x, z); if (!q || !this.dentro(q[0], q[1]) || !this.libero(q[0], q[1], this.stretto) || !this.aria(x, z, y1, o)) break; y = o[3]; s += ds / this.corre(V); u0 = q[0]; v0 = q[1]; const p = m + verso * (n + 1); t.X[p] = x; t.Y[p] = y; t.Z[p] = z; t.T[p] = verso * s; t.S[p] = o[2]; t.U[p] = u0; t.V[p] = v0; if (s > 6) { n++; break; } }
    return n;
  }
  traccia(u, v, t) {
    const q = this.sotto(u, v), o = this.o; if (!q || !this.aria(q[0], q[1], null, o) || Math.hypot(o[0], o[1]) < CALMA) return false; const T = this.t, m = this.K; T.X[m] = q[0]; T.Z[m] = q[1]; T.Y[m] = o[3]; T.S[m] = o[2]; T.T[m] = 0; T.U[m] = u; T.V[m] = v;
    const tot = Math.min(this.K - 1, Math.round(caso(60, 175) / this.passo)), a = this.meta(1, tot * caso(.35, .65) | 0), b = this.meta(-1, tot - a), n = a + b + 1; if (n < 5) return false; let i = this.libera_ ?? 0; const fine = i; while (this.quanti[i]) { i = (i + 1) % this.N; if (i === fine) return null; } this.libera_ = i;
    const d = i * this.K, t0 = T.T[m - b]; for (let j = 0; j < n; j++) { const s = m - b + j, p = d + j; this.X[p] = T.X[s]; this.Y[p] = T.Y[s]; this.Z[p] = T.Z[s]; this.T[p] = T.T[s] - t0; this.S[p] = T.S[s]; this.U[p] = T.U[s]; this.V[p] = T.V[s]; this.segna(p); }
    this.quanti[i] = n; this.fuori[i] = 0; this.nata[i] = t; this.muore[i] = t + caso(5, 10); this.ritmo[i] = caso(...RITMO); this.fase[i] = Math.random() * 10; return true;
  }
  /** Riempie i vuoti, per non più di ms millesimi. */
  riempi(t, ms) { const f = ORA() + ms, n = this.semi.length, e = .95 * this.sep, du = caso(-.5, .5) * e, dv = caso(-.5, .5) * e; if (!this.da) { this.du = du; this.dv = dv; } for (; this.da < n; this.da++) { const k = this.semi[this.da], u = (k % this.si + .5) * e - BORDO + this.du, v = ((k / this.si | 0) + .5) * e - this.m + this.dv; if (this.dentro(u, v) && this.libero(u, v, this.sep) && this.traccia(u, v, t) === null) { this.da = n; break; } if (!(this.da & 31) && ORA() > f) { this.da++; return false; } } this.da = 0; return true; }
  /** Un giro: via le linee finite, dentro le nuove. t in secondi. Ritorna true se c'è qualcosa di nuovo da disegnare. */
  giro(t) {
    if (!this.h) return false; const ogni = this.piena ? this.spostata ? .09 : .24 : 0; if (t - this.ultimo < ogni) return false; this.ultimo = t; this.riordina(t); this.piena = this.riempi(t, this.ms); this.scrivi(t); return true;
  }
  scrivi(t) {
    const { aA, aB, aT, aV, aE } = this.g, K = this.K; let n = 0; this.epoca = t;
    for (let i = 0; i < this.N && n < this.posti - K; i++) { const q = this.quanti[i]; if (!q) continue; const a = i * K, P = this.ritmo[i], f = (t + this.fase[i]) % P, tot = this.T[a + q - 1], nasce = this.nata[i] - t, muore = this.muore[i] - t, vede = p => Math.max(0, Math.min(1, this.T[p] / .2, (tot - this.T[p]) / .25));
      for (let j = 0; j < q - 1; j++, n++) { const p = a + j, r = p + 1, x = n * 3, y = n * 4; aA[x] = this.X[p]; aA[x + 1] = this.Y[p]; aA[x + 2] = this.Z[p]; aB[x] = this.X[r]; aB[x + 1] = this.Y[r]; aB[x + 2] = this.Z[r]; aT[y] = this.T[p]; aT[y + 1] = this.T[r]; aT[y + 2] = f; aT[y + 3] = P; aV[y] = nasce; aV[y + 1] = muore; aV[y + 2] = .5 * (this.S[p] + this.S[r]); aV[y + 3] = 1; aE[n * 2] = vede(p); aE[n * 2 + 1] = vede(r); } }
    this.n = n;
  }
  /** Frecce ferme. passo: distanza tra una e l'altra in punti dello schermo. Dall'alto la maglia è quella giusta per l'ingrandimento; in 3D sta ferma sul terreno e si infittisce, a raddoppi, dove la camera è vicina. */
  frecce(t, passo = 42, piana = false) {
    if (!this.h) return; const { aA, aB, aT, aV, aE } = this.g, o = this.o, cx = this.c.x, cz = this.c.z, qui = this.dove(cx, cz), km = qui ? this.fuoco / qui[2] : 10; let n = 0; this.epoca = t; this.lista = [];
    const s0 = passo / km; if (piana && !(Math.abs(Math.log(s0 / this.sF)) < .04)) this.sF = s0; const s = piana ? this.sF : 2 ** Math.floor(Math.log2(s0 / 2)), r = Math.min(this.r, piana ? 1e9 : this.r), i0 = Math.ceil((cx - r) / s), i1 = Math.floor((cx + r) / s), j0 = Math.ceil((cz - r) / s), j1 = Math.floor((cz + r) / s), zeri = k => k ? Math.min(6, 31 - Math.clz32(k & -k)) : 6;
    const seg = (a, b, w, l, e = 1) => { if (n >= this.posti) return; const x = n * 3, y = n * 4; aA[x] = a[0]; aA[x + 1] = a[1]; aA[x + 2] = a[2]; aB[x] = b[0]; aB[x + 1] = b[1]; aB[x + 2] = b[2]; aT[y] = aT[y + 1] = aT[y + 2] = aT[y + 3] = 0; aV[y] = -9; aV[y + 1] = 1e9; aV[y + 2] = w; aV[y + 3] = l; aE[n * 2] = aE[n * 2 + 1] = e; n++; };
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = i * s, z = j * s, q = this.dove(x, z); if (!q || !this.dentro(q[0], q[1])) continue; const k = this.fuoco / q[2]; if (!piana && (Math.hypot(x - cx, z - cz) > r || s * 2 ** Math.min(zeri(i), zeri(j)) * k < .84 * passo)) continue; if (!this.aria(x, z, null, o)) continue;
      const V = Math.hypot(o[0], o[1]), w = o[2], y = o[3], f = Math.min(1, V / 14) ** .6, L = V < .3 ? 0 : 9 + 21 * f, l = 1 + .5 * f, vede = Math.min(1, .5 + .3 * V); this.lista.push([x, z, o[0], o[1], L]); if (!L) { const e = 1.1 / k; seg([x - e, y, z], [x + e, y, z], 0, 1.5, .6); continue; } const dx = o[0] / V, dz = -o[1] / V, a = L / 2 / k, quota = (p, r) => this.aria(p, r, null, o) ? o[3] : y, c = [x - dx * a, 0, z - dz * a], b = [x + dx * a, 0, z + dz * a]; c[1] = quota(c[0], c[2]); b[1] = quota(b[0], b[2]);
      seg(c, b, w, l, vede); const g = Math.min(.42 * L, 9) / k, su = (c[1] - b[1]) * g / (2 * a); for (const e of [.5, -.5]) seg([b[0] - (dx * .866 - dz * e) * g, b[1] + su, b[2] - (dz * .866 + dx * e) * g], b, w, l, vede); }
    this.n = n; this.spostata = false; this.ultimo = t; this.piena = true;
  }
}
