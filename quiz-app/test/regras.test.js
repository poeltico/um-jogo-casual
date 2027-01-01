import test from "node:test";
import assert from "node:assert/strict";
import * as R from "../src/regras.js";

const P = (extra = {}) => ({
  tipo: "multipla", texto: "Quanto é 2 + 2?", tempo: 20, pontos: 1,
  opcoes: [{ texto: "3" }, { texto: "4", certa: true }, { texto: "5" }, { texto: "" }], ...extra
});
const partida = (n = 2, nomes = ["Ana", "Beto", "Caio"]) => {
  const s = R.novaPartida(R.limparQuiz({ titulo: "Teste", perguntas: Array.from({ length: n }, () => P()) }));
  nomes.forEach((nome, i) => R.entrar(s, { id: "p" + i, nome, token: "t" + i }));
  return s;
};
const abrir = (s, t = 0) => { R.avancar(s, s.fase, t); R.avancar(s, "lendo", t); };

test("limpa o que vem do navegador", () => {
  const q = R.limparQuiz({ titulo: "  Oi   tudo ", extra: 1, perguntas: [P({ tempo: 7, pontos: 9, imagem: "../x", opcoes: Array(9).fill({ texto: "a" }) }), null] });
  assert.equal(q.titulo, "Oi tudo");
  assert.equal(q.perguntas[0].tempo, 20);
  assert.equal(q.perguntas[0].pontos, 1);
  assert.equal(q.perguntas[0].imagem, null);
  assert.equal(q.perguntas[0].opcoes.length, 4);
  assert.equal(q.perguntas[1].texto, "");
  assert.deepEqual(R.limparQuiz(null), { titulo: "", perguntas: [] });
});

test("verdadeiro ou falso tem sempre as duas opções", () => {
  const q = R.limparQuiz({ perguntas: [{ tipo: "vf", texto: "x", opcoes: [{}, { certa: true }] }] });
  assert.deepEqual(q.perguntas[0].opcoes, [{ texto: "Verdadeiro", certa: false }, { texto: "Falso", certa: true }]);
});

test("não abre quiz incompleto e diz qual pergunta", () => {
  assert.throws(() => R.novaPartida(R.limparQuiz({})), /não tem perguntas/);
  assert.throws(() => R.novaPartida(R.limparQuiz({ perguntas: [P(), P({ opcoes: [{ texto: "a" }, { texto: "b" }] })] })), /Pergunta 2: falta marcar/);
  // marcada como certa, mas vazia, não conta
  assert.throws(() => R.novaPartida(R.limparQuiz({ perguntas: [P({ opcoes: [{ texto: "a" }, { texto: "b" }, { texto: "", certa: true }] })] })), /falta marcar/);
});

test("nomes: sem repetir e sem vazio", () => {
  const s = partida();
  assert.throws(() => R.entrar(s, { id: "x", nome: " ana ", token: "z" }), /Já tem/);
  assert.throws(() => R.entrar(s, { id: "x", nome: "  ", token: "z" }), /Escreva/);
});

test("quem responde antes ganha mais; no fim do tempo vale metade", () => {
  const p = P();
  assert.equal(R.valor(p, 0), 1000);
  assert.equal(R.valor(p, 10000), 750);
  assert.equal(R.valor(p, 20000), 500);
  assert.equal(R.valor({ ...p, pontos: 2 }, 0), 2000);
  assert.equal(R.valor({ ...p, pontos: 0 }, 0), 0);
});

test("partida completa, com pontos, sequência e posições", () => {
  const s = partida();
  abrir(s, 0);
  R.responder(s, "p0", 0, 1, 0);
  R.responder(s, "p1", 0, 1, 10000);
  assert.equal(R.talvezFechar(s, new Set(["p0", "p1", "p2"]), 10000), false);
  R.responder(s, "p2", 0, 0, 11000);
  assert.equal(R.talvezFechar(s, new Set(["p0", "p1", "p2"]), 11000), true);
  assert.equal(s.fase, "resultado");
  assert.deepEqual(s.resumo[0], { contagem: [1, 2, 0], acertos: 2, total: 3 });
  assert.deepEqual(R.classificacao(s).map(j => [j.nome, j.pontos]), [["Ana", 1000], ["Beto", 750], ["Caio", 0]]);
  R.avancar(s, "resultado", 1);
  assert.equal(s.fase, "ranking");
  abrir(s, 0);
  assert.equal(s.atual, 1);
  R.responder(s, "p1", 1, 1, 0);
  assert.equal(R.relogio(s, 19999), false);
  assert.equal(R.relogio(s, 20000), true);
  assert.equal(s.jogadores[0].seq, 0);
  assert.equal(s.jogadores[1].seq, 2);
  const v = R.visaoTela(s, new Set(), 0);
  assert.deepEqual([v.jogadores[0].nome, v.jogadores[0].pos, v.jogadores[0].antes], ["Beto", 1, 2]);
  R.avancar(s, "resultado", 1);
  assert.equal(s.fase, "fim");
  assert.equal(R.visaoTela(s, new Set(), 0).resumo.length, 2);
  R.reiniciar(s);
  assert.equal(s.fase, "espera");
  assert.equal(s.jogadores[1].pontos, 0);
});

test("respostas inválidas são recusadas", () => {
  const s = partida();
  R.avancar(s, "espera", 0);
  assert.throws(() => R.responder(s, "p0", 0, 1, 1), /acabou/); // ainda lendo
  R.avancar(s, "lendo", 0);
  assert.throws(() => R.responder(s, "p0", 1, 1, 1), /acabou/); // outra pergunta
  assert.throws(() => R.responder(s, "p0", 0, 3, 1), /inválida/); // opção vazia não existe
  assert.throws(() => R.responder(s, "p0", 0, "length", 1), /inválida/);
  assert.throws(() => R.responder(s, "p0", 0, 1, 20001), /acabou/);
  R.responder(s, "p0", 0, 1, 1);
  assert.throws(() => R.responder(s, "p0", 0, 0, 2), /já respondeu/);
});

test("toque repetido em avançar não pula fase", () => {
  const s = partida();
  assert.equal(R.avancar(s, "espera", 0), true);
  assert.equal(R.avancar(s, "espera", 0), false);
  assert.equal(s.fase, "lendo");
});

test("a resposta certa só sai do servidor depois que a pergunta fecha", () => {
  const s = partida();
  R.avancar(s, "espera", 0);
  for (const f of ["lendo", "respondendo"]) {
    assert.equal(s.fase, f);
    assert.ok(!JSON.stringify([R.visaoTela(s, new Set(), 0), R.visaoJogador(s, "p0", 0)]).includes("certa"));
    R.avancar(s, f, 0);
  }
  assert.ok(R.visaoJogador(s, "p0", 0).pergunta.opcoes[1].certa);
});

test("chaves dos celulares nunca vão para as telas", () => {
  const s = partida();
  assert.ok(!/token|"t0"/.test(JSON.stringify([R.visaoTela(s, new Set(), 0), R.visaoJogador(s, "p1", 0)])));
});

test("empate divide a posição", () => {
  const s = partida();
  assert.deepEqual(R.visaoTela(s, new Set(), 0).jogadores.map(j => j.pos), [1, 1, 1]);
});
