// Regras do Na Onda, sem nada de rede.
// Uma pergunta por rodada; cada um responde escondido; quem foi com a resposta mais escolhida pontua.
// O servidor (sala.js) chama estas funções; os testes também.

export const MIN_JOGADORES = 3;
export const MAX_JOGADORES = 20;
export const MAX_RESPOSTA = 40;
export const MAX_PERGUNTA = 160;
export const METAS = [0, 5, 8, 10, 15]; // 0 = sem meta: quem criou a sala encerra quando quiser
export const META_PADRAO = 8;

export class ErroJogo extends Error {}
function exigir(cond, msg) {
  if (!cond) throw new ErroJogo(msg);
}

/* ===== Juntar respostas parecidas =====
   "Vermelho", "vermelho!", "o Vermelho" e "VERMELHOS" viram a mesma chave.
   Depois, chaves quase iguais (um erro de digitação, ou "amarelo" e "amarela") também se juntam.
   Quem criou a sala pode juntar o que o app não juntou e separar o que juntou errado. */

const NUMEROS = {
  zero: "0", um: "1", uma: "1", dois: "2", duas: "2", tres: "3", quatro: "4", cinco: "5", seis: "6", sete: "7",
  oito: "8", nove: "9", dez: "10", onze: "11", doze: "12", treze: "13", quatorze: "14", catorze: "14",
  quinze: "15", dezesseis: "16", dezessete: "17", dezoito: "18", dezenove: "19", vinte: "20", trinta: "30",
  quarenta: "40", cinquenta: "50", sessenta: "60", setenta: "70", oitenta: "80", noventa: "90", cem: "100", mil: "1000"
};
const ARTIGOS = new Set(["o", "a", "os", "as", "um", "uma", "uns", "umas"]);

function singular(p) {
  if (p.length < 4 || /\d/.test(p) || p.endsWith("ss")) return p;
  if (p.endsWith("oes") || p.endsWith("aes")) return p.slice(0, -3) + "ao"; // limões, pães
  if (p.endsWith("res") || p.endsWith("zes")) return p.slice(0, -2); // cores, luzes
  if (p.endsWith("s")) return p.slice(0, -1);
  return p;
}

