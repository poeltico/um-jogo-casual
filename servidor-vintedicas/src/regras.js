// Regras do Vinte Dicas, sem nada de rede.
// A cada carta, uma pessoa é o narrador: vê a resposta e as 20 dicas. As dicas ficam escondidas atrás dos números 1 a 20,
// embaralhadas: umas difíceis, umas médias e só 3 que entregam a resposta.
// Na sua vez, cada pessoa escolhe um número, a dica abre para todos, e ela chuta em voz alta. O narrador marca se acertou.
// Quem acerta ganha 21 menos o número de dicas abertas (acertar com 1 dica vale 20; com 20 dicas, vale 1).
// O servidor (sala.js) chama estas funções; os testes também.

export const MIN_JOGADORES = 2;
export const MAX_JOGADORES = 16;
export const N_DICAS = 20;
export const VOLTAS = [1, 2, 3]; // quantas cartas cada pessoa narra
export const VOLTAS_PADRAO = 2;
export const CATEGORIAS = ["P", "H", "L", "C", "M", "A"]; // pessoa, personagem, lugar, coisa, música, artista
const MAX_TEXTO = 140;

export class ErroJogo extends Error {}
function exigir(cond, msg) {
  if (!cond) throw new ErroJogo(msg);
}

const limpa = (s, max) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export const pontosPara = abertas => Math.max(1, N_DICAS + 1 - abertas);

// carta: { id, cat, resposta, dicas: [20 textos], niveis: [20 x "D" | "M" | "F"] }
export function limparCarta(c) {
  exigir(c && typeof c === "object", "Falta a carta.");
  const resposta = limpa(c.resposta, 60);
  exigir(resposta, "A carta não tem resposta.");
  exigir(Array.isArray(c.dicas) && c.dicas.length === N_DICAS, "A carta precisa de " + N_DICAS + " dicas.");
  const dicas = c.dicas.map(d => limpa(d, MAX_TEXTO));
  exigir(dicas.every(Boolean), "Tem dica vazia na carta.");
  const niveis = Array.isArray(c.niveis) && c.niveis.length === N_DICAS ? c.niveis.map(n => (["D", "M", "F"].includes(n) ? n : "M")) : dicas.map(() => "M");
  return {
    id: Number.isInteger(c.id) && c.id >= 0 ? c.id : null,
    cat: CATEGORIAS.includes(c.cat) ? c.cat : "C",
    resposta,
    dicas,
    niveis
  };
}

function embaralhar(arr, aleatorio) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const k = Math.floor(aleatorio() * (i + 1));
    [a[i], a[k]] = [a[k], a[i]];
  }
  return a;
}

/* ===== Partida ===== */

export function novoJogo(pids, opcoes = {}, aleatorio = Math.random) {
  exigir(pids.length >= MIN_JOGADORES, "O Vinte Dicas precisa de pelo menos " + MIN_JOGADORES + " pessoas.");
  const voltas = VOLTAS.includes(opcoes.voltas) ? opcoes.voltas : VOLTAS_PADRAO;
  const roda = [...pids];
  let pos = 0;
  if (opcoes.primeiro && roda.includes(opcoes.primeiro)) pos = roda.indexOf(opcoes.primeiro);
  else if (opcoes.sortear) pos = Math.floor(aleatorio() * roda.length);
  const j = {
    id: Math.floor(aleatorio() * 36 ** 6).toString(36),
    voltas,
    roda,
    pos,
    narrador: roda[pos],
    narrou: Object.fromEntries(pids.map(p => [p, 0])),
    rodada: 0,
    fase: "escolher", // escolher | chutar | revelado
    carta: null,
    ordem: [], // ordem[n-1] = índice da dica (na carta) que está atrás do número n
    abertas: [], // números abertos (1 a 20), na ordem em que abriram
    chutes: [], // { pid, numero, ok: true | false | null (passou) }
    vez: null, // quem escolhe o número agora
    pontos: Object.fromEntries(pids.map(p => [p, 0])),
    usados: [],
    hist: [],
    antes: null, // cópia para desfazer o último julgamento
    passo: 0,
    fim: null
  };
  definirCarta(j, opcoes.carta, aleatorio);
  j.rodada = 1;
  return j;
}

