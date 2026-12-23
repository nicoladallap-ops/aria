// Immagini a riquadri stese sul rilievo (la mappa delle zone fredde): una finestra fissa su tutto il territorio e due più fitte che seguono lo sguardo.
import * as T from '../fissi/three.js';
const MX = lon => (lon + 180) / 360, MY = lat => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2, AREA = [MX(10.336), MY(47.119), MX(13.154), MY(44.74)];
const vuota = () => { const t = new T.DataTexture(new Uint8Array(4), 1, 1, T.RGBAFormat, T.UnsignedByteType); t.needsUpdate = true; return t; };
/** Metri per punto dello schermo a una certa distanza (km), con l'obiettivo della scena. */
const METRI = 156543 * Math.cos(45.95 * Math.PI / 180);
export const GLSL_TELO = n => `uniform sampler2D ${n}0, ${n}1, ${n}2; uniform vec4 ${n}R0, ${n}R1, ${n}R2;
vec4 ${n}(vec2 m) { vec2 a = (m - ${n}R0.xy) * ${n}R0.zw, b = (m - ${n}R1.xy) * ${n}R1.zw, c = (m - ${n}R2.xy) * ${n}R2.zw; vec4 t = texture(${n}0, a), u = texture(${n}1, b), v = texture(${n}2, c); vec2 e = min(b, 1. - b), f = min(c, 1. - c); t = vec4(t.rgb / max(t.a, .004), t.a); t = mix(t, vec4(u.rgb / max(u.a, .004), 1.), u.a * smoothstep(0., .04, min(e.x, e.y))); return mix(t, vec4(v.rgb / max(v.a, .004), 1.), v.a * smoothstep(0., .04, min(f.x, f.y))); }`;          // si divide per l'opacità: accanto a un riquadro non ancora arrivato il colore resta quello giusto
export class Telo {
  /** url(z, x, y) → indirizzo; lato: pixel di un riquadro; z0: livello della finestra fissa; z1: il più fitto; quanti: riquadri per lato delle finestre mobili; origine: angolo nord-ovest [lon, lat] da cui si contano le coordinate. */
  constructor({ nome, url, lato, z0, z1, quanti, origine, pronto = () => {}, tieni = 220 }) {
    Object.assign(this, { nome, url, lato, z0, z1, quanti, pronto, tieni }); this.o = [MX(origine[0]), MY(origine[1])]; this.foto = new Map(); this.attese = new Set(); this.errori = 0; this.uniformi = {}; for (let k = 0; k < 3; k++) { this.uniformi[nome + k] = { value: vuota() }; this.uniformi[`${nome}R${k}`] = { value: [0, 0, 1, 1] }; }
    const n = 2 ** z0, x0 = Math.floor(AREA[0] * n), y0 = Math.floor(AREA[1] * n); this.f = [{ z: z0, x: x0, y: y0, nx: Math.floor(AREA[2] * n) - x0 + 1, ny: Math.floor(AREA[3] * n) - y0 + 1 }, null, null];
  }
  prepara(k, f) {
    const c = f.c = document.createElement('canvas'); c.width = f.nx * this.lato; c.height = f.ny * this.lato; f.g = c.getContext('2d'); const t = f.t = new T.CanvasTexture(c); t.flipY = false; t.colorSpace = T.NoColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 8; this.uniformi[this.nome + k].value.dispose?.(); this.uniformi[this.nome + k].value = t; return f;
  }
  /** Porta le finestre dove si guarda. dist: km dalla camera al centro della vista. */
  segui(lat, lon, dist, schermo = 800) {
    if (!this.f[0].c) { this.prepara(0, this.f[0]); this.riempi(0); } const mpp = .611 * dist * 1000 / schermo, giusto = Math.log2(METRI / mpp) - Math.log2(this.lato / 256), z2 = Math.max(this.z0, Math.min(this.z1, Math.round(giusto + .15)));
    for (const [k, z] of [[1, z2 - 1], [2, z2]]) { let f = this.f[k]; if (z <= this.z0) { if (f) { f.spento = true; this.uniformi[`${this.nome}R${k}`].value = [9, 9, 1, 1]; } continue; } const n = 2 ** z, q = this.quanti, cx = MX(lon) * n, cy = MY(lat) * n; if (!f) f = this.prepara(k, this.f[k] = { nx: q, ny: q, z: -1 }); if (f.z === z && !f.spento && Math.abs(cx - f.x - q / 2) < q * .2 + .3 && Math.abs(cy - f.y - q / 2) < q * .2 + .3) continue; f.z = z; f.x = Math.round(cx - q / 2); f.y = Math.round(cy - q / 2); f.spento = false; f.g.clearRect(0, 0, f.c.width, f.c.height); this.riempi(k); }
  }
  riempi(k) { const f = this.f[k], n = 2 ** f.z; this.uniformi[`${this.nome}R${k}`].value = [f.x / n - this.o[0], f.y / n - this.o[1], n / f.nx, n / f.ny]; f.t.needsUpdate = true; const c = []; for (let j = 0; j < f.ny; j++) for (let i = 0; i < f.nx; i++) c.push([Math.hypot(i + .5 - f.nx / 2, j + .5 - f.ny / 2), f.x + i, f.y + j]); c.sort((a, b) => a[0] - b[0]); for (const [, x, y] of c) this.chiedi(f.z, x, y); this.pronto(); }
  async chiedi(z, x, y, prova = 0) {
    const n = 2 ** z; if ((x + 1) / n < AREA[0] || x / n > AREA[2] || (y + 1) / n < AREA[1] || y / n > AREA[3]) return null; const k = `${z}/${x}/${y}`; if (this.foto.has(k)) { const b = this.foto.get(k); this.foto.delete(k); this.foto.set(k, b); if (b) this.metti(z, x, y, b); return b; } if (this.attese.has(k)) return null; this.attese.add(k);
    try { const r = await fetch(this.url(z, x, y)); if (!r.ok) throw new Error(r.status); const b = await createImageBitmap(await r.blob()); this.foto.set(k, b); while (this.foto.size > this.tieni) { const [a, v] = this.foto.entries().next().value; v?.close?.(); this.foto.delete(a); } this.metti(z, x, y, b); return b; } catch (e) { this.errori++; if (!prova) setTimeout(() => this.chiedi(z, x, y, 1), 2500); return null; } finally { this.attese.delete(k); }
  }
  metti(z, x, y, b) { for (const f of this.f) if (f?.c && f.z === z && !f.spento && x >= f.x && y >= f.y && x < f.x + f.nx && y < f.y + f.ny) { f.g.drawImage(b, (x - f.x) * this.lato, (y - f.y) * this.lato, this.lato, this.lato); f.nuovo = true; } if (!this.timer) this.timer = setTimeout(() => { this.timer = null; for (const f of this.f) if (f?.nuovo) { f.nuovo = false; f.t.needsUpdate = true; } this.pronto(); }, 140); }
  /** Valori del riquadro più fitto attorno a un punto: [lat, lon, primo canale 0-255] entro r metri. */
  async attorno(lat, lon, r) {
    const n = 2 ** this.z1, L = this.lato, px = METRI / n * 256 / L, k = Math.ceil(r / px), X = MX(lon) * n * L, Y = MY(lat) * n * L, w = 2 * k + 1, c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d', { willReadFrequently: true }), x0 = Math.floor(X) - k, y0 = Math.floor(Y) - k; let visti = 0;
    for (let y = Math.floor(y0 / L); y <= Math.floor((y0 + w - 1) / L); y++) for (let x = Math.floor(x0 / L); x <= Math.floor((x0 + w - 1) / L); x++) { const q = `${this.z1}/${x}/${y}`; let b = this.foto.get(q); if (!b) { b = await this.chiedi(this.z1, x, y); for (let t = 0; !b && this.attese.has(q) && t < 60; t++) { await new Promise(f => setTimeout(f, 60)); b = this.foto.get(q); } } if (b) { g.drawImage(b, x * L - x0, y * L - y0); visti++; } }
    if (!visti) return null; const d = g.getImageData(0, 0, w, w).data, out = []; for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const e = Math.hypot(i - k, j - k) * px, o = (j * w + i) * 4; if (e <= r && d[o + 3]) out.push([e, d[o], i - k, k - j]); } return { px, v: out, qui: out.find(q => q[2] === 0 && q[3] === 0)?.[1] ?? null };
  }
}
export { MX, MY };