export function chave(texto) {
  let s = String(texto || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  s = s.replace(/[^a-z0-9]+/g, " ").trim();
  if (!s) return "";
  let palavras = s.split(" ");
  // "um" no começo é artigo ("um gato"), sozinho é número ("um").
  while (palavras.length > 1 && ARTIGOS.has(palavras[0])) palavras.shift();
  palavras = palavras.map(p => NUMEROS[p] || p).map(singular);
  return palavras.join(" ");
}

function distancia(a, b) {
  if (Math.abs(a.length - b.length) > 1) return 2;
  const ant = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = ant[0];
    ant[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = ant[j];
      ant[j] = Math.min(ant[j] + 1, ant[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return ant[b.length];
}

// Duas chaves diferentes que provavelmente são a mesma resposta.
export function parecidas(a, b) {
  if (a === b) return true;
  if (/\d/.test(a) || /\d/.test(b)) return false; // 7 e 8 nunca são a mesma coisa
  const ultimaA = a.split(" ").pop(), ultimaB = b.split(" ").pop();
  // amarelo e amarela, preto e preta
  if (a.length >= 5 && a.length === b.length && a.slice(0, -1) === b.slice(0, -1) &&
    /[ao]/.test(a.slice(-1)) && /[ao]/.test(b.slice(-1)) && ultimaA.length >= 5 && ultimaB.length >= 5) return true;
  // um erro de digitação em palavras compridas
  return a.length >= 6 && b.length >= 6 && distancia(a, b) <= 1;
}

// respostas: { pid: texto }; ligacoes: [[chaveA, chaveB]] juntadas à mão; cortes: chaves que não se juntam sozinhas.
export function agrupar(respostas, ligacoes = [], cortes = []) {
  const porChave = new Map();
  for (const [pid, texto] of Object.entries(respostas)) {
    const k = chave(texto) || "?";
    if (!porChave.has(k)) porChave.set(k, []);
    porChave.get(k).push(pid);
  }
  const chaves = [...porChave.keys()].sort();
  const pai = new Map(chaves.map(k => [k, k]));
  const raiz = k => {
    while (pai.get(k) !== k) k = pai.get(k);
    return k;
  };
  const unir = (a, b) => {
    if (!pai.has(a) || !pai.has(b)) return;
    const ra = raiz(a), rb = raiz(b);
    if (ra !== rb) pai.set(ra < rb ? rb : ra, ra < rb ? ra : rb);
  };
  const cortadas = new Set(cortes);
  for (let i = 0; i < chaves.length; i++) {
    for (let j = i + 1; j < chaves.length; j++) {
      if (cortadas.has(chaves[i]) || cortadas.has(chaves[j])) continue;
      if (parecidas(chaves[i], chaves[j])) unir(chaves[i], chaves[j]);
    }
  }
  for (const [a, b] of ligacoes) unir(a, b);

  const grupos = new Map();
  for (const k of chaves) {
    const r = raiz(k);
    if (!grupos.has(r)) grupos.set(r, { chave: r, chaves: [], pids: [], textos: [] });
    const g = grupos.get(r);
    g.chaves.push(k);
    for (const pid of porChave.get(k)) {
      g.pids.push(pid);
      g.textos.push(String(respostas[pid]).trim());
    }
  }
  return [...grupos.values()].map(g => {
    // O nome do grupo vem da forma (chave) com mais gente e, dentro dela, do jeito mais escrito.
    const porK = new Map();
    g.pids.forEach((pid, i) => {
      const k = chave(g.textos[i]) || "?";
      if (!porK.has(k)) porK.set(k, []);
      porK.get(k).push(g.textos[i]);
    });
    const textosK = [...porK.values()].sort((x, y) => y.length - x.length)[0];
    const conta = new Map();
    for (const t of textosK) conta.set(t, (conta.get(t) || 0) + 1);
    let rotulo = [...conta.entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], "pt"))[0][0];
    rotulo = rotulo.charAt(0).toUpperCase() + rotulo.slice(1);
    const variantes = [...new Set(g.textos.filter(t => t.toLowerCase() !== rotulo.toLowerCase()))];
    return { chave: g.chave, chaves: g.chaves, rotulo, variantes, pids: g.pids };
  }).sort((x, y) => y.pids.length - x.pids.length || x.rotulo.localeCompare(y.rotulo, "pt"));
}

// Quem pontua: só a maior resposta, se ela for única e tiver pelo menos 2 pessoas.
// Empate no topo (ou todo mundo respondeu diferente): ninguém pontua.
export function apurar(grupos) {
  if (!grupos.length) return { vencedores: [], motivo: "ninguem", chave: null };
  const max = grupos[0].pids.length;
  const topo = grupos.filter(g => g.pids.length === max);
  if (max < 2) return { vencedores: [], motivo: "todosDiferentes", chave: null };
  if (topo.length > 1) return { vencedores: [], motivo: "empate", chave: null };
  return { vencedores: [...topo[0].pids], motivo: "maioria", chave: topo[0].chave };
}

/* ===== Partida ===== */

function limparPergunta(p) {
  exigir(p && typeof p === "object", "Falta a pergunta.");
  const texto = String(p.texto || "").replace(/\s+/g, " ").trim().slice(0, MAX_PERGUNTA);
  exigir(texto, "Escreva a pergunta.");
  let opcoes = null;
  if (Array.isArray(p.opcoes)) {
    opcoes = [...new Set(p.opcoes.map(o => String(o || "").replace(/\s+/g, " ").trim().slice(0, MAX_RESPOSTA)).filter(Boolean))].slice(0, 6);
    if (opcoes.length < 2) opcoes = null;
  }
  const id = Number.isInteger(p.id) && p.id >= 0 ? p.id : null;
  return { texto, opcoes, id, cat: typeof p.cat === "string" ? p.cat.slice(0, 20) : null };
}

export function novoJogo(pids, opcoes = {}, aleatorio = Math.random) {
  exigir(pids.length >= MIN_JOGADORES, "O Na Onda precisa de pelo menos " + MIN_JOGADORES + " pessoas.");
  const meta = METAS.includes(opcoes.meta) ? opcoes.meta : META_PADRAO;
  const j = {
    id: Math.floor(aleatorio() * 36 ** 6).toString(36),
    meta,
    rodada: 0,
    fase: "respostas", // respostas | juntar | resultado | fim
    pergunta: null,
    respostas: {},
    ligacoes: [],
    cortes: [],
    pontos: Object.fromEntries(pids.map(p => [p, 0])),
    usadas: [],
    hist: [],
    passo: 0,
    fim: null
  };
  definirPergunta(j, opcoes.pergunta);
  return j;
}

function definirPergunta(j, pergunta) {
  const p = limparPergunta(pergunta);
  j.pergunta = p;
  j.respostas = {};
  j.ligacoes = [];
  j.cortes = [];
  j.fase = "respostas";
  j.rodada += 1;
  if (p.id != null && !j.usadas.includes(p.id)) j.usadas.push(p.id);
}

export function entrarNaPartida(j, pid) {
  if (!(pid in j.pontos)) j.pontos[pid] = 0;
}

export function sairDaPartida(j, pid) {
  delete j.pontos[pid];
  delete j.respostas[pid];
}

export function gruposDe(j) {
  return agrupar(j.respostas, j.ligacoes, j.cortes);
}

function todosResponderam(j) {
  const quem = Object.keys(j.pontos);
  return quem.length > 0 && quem.every(p => p in j.respostas);
}

// anfitriao: se quem joga é quem manda na sala agora.
export function agir(j, pid, acao, anfitriao = false) {
  exigir(!j.fim || acao.tipo === "desfazer", "A partida acabou.");
  const soAnfitriao = () => exigir(anfitriao, "Só quem criou a sala pode fazer isso.");
  // "passo" evita que dois toques seguidos (ou dois celulares) avancem duas vezes.
  if (acao.passo != null) exigir(acao.passo === j.passo, "Isso já foi feito.");
  switch (acao.tipo) {
    case "responder": {
      exigir(j.fase === "respostas", "As respostas já foram reveladas.");
      exigir(pid in j.pontos, "Você não está nesta partida.");
      const texto = String(acao.texto || "").replace(/\s+/g, " ").trim().slice(0, MAX_RESPOSTA);
      exigir(texto, "Escreva uma resposta.");
      if (j.pergunta.opcoes) exigir(j.pergunta.opcoes.includes(texto), "Escolha uma das opções.");
      else exigir(chave(texto), "Use letras ou números na resposta.");
      j.respostas[pid] = texto;
      if (todosResponderam(j)) j.fase = "juntar";
      break;
    }
    case "apagar":
      exigir(j.fase === "respostas", "As respostas já foram reveladas.");
      delete j.respostas[pid];
      break;
    case "revelar":
      soAnfitriao();
      exigir(j.fase === "respostas", "As respostas já foram reveladas.");
      exigir(Object.keys(j.respostas).length >= 2, "Espere pelo menos 2 respostas.");
      j.fase = "juntar";
      break;
    case "juntar": {
      soAnfitriao();
      exigir(j.fase === "juntar", "Agora não dá para juntar respostas.");
      const grupos = gruposDe(j);
      const ga = grupos.find(g => g.chaves.includes(acao.a)), gb = grupos.find(g => g.chaves.includes(acao.b));
      exigir(ga && gb, "Essa resposta não existe mais.");
      if (ga === gb) break;
      j.ligacoes.push([ga.chave, gb.chave]);
      const juntas = new Set([...ga.chaves, ...gb.chaves]);
      j.cortes = j.cortes.filter(k => !juntas.has(k));
      break;
    }
    case "separar": {
      soAnfitriao();
      exigir(j.fase === "juntar", "Agora não dá para separar respostas.");
      const g = gruposDe(j).find(x => x.chaves.includes(acao.k));
      exigir(g, "Essa resposta não existe mais.");
      const delas = new Set(g.chaves);
      j.ligacoes = j.ligacoes.filter(([a, b]) => !delas.has(a) && !delas.has(b));
      for (const k of g.chaves) if (!j.cortes.includes(k)) j.cortes.push(k);
      break;
    }
    case "reabrir":
      // Volta para as respostas (alguém quer mudar ou ainda não respondeu).
      soAnfitriao();
      exigir(j.fase === "juntar", "Só dá para reabrir antes de contar os pontos.");
      j.fase = "respostas";
      j.ligacoes = [];
      j.cortes = [];
      break;
    case "contar": {
      soAnfitriao();
      exigir(j.fase === "juntar", "Revele as respostas primeiro.");
      const grupos = gruposDe(j);
      const r = apurar(grupos);
      for (const p of r.vencedores) if (p in j.pontos) j.pontos[p] += 1;
      j.hist.push({
        rodada: j.rodada,
        pergunta: j.pergunta.texto,
        grupos: grupos.map(g => ({ rotulo: g.rotulo, pids: g.pids })),
        vencedores: r.vencedores,
        motivo: r.motivo
      });
      j.fase = "resultado";
      if (j.meta > 0) {
        const max = Math.max(...Object.values(j.pontos));
        if (max >= j.meta) j.fim = { vencedores: lideres(j), motivo: "meta" };
      }
      break;
    }
    case "desfazer": {
      // Desfaz a última contagem (contou antes de juntar tudo, por exemplo).
      soAnfitriao();
      exigir(j.fase === "resultado" && j.hist.length, "Não tem contagem para desfazer.");
      const ult = j.hist.pop();
      for (const p of ult.vencedores) if (p in j.pontos) j.pontos[p] -= 1;
      j.fim = null;
      j.fase = "juntar";
      break;
    }
    case "pergunta": {
      soAnfitriao();
      exigir(j.fase === "respostas" || j.fase === "resultado", "Conte os pontos antes da próxima pergunta.");
      if (j.fase === "respostas") j.rodada -= 1; // trocar a pergunta não conta rodada nova
      definirPergunta(j, acao.pergunta);
      break;
    }
    case "ajustar": {
      // Corrigir o placar à mão.
      soAnfitriao();
      exigir(acao.alvo in j.pontos, "Essa pessoa não está na partida.");
      const d = acao.delta === -1 ? -1 : 1;
      j.pontos[acao.alvo] = Math.max(0, j.pontos[acao.alvo] + d);
      break;
    }
    case "encerrar":
      soAnfitriao();
      j.fim = { vencedores: lideres(j), motivo: "encerrada" };
      break;
    default:
      throw new ErroJogo("Jogada desconhecida.");
  }
  j.passo += 1;
  return j;
}

export function lideres(j) {
  const vals = Object.values(j.pontos);
  if (!vals.length) return [];
  const max = Math.max(...vals);
  if (max <= 0) return [];
  return Object.keys(j.pontos).filter(p => j.pontos[p] === max);
}

// O que cada celular vê. Antes de revelar, ninguém vê a resposta dos outros.
export function visaoDe(j, pid) {
  const revelado = j.fase !== "respostas";
  const ult = j.fase === "resultado" || j.fim ? j.hist[j.hist.length - 1] || null : null;
  return {
    id: j.id,
    meta: j.meta,
    rodada: j.rodada,
    fase: j.fase,
    passo: j.passo,
    pergunta: j.pergunta,
    pontos: j.pontos,
    usadas: j.usadas,
    jaResponderam: Object.keys(j.respostas),
    minhaResposta: j.respostas[pid] ?? null,
    grupos: revelado && j.fase === "juntar" ? gruposDe(j) : null,
    resultado: ult,
    hist: j.hist.map(h => ({ rodada: h.rodada, pergunta: h.pergunta, vencedores: h.vencedores, motivo: h.motivo, rotulo: h.motivo === "maioria" ? h.grupos[0].rotulo : null })),
    fim: j.fim
  };
}