function definirCarta(j, carta, aleatorio = Math.random) {
  const c = limparCarta(carta);
  j.carta = c;
  j.ordem = embaralhar([...Array(N_DICAS).keys()], aleatorio);
  j.abertas = [];
  j.chutes = [];
  j.fase = "escolher";
  j.antes = null;
  j.vez = proximoChutador(j, j.narrador);
  if (c.id != null && !j.usados.includes(c.id)) j.usados.push(c.id);
}

// Próxima pessoa da roda depois de "de", pulando o narrador.
function proximoChutador(j, de) {
  const n = j.roda.length;
  let i = j.roda.indexOf(de);
  for (let k = 1; k <= n; k++) {
    const p = j.roda[(i + k + n) % n];
    if (p !== j.narrador) return p;
  }
  return null;
}

export function entrarNaPartida(j, pid) {
  if (!(pid in j.pontos)) j.pontos[pid] = 0;
  if (!(pid in j.narrou)) j.narrou[pid] = 0;
  // Quem chega entra na roda logo antes do narrador de agora.
  if (!j.roda.includes(pid)) {
    j.roda.splice(j.pos, 0, pid);
    j.pos += 1;
  }
  if (j.vez == null && j.fase !== "revelado") j.vez = proximoChutador(j, j.narrador);
}

// Próximo narrador que ainda não narrou todas as vezes. null se acabou.
function proximoNarrador(j) {
  const n = j.roda.length;
  for (let k = 1; k <= n; k++) {
    const i = (j.pos + k) % n;
    if (j.narrou[j.roda[i]] < j.voltas) return i;
  }
  return null;
}

function passarNarracao(j, carta) {
  const i = proximoNarrador(j);
  if (i == null) {
    j.fim = { vencedores: lideres(j), motivo: "voltas" };
    return;
  }
  j.pos = i;
  j.narrador = j.roda[i];
  j.rodada += 1;
  definirCarta(j, carta);
}

// carta: a carta para usar se a narração passar para outra pessoa (quem saiu estava narrando).
export function sairDaPartida(j, pid, carta) {
  const i = j.roda.indexOf(pid);
  if (i < 0) return;
  const eraNarrador = j.narrador === pid;
  const eraVez = j.vez === pid;
  j.roda.splice(i, 1);
  delete j.pontos[pid];
  delete j.narrou[pid];
  if (j.fim) return;
  if (!j.roda.length) {
    j.fim = { vencedores: [], motivo: "encerrada" };
    return;
  }
  if (i < j.pos || (eraNarrador && i === j.pos)) j.pos -= 1;
  if (j.pos < 0) j.pos = j.roda.length - 1;
  if (eraNarrador && j.fase !== "revelado") {
    j.rodada -= 1;
    passarNarracao(j, carta || j.carta);
  } else if (eraNarrador) {
    j.narrador = null;
  } else if (eraVez && j.fase !== "revelado") {
    // A vez anda para a próxima pessoa; se a dica já estava aberta, ela fica aberta.
    const ant = j.roda[(i - 1 + j.roda.length) % j.roda.length];
    j.vez = j.roda.length > 1 ? proximoChutador(j, ant) : null;
    j.fase = "escolher";
    if (j.abertas.length >= N_DICAS) revelar(j, null);
  }
}

function revelar(j, acertou) {
  const k = j.abertas.length;
  const ganhou = acertou ? pontosPara(k) : 0;
  if (acertou && acertou in j.pontos) j.pontos[acertou] += ganhou;
  j.narrou[j.narrador] = (j.narrou[j.narrador] || 0) + 1;
  j.hist.push({
    rodada: j.rodada,
    narrador: j.narrador,
    carta: j.carta,
    ordem: j.ordem,
    abertas: j.abertas.slice(),
    chutes: j.chutes.slice(),
    acertou: acertou || null,
    pontos: ganhou
  });
  j.fase = "revelado";
  j.vez = null;
}

function copia(j) {
  const { antes, ...resto } = j;
  return JSON.parse(JSON.stringify(resto));
}

