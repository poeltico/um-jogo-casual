import test from "node:test";
import assert from "node:assert/strict";
import { lerTexto } from "../public/texto.js";
import { EXEMPLO } from "../public/exemplo.js";
import { limparQuiz, novaPartida } from "../src/regras.js";

test("lê perguntas coladas, com numeração e letras", () => {
  const { perguntas, problemas } = lerTexto("1. Capital da Austrália?\r\n- Sydney\r\n* Canberra\r\n\r\n2) Cor do céu?\na) Azul (correta)\nb) Verde\n\n\nO Sol é uma estrela\n*Verdadeiro\nFalso");
  assert.deepEqual(problemas, []);
  assert.deepEqual(perguntas.map(p => p.texto), ["Capital da Austrália?", "Cor do céu?", "O Sol é uma estrela"]);
  assert.deepEqual(perguntas[0].opcoes, [{ texto: "Sydney", certa: false }, { texto: "Canberra", certa: true }]);
  assert.deepEqual(perguntas[1].opcoes[0], { texto: "Azul", certa: true });
  assert.equal(perguntas[2].tipo, "vf");
});
test("avisa o que falta", () => {
  assert.equal(lerTexto("Só a pergunta").problemas.length, 1);
  assert.equal(lerTexto("P\na\nb").problemas.length, 1);
  assert.equal(lerTexto("  ").perguntas.length, 0);
});
test("respostas que são números não perdem o começo", () => {
  assert.deepEqual(lerTexto("Quanto?\n* 1958\n- 3.5").perguntas[0].opcoes.map(o => o.texto), ["1958", "3.5"]);
});
test("o quiz de exemplo está pronto para jogar", () => {
  assert.equal(novaPartida(limparQuiz(EXEMPLO)).perguntas.length, 5);
});
