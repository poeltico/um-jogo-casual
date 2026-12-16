import { test } from "node:test";
import assert from "node:assert/strict";
import { novoJogo, agir, visaoDe, vivas, daVez, copias, ErroJogo, PERSONAGENS } from "../src/regras.js";

const ids = n => Array.from({ length: n }, (_, i) => "p" + i);
// Dá cartas escolhidas a cada pessoa (o resto do baralho continua igual).
function mao(j, pid, a, b) {
  j.mao[pid] = [{ p: a, viva: true }, { p: b, viva: true }];
}
const passarTodos = j => { for (const p of [...j.janela.podem]) if (!j.janela.passaram.includes(p)) agir(j, p, { tipo: "passar" }); };

test("começo: 2 aliados e 2 moedas cada; baralho certo", () => {
  for (let n = 2; n <= 8; n++) {
    const j = novoJogo(ids(n));
    const total = PERSONAGENS.length * copias(n);
    assert.equal(j.baralho.length, total - 2 * n);
    for (const p of j.ordem) assert.equal(vivas(j, p), 2);
    assert.equal(j.moedas.p1, 2);
    assert.equal(j.moedas.p0, n === 2 ? 1 : 2);
  }
  assert.throws(() => novoJogo(ids(1)), ErroJogo);
  assert.throws(() => novoJogo(ids(9)), ErroJogo);
});

test("cada um só vê os próprios aliados", () => {
  const j = novoJogo(ids(3));
  const v = visaoDe(j, "p1");
  assert.ok(v.jogadores[1].cartas[0].p);
  assert.equal(v.jogadores[0].cartas[0].p, undefined);
  assert.equal(v.jogadores[2].cartas[1].p, undefined);
});

test("trabalhar é na hora e passa a vez", () => {
  const j = novoJogo(ids(3));
  agir(j, "p0", { tipo: "acao", acao: "trabalhar" });
  assert.equal(j.moedas.p0, 3);
  assert.equal(daVez(j), "p1");
  assert.throws(() => agir(j, "p0", { tipo: "acao", acao: "trabalhar" }), /sua vez/);
});

test("imposto sem ninguém duvidar dá 3 moedas", () => {
  const j = novoJogo(ids(3));
  agir(j, "p0", { tipo: "acao", acao: "imposto" });
  assert.equal(j.fase, "janela");
  agir(j, "p1", { tipo: "passar" });
  assert.equal(j.fase, "janela");
  agir(j, "p2", { tipo: "passar" });
  assert.equal(j.moedas.p0, 5);
  assert.equal(daVez(j), "p1");
});

test("duvidar de um blefe: o blefador perde um aliado e a ação não acontece", () => {
  const j = novoJogo(ids(3));
  mao(j, "p0", "agiota", "advogada");
  agir(j, "p0", { tipo: "acao", acao: "imposto" });
  agir(j, "p2", { tipo: "duvidar" });
  assert.equal(j.fase, "provar");
  assert.throws(() => agir(j, "p0", { tipo: "provar", mostrar: true }), /não tem/);
  agir(j, "p0", { tipo: "provar", mostrar: false });
  assert.equal(j.fase, "perder");
  agir(j, "p0", { tipo: "perder", carta: 1 });
  assert.equal(vivas(j, "p0"), 1);
  assert.equal(j.moedas.p0, 2);
  assert.equal(daVez(j), "p1");
});

test("duvidar da verdade: quem duvidou perde; a carta mostrada é trocada", () => {
  const j = novoJogo(ids(3));
  mao(j, "p0", "prefeito", "advogada");
  mao(j, "p1", "agiota", "agiota");
  agir(j, "p0", { tipo: "acao", acao: "imposto" });
  agir(j, "p1", { tipo: "duvidar" });
  const antes = j.baralho.length;
  agir(j, "p0", { tipo: "provar", mostrar: true });
  assert.equal(j.baralho.length, antes);
  assert.equal(j.fase, "perder");
  assert.equal(j.perdas[0].quem, "p1");
  agir(j, "p1", { tipo: "perder", carta: 0 });
  assert.equal(j.moedas.p0, 5);
  assert.equal(vivas(j, "p1"), 1);
});

test("vaquinha: qualquer um bloqueia com o Prefeito; bloqueio aceito impede", () => {
  const j = novoJogo(ids(4));
  agir(j, "p0", { tipo: "acao", acao: "vaquinha" });
  assert.deepEqual(visaoDe(j, "p2").minhas, { passar: true, duvidar: false, bloquear: ["prefeito"] });
  agir(j, "p2", { tipo: "bloquear", personagem: "prefeito" });
  assert.equal(j.janela.tipo, "bloqueio");
  assert.deepEqual(j.janela.podem.sort(), ["p0", "p1", "p3"]);
  passarTodos(j);
  assert.equal(j.moedas.p0, 2);
  assert.equal(daVez(j), "p1");
});

