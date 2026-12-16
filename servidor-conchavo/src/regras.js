// Regras do Conchavo (blefe e intriga na cidade), sem nada de rede.
// O servidor (sala.js) chama estas funções; os testes também.
//
// Cada pessoa tem 2 aliados escondidos (cartas de personagem) e moedas.
// Na sua vez, faz uma ação. Ações de personagem podem ser blefe: qualquer um pode dizer "Duvido!".
// Algumas ações podem ser bloqueadas por personagens, e o bloqueio também pode ser blefe.
// Quem perde os 2 aliados sai. O último com aliado vence.

export const MIN_JOGADORES = 2;
export const MAX_JOGADORES = 8;
export const MOEDAS_INICIO = 2;
export const CUSTO_ESCANDALO = 7;
export const OBRIGA_ESCANDALO = 10;
export const PERSONAGENS = ["prefeito", "fofoqueira", "advogada", "agiota", "cartomante"];
// Com 7 ou 8 pessoas, o baralho tem 4 de cada personagem; até 6, 3 de cada.
export const copias = n => (n >= 7 ? 4 : 3);

// personagem: quem a ação diz ser (pode ser blefe). bloqueios: personagens que impedem.
// quemBloqueia: "todos" (qualquer outra pessoa) ou "alvo" (só quem sofre a ação).
export const ACOES = {
  trabalhar: { custo: 0, personagem: null, bloqueios: [], alvo: false },
  vaquinha: { custo: 0, personagem: null, bloqueios: ["prefeito"], quemBloqueia: "todos", alvo: false },
  escandalo: { custo: CUSTO_ESCANDALO, personagem: null, bloqueios: [], alvo: true },
  imposto: { custo: 0, personagem: "prefeito", bloqueios: [], alvo: false },
  boato: { custo: 3, personagem: "fofoqueira", bloqueios: ["advogada"], quemBloqueia: "alvo", alvo: true },
  cobrar: { custo: 0, personagem: "agiota", bloqueios: ["agiota", "cartomante"], quemBloqueia: "alvo", alvo: true },
  cartas: { custo: 0, personagem: "cartomante", bloqueios: [], alvo: false }
};

export class ErroJogo extends Error {}
function exigir(cond, msg) {
  if (!cond) throw new ErroJogo(msg);
}

function embaralhar(a, aleatorio) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ordem: ids no sentido horário, começando por quem joga primeiro.
export function novoJogo(ordem, opcoes = {}, aleatorio = Math.random) {
  const n = ordem.length;
  exigir(n >= MIN_JOGADORES && n <= MAX_JOGADORES, "O Conchavo é para " + MIN_JOGADORES + " a " + MAX_JOGADORES + " pessoas.");
  const baralho = embaralhar(PERSONAGENS.flatMap(p => Array(copias(n)).fill(p)), aleatorio);
  const mao = {}, moedas = {};
  for (const p of ordem) {
    mao[p] = [{ p: baralho.pop(), viva: true }, { p: baralho.pop(), viva: true }];
    moedas[p] = MOEDAS_INICIO;
  }
  // Com 2 pessoas, quem começa leva 1 moeda a menos (a vantagem de sair na frente é grande).
  if (n === 2) moedas[ordem[0]] = MOEDAS_INICIO - 1;
  return {
    id: Math.floor(aleatorio() * 36 ** 6).toString(36),
    ordem: [...ordem],
    mao,
    moedas,
    baralho,
    vez: 0, // índice em ordem
    turno: 1,
    fase: "acao", // acao | janela | provar | perder | trocar | fim
    acao: null, // { tipo, autor, alvo }
    bloqueio: null, // { quem, personagem }
    janela: null, // { tipo: "acao" | "bloqueio", podem: [], passaram: [], soBloqueio }
    contestacao: null, // { quem, alvo, sobre: "acao" | "bloqueio", personagem }
    perdas: [], // fila de quem precisa perder um aliado
    depois: null, // o que acontece quando a fila de perdas acabar
    troca: null, // cartas da Cartomante (só quem está lendo vê)
    log: [],
    passo: 0,
    fim: null
  };
}

const aleat = () => Math.random();
export const vivas = (j, pid) => j.mao[pid].filter(c => c.viva).length;
export const vivos = j => j.ordem.filter(p => vivas(j, p) > 0);
export const daVez = j => j.ordem[j.vez];
const temCarta = (j, pid, personagem) => j.mao[pid].some(c => c.viva && c.p === personagem);

function registrar(j, item) {
  j.log.push({ turno: j.turno, ...item });
  if (j.log.length > 60) j.log.splice(0, j.log.length - 60);
}

