// Lê perguntas coladas como texto:
//   Qual é a capital da Austrália?
//   - Sydney
//   * Canberra        <- asterisco marca a certa
// Uma linha em branco separa as perguntas. "* Verdadeiro / Falso" vira verdadeiro ou falso.
export function lerTexto(txt) {
  const perguntas = [], problemas = [];
  const blocos = String(txt).replace(/\r/g, "").split(/\n\s*\n/).map(b => b.split("\n").map(l => l.trim()).filter(Boolean)).filter(b => b.length);
  blocos.forEach((linhas, n) => {
    const texto = linhas[0].replace(/^(\d+\s*[.)-]|#+)\s*/, "");
    const opcoes = linhas.slice(1, 5).map(l => {
      const certa = /^\*(?!\*)/.test(l) || /\*$/.test(l) || /\((certa|correta)\)$/i.test(l);
      const t = l.replace(/^[*•-]\s*/, "").replace(/^[a-dA-D]\s*[.)]\s*/, "").replace(/\s*(\*|\((certa|correta)\))$/i, "").trim();
      return { texto: t, certa };
    });
    const onde = "Pergunta " + (n + 1);
    if (linhas.length > 5) problemas.push(onde + ": usei só as 4 primeiras respostas.");
    if (opcoes.length < 2) problemas.push(onde + ": faltam respostas.");
    else if (!opcoes.some(o => o.certa)) problemas.push(onde + ": falta marcar a certa com *.");
    const vf = opcoes.length === 2 && /^(verdadeiro|v)$/i.test(opcoes[0].texto) && /^(falso|f)$/i.test(opcoes[1].texto);
    perguntas.push({ tipo: vf ? "vf" : "multipla", texto, imagem: null, opcoes, tempo: 20, pontos: 1 });
  });
  return { perguntas, problemas };
}
