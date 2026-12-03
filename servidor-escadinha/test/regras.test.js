import { test } from "node:test";
import assert from "node:assert/strict";
import {
  novoJogo, agir, visaoDe, entrarNaPartida, sairDaPartida, acertos, apurar, limparTema, ordemValida, ErroJogo, vezesFaltando
} from "../src/regras.js";

const tema = (n = 0) => ({ id: n, cat: "comida", texto: "Tema " + n, itens: ["a" + n, "b" + n, "c" + n, "d" + n, "e" + n] });
const novo = (pids = ["A", "B", "C"], op = {}) => novoJogo(pids, { tema: tema(), primeiro: pids[0], ...op });

test("acertos conta só posição exata", () => {
  assert.equal(acertos([0, 1, 2, 3, 4], [0, 1, 2, 3, 4]), 5);
  assert.equal(acertos([1, 0, 2, 3, 4], [0, 1, 2, 3, 4]), 3);
  assert.equal(acertos([4, 3, 2, 1, 0], [0, 1, 2, 3, 4]), 1);
});

test("apurar: bônus por acertar tudo e média para quem ordenou", () => {
  const r = apurar({ L: [0, 1, 2, 3, 4], X: [0, 1, 2, 3, 4], Y: [1, 0, 2, 3, 4], Z: [4, 3, 2, 1, 0] }, "L");
  assert.deepEqual(r.porPessoa.X, { acertos: 5, pontos: 8 });
  assert.deepEqual(r.porPessoa.Y, { acertos: 3, pontos: 3 });
  assert.deepEqual(r.porPessoa.Z, { acertos: 1, pontos: 1 });
  assert.equal(r.porPessoa.L.pontos, 4); // (8+3+1)/3 = 4
});

test("limparTema exige 5 itens diferentes", () => {
  assert.throws(() => limparTema({ texto: "x", itens: ["a", "b", "c", "d"] }), ErroJogo);
  assert.throws(() => limparTema({ texto: "x", itens: ["a", "b", "c", "d", "A"] }), ErroJogo);
  assert.deepEqual(limparTema({ texto: " x ", itens: ["a", "b", "c", "d", "e"] }).pontas, ["Mais", "Menos"]);
  assert.deepEqual(limparTema({ texto: "x", itens: ["a", "b", "c", "d", "e"], pontas: ["Melhor", "Pior"] }).pontas, ["Melhor", "Pior"]);
});

test("ordemValida", () => {
  assert.ok(ordemValida([4, 3, 2, 1, 0]));
  assert.ok(!ordemValida([0, 0, 1, 2, 3]));
  assert.ok(!ordemValida([0, 1, 2, 3]));
  assert.ok(!ordemValida([0, 1, 2, 3, 5]));
});

test("revela sozinho quando todos ordenam e soma os pontos", () => {
  const j = novo();
  assert.equal(j.leitor, "A");
  agir(j, "B", { tipo: "ordenar", ordem: [0, 1, 2, 3, 4] });
  agir(j, "A", { tipo: "ordenar", ordem: [0, 1, 2, 3, 4] });
  assert.equal(j.fase, "ordenar");
  agir(j, "C", { tipo: "ordenar", ordem: [1, 0, 2, 3, 4] });
  assert.equal(j.fase, "revelado");
  assert.deepEqual(j.pontos, { A: 6, B: 8, C: 3 }); // A: (8+3)/2 = 5.5 → 6
  assert.equal(j.subiu.A, 1);
});

test("ninguém vê a ordem dos outros antes de revelar", () => {
  const j = novo();
  agir(j, "A", { tipo: "ordenar", ordem: [4, 3, 2, 1, 0] });
  const v = visaoDe(j, "B");
  assert.equal(v.minhaOrdem, null);
  assert.equal(v.resultado, null);
  assert.deepEqual(v.jaOrdenaram, ["A"]);
  assert.ok(!JSON.stringify(v).includes("[4,3,2,1,0]"));
  assert.deepEqual(visaoDe(j, "A").minhaOrdem, [4, 3, 2, 1, 0]);
});

