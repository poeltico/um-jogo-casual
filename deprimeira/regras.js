// Regras do De Primeira, sem nada de rede. Este arquivo é usado pela página (celular só) e pelo servidor das salas
// (servidor-deprimeira/src/regras.js reexporta daqui), então as duas pontas jogam com a mesma regra.
//
// Toca 1 segundo de uma música. Quem reconhece responde e leva 10 pontos. Quem não sabe passa, e o trecho cresce:
// 2, 5, 10 e 30 segundos, valendo cada vez menos. Cada pessoa tem um palpite por trecho.
// Em sala, todos respondem escondido no próprio celular e todo mundo que acertar pontua.
// Num celular só (opção "primeiro"), só quem acerta primeiro leva os pontos.

export const MIN_JOGADORES = 2; // em sala; num celular só dá para jogar sozinho
export const MAX_JOGADORES = 16;
export const TEMPOS = [1, 2, 5, 10, 30];
export const PONTOS = [10, 8, 5, 3, 1];
export const RODADAS = [5, 10, 15, 20];
export const RODADAS_PADRAO = 10;
export const MAX_BARALHO = 120;

export class ErroJogo extends Error {}
function exigir(cond, msg) {
  if (!cond) throw new ErroJogo(msg);
}

const texto = (s, max) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);
// Para comparar nomes sem acento, maiúsculas, pontuação nem o que está entre parênteses.
export function chave(s) {
  const limpa = x => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, "e").replace(/[^a-z0-9]+/g, "");
  const t = String(s ?? "");
  return limpa(t.replace(/\(.*?\)/g, "")) || limpa(t);
}

