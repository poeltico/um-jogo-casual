import { test } from "node:test";
import assert from "node:assert/strict";
import {
  novoJogo, agir, visaoDe, entrarNaPartida, sairDaPartida, conferir, limparBaralho, lideres, alvoDe, chave, ErroJogo, TEMPOS, PONTOS
} from "../src/regras.js";

const carta = i => ({ i, a: "Artista " + i, t: "Música " + i, y: 1990, p: "https://exemplo.com/" + i + ".m4a", it: 1000 + i });
const baralho = n => Array.from({ length: n }, (_, i) => carta(i + 1));
const novo = (pids = ["A", "B", "C"], op = {}) => novoJogo(pids, { baralho: baralho(20), rodadas: 5, ...op });
const certo = j => ({ tipo: "palpite", musica: j.atual });
const errado = { tipo: "palpite", musica: carta(999) };
const passar = { tipo: "passar" };

test("menos tempo vale mais", () => {
  assert.deepEqual(TEMPOS, [1, 2, 5, 10, 30]);
  assert.equal(PONTOS.length, TEMPOS.length);
  for (let k = 1; k < PONTOS.length; k++) assert.ok(PONTOS[k] < PONTOS[k - 1]);
});

test("cada um pontua pelo trecho em que acertou; todos acertaram, revela", () => {
  const j = novo();
  assert.equal(agir(j, "A", certo(j)), "certo");
  agir(j, "B", passar);
  assert.equal(j.nivel, 0);
  agir(j, "C", errado);
  assert.equal(j.nivel, 1); // todos responderam: o trecho cresce sozinho
  agir(j, "B", certo(j));
  agir(j, "C", certo(j));
  assert.equal(j.fase, "revelado");
  assert.deepEqual(j.pontos, { A: 10, B: 8, C: 8 });
});

test("um palpite por trecho, e quem acertou não chuta de novo", () => {
  const j = novo();
  agir(j, "A", errado);
  assert.throws(() => agir(j, "A", certo(j)), ErroJogo);
  agir(j, "B", certo(j));
  assert.throws(() => agir(j, "B", certo(j)), ErroJogo);
  assert.equal(j.pontos.B, 10);
});

test("ninguém soube até os 30 segundos: revela sem pontos", () => {
  const j = novo(["A", "B"]);
  for (let k = 0; k < TEMPOS.length; k++) { assert.equal(j.nivel, k); agir(j, "A", passar); agir(j, "B", errado); }
  assert.equal(j.fase, "revelado");
  assert.deepEqual(j.pontos, { A: 0, B: 0 });
});

test("conferir: regravação, artista certo e grafia", () => {
  const c = { i: 1, a: "Claudinho & Buchecha", t: "Fico Assim Sem Você" };
  assert.equal(conferir(c, { i: 2, a: "Adriana Calcanhotto", t: "Fico assim sem voce" }), "titulo");
  assert.equal(conferir(c, { i: 3, a: "Claudinho e Buchecha", t: "Só Love" }), "artista");
  assert.equal(conferir(c, { i: 4, a: "claudinho e buchecha", t: "Fico Assim Sem Você (Ao Vivo)" }), "certo");
  assert.equal(conferir(c, { i: 5, a: "X", t: "Y" }), "errado");
  assert.notEqual(chave("(?)1"), "");
});

test("título certo de outro artista não gasta o palpite", () => {
  const j = novo(["A", "B"]);
  assert.equal(agir(j, "A", { tipo: "palpite", musica: { i: 500, a: "Outro", t: j.atual.t } }), "titulo");
  assert.equal(agir(j, "A", certo(j)), "certo");
});

test("num celular só, o primeiro que acerta leva e a música é revelada", () => {
  const j = novo(["A", "B"], { primeiro: true });
  agir(j, "A", errado, true);
  assert.equal(j.nivel, 0);
  agir(j, "B", certo(j), true);
  assert.equal(j.fase, "revelado");
  assert.deepEqual(j.pontos, { A: 0, B: 10 });
});

test("dá para jogar sozinho", () => {
  const j = novo(["A"], { primeiro: true });
  agir(j, "A", errado, true);
  assert.equal(j.nivel, 1);
  agir(j, "A", certo(j), true);
  assert.equal(j.pontos.A, 8);
});

