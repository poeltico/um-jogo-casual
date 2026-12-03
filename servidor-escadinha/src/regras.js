// Regras da Escadinha, sem nada de rede.
// A cada vez, uma pessoa (quem sobe a escada) ordena 5 itens de um tema, do 1º ao 5º, escondido.
// Os outros tentam adivinhar essa ordem. Cada item no degrau certo vale 1 ponto; acertar os 5 dá +3.
// Quem ordenou ganha a média dos pontos da turma (arredondada), para valer a pena ser sincero e previsível.
// O servidor (sala.js) chama estas funções; os testes também.

export const MIN_JOGADORES = 2;
export const MAX_JOGADORES = 20;
export const N_ITENS = 5;
export const BONUS_TUDO = 3;
export const MAX_TEMA = 120;
export const MAX_ITEM = 40;
export const MAX_PONTA = 20;
export const VOLTAS = [1, 2, 3]; // quantas vezes cada pessoa sobe a escada
export const VOLTAS_PADRAO = 2;

export class ErroJogo extends Error {}
function exigir(cond, msg) {
  if (!cond) throw new ErroJogo(msg);
}

const limpa = (s, max) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export function limparTema(t) {
  exigir(t && typeof t === "object", "Falta o tema.");
  const texto = limpa(t.texto, MAX_TEMA);
  exigir(texto, "Escreva o tema.");
  exigir(Array.isArray(t.itens), "Faltam os itens.");
  const itens = t.itens.map(i => limpa(i, MAX_ITEM));
  exigir(itens.length === N_ITENS && itens.every(Boolean), "O tema precisa de " + N_ITENS + " itens.");
  exigir(new Set(itens.map(i => i.toLowerCase())).size === N_ITENS, "Os itens precisam ser diferentes.");
  const pontas = Array.isArray(t.pontas) ? t.pontas.map(p => limpa(p, MAX_PONTA)) : [];
  return {
    texto,
    itens,
    pontas: pontas.length === 2 && pontas[0] && pontas[1] ? pontas : ["Mais", "Menos"],
    id: Number.isInteger(t.id) && t.id >= 0 ? t.id : null,
    cat: typeof t.cat === "string" ? t.cat.slice(0, 20) : null
  };
}

// ordem: lista com os índices dos itens, do 1º degrau ao 5º. Ex.: [2, 0, 4, 1, 3].
export function ordemValida(o) {
  return Array.isArray(o) && o.length === N_ITENS && o.every(x => Number.isInteger(x) && x >= 0 && x < N_ITENS) &&
    new Set(o).size === N_ITENS;
}

export function acertos(palpite, certa) {
  let n = 0;
  for (let i = 0; i < N_ITENS; i++) if (palpite[i] === certa[i]) n++;
  return n;
}

export function pontosDoPalpite(palpite, certa) {
  const a = acertos(palpite, certa);
  return a + (a === N_ITENS ? BONUS_TUDO : 0);
}

// Pontos de uma vez. ordens: { pid: ordem }; leitor: quem ordenou.
export function apurar(ordens, leitor) {
  const certa = ordens[leitor];
  const porPessoa = {};
  const vals = [];
  for (const [pid, o] of Object.entries(ordens)) {
    if (pid === leitor) continue;
    const a = acertos(o, certa);
    const p = a + (a === N_ITENS ? BONUS_TUDO : 0);
    porPessoa[pid] = { acertos: a, pontos: p };
    vals.push(p);
  }
  const media = vals.length ? vals.reduce((x, y) => x + y, 0) / vals.length : 0;
  porPessoa[leitor] = { acertos: null, pontos: Math.round(media) };
  return { certa, porPessoa, media };
}

/* ===== Partida ===== */

export function novoJogo(pids, opcoes = {}, aleatorio = Math.random) {
  exigir(pids.length >= MIN_JOGADORES, "A Escadinha precisa de pelo menos " + MIN_JOGADORES + " pessoas.");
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
    leitor: roda[pos],
    subiu: Object.fromEntries(pids.map(p => [p, 0])), // quantas vezes cada um já ordenou
    rodada: 0,
    fase: "ordenar", // ordenar | revelado
    tema: null,
    ordens: {},
    pontos: Object.fromEntries(pids.map(p => [p, 0])),
    usados: [],
    hist: [],
    passo: 0,
    fim: null
  };
  definirTema(j, opcoes.tema);
  j.rodada = 1;
  return j;
}

