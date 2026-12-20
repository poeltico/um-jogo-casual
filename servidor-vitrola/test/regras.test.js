import { test } from "node:test";
import assert from "node:assert/strict";
import {
  novoJogo, agir, visaoDe, entrarNaPartida, sairDaPartida, lugarCerto, lugaresCertos, inserir, limparBaralho, ErroJogo,
  DISCOS_INICIO, DISCOS_MAX
} from "../src/regras.js";

// Baralho de teste: a ordem dos anos é a ordem em que as cartas saem.
const carta = (i, y) => ({ i, a: "Artista " + i, t: "Música " + i, y, p: "https://exemplo.com/" + i + ".m4a", it: 1000 + i });
const baralho = anos => anos.map((y, i) => carta(i, y));
// A ganha 1990, B ganha 2000, C ganha 1980; a 1ª música da vez é a do 4º ano.
const novo = (anos = [1990, 2000, 1980, 1995, 1970, 2010, 1985, 2005, 1999, 1960, 2020, 1975], pids = ["A", "B", "C"], op = {}) =>
  novoJogo(pids, { baralho: baralho(anos), primeiro: pids[0], ...op });

test("lugar certo na linha, com ano repetido valendo dos dois lados", () => {
  const l = [carta(1, 1980), carta(2, 1990), carta(3, 1990), carta(4, 2000)];
  assert.ok(lugarCerto(l, 1970, 0));
  assert.ok(!lugarCerto(l, 1970, 1));
  assert.ok(lugarCerto(l, 1985, 1));
  assert.deepEqual(lugaresCertos(l, 1990), [1, 2, 3]);
  assert.deepEqual(lugaresCertos(l, 2010), [4]);
  assert.ok(!lugarCerto(l, 2010, 5));
});

test("inserir mantém a ordem dos anos", () => {
  const l = [carta(1, 1980), carta(2, 2000)];
  assert.equal(inserir(l, carta(3, 1990)), 1);
  assert.equal(inserir(l, carta(4, 2000)), 3);
  assert.deepEqual(l.map(c => c.y), [1980, 1990, 2000, 2000]);
});

test("limparBaralho descarta carta ruim e repetida", () => {
  const b = limparBaralho([carta(1, 1990), carta(1, 1990), { a: "x", t: "y", y: 1800 }, { a: "", t: "y", y: 1990 }, { ...carta(2, 2001), p: "javascript:alert(1)" }]);
  assert.equal(b.length, 2);
  assert.equal(b[1].p, "");
});

test("começo: cada um com uma música e 2 discos", () => {
  const j = novo();
  assert.deepEqual(j.linhas.A.map(c => c.y), [1990]);
  assert.deepEqual(j.linhas.B.map(c => c.y), [2000]);
  assert.deepEqual(j.linhas.C.map(c => c.y), [1980]);
  assert.equal(j.discos.A, DISCOS_INICIO);
  assert.equal(j.atual.y, 1995);
  assert.equal(j.vez, "A");
});

test("ninguém vê nome, artista nem ano da música antes de revelar", () => {
  const j = novo();
  const v = visaoDe(j, "B");
  assert.equal(v.musica.p, "https://exemplo.com/3.m4a");
  assert.ok(!("y" in v.musica) && !("t" in v.musica) && !("a" in v.musica));
  assert.ok(!JSON.stringify(v).includes("Música 3"));
  assert.equal(v.resultado, null);
});

test("acertou o lugar: a música fica na linha de quem estava na vez", () => {
  const j = novo();
  agir(j, "A", { tipo: "posicionar", lugar: 1 }); // 1995 depois de 1990
  assert.equal(j.fase, "contestar");
  agir(j, "B", { tipo: "passar" });
  agir(j, "C", { tipo: "passar" });
  assert.equal(j.fase, "revelado");
  assert.equal(j.resultado.ganhador, "A");
  assert.deepEqual(j.linhas.A.map(c => c.y), [1990, 1995]);
});

test("errou: quem contestou no lugar certo rouba a música e paga 1 disco", () => {
  const j = novo();
  agir(j, "A", { tipo: "posicionar", lugar: 0 }); // 1995 antes de 1990: errado
  assert.throws(() => agir(j, "B", { tipo: "contestar", lugar: 0 }), ErroJogo); // mesmo lugar de A
  agir(j, "C", { tipo: "contestar", lugar: 1 });
  assert.equal(j.discos.C, DISCOS_INICIO - 1);
  assert.throws(() => agir(j, "B", { tipo: "contestar", lugar: 1 }), ErroJogo); // C já está lá
  agir(j, "B", { tipo: "passar" });
  assert.equal(j.resultado.ganhador, "C");
  assert.equal(j.resultado.como, "contesta");
  assert.deepEqual(j.linhas.C.map(c => c.y), [1980, 1995]); // entra na linha de C no lugar certo dela
  assert.deepEqual(j.linhas.A.map(c => c.y), [1990]);
});

