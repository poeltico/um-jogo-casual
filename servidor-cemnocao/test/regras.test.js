import { test } from "node:test";
import assert from "node:assert/strict";
import {
  novoJogo, agir, visaoDe, entrarNaPartida, sairDaPartida, sortearNumeros, foraDoLugar, limparTema, cartasPorPessoa, vidasPara,
  ErroJogo, RODADAS
} from "../src/regras.js";

const tema = (n = 0) => ({ id: n, cat: "perrengue", texto: "Tema " + n, pontas: ["pouco", "muito"] });
const CINCO = ["A", "B", "C", "D", "E"];
const novo = (pids = CINCO, op = {}) => novoJogo(pids, { tema: tema(), ...op });
const num = (j, id) => j.cartas.find(c => c.id === id).num;
const certa = j => j.cartas.slice().sort((a, b) => a.num - b.num);
// Coloca as cartas na fila na ordem dada e fecha todo mundo.
function montar(j, cartas) {
  for (const c of cartas) agir(j, c.dono, { tipo: "mover", carta: c.id, depoisDe: "fim" });
  for (const p of new Set(cartas.map(c => c.dono))) agir(j, p, { tipo: "fechar" });
}

test("números: diferentes, de 1 a 100 e com a distância mínima", () => {
  for (let k = 0; k < 500; k++) {
    for (const [n, d] of [[10, 5], [6, 5], [10, 1]]) {
      const s = sortearNumeros(n, d).sort((a, b) => a - b);
      assert.equal(s.length, n);
      assert.ok(s[0] >= 1 && s[n - 1] <= 100);
      for (let i = 1; i < n; i++) assert.ok(s[i] - s[i - 1] >= d);
    }
  }
});

test("fora do lugar conta o mínimo de cartas", () => {
  assert.deepEqual(foraDoLugar([6, 19, 58, 71]), []);
  assert.equal(foraDoLugar([6, 19, 14, 58, 71, 94]).length, 1);
  assert.deepEqual(foraDoLugar([95, 12, 30, 41, 60]), [0]); // uma carta errada não derruba as outras
  assert.equal(foraDoLugar([5, 4, 3, 2, 1]).length, 4);
});

test("cartas por pessoa e vidas acompanham o tamanho da mesa", () => {
  assert.deepEqual([2, 3, 4, 5, 10].map(cartasPorPessoa), [3, 2, 2, 1, 1]);
  assert.equal(novo(["A", "B"]).cartas.length, 6);
  assert.equal(novo(["A", "B", "C", "D"]).cartas.length, 8);
  assert.equal(novo().vidas, 3);
  assert.ok(vidasPara(10) > vidasPara(8));
});

test("tema precisa de texto e das duas pontas", () => {
  assert.throws(() => limparTema({ texto: "x", pontas: ["a"] }), ErroJogo);
  assert.throws(() => limparTema({ texto: " ", pontas: ["a", "b"] }), ErroJogo);
  assert.deepEqual(limparTema({ texto: " x ", pontas: [" a", "b "] }), { texto: "x", pontas: ["a", "b"], id: null, cat: null });
});

test("o número dos outros não aparece antes de revelar", () => {
  const j = novo();
  const v = visaoDe(j, "A");
  for (const c of v.cartas) assert.equal(c.num, c.dono === "A" ? num(j, c.id) : null);
  assert.ok(!JSON.stringify({ ...v, cartas: [] }).includes('"num"'));
  montar(j, certa(j));
  assert.ok(visaoDe(j, "A").cartas.every(c => c.num));
});

test("cada um só move a própria carta", () => {
  const j = novo();
  const daB = j.cartas.find(c => c.dono === "B").id;
  assert.throws(() => agir(j, "A", { tipo: "mover", carta: daB, depoisDe: "fim" }), ErroJogo);
  assert.throws(() => agir(j, "A", { tipo: "mover", carta: daB, depoisDe: "fim" }, { anfitriao: true, conectados: new Set(CINCO) }), ErroJogo);
  agir(j, "A", { tipo: "mover", carta: daB, depoisDe: "fim" }, { anfitriao: true, conectados: new Set(["A"]) });
  assert.deepEqual(j.fila, [daB]);
});