export function agir(j, pid, acao) {
  exigir(!j.fim, "A partida já acabou.");
  exigir(j.ordem.includes(pid), "Você não está nesta partida.");
  if (acao.passo != null) exigir(acao.passo === j.passo, "Alguém já fez isso. A tela foi atualizada.");
  switch (acao.tipo) {
    case "acao": declarar(j, pid, acao.acao, acao.alvo); break;
    case "passar": passar(j, pid); break;
    case "duvidar": duvidar(j, pid); break;
    case "bloquear": bloquear(j, pid, acao.personagem); break;
    case "provar": provar(j, pid, !!acao.mostrar); break;
    case "perder": perder(j, pid, acao.carta); break;
    case "trocar": trocar(j, pid, acao.manter); break;
    default: throw new ErroJogo("Jogada desconhecida.");
  }
  j.passo++;
}

// ===== Declarar a ação =====
function declarar(j, pid, tipo, alvo) {
  exigir(j.fase === "acao", "Agora não é hora de escolher ação.");
  exigir(pid === daVez(j), "Não é a sua vez.");
  const def = ACOES[tipo];
  exigir(def, "Ação desconhecida.");
  exigir(j.moedas[pid] < OBRIGA_ESCANDALO || tipo === "escandalo", "Com " + OBRIGA_ESCANDALO + " moedas ou mais, a ação é Escândalo.");
  exigir(j.moedas[pid] >= def.custo, "Faltam moedas: essa ação custa " + def.custo + ".");
  if (def.alvo) {
    exigir(alvo && alvo !== pid && j.ordem.includes(alvo) && vivas(j, alvo) > 0, "Escolha outra pessoa que ainda está no jogo.");
  } else alvo = null;
  j.moedas[pid] -= def.custo;
  j.acao = { tipo, autor: pid, alvo };
  j.bloqueio = null;
  j.contestacao = null;
  registrar(j, { k: "acao", quem: pid, acao: tipo, alvo });
  if (!def.personagem && !def.bloqueios.length) return executar(j);
  abrirJanela(j, "acao", vivos(j).filter(p => p !== pid), false);
}

// ===== Janela de reação: duvidar, bloquear ou deixar passar =====
function abrirJanela(j, tipo, podem, soBloqueio) {
  if (!podem.length) {
    j.janela = null;
    return tipo === "acao" ? executar(j) : bloqueado(j);
  }
  j.janela = { tipo, podem, passaram: [], soBloqueio };
  j.fase = "janela";
}

// O que esta pessoa pode fazer na janela aberta agora.
export function opcoes(j, pid) {
  const w = j.janela;
  const nada = { passar: false, duvidar: false, bloquear: [] };
  if (j.fase !== "janela" || !w || !w.podem.includes(pid) || w.passaram.includes(pid)) return nada;
  const def = ACOES[j.acao.tipo];
  if (w.tipo === "bloqueio") return { passar: true, duvidar: true, bloquear: [] };
  const podeBloquear = def.bloqueios.length && (def.quemBloqueia === "todos" || pid === j.acao.alvo);
  return {
    passar: true,
    duvidar: !w.soBloqueio && !!def.personagem,
    bloquear: podeBloquear ? def.bloqueios : []
  };
}

function passar(j, pid) {
  exigir(opcoes(j, pid).passar, "Agora não dá para passar.");
  j.janela.passaram.push(pid);
  if (j.janela.passaram.length < j.janela.podem.length) return;
  const tipo = j.janela.tipo;
  j.janela = null;
  if (tipo === "acao") executar(j);
  else bloqueado(j);
}

function duvidar(j, pid) {
  exigir(opcoes(j, pid).duvidar, "Agora não dá para duvidar.");
  const sobre = j.janela.tipo;
  const alvo = sobre === "acao" ? j.acao.autor : j.bloqueio.quem;
  const personagem = sobre === "acao" ? ACOES[j.acao.tipo].personagem : j.bloqueio.personagem;
  j.contestacao = { quem: pid, alvo, sobre, personagem };
  j.janela = null;
  j.fase = "provar";
  registrar(j, { k: "duvida", quem: pid, alvo, personagem });
}

function bloquear(j, pid, personagem) {
  exigir(opcoes(j, pid).bloquear.includes(personagem), "Esse bloqueio não vale aqui.");
  j.bloqueio = { quem: pid, personagem };
  registrar(j, { k: "bloqueio", quem: pid, personagem, acao: j.acao.tipo });
  abrirJanela(j, "bloqueio", vivos(j).filter(p => p !== pid), false);
}

