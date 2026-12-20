import { test } from "node:test";
import assert from "node:assert/strict";
import {
  novoJogo, agir, visaoDe, entrarNaPartida, sairDaPartida, limparCarta, pontosPara, cartasFaltando, ErroJogo, N_DICAS
} from "../src/regras.js";

const NIVEIS = [...Array(8).fill("D"), ...Array(9).fill("M"), ...Array(3).fill("F")];
const carta = (n = 0) => ({ id: n, cat: "P", resposta: "Resposta " + n, dicas: [...Array(20)].map((_, i) => "dica " + n + "-" + i), niveis: NIVEIS });
const semSorte = () => 0.5;
const novo = (pids = ["A", "B", "C"], op = {}) => novoJogo(pids, { carta: carta(), primeiro: pids[0], ...op }, semSorte);

test("pontos: 20 com uma dica, 1 com todas", () => {
  assert.equal(pontosPara(1), 20);
  assert.equal(pontosPara(5), 16);
  assert.equal(pontosPara(20), 1);
});

test("limparCarta exige 20 dicas", () => {
  assert.throws(() => limparCarta({ resposta: "x", dicas: ["a"] }), ErroJogo);
  assert.throws(() => limparCarta({ resposta: "", dicas: Array(20).fill("a") }), ErroJogo);
  const c = limparCarta({ resposta: " Pelé ", cat: "Z", dicas: Array(20).fill(" a  b ") });
  assert.equal(c.resposta, "Pelé");
  assert.equal(c.cat, "C");
  assert.equal(c.dicas[0], "a b");
  assert.equal(c.niveis.length, 20);
});

test("limparCarta aceita as categorias do baralho Musical e id a partir de 10000", () => {
  const m = limparCarta({ id: 10003, resposta: "Bete Balanço · Barão Vermelho", cat: "M", dicas: Array(20).fill("a") });
  assert.equal(m.cat, "M");
  assert.equal(m.id, 10003);
  assert.equal(m.resposta, "Bete Balanço · Barão Vermelho");
  assert.equal(limparCarta({ resposta: "Titãs", cat: "A", dicas: Array(20).fill("a") }).cat, "A");
});

test("a vez começa depois do narrador e pula o narrador", () => {
  const j = novo();
  assert.equal(j.narrador, "A");
  assert.equal(j.vez, "B");
  agir(j, "B", { tipo: "abrir", numero: 7 });
  assert.equal(j.fase, "chutar");
  agir(j, "A", { tipo: "julgar", ok: false });
  assert.equal(j.vez, "C");
  assert.equal(j.fase, "escolher");
  agir(j, "C", { tipo: "abrir", numero: 3 });
  agir(j, "C", { tipo: "passar" });
  assert.equal(j.vez, "B"); // pulou o narrador A
});

test("só quem está na vez (ou o narrador) abre, e cada número abre uma vez só", () => {
  const j = novo();
  assert.throws(() => agir(j, "C", { tipo: "abrir", numero: 1 }), ErroJogo);
  assert.throws(() => agir(j, "B", { tipo: "abrir", numero: 21 }), ErroJogo);
  agir(j, "B", { tipo: "abrir", numero: 1 });
  agir(j, "A", { tipo: "julgar", ok: false });
  assert.throws(() => agir(j, "C", { tipo: "abrir", numero: 1 }), ErroJogo);
  agir(j, "A", { tipo: "abrir", numero: 2 }); // narrador escolhe por C
  assert.equal(j.abertas.length, 2);
});

test("só o narrador julga, e acerto dá 21 menos as dicas abertas", () => {
  const j = novo();
  agir(j, "B", { tipo: "abrir", numero: 4 });
  assert.throws(() => agir(j, "B", { tipo: "julgar", ok: true }), ErroJogo);
  agir(j, "A", { tipo: "julgar", ok: false });
  agir(j, "C", { tipo: "abrir", numero: 9 });
  agir(j, "A", { tipo: "julgar", ok: true });
  assert.equal(j.fase, "revelado");
  assert.deepEqual(j.pontos, { A: 0, B: 0, C: 19 });
  assert.equal(j.narrou.A, 1);
  assert.equal(j.hist[0].acertou, "C");
});

test("com as 20 abertas e ninguém acertando, ninguém pontua", () => {
  const j = novo(["A", "B"]);
  for (let n = 1; n <= N_DICAS; n++) {
    agir(j, "B", { tipo: "abrir", numero: n });
    agir(j, "A", { tipo: "julgar", ok: false });
  }
  assert.equal(j.fase, "revelado");
  assert.equal(j.hist[0].acertou, null);
  assert.deepEqual(j.pontos, { A: 0, B: 0 });
});

