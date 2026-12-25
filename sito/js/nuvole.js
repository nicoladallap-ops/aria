// Le nubi in 3D. Di ogni colonna d'aria si conoscono gli strati, ognuno con la sua base e la sua cima: tra base e cima si stendono più fogli bucati, che insieme sembrano una nube. Strati diversi stanno in fogli diversi:
// sopra la nebbia si vedono i cumuli, e più su le velature. Quota, spessore e quanto cielo è coperto vengono dai dati; gli sbuffi sono solo disegno. La nebbia che il satellite non vede è un velo grigio a righe steso sul suolo.
import * as T from '../fissi/three.js';
import { STRATI } from './colori.js';
import { ALTE } from './nubi.js';
const V = `in float aB, aC, aV, aS; out float vV, vQ, vP; out vec3 vM; uniform float uK, uSale; void main() { vV = aV; vP = aS; float y = mix(aB, aC, uK); vQ = y * 1000.; vec4 m = modelMatrix * vec4(position.x, mix(aB, y, uSale), position.z, 1.); vM = m.xyz; gl_Position = projectionMatrix * viewMatrix * m; }`;
const F = `precision highp float; in float vV, vQ, vP; in vec3 vM; out vec4 o; uniform float uK, uT, uFogli, uPx, uColore, uVelo, uVicino, uRiga, uAria, uTinta; uniform vec3 uCol[4]; uniform vec2 uLim; uniform sampler2D uPal;
float caso(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
float soffio(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(caso(i), caso(i + vec2(1., 0.)), f.x), mix(caso(i + vec2(0., 1.)), caso(i + vec2(1., 1.)), f.x), f.y); }
// da lontano la grana più fine sparisce, se no diventa sale e pepe
float nube(vec2 p) { float g = .17 * uVicino, m = .31 * (.45 + .55 * uVicino); return (.52 * soffio(p) + m * soffio(p * 2.17 + 7.1) + g * soffio(p * 4.9 + 3.3)) / (.52 + m + g); }
float riga(float h, float p, float l) { float q = h / p, w = max(1e-6, fwidth(q)); return (1. - smoothstep(l * .5 - .1, l * .5 + .9, abs(fract(q - .5) - .5) / w)) * (1. - smoothstep(.25, .5, w)); }
void main() { float bordo = smoothstep(.40, .62, vV); if (vV < .05) discard;
  // il foglio della base si vede solo guardando di sbieco: dall'alto coprirebbe, spostato, i colori della mappa che dicono la stessa cosa
  if (uColore > .5) { if (uAria < .02) discard; vec3 c = texture(uPal, vec2(clamp((vQ - uLim.x) / (uLim.y - uLim.x), 0., 1.) * .996 + .002, .5)).rgb; float l = max(.5 * riga(vQ, 100., .8 * uPx), .95 * riga(vQ, 500., 1.7 * uPx)); o = vec4(mix(c, vec3(1.), l * .85), bordo * (.74 + .2 * l) * uAria); return; }
  // nebbia bassa che il satellite non vede: un velo grigio a righe, come il simbolo della nebbia, attraverso cui si legge la mappa
  if (uVelo > 1.5) { float q = vM.z / uRiga, l = smoothstep(.34, .34 - max(.02, 1.4 * fwidth(q)), abs(fract(q) - .5)); o = vec4(mix(vec3(.90, .92, .945), vec3(.50, .56, .64), l), bordo * mix(uFogli, .5, l)); return; }
  // velature: sottili e sfilacciate, ci si vede attraverso
  if (uVelo > .5) { vec2 p = vec2(vM.x * .8 + vM.z * .6, vM.z * .8 - vM.x * .6) * vec2(.05, .19) + uT * vec2(.012, 0.); float n = nube(p); o = vec4(mix(vec3(1.), vP > 2.5 ? uCol[3] : uCol[2], uTinta), bordo * uFogli * (.25 + .75 * smoothstep(.30, .72, n)) * smoothstep(.4, 1., vV)); return; }
  // in basso la nube è piena, salendo restano solo gli sbuffi più alti
  vec2 p = vM.xz * .36 + uT * vec2(.010, .004); float n = nube(p), s = mix(.02, .60, uK); bordo = smoothstep(.34, .58, vV + .5 * (n - .5)); float a = smoothstep(s, s + .20, n + .55 * (vV - .85)) * bordo; if (a < .01) discard;
  float luce = clamp(.5 + 2.4 * (n - nube(p + vec2(.20, .20))), 0., 1.); vec3 c = mix(vec3(.70, .755, .815), vec3(1.), clamp(.34 + .5 * uK + .36 * luce * (.4 + uK), 0., 1.)); c = mix(c, (vP < 1. ? mix(uCol[0], uCol[1], vP) : mix(uCol[1], uCol[2], vP - 1.)) * (.62 + .5 * c.r), uTinta); o = vec4(c, a * uFogli); }`;