// ===== Duvidaram: mostrar a carta ou admitir o blefe =====
function provar(j, pid, mostrar) {
  exigir(j.fase === "provar", "Ninguém duvidou de você agora.");
  const c = j.contestacao;
  exigir(pid === c.alvo, "Quem decide é quem foi desafiado.");
  if (mostrar) {
    exigir(temCarta(j, pid, c.personagem), "Você não tem essa carta.");
    // Mostra, devolve ao baralho e pega outra no lugar. Quem duvidou perde um aliado.
    const i = j.mao[pid].findIndex(x => x.viva && x.p === c.personagem);
    j.baralho.push(c.personagem);
    embaralhar(j.baralho, aleat);
    j.mao[pid][i] = { p: j.baralho.pop(), viva: true, nova: true };
    c.resultado = "verdade";
    registrar(j, { k: "mostrou", quem: pid, personagem: c.personagem, duvidou: c.quem });
    j.perdas.push({ quem: c.quem, motivo: "duvidou" });
    j.depois = c.sobre === "acao" ? "seguirAcao" : "bloqueado";
  } else {
    c.resultado = "blefe";
    registrar(j, { k: "blefe", quem: pid, personagem: c.personagem });
    j.perdas.push({ quem: pid, motivo: "blefe" });
    j.depois = c.sobre === "acao" ? "cancelar" : "executar";
  }
  processar(j);
}

// ===== Perder um aliado =====
function perder(j, pid, carta) {
  exigir(j.fase === "perder" && j.perdas.length && j.perdas[0].quem === pid, "Agora não é você quem perde um aliado.");
  const c = j.mao[pid][carta];
  exigir(c && c.viva, "Escolha um aliado que ainda está com você.");
  matar(j, pid, carta);
  j.perdas.shift();
  processar(j);
}

function matar(j, pid, i) {
  const c = j.mao[pid][i];
  c.viva = false;
  delete c.nova;
  registrar(j, { k: "perdeu", quem: pid, personagem: c.p });
  if (vivas(j, pid) === 0) registrar(j, { k: "fora", quem: pid });
}

// Resolve a fila de perdas (sozinho quando só resta uma carta) e depois segue o que estava pendente.
function processar(j) {
  while (j.perdas.length) {
    const { quem } = j.perdas[0];
    const restam = j.mao[quem].map((c, i) => (c.viva ? i : -1)).filter(i => i >= 0);
    if (restam.length === 0) { j.perdas.shift(); continue; }
    if (restam.length === 1) { matar(j, quem, restam[0]); j.perdas.shift(); continue; }
    j.fase = "perder";
    return;
  }
  if (checarFim(j)) return;
  const d = j.depois;
  j.depois = null;
  if (d === "seguirAcao") return seguirAcao(j);
  if (d === "cancelar") return cancelar(j);
  if (d === "executar") return executar(j);
  if (d === "bloqueado") return bloqueado(j);
  fimDaVez(j);
}

// A ação era verdade: ainda dá para bloquear (por exemplo, a Advogada contra o boato).
function seguirAcao(j) {
  const a = j.acao, def = ACOES[a.tipo];
  if (vivas(j, a.autor) === 0) return fimDaVez(j);
  if (def.bloqueios.length) {
    const podem = def.quemBloqueia === "alvo" ? [a.alvo].filter(p => vivas(j, p) > 0) : vivos(j).filter(p => p !== a.autor);
    return abrirJanela(j, "acao", podem, true);
  }
  executar(j);
}

// Blefe pego na ação: ela não acontece, e as moedas do boato voltam.
function cancelar(j) {
  const a = j.acao, custo = ACOES[a.tipo].custo;
  if (custo) {
    j.moedas[a.autor] += custo;
    registrar(j, { k: "devolveu", quem: a.autor, n: custo });
  }
  fimDaVez(j);
}

function bloqueado(j) {
  registrar(j, { k: "bloqueado", quem: j.acao.autor, acao: j.acao.tipo, por: j.bloqueio && j.bloqueio.quem });
  fimDaVez(j);
}

function executar(j) {
  const a = j.acao;
  j.janela = null;
  switch (a.tipo) {
    case "trabalhar": ganhar(j, a.autor, 1); break;
    case "vaquinha": ganhar(j, a.autor, 2); break;
    case "imposto": ganhar(j, a.autor, 3); break;
    case "cobrar": {
      const n = Math.min(2, j.moedas[a.alvo]);
      j.moedas[a.alvo] -= n;
      j.moedas[a.autor] += n;
      registrar(j, { k: "cobrou", quem: a.autor, alvo: a.alvo, n });
      break;
    }
    case "escandalo":
    case "boato":
      if (vivas(j, a.alvo) > 0) {
        registrar(j, { k: "atingiu", quem: a.autor, alvo: a.alvo, acao: a.tipo });
        j.perdas.push({ quem: a.alvo, motivo: a.tipo });
      }
      j.depois = "fim";
      return processar(j);
    case "cartas": {
      const novas = [j.baralho.pop(), j.baralho.pop()].filter(Boolean);
      j.troca = { novas };
      j.fase = "trocar";
      return;
    }
  }
  fimDaVez(j);
}