// anfitriao: se quem joga é quem manda na sala agora.
export function agir(j, pid, acao, anfitriao = false, aleatorio = Math.random) {
  exigir(!j.fim || acao.tipo === "desfazer", "A partida acabou.");
  const souNarrador = pid === j.narrador;
  const comando = () => exigir(anfitriao || souNarrador, "Só o narrador ou quem criou a sala pode fazer isso.");
  // "passo" evita que dois toques seguidos (ou dois celulares) avancem duas vezes.
  if (acao.passo != null) exigir(acao.passo === j.passo, "Isso já foi feito.");
  switch (acao.tipo) {
    case "abrir": {
      exigir(j.fase === "escolher", "Agora não dá para abrir dica.");
      // Quem está na vez escolhe; o narrador também pode escolher por ela (quem está sem celular, por exemplo).
      exigir(pid === j.vez || souNarrador || anfitriao, "Não é a sua vez.");
      const n = acao.numero;
      exigir(Number.isInteger(n) && n >= 1 && n <= N_DICAS, "Escolha um número de 1 a " + N_DICAS + ".");
      exigir(!j.abertas.includes(n), "Esse número já foi aberto.");
      j.abertas.push(n);
      j.fase = "chutar";
      break;
    }
    case "julgar": {
      // O narrador ouve o chute e marca se acertou.
      comando();
      exigir(j.fase === "chutar", "Ninguém está chutando agora.");
      j.antes = copia(j);
      const numero = j.abertas[j.abertas.length - 1];
      if (acao.ok) {
        j.chutes.push({ pid: j.vez, numero, ok: true });
        revelar(j, j.vez);
      } else {
        j.chutes.push({ pid: j.vez, numero, ok: acao.passou ? null : false });
        seguir(j);
      }
      break;
    }
    case "passar": {
      // Quem está na vez não quer chutar.
      exigir(j.fase === "chutar", "Abra uma dica antes.");
      exigir(pid === j.vez || souNarrador || anfitriao, "Não é a sua vez.");
      j.antes = copia(j);
      j.chutes.push({ pid: j.vez, numero: j.abertas[j.abertas.length - 1], ok: null });
      seguir(j);
      break;
    }
    case "desistir":
      // Mostrar a resposta sem ninguém pontuar.
      comando();
      exigir(j.fase !== "revelado", "A resposta já está aberta.");
      j.antes = copia(j);
      revelar(j, null);
      break;
    case "trocar":
      // Trocar a carta (o narrador não conhece, por exemplo). Só antes de abrir alguma dica.
      comando();
      exigir(j.fase !== "revelado", "A carta já foi revelada.");
      exigir(j.abertas.length === 0, "Já abriram dica desta carta.");
      if (j.carta.id != null) j.usados = j.usados.filter(x => x !== j.carta.id);
      definirCarta(j, acao.carta, aleatorio);
      break;
    case "proxima":
      comando();
      exigir(j.fase === "revelado", "Revele a carta antes de passar.");
      passarNarracao(j, acao.carta);
      break;
    case "pular":
      // O narrador sumiu: a narração passa sem ninguém pontuar.
      exigir(anfitriao, "Só quem criou a sala pode pular a vez.");
      exigir(j.fase !== "revelado", "A carta já foi revelada.");
      if (j.carta.id != null) j.usados = j.usados.filter(x => x !== j.carta.id);
      j.narrou[j.narrador] = (j.narrou[j.narrador] || 0) + 1;
      j.rodada -= 1;
      passarNarracao(j, acao.carta);
      break;
    case "pularVez":
      // Quem está na vez sumiu: a vez passa para a próxima pessoa.
      comando();
      exigir(j.fase === "escolher" || j.fase === "chutar", "Agora não tem vez para pular.");
      if (j.fase === "chutar") {
        j.antes = copia(j);
        j.chutes.push({ pid: j.vez, numero: j.abertas[j.abertas.length - 1], ok: null });
        seguir(j);
      } else {
        j.vez = proximoChutador(j, j.vez);
      }
      break;
    case "desfazer": {
      // Volta ao momento antes do último julgamento (o narrador tocou errado, por exemplo).
      exigir(anfitriao || souNarrador || (j.fase === "revelado" && j.hist.length && j.hist[j.hist.length - 1].narrador === pid), "Só o narrador ou quem criou a sala pode desfazer.");
      exigir(j.antes, "Não tem nada para desfazer.");
      const passo = j.passo;
      const volta = j.antes;
      // Quem entrou ou saiu depois continua como está.
      for (const p of Object.keys(volta.pontos)) if (!(p in j.pontos)) delete volta.pontos[p];
      for (const p of Object.keys(j.pontos)) if (!(p in volta.pontos)) volta.pontos[p] = j.pontos[p];
      Object.assign(j, volta, { antes: null, passo, roda: j.roda, narrou: { ...j.narrou, [volta.narrador]: volta.narrou[volta.narrador] ?? 0 } });
      j.pos = Math.max(0, j.roda.indexOf(j.narrador));
      break;
    }
    case "ajustar": {
      exigir(anfitriao, "Só quem criou a sala pode corrigir o placar.");
      exigir(acao.alvo in j.pontos, "Essa pessoa não está na partida.");
      const d = Number.isInteger(acao.delta) && Math.abs(acao.delta) <= 20 ? acao.delta : 1;
      j.pontos[acao.alvo] = Math.max(0, j.pontos[acao.alvo] + d);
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

// Depois de um chute errado ou de passar: a vez anda; com as 20 abertas, a carta acaba sem ninguém pontuar.
function seguir(j) {
  if (j.abertas.length >= N_DICAS) {
    revelar(j, null);
    return;
  }
  j.vez = proximoChutador(j, j.vez);
  j.fase = "escolher";
}

export function lideres(j) {
  const vals = Object.values(j.pontos);
  if (!vals.length) return [];
  const max = Math.max(...vals);
  if (max <= 0) return [];
  return Object.keys(j.pontos).filter(p => j.pontos[p] === max);
}

// Quantas cartas ainda faltam no total.
export function cartasFaltando(j) {
  return Object.keys(j.pontos).reduce((s, p) => s + Math.max(0, j.voltas - (j.narrou[p] || 0)), 0);
}

function dicasAbertas(j, carta, ordem, abertas) {
  return abertas.map(n => ({ numero: n, texto: carta.dicas[ordem[n - 1]], nivel: carta.niveis[ordem[n - 1]] }));
}

// O que cada celular vê. Só o narrador vê a resposta e as dicas fechadas, até a carta ser revelada.
export function visaoDe(j, pid) {
  const souNarrador = pid === j.narrador;
  const revelado = j.fase === "revelado";
  const ult = revelado || j.fim ? j.hist[j.hist.length - 1] || null : null;
  const c = j.carta;
  // O nível das dicas abertas só aparece depois da revelação (para não dar pista de que "a fácil já saiu").
  const abertas = dicasAbertas(j, c, j.ordem, j.abertas).map(d => (souNarrador || revelado ? d : { numero: d.numero, texto: d.texto }));
  return {
    id: j.id,
    voltas: j.voltas,
    rodada: j.rodada,
    fase: j.fase,
    passo: j.passo,
    narrador: j.narrador,
    vez: j.vez,
    roda: j.roda,
    narrou: j.narrou,
    faltam: cartasFaltando(j),
    cat: c.cat,
    abertas,
    chutes: j.chutes,
    valendo: pontosPara(j.abertas.length + (j.fase === "escolher" ? 1 : 0)),
    // A carta inteira só para o narrador (ou para todos depois de revelar).
    carta: souNarrador || revelado ? { id: c.id, cat: c.cat, resposta: c.resposta, dicas: j.ordem.map(i => ({ texto: c.dicas[i], nivel: c.niveis[i] })) } : null,
    pontos: j.pontos,
    usados: revelado ? j.usados : j.usados.filter(x => x !== c.id),
    podeDesfazer: !!j.antes,
    resultado: ult ? { rodada: ult.rodada, narrador: ult.narrador, resposta: ult.carta.resposta, acertou: ult.acertou, pontos: ult.pontos, abertas: ult.abertas.length } : null,
    hist: j.hist.map(h => ({ rodada: h.rodada, narrador: h.narrador, resposta: h.carta.resposta, cat: h.carta.cat, acertou: h.acertou, pontos: h.pontos, abertas: h.abertas.length })),
    fim: j.fim
  };
}
