// Regras do Cem Noção, sem nada de rede nem de tela.
// Cada carta tem um número secreto de 1 a 100. O dono dá um exemplo do tema que valha aquele número,
// e a turma monta uma fila só, do menor para o maior. É cooperativo: todo mundo ganha ou perde junto.
// Usado pela página (celular só) e pelo servidor das salas (servidor-cemnocao/src/regras.js).

export const MIN_JOGADORES = 2;
export const MAX_JOGADORES = 10;
export const RODADAS = 5;
export const MAX_TEMA = 90;
export const MAX_PONTA = 40;
export const MAX_TEXTO = 40;
export const MODOS = ["normal", "extremo"]; // no Extremo a pessoa atua em vez de dar um exemplo
export const NIVEIS = { facil: 5, normal: 1 }; // distância mínima entre dois números da rodada
// Quanto mais cartas na fila, mais fácil errar: as vidas acompanham.
// Calibrado simulando turmas que erram o "valor" da carta em uns 7 a 10 pontos.
const VIDAS = { 5: 3, 6: 4, 7: 6, 8: 7, 9: 9, 10: 11 };

export class ErroJogo extends Error {}
function exigir(cond, msg) {
  if (!cond) throw new ErroJogo(msg);
}
const limpa = (s, max) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export const cartasPorPessoa = n => (n <= 2 ? 3 : n <= 4 ? 2 : 1);
export const vidasPara = cartas => VIDAS[Math.min(10, Math.max(5, cartas))];

export function limparTema(t) {
  exigir(t && typeof t === "object", "Falta o tema.");
  const texto = limpa(t.texto, MAX_TEMA);
  exigir(texto, "Escreva o tema.");
  const pontas = (Array.isArray(t.pontas) ? t.pontas : []).slice(0, 2).map(p => limpa(p, MAX_PONTA));
  exigir(pontas.length === 2 && pontas.every(Boolean), "Escreva o que vale 1 e o que vale 100.");
  return {
    texto,
    pontas,
    id: Number.isInteger(t.id) && t.id >= 0 ? t.id : null,
    cat: typeof t.cat === "string" ? t.cat.slice(0, 20) : null
  };
}

function embaralhar(a, aleatorio) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const k = Math.floor(aleatorio() * (i + 1));
    [b[i], b[k]] = [b[k], b[i]];
  }
  return b;
}

// n números de 1 a 100, embaralhados, com pelo menos "dist" de diferença entre eles.
export function sortearNumeros(n, dist = 1, aleatorio = Math.random) {
  const teto = 100 - (dist - 1) * (n - 1);
  const pool = embaralhar(Array.from({ length: teto }, (_, i) => i + 1), aleatorio).slice(0, n).sort((a, b) => a - b);
  return embaralhar(pool.map((x, i) => x + (dist - 1) * i), aleatorio);
}

// Posições das cartas fora do lugar: o mínimo que precisa sair para o resto ficar em ordem crescente.
export function foraDoLugar(nums) {
  const tam = nums.map(() => 1), ant = nums.map(() => -1);
  let fim = -1;
  for (let i = 0; i < nums.length; i++) {
    for (let k = 0; k < i; k++) if (nums[k] < nums[i] && tam[k] + 1 > tam[i]) { tam[i] = tam[k] + 1; ant[i] = k; }
    if (fim < 0 || tam[i] > tam[fim]) fim = i;
  }
  const ficam = new Set();
  for (let i = fim; i >= 0; i = ant[i]) ficam.add(i);
  return nums.map((_, i) => i).filter(i => !ficam.has(i));
}

/* ===== Partida ===== */

export function novoJogo(pids, opcoes = {}, aleatorio = Math.random) {
  exigir(pids.length >= MIN_JOGADORES, "Precisa de pelo menos " + MIN_JOGADORES + " pessoas.");
  exigir(pids.length <= MAX_JOGADORES, "No máximo " + MAX_JOGADORES + " pessoas.");
  const j = {
    id: Math.floor(aleatorio() * 36 ** 6).toString(36),
    modo: MODOS.includes(opcoes.modo) ? opcoes.modo : "normal",
    nivel: opcoes.nivel in NIVEIS ? opcoes.nivel : "facil",
    pids: [...pids],
    rodada: 1,
    vidas: 0,
    maxVidas: 0,
    fase: "fila", // fila | revelado
    tema: null,
    cartas: [], // { id, dono, num, texto }
    fila: [], // ids das cartas, da menor para a maior
    fechados: [],
    sugestoes: {}, // { idDaCarta: { pid: -1 (perto do 1) | 1 (perto do 100) } }
    usados: [],
    hist: [],
    seq: 0,
    passo: 0,
    fim: null
  };
  distribuir(j, opcoes.tema, aleatorio);
  return j;
}