test("errou e ninguém acertou: a música sai do jogo", () => {
  const j = novo();
  agir(j, "A", { tipo: "posicionar", lugar: 0 });
  agir(j, "A", { tipo: "revelar" });
  assert.equal(j.resultado.ganhador, null);
  assert.deepEqual(j.resultado.certos, [1]);
});

test("sem disco ninguém contesta e revela direto", () => {
  const j = novo();
  j.discos.B = 0; j.discos.C = 0;
  agir(j, "A", { tipo: "posicionar", lugar: 1 });
  assert.equal(j.fase, "revelado");
});

test("nome e artista certos dão 1 disco, até 5, e o toque de novo desfaz", () => {
  const j = novo();
  agir(j, "A", { tipo: "posicionar", lugar: 1 });
  agir(j, "A", { tipo: "revelar" });
  agir(j, "A", { tipo: "nome" });
  assert.equal(j.discos.A, DISCOS_INICIO + 1);
  agir(j, "A", { tipo: "nome" });
  assert.equal(j.discos.A, DISCOS_INICIO);
  j.discos.A = DISCOS_MAX;
  assert.throws(() => agir(j, "A", { tipo: "nome" }), ErroJogo);
  assert.throws(() => agir(j, "B", { tipo: "nome" }), ErroJogo); // só quem está na vez ou quem manda
});

test("trocar a música custa 1 disco; levar a música custa 3", () => {
  const j = novo();
  agir(j, "A", { tipo: "trocar" });
  assert.equal(j.discos.A, DISCOS_INICIO - 1);
  assert.equal(j.atual.y, 1970);
  assert.throws(() => agir(j, "A", { tipo: "comprar" }), ErroJogo);
  j.discos.A = 3;
  agir(j, "A", { tipo: "comprar" });
  assert.equal(j.discos.A, 0);
  assert.deepEqual(j.linhas.A.map(c => c.y), [1970, 1990]);
  assert.equal(j.resultado.como, "compra");
});

test("a vez roda e a partida acaba quando alguém chega na meta", () => {
  const j = novo(undefined, ["A", "B", "C"], { meta: 8 });
  j.meta = 2; // atalho para o teste
  agir(j, "A", { tipo: "posicionar", lugar: 1 });
  agir(j, "A", { tipo: "revelar" });
  assert.deepEqual(j.fim.vencedores, ["A"]);
  assert.throws(() => agir(j, "A", { tipo: "proxima" }), ErroJogo);
});

test("próxima passa a vez na ordem da roda", () => {
  const j = novo();
  agir(j, "A", { tipo: "posicionar", lugar: 1 });
  agir(j, "A", { tipo: "revelar" });
  agir(j, "A", { tipo: "proxima" });
  assert.equal(j.vez, "B");
  assert.equal(j.fase, "ouvir");
  assert.equal(j.atual.y, 1970);
  assert.throws(() => agir(j, "A", { tipo: "posicionar", lugar: 0 }), ErroJogo);
});

test("passo repetido não avança duas vezes", () => {
  const j = novo();
  agir(j, "A", { tipo: "posicionar", lugar: 1 });
  agir(j, "A", { tipo: "revelar" });
  const p = j.passo;
  agir(j, "A", { tipo: "proxima", passo: p });
  assert.throws(() => agir(j, "B", { tipo: "proxima", passo: p }, true), ErroJogo);
});

test("quem chega no meio ganha uma música e entra antes de quem está na vez", () => {
  const j = novo();
  entrarNaPartida(j, "D");
  assert.equal(j.linhas.D.length, 1);
  assert.deepEqual(j.roda, ["D", "A", "B", "C"]);
  assert.equal(j.vez, "A");
});

test("quem está na vez sai: a vez passa e a música volta para o baralho", () => {
  const j = novo();
  const antes = j.baralho.length;
  sairDaPartida(j, "A");
  assert.equal(j.vez, "B");
  assert.equal(j.fase, "ouvir");
  assert.equal(j.baralho.length, antes); // devolveu uma e tirou outra
});

test("quem faltava decidir sai: revela", () => {
  const j = novo();
  agir(j, "A", { tipo: "posicionar", lugar: 1 });
  agir(j, "B", { tipo: "passar" });
  sairDaPartida(j, "C");
  assert.equal(j.fase, "revelado");
});

test("pular a vez é só para quem manda", () => {
  const j = novo();
  assert.throws(() => agir(j, "B", { tipo: "pular" }), ErroJogo);
  agir(j, "B", { tipo: "pular" }, true);
  assert.equal(j.vez, "B");
});

test("baralho acabou: vence quem tem mais músicas", () => {
  const j = novo([1990, 2000, 1980, 1995, 1970, 2010, 1985, 2005, 1999, 1960]);
  for (let k = 0; k < 10 && !j.fim; k++) {
    agir(j, j.vez, { tipo: "posicionar", lugar: lugaresCertos(j.linhas[j.vez], j.atual.y)[0] });
    if (j.fase === "contestar") agir(j, j.vez, { tipo: "revelar" });
    if (!j.fim) agir(j, j.vez, { tipo: "proxima" });
  }
  assert.equal(j.fim.motivo, "baralho");
  assert.ok(j.fim.vencedores.length >= 1);
});