function definirTema(j, tema) {
  const t = limparTema(tema);
  j.tema = t;
  j.ordens = {};
  j.fase = "ordenar";
  if (t.id != null && !j.usados.includes(t.id)) j.usados.push(t.id);
}

export function entrarNaPartida(j, pid) {
  if (!(pid in j.pontos)) j.pontos[pid] = 0;
  if (!(pid in j.subiu)) j.subiu[pid] = 0;
  // Quem chega entra na roda logo antes de quem está ordenando agora (vai ser o último da volta).
  if (!j.roda.includes(pid)) {
    j.roda.splice(j.pos, 0, pid);
    j.pos += 1;
  }
}

// Próximo na roda que ainda não subiu todas as vezes. null se acabou.
function proximoLeitor(j) {
  const n = j.roda.length;
  for (let k = 1; k <= n; k++) {
    const i = (j.pos + k) % n;
    if (j.subiu[j.roda[i]] < j.voltas) return i;
  }
  return null;
}

function passarVez(j, tema) {
  const i = proximoLeitor(j);
  if (i == null) {
    j.fim = { vencedores: lideres(j), motivo: "voltas" };
    return;
  }
  j.pos = i;
  j.leitor = j.roda[i];
  j.rodada += 1;
  definirTema(j, tema);
}

// tema: o tema para usar se a vez passar para outra pessoa (quem saiu estava ordenando).
export function sairDaPartida(j, pid, tema) {
  const i = j.roda.indexOf(pid);
  if (i < 0) return;
  const eraLeitor = j.leitor === pid;
  j.roda.splice(i, 1);
  delete j.pontos[pid];
  delete j.subiu[pid];
  delete j.ordens[pid];
  if (j.fim) return;
  if (!j.roda.length) {
    j.fim = { vencedores: [], motivo: "encerrada" };
    return;
  }
  if (i < j.pos || (eraLeitor && i === j.pos)) j.pos -= 1;
  if (j.pos < 0) j.pos = j.roda.length - 1;
  if (eraLeitor && j.fase === "ordenar") {
    // A vez anda para a próxima pessoa, com o mesmo tema ou um novo.
    j.rodada -= 1;
    passarVez(j, tema || j.tema);
  } else if (eraLeitor) {
    j.leitor = null; // já revelou; o "próxima" segue a roda normalmente
  } else if (j.fase === "ordenar" && j.leitor in j.ordens && Object.keys(j.ordens).length >= 2 && prontos(j)) {
    revelar(j); // só faltava quem saiu
  }
}

function prontos(j) {
  return Object.keys(j.pontos).every(p => p in j.ordens);
}

function revelar(j) {
  const r = apurar(j.ordens, j.leitor);
  for (const [pid, x] of Object.entries(r.porPessoa)) if (pid in j.pontos) j.pontos[pid] += x.pontos;
  j.subiu[j.leitor] = (j.subiu[j.leitor] || 0) + 1;
  j.hist.push({
    rodada: j.rodada,
    leitor: j.leitor,
    tema: j.tema,
    certa: r.certa,
    ordens: { ...j.ordens },
    porPessoa: r.porPessoa
  });
  j.fase = "revelado";
}

