// Regras da Vitrola, sem nada de rede. Este arquivo é usado pela página (celular só) e pelo servidor das salas
// (servidor-vitrola/src/regras.js reexporta daqui), então as duas pontas jogam com a mesma regra.
//
// Cada pessoa monta a sua linha do tempo de músicas, da mais antiga para a mais nova.
// Na sua vez, toca um trecho de uma música sem mostrar o nome. Você escolhe onde ela entra na sua linha.
// Acertou o lugar, a música fica com você. Errou, quem contestou no lugar certo (paga 1 disco) fica com ela.
// Falar o nome e o artista antes de revelar vale 1 disco. Vence quem juntar as músicas da meta primeiro.

export const MIN_JOGADORES = 2;
export const MAX_JOGADORES = 10;
export const METAS = [8, 10, 12];
export const META_PADRAO = 10;
export const DISCOS_INICIO = 2;
export const DISCOS_MAX = 5;
export const CUSTO_TROCAR = 1; // trocar a música da vez
export const CUSTO_CONTESTAR = 1;
export const CUSTO_COMPRAR = 3; // levar a música sem arriscar
export const MAX_BARALHO = 400;

export class ErroJogo extends Error {}
function exigir(cond, msg) {
  if (!cond) throw new ErroJogo(msg);
}

const texto = (s, max) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

