// Confere a base de músicas e tudo o que aponta para ela. Rode na raiz: node musicas/conferir.mjs
import { readFileSync } from "node:fs";

const ler = (arq, nome) => new Function(readFileSync(new URL(arq, import.meta.url), "utf8") + "\nreturn " + nome + ";")();
const linhas = ler("base.js", "MUSICAS_BASE");
const musicas = ler("base.js", "MUSICA");
const trechos = ler("trechos.js", "TRECHOS");
const previas = ler("previas.js", "PREVIAS");
const pacotes = ler("pacotes.js", "PACOTES_MUSICAS");
const cartas = ler("../vintedicas/cartas-musica.js", "CARTAS_MUSICA");

const erros = [];
const chave = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, "e").replace(/[^a-z0-9]+/g, "");
const existe = (n, onde) => { if (!musicas[n]) erros.push(onde + ": a música " + n + " não existe em base.js"); };

const vistas = new Map();
linhas.forEach((linha, pos) => {
  const c = linha.split("|");
  if (c.length !== 6) return erros.push("base.js: linha com " + c.length + " campos (são 6): " + linha);
  const [n, a, t, o, y, h] = c;
  if (+n !== pos) erros.push("base.js: esperava o número " + pos + " e veio " + n + " (" + t + ")");
  if (!a || !t) erros.push("base.js: falta artista ou título na " + n);
  if (o !== "B" && o !== "I") erros.push("base.js: origem inválida na " + n + ": " + o);
  if (y && !(+y >= 1900 && +y <= new Date().getFullYear())) erros.push("base.js: ano inválido na " + n + ": " + y);
  if (!"GHF".includes(h) || h.length !== 1) erros.push("base.js: nível inválido na " + n + ": " + h);
  if (h === "G" && !y) erros.push("base.js: grande hit sem ano na " + n + " (" + t + "): a Vitrola precisa dele");
  const k = chave(a) + "|" + chave(t);
  if (vistas.has(k)) erros.push("base.js: música repetida: " + vistas.get(k) + " e " + n + " (" + a + ", " + t + ")");
  vistas.set(k, n);
});

for (const n in trechos) existe(n, "trechos.js");
for (const n in previas) {
  existe(n, "previas.js");
  if (!/^\d*\|[^\s|]*$/.test(previas[n])) erros.push("previas.js: formato inválido na " + n);
}
for (const pk in pacotes) {
  const nele = new Set();
  for (const s of pacotes[pk]) {
    if (!/^\d+[HF]?$/.test(s)) { erros.push("pacotes.js: item inválido em " + pk + ": " + s); continue; }
    const n = parseInt(s, 10);
    existe(n, "pacotes.js, " + pk);
    if (nele.has(n)) erros.push("pacotes.js: a música " + n + " está duas vezes em " + pk);
    nele.add(n);
  }
}
let ligadas = 0;
cartas.forEach((carta, i) => {
  const [cat, resposta, ...dicas] = carta.split("|");
  if (dicas.length !== 20) erros.push("cartas-musica.js: a carta " + i + " tem " + dicas.length + " dicas (são 20)");
  if (cat !== "M") return;
  if (!/^#\d+$/.test(resposta)) return erros.push("cartas-musica.js: a carta " + i + " precisa do número da música (#12)");
  existe(resposta.slice(1), "cartas-musica.js, carta " + i);
  ligadas++;
});

if (erros.length) {
  console.error(erros.join("\n") + "\n\n" + erros.length + " problema(s).");
  process.exit(1);
}
const todas = Object.values(musicas), nosPacotes = new Set(Object.values(pacotes).flat().map(s => parseInt(s, 10)));
console.log("Tudo certo: " + todas.length + " músicas (" + todas.filter(m => m.h).length + " hits, " + todas.filter(m => m.g).length + " deles grandes hits).");
console.log("Pabla: " + nosPacotes.size + " · Vitrola: " + todas.filter(m => m.g && m.y).length + " · Vinte Dicas: " + ligadas + " · com trecho: " + Object.keys(trechos).length + " · com prévia: " + Object.keys(previas).length);
