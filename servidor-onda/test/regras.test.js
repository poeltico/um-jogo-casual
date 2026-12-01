import { test } from "node:test";
import assert from "node:assert/strict";
import { chave, parecidas, agrupar, apurar, novoJogo, agir, visaoDe, entrarNaPartida, ErroJogo } from "../src/regras.js";

const P = { texto: "A melhor cor para o Réveillon, sem ser branco", id: 0 };
const jogo = (n = 4, meta = 8) => novoJogo(Array.from({ length: n }, (_, i) => "p" + i), { meta, pergunta: P });
const nomes = gs => gs.map(g => g.pids.slice().sort());

test("acentos, maiúsculas, artigos, plural e números por extenso viram a mesma chave", () => {
  assert.equal(chave("  Amarelo! "), "amarelo");
  assert.equal(chave("o AMARELO"), "amarelo");
  assert.equal(chave("Limões"), chave("limão"));
  assert.equal(chave("Cores"), chave("cor"));
  assert.equal(chave("pão de queijo"), chave("Pães de queijo"));
  assert.equal(chave("sete"), "7");
  assert.equal(chave("7"), "7");
  assert.equal(chave("um"), "1");
  assert.equal(chave("um gato"), "gato");
  assert.equal(chave("Açaí"), "acai");
  assert.equal(chave("!!!"), "");
});

test("parecidas: gênero e erro de digitação juntam; palavras curtas e números não", () => {
  assert.ok(parecidas("amarelo", "amarela"));
  assert.ok(parecidas("preto", "preta"));
  assert.ok(parecidas("vermelho", "vermelo"));
  assert.ok(!parecidas("bolo", "bola"));
  assert.ok(!parecidas("gato", "pato"));
  assert.ok(!parecidas("carro", "barro"));
  assert.ok(!parecidas("7", "8"));
  assert.ok(!parecidas("17", "18"));
  assert.ok(!parecidas("rosa", "roxa"));
});

test("agrupa e escolhe o nome mais escrito", () => {
  const gs = agrupar({ a: "Amarelo", b: "amarelo", c: "Amarela", d: "Azul", e: "vermelho" });
  assert.equal(gs[0].rotulo, "Amarelo");
  assert.deepEqual(gs[0].pids.sort(), ["a", "b", "c"]);
  assert.deepEqual(gs[0].variantes, ["Amarela"]);
  assert.equal(gs.length, 3);
});

test("maioria única pontua; empate no topo ou todos diferentes, ninguém pontua", () => {
  assert.deepEqual(apurar(agrupar({ a: "x1", b: "x1", c: "y2" })).vencedores.sort(), ["a", "b"]);
  const emp = apurar(agrupar({ a: "azul", b: "azul", c: "verde", d: "verde", e: "roxo" }));
  assert.equal(emp.motivo, "empate");
  assert.deepEqual(emp.vencedores, []);
  const dif = apurar(agrupar({ a: "azul", b: "verde", c: "roxo" }));
  assert.equal(dif.motivo, "todosDiferentes");
});

test("ninguém vê a resposta dos outros antes de revelar", () => {
  const j = jogo();
  agir(j, "p0", { tipo: "responder", texto: "Azul" });
  const v = visaoDe(j, "p1");
  assert.deepEqual(v.jaResponderam, ["p0"]);
  assert.equal(v.minhaResposta, null);
  assert.equal(v.grupos, null);
  assert.equal(visaoDe(j, "p0").minhaResposta, "Azul");
  assert.ok(!JSON.stringify(v).includes("Azul"));
});

test("quando todos respondem, revela sozinho; só quem criou a sala conta os pontos", () => {
  const j = jogo();
  ["Azul", "azul", "Verde", "Amarelo"].forEach((t, i) => agir(j, "p" + i, { tipo: "responder", texto: t }));
  assert.equal(j.fase, "juntar");
  assert.throws(() => agir(j, "p1", { tipo: "contar" }, false), /criou a sala/);
  agir(j, "p0", { tipo: "contar" }, true);
  assert.equal(j.fase, "resultado");
  assert.deepEqual(j.pontos, { p0: 1, p1: 1, p2: 0, p3: 0 });
  assert.equal(visaoDe(j, "p2").resultado.vencedores.length, 2);
});