function distribuir(j, tema, aleatorio = Math.random) {
  const t = limparTema(tema);
  const cada = cartasPorPessoa(j.pids.length);
  const donos = j.pids.flatMap(p => Array(cada).fill(p));
  const nums = sortearNumeros(donos.length, NIVEIS[j.nivel], aleatorio);
  j.tema = t;
  if (t.id != null && !j.usados.includes(t.id)) j.usados.push(t.id);
  j.cartas = donos.map((dono, i) => ({ id: "c" + ++j.seq, dono, num: nums[i], texto: "" }));
  j.fila = [];
  j.fechados = [];
  j.sugestoes = {};
  j.fase = "fila";
  // Chegou mais gente e a fila cresceu: as vidas crescem junto (nunca diminuem).
  const max = vidasPara(donos.length);
  if (max > j.maxVidas) {
    j.vidas += max - j.maxVidas;
    j.maxVidas = max;
  }
}

const donosNaMesa = j => [...new Set(j.cartas.map(c => c.dono))];
const cartaDe = (j, id) => {
  const c = j.cartas.find(x => x.id === id);
  exigir(c, "Essa carta não está mais na mesa.");
  return c;
};

function tentarRevelar(j) {
  if (j.fase !== "fila" || !j.cartas.length || j.fila.length !== j.cartas.length) return;
  if (donosNaMesa(j).every(p => j.fechados.includes(p))) revelar(j);
}

function revelar(j) {
  const cartas = j.fila.map(id => ({ ...cartaDe(j, id) }));
  const fora = foraDoLugar(cartas.map(c => c.num)).map(i => cartas[i].id);
  const antes = j.vidas;
  j.vidas = fora.length ? Math.max(0, j.vidas - fora.length) : Math.min(j.maxVidas, j.vidas + 1);
  j.hist.push({ rodada: j.rodada, tema: j.tema, cartas, fora, vidasAntes: antes, vidasDepois: j.vidas });
  j.fase = "revelado";
}

// Quem chega no meio espera a próxima rodada para receber carta.
export function entrarNaPartida(j, pid) {
  if (!j.pids.includes(pid)) j.pids.push(pid);
}

export function sairDaPartida(j, pid, aleatorio = Math.random) {
  if (!j.pids.includes(pid)) return;
  j.pids = j.pids.filter(p => p !== pid);
  if (j.fim) return;
  if (j.pids.length < MIN_JOGADORES) {
    j.fim = { venceu: false, motivo: "encerrada" };
    return;
  }
  if (j.fase === "fila") tirarCartas(j, pid, aleatorio);
}

function tirarCartas(j, pid, aleatorio) {
  const saem = new Set(j.cartas.filter(c => c.dono === pid).map(c => c.id));
  if (!saem.size) return;
  j.cartas = j.cartas.filter(c => !saem.has(c.id));
  j.fila = j.fila.filter(id => !saem.has(id));
  j.fechados = j.fechados.filter(p => p !== pid);
  for (const id of saem) delete j.sugestoes[id];
  // Sobrou carta de uma pessoa só: não tem o que ordenar, então dá cartas de novo no mesmo tema.
  if (donosNaMesa(j).length < 2) distribuir(j, j.tema, aleatorio);
  else tentarRevelar(j);
}