test("revelar antes exige a ordem de quem sobe e um palpite", () => {
  const j = novo();
  agir(j, "B", { tipo: "ordenar", ordem: [0, 1, 2, 3, 4] });
  assert.throws(() => agir(j, "A", { tipo: "revelar" }), /Falta/);
  agir(j, "A", { tipo: "ordenar", ordem: [0, 1, 2, 3, 4] });
  assert.throws(() => agir(j, "C", { tipo: "revelar" }), /Só quem/);
  agir(j, "A", { tipo: "revelar" });
  assert.equal(j.fase, "revelado");
  assert.equal(j.pontos.C, 0);
  assert.equal(j.pontos.A, 8);
});

test("a vez roda e a partida acaba depois das voltas", () => {
  const j = novo(["A", "B"], { voltas: 1 });
  const rodada = () => {
    agir(j, "A", { tipo: "ordenar", ordem: [0, 1, 2, 3, 4] });
    agir(j, "B", { tipo: "ordenar", ordem: [0, 1, 2, 3, 4] });
  };
  rodada();
  assert.equal(vezesFaltando(j), 1);
  agir(j, "A", { tipo: "proxima", tema: tema(1) });
  assert.equal(j.leitor, "B");
  assert.equal(j.rodada, 2);
  assert.equal(j.tema.texto, "Tema 1");
  rodada();
  agir(j, "B", { tipo: "proxima", tema: tema(2) });
  assert.ok(j.fim);
  assert.deepEqual(j.fim.vencedores.sort(), ["A", "B"]);
});

test("passo evita avançar duas vezes", () => {
  const j = novo(["A", "B"]);
  agir(j, "A", { tipo: "ordenar", ordem: [0, 1, 2, 3, 4] });
  agir(j, "B", { tipo: "ordenar", ordem: [0, 1, 2, 3, 4] });
  const p = j.passo;
  agir(j, "A", { tipo: "proxima", tema: tema(1), passo: p });
  assert.throws(() => agir(j, "A", { tipo: "proxima", tema: tema(2), passo: p }), /já foi feito/);
});

test("trocar o tema apaga as ordens", () => {
  const j = novo();
  agir(j, "B", { tipo: "ordenar", ordem: [0, 1, 2, 3, 4] });
  agir(j, "A", { tipo: "tema", tema: tema(5) });
  assert.deepEqual(j.ordens, {});
  assert.equal(j.rodada, 1);
  assert.deepEqual(j.usados, [0, 5]);
});

test("quem chega entra no fim da volta e quem sai passa a vez", () => {
  const j = novo(["A", "B", "C"], { voltas: 1 });
  entrarNaPartida(j, "D");
  assert.deepEqual(j.roda, ["D", "A", "B", "C"]);
  assert.equal(j.leitor, "A");
  sairDaPartida(j, "A");
  assert.equal(j.leitor, "B");
  assert.equal(j.rodada, 1);
  assert.ok(!("A" in j.pontos));
});

test("quem sai por último destrava a revelação", () => {
  const j = novo();
  agir(j, "A", { tipo: "ordenar", ordem: [0, 1, 2, 3, 4] });
  agir(j, "B", { tipo: "ordenar", ordem: [0, 1, 2, 3, 4] });
  sairDaPartida(j, "C");
  assert.equal(j.fase, "revelado");
});

test("pular a vez e desfazer a revelação", () => {
  const j = novo();
  assert.throws(() => agir(j, "B", { tipo: "pular", tema: tema(1) }), /Só quem criou/);
  agir(j, "B", { tipo: "pular", tema: tema(1) }, true);
  assert.equal(j.leitor, "B");
  assert.equal(j.subiu.A, 1);
  agir(j, "B", { tipo: "ordenar", ordem: [0, 1, 2, 3, 4] });
  agir(j, "A", { tipo: "ordenar", ordem: [0, 1, 2, 3, 4] });
  agir(j, "C", { tipo: "ordenar", ordem: [0, 1, 2, 3, 4] });
  assert.equal(j.pontos.A, 8);
  agir(j, "A", { tipo: "desfazer" }, true);
  assert.equal(j.fase, "ordenar");
  assert.equal(j.pontos.A, 0);
  assert.equal(j.subiu.B, 0);
  assert.deepEqual(Object.keys(j.ordens).sort(), ["A", "B", "C"]);
});

test("encerrar sem pontos: ninguém vence", () => {
  const j = novo(["A", "B"]);
  agir(j, "A", { tipo: "encerrar" }, true);
  assert.deepEqual(j.fim.vencedores, []);
});