function ganhar(j, pid, n) {
  j.moedas[pid] += n;
  registrar(j, { k: "ganhou", quem: pid, n });
}

// Cartomante: junta os aliados vivos com as 2 cartas novas e fica com a mesma quantidade.
// manter: índices na lista [aliados vivos..., novas...].
export function opcoesTroca(j, pid) {
  if (j.fase !== "trocar" || pid !== j.acao.autor) return null;
  const minhas = j.mao[pid].filter(c => c.viva).map(c => c.p);
  return { cartas: [...minhas, ...j.troca.novas], ficar: minhas.length };
}

function trocar(j, pid, manter) {
  const t = opcoesTroca(j, pid);
  exigir(t, "Agora não é hora de trocar cartas.");
  exigir(Array.isArray(manter) && new Set(manter).size === t.ficar && manter.every(i => Number.isInteger(i) && i >= 0 && i < t.cartas.length),
    "Escolha " + t.ficar + (t.ficar === 1 ? " carta." : " cartas."));
  const ficam = manter.map(i => t.cartas[i]);
  const voltam = t.cartas.filter((_, i) => !manter.includes(i));
  let k = 0;
  for (const c of j.mao[pid]) if (c.viva) { c.p = ficam[k++]; delete c.nova; }
  j.baralho.push(...voltam);
  embaralhar(j.baralho, aleat);
  j.troca = null;
  registrar(j, { k: "trocou", quem: pid });
  fimDaVez(j);
}

function checarFim(j) {
  const v = vivos(j);
  if (v.length > 1) return false;
  j.fase = "fim";
  j.janela = null;
  j.perdas = [];
  j.fim = { vencedor: v[0] || null };
  return true;
}

function fimDaVez(j) {
  j.janela = null;
  j.troca = null;
  if (checarFim(j)) return;
  const n = j.ordem.length;
  let i = j.vez;
  do i = (i + 1) % n; while (vivas(j, j.ordem[i]) === 0);
  j.vez = i;
  j.turno++;
  j.fase = "acao";
  j.ultima = { acao: j.acao, bloqueio: j.bloqueio, contestacao: j.contestacao };
  j.acao = null;
  j.bloqueio = null;
  j.contestacao = null;
  for (const p of j.ordem) for (const c of j.mao[p]) delete c.nova;
}

// O que cada celular pode ver: os próprios aliados, as cartas já perdidas de todos,
// moedas e o que está acontecendo. No fim, tudo aparece.
export function visaoDe(j, pid) {
  const fim = !!j.fim;
  return {
    id: j.id,
    ordem: j.ordem,
    vez: daVez(j),
    turno: j.turno,
    fase: j.fase,
    passo: j.passo,
    jogadores: j.ordem.map(p => ({
      id: p,
      moedas: j.moedas[p],
      cartas: j.mao[p].map(c => (c.viva ? (p === pid || fim ? { p: c.p, viva: true, nova: p === pid && !!c.nova } : { viva: true }) : { p: c.p, viva: false }))
    })),
    baralho: j.baralho.length,
    acao: j.acao,
    bloqueio: j.bloqueio,
    contestacao: j.contestacao,
    janela: j.janela,
    perdendo: j.fase === "perder" ? j.perdas[0] : null,
    minhas: opcoes(j, pid),
    troca: opcoesTroca(j, pid),
    log: j.log,
    fim: j.fim
  };
}

// ===== Ordem da mesa (igual ao Lies) =====
// esquerda: { pid: pid de quem está à esquerda dele }. Sentido horário: quem está à sua esquerda joga depois de você.
export function montarRoda(ids, esquerda) {
  const faltam = ids.filter(p => !esquerda[p] || !ids.includes(esquerda[p]) || esquerda[p] === p);
  const alvos = {};
  for (const p of ids) {
    const e = esquerda[p];
    if (!e || faltam.includes(p)) continue;
    (alvos[e] ||= []).push(p);
  }
  const conflitos = Object.values(alvos).filter(l => l.length > 1).flat();
  if (faltam.length || conflitos.length) return { ok: false, faltam, conflitos };
  const roda = [ids[0]];
  let atual = esquerda[ids[0]];
  while (atual !== ids[0]) {
    roda.push(atual);
    atual = esquerda[atual];
    if (roda.length > ids.length) break;
  }
  if (roda.length !== ids.length) return { ok: false, faltam: [], conflitos: [], rodaQuebrada: true };
  return { ok: true, roda };
}

export function girarRoda(roda, primeiro) {
  const i = roda.indexOf(primeiro);
  if (i < 0) throw new ErroJogo("Essa pessoa não está na mesa.");
  return [...roda.slice(i), ...roda.slice(0, i)];
}