test("mover usa a carta vizinha, não a posição", () => {
  const j = novo();
  const [a, b, c] = j.cartas;
  for (const x of [a, b, c]) agir(j, x.dono, { tipo: "mover", carta: x.id, depoisDe: "fim" });
  agir(j, c.dono, { tipo: "mover", carta: c.id, depoisDe: null });
  assert.deepEqual(j.fila, [c.id, a.id, b.id]);
  agir(j, c.dono, { tipo: "mover", carta: c.id, depoisDe: a.id });
  assert.deepEqual(j.fila, [a.id, c.id, b.id]);
  assert.throws(() => agir(j, c.dono, { tipo: "mover", carta: c.id, depoisDe: "c999" }), ErroJogo);
});

test("mexer na fila reabre todo mundo; largar no mesmo lugar não", () => {
  const j = novo();
  const o = certa(j);
  for (const c of o) agir(j, c.dono, { tipo: "mover", carta: c.id, depoisDe: "fim" });
  agir(j, "A", { tipo: "fechar" });
  agir(j, o[1].dono, { tipo: "mover", carta: o[1].id, depoisDe: o[0].id });
  assert.deepEqual(j.fechados, ["A"]);
  agir(j, o[1].dono, { tipo: "mover", carta: o[1].id, depoisDe: null });
  assert.deepEqual(j.fechados, []);
});

test("só fecha com todas as cartas na fila, e revela quando todos fecham", () => {
  const j = novo(["A", "B"]);
  assert.throws(() => agir(j, "A", { tipo: "fechar" }), ErroJogo);
  montar(j, certa(j));
  assert.equal(j.fase, "revelado");
  assert.deepEqual(j.hist[0].fora, []);
});

test("sugestões: alternam, contam por pessoa e somem quando a carta anda", () => {
  const j = novo();
  const [a, b] = j.cartas;
  assert.throws(() => agir(j, b.dono, { tipo: "sugerir", carta: a.id, dir: 1 }), ErroJogo);
  agir(j, a.dono, { tipo: "mover", carta: a.id, depoisDe: "fim" });
  agir(j, b.dono, { tipo: "mover", carta: b.id, depoisDe: "fim" });
  assert.throws(() => agir(j, a.dono, { tipo: "sugerir", carta: a.id, dir: 1 }), ErroJogo);
  agir(j, b.dono, { tipo: "sugerir", carta: a.id, dir: 1 });
  assert.deepEqual(j.sugestoes[a.id], { [b.dono]: 1 });
  agir(j, b.dono, { tipo: "sugerir", carta: a.id, dir: 1 });
  assert.equal(j.sugestoes[a.id], undefined);
  agir(j, b.dono, { tipo: "sugerir", carta: a.id, dir: 1 });
  agir(j, a.dono, { tipo: "mover", carta: a.id, depoisDe: b.id });
  assert.equal(j.sugestoes[a.id], undefined);
});

test("vidas: perde uma por carta fora, fila perfeita devolve uma até o máximo", () => {
  const j = novo();
  let o = certa(j);
  montar(j, [o[1], o[0], o[2], o[3], o[4]]);
  assert.equal(j.vidas, 2);
  assert.equal(j.hist[0].fora.length, 1);
  agir(j, "A", { tipo: "proxima", tema: tema(1) });
  montar(j, certa(j));
  assert.equal(j.vidas, 3);
  agir(j, "A", { tipo: "proxima", tema: tema(2) });
  montar(j, certa(j));
  assert.equal(j.vidas, 3);
});

test("derrota sem vidas e vitória na última rodada", () => {
  const p = novo();
  montar(p, certa(p).reverse());
  assert.equal(p.vidas, 0);
  agir(p, "A", { tipo: "proxima", tema: tema(1) });
  assert.deepEqual(p.fim, { venceu: false, motivo: "vidas" });

  const v = novo();
  for (let r = 1; r <= RODADAS; r++) {
    assert.equal(v.rodada, r);
    montar(v, certa(v));
    agir(v, "B", { tipo: "proxima", tema: tema(r) });
  }
  assert.deepEqual(v.fim, { venceu: true, motivo: "rodadas" });
});

