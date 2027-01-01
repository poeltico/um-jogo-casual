export const EXEMPLO = {
  titulo: "Aquecimento: um pouco de tudo",
  perguntas: [
    ["Qual é o maior planeta do Sistema Solar?", ["Saturno", "*Júpiter", "Netuno", "Terra"]],
    ["Qual é a capital da Austrália?", ["Sydney", "Melbourne", "*Canberra", "Perth"]],
    ["O coração do polvo é um só.", ["Verdadeiro", "*Falso"]],
    ["Em que ano o Brasil ganhou a primeira Copa do Mundo?", ["1950", "*1958", "1962", "1970"]],
    ["Quem escreveu “Dom Casmurro”?", ["José de Alencar", "Clarice Lispector", "*Machado de Assis", "Jorge Amado"], 2]
  ].map(([texto, ops, pontos = 1]) => ({
    tipo: ops.length === 2 ? "vf" : "multipla", texto, imagem: null, tempo: 20, pontos,
    opcoes: ops.map(o => ({ texto: o.replace("*", ""), certa: o.startsWith("*") }))
  }))
};
