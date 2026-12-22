// Prepara una cartella dati/ di prova con le ore vere raccolte: node prove/dati_finti.mjs <cartella>
import fs from 'fs';
import { daMeteo4 } from '../sito/js/stazioni.js';
import { ZONA } from '../sito/js/motore.js';
import { giudica, conNumero } from '../sito/js/qualita.js';
const D = process.env.DATI || '/home/claude/dati/', O = process.argv[2]; fs.mkdirSync(O + '/sfondo', { recursive: true }); fs.mkdirSync(O + '/stazioni', { recursive: true });
const sf = fs.readdirSync(D + 'raccolta/sfondo').filter(f => /^\d{10}\.bin$/.test(f)); for (const f of [...sf, 'quote_icon-d2-ruc.bin']) fs.copyFileSync(D + 'raccolta/sfondo/' + f, O + '/sfondo/' + f);
const IST = JSON.parse(fs.readFileSync(D + 'istantanee.json')), k = []; for (const o in IST) { const t = Date.UTC(+o.slice(0, 4), +o.slice(4, 6) - 1, +o.slice(6, 8), +o.slice(8, 10)); fs.writeFileSync(`${O}/stazioni/${o}00.json`, JSON.stringify({ t, st: IST[o].map(s => ({ ...s, uff: true, t })) })); k.push(o + '00'); }
fs.writeFileSync(O + '/indice.json', JSON.stringify({ quote: 'sfondo/quote_icon-d2-ruc.bin', sfondi: sf.map(f => f.slice(0, 10)), istantanee: k, verifica: null, esclusi: giudica(null, conNumero(JSON.parse(fs.readFileSync(new URL('../esclusioni.json', import.meta.url))), [['694', 'Marcellise']])) })); console.log(sf.length, 'ore,', k.length, 'istantanee;', daMeteo4(JSON.parse(fs.readFileSync(fs.readdirSync(D + 'raccolta').filter(f => f.startsWith('meteo4')).map(f => D + 'raccolta/' + f)[0])), ZONA).length, 'stazioni Meteo4');