// ctx.anfitriao: quem joga manda na sala. ctx.conectados: Set de pids com o celular ligado.
// ctx.local: partida num celular só, em que a turma mexe em tudo.
export function agir(j, pid, acao, ctx = {}, aleatorio = Math.random) {
  exigir(!j.fim, "A partida acabou.");
  exigir(ctx.local || j.pids.includes(pid), "Você não está nesta partida.");
  // "passo" evita que dois toques seguidos (ou dois celulares) avancem duas vezes.
  if (acao.passo != null) exigir(acao.passo === j.passo, "Isso já foi feito.");
  const caiu = p => !!ctx.conectados && !ctx.conectados.has(p);
  const possoMexer = dono => dono === pid || ctx.local || (ctx.anfitriao && caiu(dono));
  const naFila = () => exigir(j.fase === "fila", "Esta rodada já foi revelada.");
  switch (acao.tipo) {
    case "texto": {
      naFila();
      exigir(j.modo === "normal", "No Extremo, a resposta é a sua atuação.");
      const c = cartaDe(j, acao.carta);
      exigir(possoMexer(c.dono), "Essa carta não é sua.");
      c.texto = limpa(acao.texto, MAX_TEXTO);
      break;
    }
    case "mover": {
      // depoisDe: id da carta que fica logo antes desta na fila, ou null para o começo.
      // Assim dois celulares podem mover ao mesmo tempo sem um bagunçar o outro.
      naFila();
      const c = cartaDe(j, acao.carta);
      exigir(possoMexer(c.dono), "Você só move as suas cartas. Sugira para onde esta deve ir.");
      if (acao.texto != null && j.modo === "normal") c.texto = limpa(acao.texto, MAX_TEXTO);
      const antes = j.fila.join();
      const fila = j.fila.filter(id => id !== c.id);
      let pos = 0;
      if (acao.depoisDe === "fim") pos = fila.length;
      else if (acao.depoisDe != null) {
        pos = fila.indexOf(acao.depoisDe) + 1;
        exigir(pos > 0, "A fila mudou. Tente de novo.");
      }
      fila.splice(pos, 0, c.id);
      j.fila = fila;
      if (fila.join() !== antes) {
        j.fechados = []; // mudou a fila: todo mundo confere de novo
        delete j.sugestoes[c.id];
      }
      break;
    }
    case "sugerir": {
      naFila();
      const c = cartaDe(j, acao.carta);
      exigir(j.fila.includes(c.id), "Essa carta ainda não entrou na fila.");
      exigir(c.dono !== pid, "Essa carta é sua: pode mover direto.");
      const dir = acao.dir === -1 ? -1 : 1;
      const s = (j.sugestoes[c.id] ||= {});
      if (s[pid] === dir) delete s[pid];
      else s[pid] = dir;
      if (!Object.keys(s).length) delete j.sugestoes[c.id];
      break;
    }
    case "fechar": {
      naFila();
      const alvo = acao.por || pid;
      exigir(possoMexer(alvo), "Só a própria pessoa fecha o lugar dela.");
      exigir(donosNaMesa(j).includes(alvo), "Quem entrou agora joga a partir da próxima rodada.");
      exigir(j.cartas.every(c => c.dono !== alvo || j.fila.includes(c.id)), "Coloque todas as cartas na fila antes de fechar.");
      if (!j.fechados.includes(alvo)) j.fechados.push(alvo);
      tentarRevelar(j);
      break;
    }
    case "abrir":
      naFila();
      j.fechados = j.fechados.filter(p => p !== pid);
      break;
    case "revelar": // celular só: a turma decide junta
      naFila();
      exigir(ctx.local, "Cada um fecha o próprio lugar.");
      exigir(j.fila.length === j.cartas.length, "Falta carta na fila.");
      revelar(j);
      break;
    case "dispensar":
      naFila();
      exigir(ctx.anfitriao && caiu(acao.alvo), "Só dá para jogar sem quem caiu, e quem decide é quem criou a sala.");
      tirarCartas(j, acao.alvo, aleatorio);
      break;
    case "tema":
      // Antes da primeira carta na fila, qualquer um troca. Depois, só quem criou a sala.
      naFila();
      exigir(!j.fila.length || ctx.anfitriao || ctx.local, "A fila já começou. Só quem criou a sala pode trocar o tema.");
      distribuir(j, acao.tema, aleatorio);
      break;
    case "proxima":
      exigir(j.fase === "revelado", "Falta revelar esta rodada.");
      if (j.vidas <= 0) j.fim = { venceu: false, motivo: "vidas" };
      else if (j.rodada >= RODADAS) j.fim = { venceu: true, motivo: "rodadas" };
      else {
        distribuir(j, acao.tema, aleatorio);
        j.rodada += 1;
      }
      break;
    case "encerrar":
      exigir(ctx.anfitriao || ctx.local, "Só quem criou a sala pode encerrar.");
      j.fim = { venceu: false, motivo: "encerrada" };
      break;
    default:
      throw new ErroJogo("Jogada desconhecida.");
  }
  j.passo += 1;
  return j;
}

// O que cada celular vê. Antes de revelar, o número dos outros nunca sai do servidor.
export function visaoDe(j, pid) {
  const aberto = j.fase === "revelado" || !!j.fim;
  return {
    id: j.id,
    modo: j.modo,
    nivel: j.nivel,
    pids: j.pids,
    rodada: j.rodada,
    vidas: j.vidas,
    maxVidas: j.maxVidas,
    fase: j.fase,
    tema: j.tema,
    cartas: j.cartas.map(c => ({ id: c.id, dono: c.dono, texto: c.texto, num: aberto || c.dono === pid ? c.num : null })),
    fila: j.fila,
    fechados: j.fechados,
    sugestoes: j.sugestoes,
    usados: j.usados,
    hist: j.hist,
    passo: j.passo,
    fim: j.fim
  };
}