test("anfitrião junta e separa respostas antes de contar", () => {
  const j = jogo(5);
  ["Dourado", "Ouro", "ouro", "Prata", "prata"].forEach((t, i) => agir(j, "p" + i, { tipo: "responder", texto: t }));
  let gs = visaoDe(j, "p0").grupos;
  assert.equal(gs.length, 3); // ouro, prata, dourado
  agir(j, "p0", { tipo: "juntar", a: chave("Dourado"), b: chave("ouro") }, true);
  gs = visaoDe(j, "p0").grupos;
  assert.equal(gs.length, 2);
  assert.equal(gs[0].pids.length, 3);
  agir(j, "p0", { tipo: "separar", k: chave("ouro") }, true);
  assert.equal(visaoDe(j, "p0").grupos.length, 3);
  agir(j, "p0", { tipo: "juntar", a: chave("Dourado"), b: chave("ouro") }, true);
  agir(j, "p0", { tipo: "contar" }, true);
  assert.deepEqual(Object.entries(j.pontos).filter(([, v]) => v).map(([k]) => k).sort(), ["p0", "p1", "p2"]);
});

test("separar desfaz a junção automática", () => {
  const j = jogo(3);
  ["Amarelo", "Amarela", "azul"].forEach((t, i) => agir(j, "p" + i, { tipo: "responder", texto: t }));
  assert.equal(visaoDe(j, "p0").grupos.length, 2);
  agir(j, "p0", { tipo: "separar", k: "amarelo" }, true);
  assert.equal(visaoDe(j, "p0").grupos.length, 3);
});

test("opções: só vale resposta da lista", () => {
  const j = novoJogo(["a", "b", "c"], { pergunta: { texto: "Biscoito ou bolacha?", opcoes: ["Biscoito", "Bolacha"] } });
  assert.throws(() => agir(j, "a", { tipo: "responder", texto: "Torrada" }), ErroJogo);
  agir(j, "a", { tipo: "responder", texto: "Bolacha" });
});

test("revelar com respostas faltando; quem não respondeu não pontua", () => {
  const j = jogo(4);
  assert.throws(() => agir(j, "p0", { tipo: "revelar" }, true), /2 respostas/);
  agir(j, "p1", { tipo: "responder", texto: "rosa" });
  agir(j, "p2", { tipo: "responder", texto: "Rosa" });
  agir(j, "p0", { tipo: "revelar" }, true);
  agir(j, "p0", { tipo: "contar" }, true);
  assert.deepEqual(j.pontos, { p0: 0, p1: 1, p2: 1, p3: 0 });
});

test("placar continua entre rodadas; meta encerra; desfazer volta", () => {
  const j = jogo(3, 5);
  for (let r = 0; r < 5; r++) {
    agir(j, "p0", { tipo: "responder", texto: "sim" });
    agir(j, "p1", { tipo: "responder", texto: "sim" });
    agir(j, "p2", { tipo: "responder", texto: "não" });
    agir(j, "p0", { tipo: "contar" }, true);
    if (r < 4) agir(j, "p0", { tipo: "pergunta", pergunta: { texto: "Outra " + r, id: r + 1 } }, true);
  }
  assert.equal(j.rodada, 5);
  assert.deepEqual(j.pontos, { p0: 5, p1: 5, p2: 0 });
  assert.deepEqual(j.fim.vencedores.sort(), ["p0", "p1"]);
  assert.deepEqual(j.usadas, [0, 1, 2, 3, 4]);
  agir(j, "p0", { tipo: "desfazer" }, true);
  assert.equal(j.fim, null);
  assert.equal(j.pontos.p0, 4);
  assert.equal(j.fase, "juntar");
});

test("trocar a pergunta não conta rodada e apaga as respostas", () => {
  const j = jogo();
  agir(j, "p1", { tipo: "responder", texto: "Azul" });
  agir(j, "p0", { tipo: "pergunta", pergunta: { texto: "Outra", id: 9 } }, true);
  assert.equal(j.rodada, 1);
  assert.deepEqual(j.respostas, {});
});

test("quem entra no meio começa com zero; passo evita toque duplo", () => {
  const j = jogo(3);
  entrarNaPartida(j, "novo");
  assert.equal(j.pontos.novo, 0);
  const passo = j.passo;
  ["p0", "p1", "p2", "novo"].forEach(p => agir(j, p, { tipo: "responder", texto: "x1" }));
  agir(j, "p0", { tipo: "contar", passo: j.passo }, true);
  assert.throws(() => agir(j, "p0", { tipo: "contar", passo: passo }, true), /já foi feito/);
});