/** Toglie il rumore da una casella all'altra. */
function liscia(z, nx, ny, giri = 2) { for (let g = 0; g < giri; g++) { const o = new Float32Array(z.length); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let s = 0, w = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= nx || v >= ny) continue; const x = z[v * nx + u]; if (!Number.isFinite(x)) continue; const f = (a ? 1 : 2) * (b ? 1 : 2); s += f * x; w += f; } o[j * nx + i] = w ? s / w : NaN; } z = o; } return z; }
/** Un foglio per posto: nubi basse, seconde nubi basse, medie, alte. Quanto si lisciano: una velatura è larga, una nebbia segue la valle. */
const LISCI = [2, 4, 6, 24, 3], NEBBIA = 4;
/** Dove di strati bassi ce ne sono due la nebbia va nel primo foglio e l'altra nube nel secondo. Dove ce n'è uno solo va nel foglio dello strato che continua, scelto dalla cima: così al bordo della nebbia la nube sopra non si spezza. */
function bassi(M, n) {
  const mez = a => a.sort((x, y) => x - y)[a.length >> 1], due = []; for (let i = 0; i < n; i++) if (Number.isFinite(M.b1[i])) due.push(i); const b = [M.b0.slice(), M.b1.slice()], c = [M.c0.slice(), M.c1.slice()], w = [M.w0.slice(), M.w1.slice()]; if (due.length < 6) return { b, c, w };
  const soglia = (mez(due.map(i => M.c0[i])) + mez(due.map(i => M.c1[i]))) / 2; for (let i = 0; i < n; i++) if (Number.isFinite(M.b0[i]) && !Number.isFinite(M.b1[i]) && M.c0[i] > soglia) for (const q of [b, c, w]) { q[1][i] = q[0][i]; q[0][i] = q === w ? 0 : NaN; } return { b, c, w };
}
export class Nuvole {
  /** punto: da latitudine, longitudine e quota alla scena. */
  constructor(punto, leggero) {
    this.g = new T.Group(); this.g.visible = false; this.punto = punto; this.n = leggero ? 4 : 8; this.comuni = { uT: { value: 0 }, uVicino: { value: 1 }, uPx: { value: 1 }, uSale: { value: 1 }, uRiga: { value: 1 }, uAria: { value: 1 }, uTinta: { value: 0 }, uPal: { value: null }, uLim: { value: [0, 1] } };
    const m = (k, colore, velo = 0) => new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: V, fragmentShader: F, transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { ...this.comuni, uK: { value: k }, uColore: { value: colore }, uVelo: { value: velo }, uCol: { value: STRATI.map(x => new T.Color(x)) }, uFogli: { value: velo > 1 ? .4 : velo ? .42 : leggero ? .62 : .46 } } });
    this.bianche = Array.from({ length: this.n }, (_, k) => m(k / (this.n - 1), 0)); this.tinta = { base: m(0, 1) }; this.veli = [m(.5, 0, 1)]; this.nebbia = [m(1, 0, 2)];
  }
  mostra(m) {
    for (const o of [...this.g.children]) { this.g.remove(o); o.geometry.dispose(); } const { nx, ny, M } = m, n = nx * ny, dx = 1 / (m.r[2] * nx), dy = 1 / (m.r[3] * ny), lon0 = m.r[0] + dx / 2, lat0 = m.r[1] + dy / 2, B = bassi(M, n), fogli = [[B.b[0], B.c[0], B.w[0]], [B.b[1], B.c[1], B.w[1]], [M.b2, M.c2, M.w2], [M.b3, M.c3, M.w3], [M.foscB, M.foscC, M.fosc]];
    fogli.forEach((mio, quale) => {
      let b = new Float32Array(n).fill(NaN), c = new Float32Array(n).fill(NaN), k = 0; const w = new Float32Array(n); for (let i = 0; i < n; i++) if (Number.isFinite(mio[0][i]) && mio[2][i] > 0) { b[i] = mio[0][i]; c[i] = mio[1][i]; w[i] = mio[2][i]; k++; } if (k < 6) return;
      // attorno alla nube il foglio continua per qualche casella, trasparente: così il bordo sfuma invece di spezzarsi
      for (let g = 0; g < 5; g++) { const B = b.slice(), C = c.slice(); for (let i = 0; i < n; i++) { if (Number.isFinite(b[i])) continue; const x = i % nx, y = (i - x) / nx; let s = 0, t = 0, q = 0; for (const [e, f] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + e, v = y + f; if (u < 0 || v < 0 || u >= nx || v >= ny) continue; const o = v * nx + u; if (Number.isFinite(b[o])) { s += b[o]; t += c[o]; q++; } } if (q) { B[i] = s / q; C[i] = t / q; } } b = B; c = C; }
      b = liscia(b, nx, ny, LISCI[quale]); c = liscia(c, nx, ny, LISCI[quale]); const pieno = liscia(w, nx, ny);
      // dove la cima cambia di colpo sono due strati diversi: lì il foglio svanisce, se no farebbe una parete
      for (let i = 0; i < n; i++) { if (!(pieno[i] > 0)) continue; const x = i % nx; let salto = 0; for (const o of [x ? i - 1 : i, x < nx - 1 ? i + 1 : i, i >= nx ? i - nx : i, i < n - nx ? i + nx : i]) if (Number.isFinite(c[o])) salto = Math.max(salto, Math.abs(c[o] - c[i])); pieno[i] *= Math.max(0, Math.min(1, 1 - (salto - 260) / 340)); } const pos = new Float32Array(n * 3), aB = new Float32Array(n), aC = new Float32Array(n), aS = new Float32Array(n), idx = [];
      for (let i = 0; i < n; i++) { const x = i % nx, y = (i - x) / nx, p = this.punto(lat0 + y * dy, lon0 + x * dx, 0); pos[i * 3] = p.x; pos[i * 3 + 2] = p.z; aS[i] = quale === 3 ? (M.b3[i] >= ALTE ? 3 : 2) : quale > 1 ? 2 : M.alSuolo[i] && !(quale && Number.isFinite(M.b1[i])) ? 0 : 1; aB[i] = (Number.isFinite(b[i]) ? b[i] : 0) / 1000; aC[i] = (Number.isFinite(c[i]) ? Math.max(c[i], b[i] + 80) : 0) / 1000; if (x < nx - 1 && y < ny - 1) { const q = [i, i + 1, i + nx, i + nx + 1]; if (q.some(o => pieno[o] > .05) && q.every(o => Number.isFinite(b[o])) && Math.max(...q.map(o => b[o])) - Math.min(...q.map(o => b[o])) < 1200) idx.push(i, i + 1, i + nx, i + 1, i + nx + 1, i + nx); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); for (const [k, d] of [['aB', aB], ['aC', aC], ['aV', pieno], ['aS', aS]]) g.setAttribute(k, new T.BufferAttribute(d, 1)); g.setIndex(idx);
      for (const [mat, tinta] of quale === NEBBIA ? [[this.nebbia[0], '']] : quale === 3 ? this.veli.map(x => [x, '']) : [[this.tinta.base, 'base'], ...this.bianche.map(x => [x, ''])]) { const o = new T.Mesh(g, mat); o.frustumCulled = false; o.userData = { quale: quale === NEBBIA ? -1 : quale, tinta, k: mat.uniforms.uK.value }; this.g.add(o); }
    }); this.aggiusta();
  }
  /** nome: 'nubi' disegna le nubi, 'strati' le stesse con il colore del loro piano, 'base' solo il foglio della base, colorato secondo la quota. La cima si legge dai colori della mappa. */
  accendi(nome, pal, lim) { const foglio = nome === 'base', si = nome === 'nubi' || nome === 'strati' || foglio; this.comuni.uTinta.value = nome === 'strati' ? .72 : 0; if (si && !this.g.visible) this.da = performance.now(); this.g.visible = si; this.nome = nome; if (foglio) { this.comuni.uPal.value = pal; this.comuni.uLim.value = lim; } this.aggiusta(); }
  aggiusta() { for (const o of this.g.children) o.visible = o.userData.tinta === (this.nome === 'base' ? 'base' : this.nome === 'tetto' ? 'x' : ''); }
  /** Ordine giusto dei fogli: dal più lontano dagli occhi al più vicino. */
  /** sbieco: gradi dalla verticale. */
  passo(t, camera, px, fermo, dist = 100, sbieco = 60) { if (!this.g.visible) return; const u = this.comuni; { const s = Math.max(0, Math.min(1, (sbieco - 15) / 20)); u.uAria.value = s * s * (3 - 2 * s); } u.uVicino.value = Math.max(0, Math.min(1, (190 - dist) / 130)); u.uRiga.value = 2 ** Math.round(Math.log2(dist * .0075)); if (!fermo) u.uT.value = t / 1000 % 6283; u.uPx.value = px; const f = fermo ? 1 : Math.min(1, (t - this.da) / 1100); u.uSale.value = 1 - (1 - f) ** 3; for (const o of this.g.children) { const d = o.userData, alto = camera.y > [1.5, 5, 8, 16][Math.max(0, d.quale)]; o.renderOrder = 5.2 + .1 * (alto ? d.quale : 3 - d.quale) + .08 * (alto ? d.k : 1 - d.k); } }
}
