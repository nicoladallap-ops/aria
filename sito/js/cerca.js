// Cerca un posto per nome: paesi, valli, cime, valichi e stazioni.
const TIPI = { c: 'cima', v: 'valico', a: 'zona' };
/** Senza accenti, maiuscole e segni: "Forlì" e "forli" sono la stessa cosa. */
export const piano = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** Elenco in cui cercare. luoghi: { n, la, lo, z, t }, t = abitanti oppure tipo; stazioni: quelle della mappa. */
export function elenco(luoghi, stazioni = []) {
  return [...luoghi.map(p => ({ n: p.n, lat: p.la, lon: p.lo, z: p.z, che: typeof p.t === 'number' ? 'paese' : TIPI[p.t] || '', peso: typeof p.t === 'number' ? Math.log10(Math.max(10, p.t)) : 3 })), ...stazioni.map(s => ({ id: s.id, n: s.nome, lat: s.lat, lon: s.lon, z: s.z, che: 'stazione', peso: 0 }))].map(p => ({ ...p, k: piano(p.n) }));
}
/** I primi posti il cui nome contiene tutte le parole scritte: prima chi comincia così, poi i più grandi. */
export function trova(l, testo, quanti = 8) {
  const q = piano(testo), parole = q.split(' ').filter(Boolean); if (!parole.length) return []; const out = [];
  for (const p of l) { const nomi = p.k.split(' '); if (!parole.every(w => nomi.some(n => n.startsWith(w)) || (w.length > 3 && p.k.includes(w)))) continue; out.push([p, p.k === q ? 30 : p.k.startsWith(q) ? 20 : nomi.some(n => n.startsWith(parole[0])) ? 10 : 0]); }
  return out.sort((a, b) => b[1] + b[0].peso - a[1] - a[0].peso || a[0].n.length - b[0].n.length).slice(0, quanti).map(x => x[0]);
}
/** Casella con l'elenco dei posti trovati. scelto(posto) quando se ne tocca uno. */
export class Cerca {
  constructor(box, scelto) {
    this.box = box; this.scelto = scelto; this.l = []; this.qui = -1; this.campo = box.querySelector('input'); this.ul = box.querySelector('ul');
    this.campo.oninput = () => this.mostra(); this.campo.onkeydown = e => { const n = this.ul.children.length; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (n) this.segna((this.qui + (e.key === 'ArrowDown' ? 1 : n - 1 + (this.qui < 0 ? 1 : 0))) % n); } else if (e.key === 'Enter') { e.preventDefault(); this.prendi(Math.max(0, this.qui)); } };
  }
  apri() { this.box.hidden = false; this.campo.select(); this.campo.focus(); this.mostra(); }
  mostra() {
    this.trovati = trova(this.l, this.campo.value); this.qui = -1; this.campo.removeAttribute('aria-activedescendant'); const vuoto = this.campo.value.trim().length > 1 && !this.trovati.length;
    this.ul.replaceChildren(...this.trovati.map((p, i) => { const li = document.createElement('li'), b = document.createElement('span'), s = document.createElement('small'); li.id = 'trovato' + i; li.setAttribute('role', 'option'); b.textContent = p.n; s.textContent = [p.che, p.che === 'zona' || p.z == null ? null : `${Math.round(p.z)} m`].filter(Boolean).join(', '); li.append(b, s); li.onpointerdown = e => e.preventDefault(); li.onclick = () => this.prendi(i); return li; }));
    if (vuoto) { const li = document.createElement('li'); li.className = 'niente'; li.textContent = 'Nessun posto con questo nome'; this.ul.append(li); } this.campo.setAttribute('aria-expanded', this.trovati.length > 0);
  }
  segna(i) { this.ul.children[this.qui]?.setAttribute('aria-selected', false); this.qui = i; const li = this.ul.children[i]; li?.setAttribute('aria-selected', true); if (li?.id) this.campo.setAttribute('aria-activedescendant', li.id); }
  prendi(i) { const p = this.trovati?.[i]; if (p) this.scelto(p); }
}