// Uma carta: { i: id do catálogo, a: artista, t: título, y: ano, p: endereço da prévia, it: id no iTunes, b: busca }.
export function limparCarta(c) {
  if (!c || typeof c !== "object") return null;
  const y = Number(c.y);
  const a = texto(c.a, 80), t = texto(c.t, 100);
  if (!a || !t || !Number.isInteger(y) || y < 1900 || y > 2100) return null;
  const p = typeof c.p === "string" && /^https:\/\/[^\s"'<>]{4,300}$/.test(c.p) ? c.p : "";
  return {
    i: Number.isInteger(c.i) ? c.i : null,
    a, t, y, p,
    it: Number.isInteger(c.it) && c.it > 0 ? c.it : null
  };
}

export function limparBaralho(b) {
  exigir(Array.isArray(b), "Falta o baralho.");
  const vistos = new Set();
  const out = [];
  for (const c of b.slice(0, MAX_BARALHO)) {
    const x = limparCarta(c);
    if (!x) continue;
    const k = x.i != null ? "i" + x.i : x.a + "|" + x.t;
    if (vistos.has(k)) continue;
    vistos.add(k);
    out.push(x);
  }
  return out;
}

// Linha do tempo: cartas em ordem de ano. Lugar k = entrar antes da carta k (0 = antes de todas, n = depois de todas).
export function lugarCerto(linha, y, k) {
  if (!Number.isInteger(k) || k < 0 || k > linha.length) return false;
  return (k === 0 || linha[k - 1].y <= y) && (k === linha.length || y <= linha[k].y);
}

export function lugaresCertos(linha, y) {
  const out = [];
  for (let k = 0; k <= linha.length; k++) if (lugarCerto(linha, y, k)) out.push(k);
  return out;
}

export function inserir(linha, carta) {
  // Mesmo ano: entra depois das que já estão.
  let k = 0;
  while (k < linha.length && linha[k].y <= carta.y) k++;
  linha.splice(k, 0, carta);
  return k;
}

/* ===== Partida ===== */

export function novoJogo(pids, opcoes = {}, aleatorio = Math.random) {
  exigir(pids.length >= MIN_JOGADORES, "A Vitrola precisa de pelo menos " + MIN_JOGADORES + " pessoas.");
  const meta = METAS.includes(opcoes.meta) ? opcoes.meta : META_PADRAO;
  const baralho = limparBaralho(opcoes.baralho || []);
  exigir(baralho.length >= pids.length * 2 + 4, "Faltam músicas no baralho. Escolha mais pacotes.");
  const roda = [...pids];
  let pos = 0;
  if (opcoes.primeiro && roda.includes(opcoes.primeiro)) pos = roda.indexOf(opcoes.primeiro);
  else if (opcoes.sortear) pos = Math.floor(aleatorio() * roda.length);
  const j = {
    id: Math.floor(aleatorio() * 36 ** 6).toString(36),
    meta,
    roda,
    pos,
    vez: roda[pos],
    linhas: {},
    discos: {},
    baralho,
    atual: null,
    fase: "ouvir", // ouvir | contestar | revelado
    escolha: null,
    contestas: [],
    passaram: [],
    resultado: null,
    rodada: 1,
    hist: [],
    passo: 0,
    fim: null
  };
  for (const p of pids) darInicio(j, p);
  tirar(j);
  return j;
}

function darInicio(j, pid) {
  const c = j.baralho.shift();
  j.linhas[pid] = c ? [c] : [];
  j.discos[pid] = DISCOS_INICIO;
}

// Próxima música do baralho. Sem música, a partida acaba.
function tirar(j) {
  j.escolha = null;
  j.contestas = [];
  j.passaram = [];
  j.resultado = null;
  j.fase = "ouvir";
  j.atual = j.baralho.shift() || null;
  if (!j.atual) j.fim = { vencedores: lideres(j), motivo: "baralho" };
}

export function entrarNaPartida(j, pid) {
  if (pid in j.linhas) return;
  darInicio(j, pid);
  // Quem chega entra na roda logo antes de quem está na vez (vai ser o último da volta).
  if (!j.roda.includes(pid)) {
    j.roda.splice(j.pos, 0, pid);
    j.pos += 1;
  }
}

export function sairDaPartida(j, pid) {
  const i = j.roda.indexOf(pid);
  if (i < 0) return;
  const eraVez = j.vez === pid;
  j.roda.splice(i, 1);
  delete j.linhas[pid];
  delete j.discos[pid];
  j.contestas = j.contestas.filter(c => c.pid !== pid);
  j.passaram = j.passaram.filter(p => p !== pid);
  if (j.fim) return;
  if (!j.roda.length) {
    j.fim = { vencedores: [], motivo: "encerrada" };
    return;
  }
  if (i < j.pos) j.pos -= 1;
  if (eraVez && j.fase === "revelado") {
    // Já revelou: quem estava antes na roda segura a vez, e o "Próxima" chega em quem vinha depois de quem saiu.
    j.pos = (j.pos - 1 + j.roda.length) % j.roda.length;
    j.vez = j.roda[j.pos];
  } else if (eraVez) {
    // A vez anda para a próxima pessoa (que está agora na mesma posição da roda), com outra música.
    j.pos = j.pos % j.roda.length;
    j.vez = j.roda[j.pos];
    if (j.atual) j.baralho.push(j.atual);
    tirar(j);
  } else if (j.fase === "contestar" && todosDecidiram(j)) {
    revelar(j);
  }
}

function outros(j) {
  return j.roda.filter(p => p !== j.vez);
}

// Todo mundo que pode contestar já contestou ou passou.
function todosDecidiram(j) {
  const ja = new Set([...j.passaram, ...j.contestas.map(c => c.pid)]);
  return outros(j).every(p => ja.has(p) || j.discos[p] < CUSTO_CONTESTAR);
}

function alguemPodeContestar(j) {
  return outros(j).some(p => j.discos[p] >= CUSTO_CONTESTAR);
}

function revelar(j) {
  const c = j.atual;
  const linha = j.linhas[j.vez];
  const certos = lugaresCertos(linha, c.y);
  const acertou = certos.includes(j.escolha);
  let ganhador = null, como = null;
  if (acertou) {
    ganhador = j.vez;
    como = "vez";
  } else {
    const boa = j.contestas.find(x => certos.includes(x.lugar));
    if (boa) {
      ganhador = boa.pid;
      como = "contesta";
    }
  }
  // A linha de quem estava na vez antes de receber a carta (para mostrar onde cada um apostou).
  const antes = linha.slice();
  let entrou = null;
  if (ganhador) entrou = inserir(j.linhas[ganhador], c);
  j.resultado = {
    carta: c,
    vez: j.vez,
    escolha: j.escolha,
    certos,
    linha: antes,
    contestas: j.contestas.slice(),
    ganhador,
    como,
    entrou,
    nome: false
  };
  j.hist.push({ rodada: j.rodada, vez: j.vez, carta: c, ganhador, como });
  j.fase = "revelado";
  checarFim(j);
}

function checarFim(j) {
  const chegou = j.roda.filter(p => j.linhas[p].length >= j.meta);
  if (chegou.length) j.fim = { vencedores: chegou.length > 1 ? lideresEntre(j, chegou) : chegou, motivo: "meta" };
}

function lideresEntre(j, pids) {
  const max = Math.max(...pids.map(p => j.linhas[p].length));
  const top = pids.filter(p => j.linhas[p].length === max);
  const maxD = Math.max(...top.map(p => j.discos[p]));
  return top.filter(p => j.discos[p] === maxD);
}

export function lideres(j) {
  if (!j.roda.length) return [];
  return lideresEntre(j, j.roda);
}

function passarVez(j) {
  j.pos = (j.pos + 1) % j.roda.length;
  j.vez = j.roda[j.pos];
  j.rodada += 1;
  tirar(j);
}

// anfitriao: se quem joga é quem manda na sala agora (no celular só, sempre).
export function agir(j, pid, acao, anfitriao = false) {
  exigir(!j.fim || acao.tipo === "nome", "A partida acabou.");
  const souVez = pid === j.vez;
  const comando = () => exigir(anfitriao || souVez, "Só quem está na vez ou quem criou a sala pode fazer isso.");
  // "passo" evita que dois toques seguidos (ou dois celulares) avancem duas vezes.
  if (acao.passo != null) exigir(acao.passo === j.passo, "Isso já foi feito.");
  switch (acao.tipo) {
    case "posicionar": {
      exigir(souVez, "Não é a sua vez.");
      exigir(j.fase === "ouvir", "Você já escolheu o lugar.");
      const k = acao.lugar;
      exigir(Number.isInteger(k) && k >= 0 && k <= j.linhas[pid].length, "Escolha um lugar na sua linha.");
      j.escolha = k;
      if (alguemPodeContestar(j)) j.fase = "contestar";
      else revelar(j);
      break;
    }
    case "contestar": {
      exigir(j.fase === "contestar", "Agora não dá para contestar.");
      exigir(!souVez, "Você não pode contestar a sua própria vez.");
      exigir(pid in j.linhas, "Você não está nesta partida.");
      exigir(!j.contestas.some(c => c.pid === pid), "Você já contestou.");
      exigir(j.discos[pid] >= CUSTO_CONTESTAR, "Você não tem disco para contestar.");
      const k = acao.lugar;
      exigir(Number.isInteger(k) && k >= 0 && k <= j.linhas[j.vez].length, "Escolha um lugar na linha.");
      exigir(k !== j.escolha, "Esse lugar já é o de quem está na vez.");
      exigir(!j.contestas.some(c => c.lugar === k), "Alguém já contestou nesse lugar.");
      j.discos[pid] -= CUSTO_CONTESTAR;
      j.passaram = j.passaram.filter(p => p !== pid);
      j.contestas.push({ pid, lugar: k });
      if (todosDecidiram(j)) revelar(j);
      break;
    }
    case "passar":
      exigir(j.fase === "contestar", "Agora não dá para passar.");
      exigir(!souVez && pid in j.linhas, "Quem está na vez não passa.");
      if (!j.passaram.includes(pid) && !j.contestas.some(c => c.pid === pid)) j.passaram.push(pid);
      if (todosDecidiram(j)) revelar(j);
      break;
    case "revelar":
      comando();
      exigir(j.fase === "contestar", "Escolha o lugar antes de revelar.");
      revelar(j);
      break;
    case "trocar":
      // Pagar para trocar a música da vez (não conhece nada dela, por exemplo).
      exigir(souVez || anfitriao, "Só quem está na vez pode trocar a música.");
      exigir(j.fase === "ouvir", "Já escolheu o lugar.");
      if (!acao.gratis || !anfitriao) {
        exigir(j.discos[j.vez] >= CUSTO_TROCAR, "Trocar a música custa " + CUSTO_TROCAR + " disco.");
        j.discos[j.vez] -= CUSTO_TROCAR;
      }
      tirar(j);
      break;
    case "comprar": {
      exigir(souVez, "Não é a sua vez.");
      exigir(j.fase === "ouvir", "Já escolheu o lugar.");
      exigir(j.discos[pid] >= CUSTO_COMPRAR, "Levar a música custa " + CUSTO_COMPRAR + " discos.");
      j.discos[pid] -= CUSTO_COMPRAR;
      const linha = j.linhas[pid];
      const antes = linha.slice();
      const entrou = inserir(linha, j.atual);
      j.resultado = { carta: j.atual, vez: pid, escolha: entrou, certos: lugaresCertos(antes, j.atual.y), linha: antes, contestas: [], ganhador: pid, como: "compra", entrou, nome: false };
      j.hist.push({ rodada: j.rodada, vez: pid, carta: j.atual, ganhador: pid, como: "compra" });
      j.fase = "revelado";
      checarFim(j);
      break;
    }
    case "nome": {
      // A mesa confirma que quem estava na vez falou o nome e o artista antes de revelar: +1 disco (toque de novo desfaz).
      comando();
      exigir(j.fase === "revelado" && j.resultado, "Revele antes.");
      const r = j.resultado, quem = r.vez;
      exigir(quem in j.discos, "Essa pessoa saiu.");
      exigir(r.como !== "compra", "Quem comprou a música não ganha disco por ela.");
      if (r.nome) {
        r.nome = false;
        j.discos[quem] = Math.max(0, j.discos[quem] - 1);
      } else {
        exigir(j.discos[quem] < DISCOS_MAX, "Já tem " + DISCOS_MAX + " discos, o máximo.");
        r.nome = true;
        j.discos[quem] += 1;
      }
      break;
    }
    case "proxima":
      comando();
      exigir(j.fase === "revelado", "Revele antes de passar a vez.");
      passarVez(j);
      break;
    case "pular":
      // Quem está na vez não está (caiu, foi ao banheiro): a música volta para o fim do baralho e a vez passa.
      exigir(anfitriao, "Só quem criou a sala pode pular a vez.");
      exigir(j.fase !== "revelado", "Já foi revelada: toque em Próxima.");
      if (j.atual) j.baralho.push(j.atual);
      passarVez(j);
      break;
    case "ajustar": {
      exigir(anfitriao, "Só quem criou a sala pode corrigir os discos.");
      exigir(acao.alvo in j.discos, "Essa pessoa não está na partida.");
      const d = acao.delta === -1 ? -1 : 1;
      j.discos[acao.alvo] = Math.max(0, Math.min(DISCOS_MAX, j.discos[acao.alvo] + d));
      break;
    }
    case "encerrar":
      exigir(anfitriao, "Só quem criou a sala pode encerrar.");
      j.fim = { vencedores: lideres(j), motivo: "encerrada" };
      break;
    default:
      throw new ErroJogo("Jogada desconhecida.");
  }
  j.passo += 1;
  return j;
}

// Para tocar a música sem mostrar o nome: a busca vai embaralhada e só é aberta no toque de "Abrir no YouTube".
export function busca(c) {
  const s = c.a + " " + c.t;
  let out = "";
  for (let i = 0; i < s.length; i++) out += String.fromCharCode(s.charCodeAt(i) ^ 23);
  return out;
}

// O que cada celular vê. A música da vez fica escondida (sem nome, artista nem ano) até revelar.
export function visaoDe(j, pid) {
  const a = j.atual;
  return {
    id: j.id,
    meta: j.meta,
    rodada: j.rodada,
    fase: j.fase,
    passo: j.passo,
    vez: j.vez,
    roda: j.roda,
    linhas: j.linhas,
    discos: j.discos,
    restam: j.baralho.length,
    musica: a && j.fase !== "revelado" ? { p: a.p, it: a.it, b: busca(a) } : null,
    escolha: j.escolha,
    contestas: j.contestas,
    passaram: j.passaram,
    resultado: j.fase === "revelado" ? j.resultado : null,
    hist: j.hist.slice(-30),
    fim: j.fim
  };
}