test("bloqueio com blefe: quem bloqueou perde e a ação acontece", () => {
  const j = novoJogo(ids(3));
  mao(j, "p1", "fofoqueira", "cartomante");
  agir(j, "p0", { tipo: "acao", acao: "vaquinha" });
  agir(j, "p1", { tipo: "bloquear", personagem: "prefeito" });
  agir(j, "p0", { tipo: "duvidar" });
  agir(j, "p1", { tipo: "provar", mostrar: false });
  agir(j, "p1", { tipo: "perder", carta: 0 });
  assert.equal(j.moedas.p0, 4);
  assert.equal(vivas(j, "p1"), 1);
});

test("só o alvo bloqueia a cobrança, com Agiota ou Cartomante", () => {
  const j = novoJogo(ids(3));
  agir(j, "p0", { tipo: "acao", acao: "cobrar", alvo: "p1" });
  assert.deepEqual(visaoDe(j, "p2").minhas.bloquear, []);
  assert.deepEqual(visaoDe(j, "p1").minhas.bloquear, ["agiota", "cartomante"]);
  passarTodos(j);
  assert.equal(j.moedas.p0, 4);
  assert.equal(j.moedas.p1, 0);
});

test("boato verdadeiro duvidado pelo alvo: ele perde dois e sai", () => {
  const j = novoJogo(ids(3));
  j.moedas.p0 = 3;
  mao(j, "p0", "fofoqueira", "prefeito");
  agir(j, "p0", { tipo: "acao", acao: "boato", alvo: "p1" });
  assert.equal(j.moedas.p0, 0);
  agir(j, "p1", { tipo: "duvidar" });
  agir(j, "p0", { tipo: "provar", mostrar: true });
  agir(j, "p1", { tipo: "perder", carta: 0 });
  // Ainda pode bloquear com a Advogada; decide não bloquear.
  assert.equal(j.fase, "janela");
  assert.deepEqual(j.janela.podem, ["p1"]);
  assert.equal(visaoDe(j, "p1").minhas.duvidar, false);
  agir(j, "p1", { tipo: "passar" });
  assert.equal(vivas(j, "p1"), 0);
  assert.equal(daVez(j), "p2"); // p1 saiu e é pulado
});

test("boato com blefe pego: as 3 moedas voltam", () => {
  const j = novoJogo(ids(3));
  j.moedas.p0 = 4;
  mao(j, "p0", "prefeito", "prefeito");
  agir(j, "p0", { tipo: "acao", acao: "boato", alvo: "p2" });
  agir(j, "p1", { tipo: "duvidar" });
  agir(j, "p0", { tipo: "provar", mostrar: false });
  agir(j, "p0", { tipo: "perder", carta: 0 });
  assert.equal(j.moedas.p0, 4);
  assert.equal(vivas(j, "p2"), 2);
});

test("10 moedas obrigam o escândalo, que custa 7 e ninguém impede", () => {
  const j = novoJogo(ids(3));
  j.moedas.p0 = 10;
  assert.throws(() => agir(j, "p0", { tipo: "acao", acao: "trabalhar" }), /Escândalo/);
  agir(j, "p0", { tipo: "acao", acao: "escandalo", alvo: "p2" });
  assert.equal(j.moedas.p0, 3);
  assert.equal(j.fase, "perder");
  agir(j, "p2", { tipo: "perder", carta: 1 });
  assert.equal(vivas(j, "p2"), 1);
  assert.equal(daVez(j), "p1");
});

test("cartomante troca cartas e fica com a mesma quantidade", () => {
  const j = novoJogo(ids(3));
  mao(j, "p0", "cartomante", "agiota");
  agir(j, "p0", { tipo: "acao", acao: "cartas" });
  passarTodos(j);
  assert.equal(j.fase, "trocar");
  const t = visaoDe(j, "p0").troca;
  assert.equal(t.cartas.length, 4);
  assert.equal(visaoDe(j, "p1").troca, null);
  const total = j.baralho.length;
  assert.throws(() => agir(j, "p0", { tipo: "trocar", manter: [0] }), /2 cartas/);
  agir(j, "p0", { tipo: "trocar", manter: [2, 3] });
  assert.deepEqual(j.mao.p0.map(c => c.p), [t.cartas[2], t.cartas[3]]);
  assert.equal(j.baralho.length, total + 2);
  assert.equal(daVez(j), "p1");
});

test("o último com aliado vence", () => {
  const j = novoJogo(ids(2));
  j.mao.p1[0].viva = false;
  j.moedas.p0 = 7;
  agir(j, "p0", { tipo: "acao", acao: "escandalo", alvo: "p1" });
  assert.equal(j.fase, "fim");
  assert.equal(j.fim.vencedor, "p0");
  const v = visaoDe(j, "p0");
  assert.ok(v.jogadores[1].cartas.every(c => c.p));
});