// Uma carta: { i: número na base, a: artista, t: título, y: ano ou null, p: endereço da prévia, it: id no iTunes }.
export function limparCarta(c) {
  if (!c || typeof c !== "object") return null;
  const a = texto(c.a, 80), t = texto(c.t, 100);
  const p = typeof c.p === "string" && /^https:\/\/[^\s"'<>]{4,300}$/.test(c.p) ? c.p : "";
  if (!a || !t || !p || !Number.isInteger(c.i)) return null;
  const y = Number.isInteger(c.y) && c.y >= 1900 && c.y <= 2100 ? c.y : null;
  return { i: c.i, a, t, y, p, it: Number.isInteger(c.it) && c.it > 0 ? c.it : null };
}

export function limparBaralho(b) {
  exigir(Array.isArray(b), "Falta o baralho.");
  const vistos = new Set(), out = [];
  for (const c of b.slice(0, MAX_BARALHO)) {
    const x = limparCarta(c);
    if (!x || vistos.has(x.i)) continue;
    vistos.add(x.i);
    out.push(x);
  }
  return out;
}

// O palpite é uma música da lista. "certo"; "titulo" (mesmo título, outro artista: pode tentar de novo);
// "artista" (artista certo, música errada); ou "errado".
export function conferir(carta, palpite) {
  if (palpite.i === carta.i) return "certo";
  const t = chave(palpite.t) === chave(carta.t), a = chave(palpite.a) === chave(carta.a);
  return t && a ? "certo" : t ? "titulo" : a ? "artista" : "errado";
}

export function novoJogo(pids, opcoes = {}, aleatorio = Math.random) {
  exigir(pids.length >= 1, "Falta gente para jogar.");
  const rodadas = RODADAS.includes(opcoes.rodadas) ? opcoes.rodadas : RODADAS_PADRAO;
  const baralho = limparBaralho(opcoes.baralho || []);
  exigir(baralho.length >= rodadas, "Faltam músicas para " + rodadas + " rodadas. Escolha mais músicas.");
  const j = {
    id: Math.floor(aleatorio() * 36 ** 6).toString(36),
    rodadas,
    primeiro: !!opcoes.primeiro,
    roda: [...pids],
    pontos: Object.fromEntries(pids.map(p => [p, 0])),
    // Quantas músicas cada um acertou em cada trecho; serve para desempatar e para o placar final.
    placar: Object.fromEntries(pids.map(p => [p, TEMPOS.map(() => 0)])),
    baralho,
    rodada: 0,
    atual: null,
    nivel: 0,
    fase: "ouvir", // ouvir | revelado
    vezes: {}, // no trecho de agora: { pid: "passou" | "artista" | "errado" }
    acertos: {}, // nesta música: { pid: nível em que acertou }
    hist: [],
    passo: 0,
    fim: null
  };
  tirar(j);
  return j;
}

function tirar(j) {
  j.atual = j.baralho.shift();
  j.nivel = 0;
  j.vezes = {};
  j.acertos = {};
  j.fase = "ouvir";
  j.rodada += 1;
}

export function entrarNaPartida(j, pid) {
  if (j.roda.includes(pid)) return;
  j.roda.push(pid);
  j.pontos[pid] = 0;
  j.placar[pid] = TEMPOS.map(() => 0);
}

export function sairDaPartida(j, pid) {
  if (!j.roda.includes(pid)) return;
  j.roda = j.roda.filter(p => p !== pid);
  for (const o of [j.pontos, j.placar, j.vezes, j.acertos]) delete o[pid];
  if (j.fim) return;
  if (!j.roda.length) j.fim = { vencedores: [], motivo: "encerrada" };
  else if (j.fase === "ouvir") andar(j);
}

export const faltam = j => j.roda.filter(p => !(p in j.acertos) && !(p in j.vezes));

// Quando ninguém mais tem palpite neste trecho, passa para o próximo (ou revela).
function andar(j) {
  if (j.roda.every(p => p in j.acertos)) revelar(j);
  else if (!faltam(j).length) avancar(j);
}
function avancar(j) {
  if (j.nivel >= TEMPOS.length - 1) return revelar(j);
  j.nivel += 1;
  j.vezes = {};
}
function revelar(j) {
  j.fase = "revelado";
  j.hist.push({ carta: j.atual, acertos: { ...j.acertos } });
}

// Mais pontos; no empate, quem acertou mais vezes nos trechos curtos.
export function ordem(j) {
  return j.roda.slice().sort((a, b) => comparar(j, a, b));
}
function comparar(j, a, b) {
  if (j.pontos[a] !== j.pontos[b]) return j.pontos[b] - j.pontos[a];
  for (let k = 0; k < TEMPOS.length; k++) if (j.placar[a][k] !== j.placar[b][k]) return j.placar[b][k] - j.placar[a][k];
  return 0;
}
export function lideres(j) {
  const o = ordem(j);
  return o.length && j.pontos[o[0]] > 0 ? o.filter(p => comparar(j, o[0], p) === 0) : [];
}

// anfitriao: se quem joga é quem manda na sala agora (no celular só, sempre).
// Devolve o resultado do palpite ("certo", "titulo", "artista", "errado") ou null.
export function agir(j, pid, acao, anfitriao = false) {
  exigir(!j.fim, "A partida acabou.");
  const manda = () => exigir(anfitriao, "Só quem criou a sala pode fazer isso.");
  // "passo" evita que dois toques seguidos avancem duas vezes; "alvo" amarra o palpite ao trecho que a pessoa ouviu.
  if (acao.passo != null) exigir(acao.passo === j.passo, "Isso já foi feito.");
  if (acao.alvo != null) exigir(acao.alvo === alvoDe(j), "O trecho já mudou. Ouça de novo e responda.");
  let saida = null;
  switch (acao.tipo) {
    case "palpite":
    case "passar": {
      exigir(j.fase === "ouvir", "Essa música já foi revelada.");
      exigir(j.roda.includes(pid), "Você não está nesta partida.");
      exigir(!(pid in j.acertos), "Você já acertou essa.");
      exigir(!(pid in j.vezes), "Você já usou o palpite deste trecho.");
      if (acao.tipo === "passar") j.vezes[pid] = "passou";
      else {
        const m = acao.musica;
        exigir(m && Number.isInteger(m.i) && texto(m.t, 100), "Escolha uma música da lista.");
        saida = conferir(j.atual, { i: m.i, a: texto(m.a, 80), t: texto(m.t, 100) });
        if (saida === "titulo") return saida; // não gasta o palpite
        if (saida === "certo") {
          j.acertos[pid] = j.nivel;
          j.pontos[pid] += PONTOS[j.nivel];
          j.placar[pid][j.nivel] += 1;
          if (j.primeiro) revelar(j);
        } else j.vezes[pid] = saida;
      }
      if (j.fase === "ouvir") andar(j);
      break;
    }
    case "avancar":
      manda();
      exigir(j.fase === "ouvir", "Essa música já foi revelada.");
      avancar(j);
      break;
    case "revelar":
      manda();
      exigir(j.fase === "ouvir", "Essa música já foi revelada.");
      revelar(j);
      break;
    case "trocar":
      // O trecho não tocou: vem outra música, sem gastar rodada. Só antes de alguém pontuar.
      manda();
      exigir(j.fase === "ouvir" && !Object.keys(j.acertos).length, "Alguém já pontuou nesta música.");
      exigir(j.baralho.length > j.rodadas - j.rodada, "Não sobraram músicas para trocar.");
      j.rodada -= 1;
      tirar(j);
      break;
    case "proxima":
      manda();
      exigir(j.fase === "revelado", "Revele antes de passar para a próxima.");
      if (j.rodada >= j.rodadas) j.fim = { vencedores: lideres(j), motivo: "rodadas" };
      else tirar(j);
      break;
    case "encerrar":
      manda();
      j.fim = { vencedores: lideres(j), motivo: "encerrada" };
      break;
    default:
      throw new ErroJogo("Jogada desconhecida.");
  }
  j.passo += 1;
  return saida;
}

// O trecho de agora, sem entregar a música: muda a cada trecho e a cada música.
export const alvoDe = j => [j.id, j.rodada, j.baralho.length, j.nivel].join(":");

// O que cada celular vê. A música da vez vai só com o som (sem nome, artista nem número da base) até revelar.
export function visaoDe(j, pid) {
  return {
    id: j.id,
    rodadas: j.rodadas,
    rodada: j.rodada,
    primeiro: j.primeiro,
    roda: j.roda,
    pontos: j.pontos,
    placar: j.placar,
    nivel: j.nivel,
    fase: j.fase,
    passo: j.passo,
    alvo: alvoDe(j),
    // Dos outros, só se já responderam; "artista certo" e "errado" aparecem só para quem chutou.
    vezes: Object.fromEntries(Object.entries(j.vezes).map(([p, v]) => [p, p === pid ? v : "respondeu"])),
    acertos: j.acertos,
    musica: j.atual ? { p: j.atual.p, it: j.atual.it } : null,
    carta: j.fase === "revelado" ? j.atual : null,
    hist: j.hist.slice(-30),
    fim: j.fim
  };
}