test("ninguém além do narrador vê a resposta e as dicas fechadas", () => {
  const j = novo();
  agir(j, "B", { tipo: "abrir", numero: 5 });
  const vb = visaoDe(j, "B");
  assert.equal(vb.carta, null);
  assert.equal(vb.abertas.length, 1);
  assert.equal(vb.abertas[0].nivel, undefined);
  const txt = JSON.stringify(vb);
  assert.ok(!txt.includes("Resposta 0"));
  assert.equal(txt.match(/dica 0-/g).length, 1);
  assert.ok(!vb.usados.includes(0));
  const va = visaoDe(j, "A");
  assert.equal(va.carta.resposta, "Resposta 0");
  assert.equal(va.carta.dicas.length, 20);
  // Os números escondem dicas embaralhadas, mas a dica aberta é a mesma para todos.
  assert.equal(va.carta.dicas[4].texto, vb.abertas[0].texto);
  agir(j, "A", { tipo: "desistir" });
  assert.equal(visaoDe(j, "B").carta.resposta, "Resposta 0");
});

test("a narração roda até todos narrarem as voltas", () => {
  const j = novo(["A", "B"], { voltas: 1 });
  agir(j, "A", { tipo: "desistir" });
  assert.equal(cartasFaltando(j), 1);
  agir(j, "A", { tipo: "proxima", carta: carta(1) });
  assert.equal(j.narrador, "B");
  assert.equal(j.vez, "A");
  assert.equal(j.rodada, 2);
  agir(j, "A", { tipo: "abrir", numero: 1 });
  agir(j, "B", { tipo: "julgar", ok: true });
  agir(j, "B", { tipo: "proxima", carta: carta(2) });
  assert.ok(j.fim);
  assert.deepEqual(j.fim.vencedores, ["A"]);
});

test("desfazer volta o último julgamento", () => {
  const j = novo();
  agir(j, "B", { tipo: "abrir", numero: 2 });
  agir(j, "A", { tipo: "julgar", ok: true });
  assert.equal(j.pontos.B, 20);
  agir(j, "A", { tipo: "desfazer" });
  assert.equal(j.pontos.B, 0);
  assert.equal(j.fase, "chutar");
  assert.equal(j.narrou.A, 0);
  assert.equal(j.hist.length, 0);
  agir(j, "A", { tipo: "julgar", ok: false });
  assert.equal(j.vez, "C");
});

test("trocar a carta só antes de abrir dica", () => {
  const j = novo();
  agir(j, "A", { tipo: "trocar", carta: carta(5) });
  assert.equal(j.carta.id, 5);
  assert.deepEqual(j.usados, [5]);
  agir(j, "B", { tipo: "abrir", numero: 1 });
  assert.throws(() => agir(j, "A", { tipo: "trocar", carta: carta(6) }), ErroJogo);
});

test("quem sai na vez passa a vez; narrador que sai passa a narração", () => {
  const j = novo(["A", "B", "C", "D"]);
  agir(j, "B", { tipo: "abrir", numero: 1 });
  sairDaPartida(j, "B");
  assert.equal(j.vez, "C");
  assert.equal(j.fase, "escolher");
  sairDaPartida(j, "A");
  assert.equal(j.narrador, "C");
  assert.equal(j.vez, "D");
  assert.equal(j.rodada, 1);
});

test("quem chega no meio entra com 0 pontos", () => {
  const j = novo(["A", "B"]);
  entrarNaPartida(j, "Z");
  assert.equal(j.pontos.Z, 0);
  assert.ok(j.roda.includes("Z"));
  agir(j, "B", { tipo: "abrir", numero: 1 });
  agir(j, "A", { tipo: "julgar", ok: false });
  assert.notEqual(j.vez, "A");
});

test("passo repetido é ignorado com erro", () => {
  const j = novo();
  const p = j.passo;
  agir(j, "B", { tipo: "abrir", numero: 1, passo: p });
  assert.throws(() => agir(j, "B", { tipo: "abrir", numero: 2, passo: p }), ErroJogo);
});

test("pular a vez de quem sumiu", () => {
  const j = novo();
  agir(j, "A", { tipo: "pularVez" });
  assert.equal(j.vez, "C");
  agir(j, "C", { tipo: "abrir", numero: 3 });
  agir(j, "A", { tipo: "pularVez" });
  assert.equal(j.vez, "B");
  assert.equal(j.chutes.length, 1);
});