test("dois toques em Próxima avançam uma rodada só", () => {
  const j = novo();
  montar(j, certa(j));
  const passo = j.passo;
  agir(j, "A", { tipo: "proxima", tema: tema(1), passo });
  assert.throws(() => agir(j, "B", { tipo: "proxima", tema: tema(2), passo }), ErroJogo);
  assert.equal(j.rodada, 2);
});

test("trocar tema: livre antes da fila, depois só quem criou a sala", () => {
  const j = novo();
  agir(j, "C", { tipo: "tema", tema: tema(7) });
  assert.equal(j.tema.id, 7);
  agir(j, "A", { tipo: "mover", carta: j.cartas.find(c => c.dono === "A").id, depoisDe: "fim" });
  assert.throws(() => agir(j, "C", { tipo: "tema", tema: tema(8) }), ErroJogo);
  agir(j, "A", { tipo: "tema", tema: tema(8) }, { anfitriao: true });
  assert.deepEqual([j.tema.id, j.fila.length, j.rodada], [8, 0, 1]);
});

test("quem caiu: fechar por ele, jogar sem ele", () => {
  const j = novo();
  const o = certa(j);
  const ctx = { anfitriao: true, conectados: new Set(["A", "B", "C", "D"]) };
  assert.throws(() => agir(j, "B", { tipo: "dispensar", alvo: "E" }, { conectados: ctx.conectados }), ErroJogo);
  assert.throws(() => agir(j, "A", { tipo: "dispensar", alvo: "B" }, ctx), ErroJogo);
  for (const c of o.filter(c => c.dono !== "E")) agir(j, c.dono, { tipo: "mover", carta: c.id, depoisDe: "fim" });
  for (const p of ["A", "B", "C", "D"]) agir(j, p, { tipo: "fechar" });
  assert.equal(j.fase, "fila"); // falta a E
  agir(j, "A", { tipo: "dispensar", alvo: "E" }, ctx);
  assert.equal(j.fase, "revelado");
  assert.ok(j.pids.includes("E")); // volta a receber carta na próxima
});

test("sair no meio e chegar no meio", () => {
  const j = novo(["A", "B", "C"]);
  entrarNaPartida(j, "D");
  assert.ok(!j.cartas.some(c => c.dono === "D"));
  assert.throws(() => agir(j, "D", { tipo: "fechar" }), ErroJogo);
  montar(j, certa(j));
  agir(j, "D", { tipo: "proxima", tema: tema(1) });
  assert.equal(j.cartas.length, 8);
  assert.equal(j.vidas, vidasPara(8));
  sairDaPartida(j, "A");
  assert.equal(j.cartas.length, 6);
  sairDaPartida(j, "B");
  sairDaPartida(j, "C");
  assert.equal(j.fim.motivo, "encerrada");
});

test("se sobra carta de uma pessoa só, dá as cartas de novo", () => {
  const j = novo(["A", "B"]);
  entrarNaPartida(j, "C");
  sairDaPartida(j, "B");
  assert.deepEqual([...new Set(j.cartas.map(c => c.dono))].sort(), ["A", "C"]);
});

test("extremo não aceita exemplo escrito", () => {
  const j = novo(CINCO, { modo: "extremo" });
  const c = j.cartas[0];
  assert.throws(() => agir(j, c.dono, { tipo: "texto", carta: c.id, texto: "oi" }), ErroJogo);
  agir(j, c.dono, { tipo: "mover", carta: c.id, depoisDe: "fim", texto: "oi" });
  assert.equal(c.texto, "");
});

test("um celular só: a turma mexe em tudo e revela", () => {
  const j = novo();
  const ctx = { local: true };
  for (const c of certa(j)) agir(j, null, { tipo: "mover", carta: c.id, depoisDe: "fim", texto: "x" }, ctx);
  assert.throws(() => agir(j, "A", { tipo: "revelar" }), ErroJogo);
  agir(j, null, { tipo: "revelar" }, ctx);
  assert.equal(j.fase, "revelado");
});