test("a visão não entrega a música nem o palpite dos outros antes de revelar", () => {
  const j = novo();
  agir(j, "A", { tipo: "palpite", musica: { i: 700, a: j.atual.a, t: "Outra" } });
  const v = visaoDe(j, "B"), s = JSON.stringify(v);
  assert.ok(!s.includes(j.atual.t) && !s.includes(j.atual.a));
  assert.equal(v.vezes.A, "respondeu");
  assert.equal(visaoDe(j, "A").vezes.A, "artista");
  agir(j, "A", { tipo: "revelar" }, true);
  assert.equal(visaoDe(j, "B").carta.t, j.atual.t);
});

test("palpite atrasado, de um trecho que já passou, não vale", () => {
  const j = novo(["A", "B"]);
  const alvo = alvoDe(j);
  assert.equal(visaoDe(j, "A").alvo, alvo);
  agir(j, "A", { tipo: "avancar" }, true);
  assert.throws(() => agir(j, "B", { ...certo(j), alvo }), ErroJogo);
  agir(j, "B", { ...certo(j), alvo: alvoDe(j) });
  assert.equal(j.pontos.B, 8);
});

test("só quem criou a sala avança, revela, troca e passa", () => {
  const j = novo();
  for (const tipo of ["avancar", "revelar", "trocar", "proxima", "encerrar"]) assert.throws(() => agir(j, "A", { tipo }), ErroJogo);
  const passo = j.passo;
  agir(j, "A", { tipo: "avancar", passo }, true);
  assert.throws(() => agir(j, "A", { tipo: "avancar", passo }, true), ErroJogo);
  assert.equal(j.nivel, 1);
});

test("trocar não gasta rodada e não vale depois que alguém pontuou", () => {
  const j = novo(["A", "B"]);
  const antes = j.atual.i, alvo = alvoDe(j);
  agir(j, "A", { tipo: "trocar" }, true);
  assert.equal(j.rodada, 1);
  assert.notEqual(j.atual.i, antes);
  assert.notEqual(alvoDe(j), alvo);
  agir(j, "B", certo(j));
  assert.throws(() => agir(j, "A", { tipo: "trocar" }, true), ErroJogo);
});

test("trocar nunca deixa faltar música para as rodadas", () => {
  const j = novo(["A"], { baralho: baralho(6) });
  agir(j, "A", { tipo: "trocar" }, true);
  assert.throws(() => agir(j, "A", { tipo: "trocar" }, true), ErroJogo);
  for (let r = 0; r < 5; r++) { agir(j, "A", { tipo: "revelar" }, true); agir(j, "A", { tipo: "proxima" }, true); }
  assert.equal(j.fim.motivo, "rodadas");
});

test("fim: vence quem tem mais pontos; empate decide nos trechos curtos", () => {
  const j = novo(["A", "B"]);
  j.pontos = { A: 10, B: 10 };
  j.placar = { A: [1, 0, 0, 0, 0], B: [0, 0, 2, 0, 0] };
  assert.deepEqual(lideres(j), ["A"]);
  j.placar.B = [1, 0, 0, 0, 0];
  assert.deepEqual(lideres(j), ["A", "B"]);
  j.pontos = { A: 0, B: 0 };
  assert.deepEqual(lideres(j), []);
});

test("entrar e sair no meio", () => {
  const j = novo(["A", "B"]);
  entrarNaPartida(j, "C");
  agir(j, "A", passar);
  agir(j, "B", passar);
  assert.equal(j.nivel, 0);
  sairDaPartida(j, "C"); // só faltava C: o trecho anda
  assert.equal(j.nivel, 1);
  sairDaPartida(j, "A");
  sairDaPartida(j, "B");
  assert.equal(j.fim.motivo, "encerrada");
});

test("baralho limpo: sem prévia, repetida ou endereço estranho fica fora", () => {
  const b = limparBaralho([carta(1), carta(1), { ...carta(2), p: "" }, { ...carta(3), p: "javascript:alert(1)" }, { ...carta(4), y: undefined }]);
  assert.deepEqual(b.map(c => c.i), [1, 4]);
  assert.equal(b[1].y, null);
  assert.throws(() => novoJogo(["A"], { baralho: baralho(3), rodadas: 5 }), ErroJogo);
});