// anfitriao: se quem joga é quem manda na sala agora.
export function agir(j, pid, acao, anfitriao = false) {
  exigir(!j.fim || acao.tipo === "desfazer", "A partida acabou.");
  const souLeitor = pid === j.leitor;
  const comando = () => exigir(anfitriao || souLeitor, "Só quem está ordenando ou quem criou a sala pode fazer isso.");
  // "passo" evita que dois toques seguidos (ou dois celulares) avancem duas vezes.
  if (acao.passo != null) exigir(acao.passo === j.passo, "Isso já foi feito.");
  switch (acao.tipo) {
    case "ordenar": {
      exigir(j.fase === "ordenar", "Esta vez já foi revelada.");
      exigir(pid in j.pontos, "Você não está nesta partida.");
      exigir(ordemValida(acao.ordem), "Coloque os " + N_ITENS + " itens em ordem.");
      j.ordens[pid] = [...acao.ordem];
      if (j.leitor in j.ordens && prontos(j)) revelar(j);
      break;
    }
    case "apagar":
      exigir(j.fase === "ordenar", "Esta vez já foi revelada.");
      delete j.ordens[pid];
      break;
    case "revelar": {
      comando();
      exigir(j.fase === "ordenar", "Esta vez já foi revelada.");
      exigir(j.leitor in j.ordens, "Falta quem está subindo a escada ordenar.");
      exigir(Object.keys(j.ordens).length >= 2, "Espere pelo menos um palpite.");
      revelar(j);
      break;
    }
    case "tema":
      // Trocar o tema antes de revelar (ou escrever um). Quem já ordenou ordena de novo.
      comando();
      exigir(j.fase === "ordenar", "Esta vez já foi revelada.");
      definirTema(j, acao.tema);
      break;
    case "proxima":
      comando();
      exigir(j.fase === "revelado", "Revele antes de passar a vez.");
      passarVez(j, acao.tema);
      break;
    case "pular": {
      // Quem está ordenando não está (caiu, foi ao banheiro): a vez passa sem pontos.
      exigir(anfitriao, "Só quem criou a sala pode pular a vez.");
      exigir(j.fase === "ordenar", "Esta vez já foi revelada.");
      j.subiu[j.leitor] = (j.subiu[j.leitor] || 0) + 1;
      j.rodada -= 1;
      passarVez(j, acao.tema);
      break;
    }
    case "desfazer": {
      // Desfaz a última revelação (alguém tocou errado, por exemplo). Volta todo mundo para ordenar.
      exigir(anfitriao, "Só quem criou a sala pode desfazer.");
      exigir(j.fase === "revelado" && j.hist.length, "Não tem revelação para desfazer.");
      const ult = j.hist.pop();
      for (const [p, x] of Object.entries(ult.porPessoa)) if (p in j.pontos) j.pontos[p] = Math.max(0, j.pontos[p] - x.pontos);
      if (ult.leitor in j.subiu) j.subiu[ult.leitor] = Math.max(0, j.subiu[ult.leitor] - 1);
      j.ordens = Object.fromEntries(Object.entries(ult.ordens).filter(([p]) => p in j.pontos));
      if (ult.leitor in j.pontos) {
        j.leitor = ult.leitor;
        j.pos = j.roda.indexOf(ult.leitor);
      }
      j.fim = null;
      j.fase = "ordenar";
      break;
    }
    case "ajustar": {
      exigir(anfitriao, "Só quem criou a sala pode corrigir o placar.");
      exigir(acao.alvo in j.pontos, "Essa pessoa não está na partida.");
      const d = acao.delta === -1 ? -1 : 1;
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

export function lideres(j) {
  const vals = Object.values(j.pontos);
  if (!vals.length) return [];
  const max = Math.max(...vals);
  if (max <= 0) return [];
  return Object.keys(j.pontos).filter(p => j.pontos[p] === max);
}

// Quantas vezes ainda faltam no total (para mostrar "faltam 7 vezes").
export function vezesFaltando(j) {
  return Object.keys(j.pontos).reduce((s, p) => s + Math.max(0, j.voltas - (j.subiu[p] || 0)), 0);
}

// O que cada celular vê. Antes de revelar, ninguém vê a ordem dos outros.
export function visaoDe(j, pid) {
  const ult = j.fase === "revelado" || j.fim ? j.hist[j.hist.length - 1] || null : null;
  return {
    id: j.id,
    voltas: j.voltas,
    rodada: j.rodada,
    fase: j.fase,
    passo: j.passo,
    leitor: j.leitor,
    roda: j.roda,
    subiu: j.subiu,
    faltam: vezesFaltando(j),
    tema: j.tema,
    pontos: j.pontos,
    usados: j.usados,
    jaOrdenaram: Object.keys(j.ordens),
    minhaOrdem: j.ordens[pid] ?? null,
    resultado: ult,
    hist: j.hist.map(h => ({
      rodada: h.rodada, leitor: h.leitor, tema: h.tema.texto,
      primeiro: h.tema.itens[h.certa[0]],
      pontos: Object.fromEntries(Object.entries(h.porPessoa).map(([p, x]) => [p, x.pontos]))
    })),
    fim: j.fim
  };
}
