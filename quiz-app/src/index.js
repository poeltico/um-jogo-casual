// Quiz ao vivo. As páginas ficam em public/; aqui ficam a API dos quizzes e a porta das salas.
//   POST   /api/quiz                 cria um quiz vazio e devolve a chave
//   GET    /api/quiz/CHAVE           lê   | PUT grava | DELETE apaga
//   POST   /api/quiz/CHAVE/imagem    guarda uma imagem e devolve o id
//   GET    /api/quiz/CHAVE/imagem/ID
//   POST   /api/quiz/CHAVE/sala      abre uma partida ao vivo
//   GET    /api/sala/CODIGO          diz se a sala existe
//   GET    /api/sala/CODIGO/imagem/ID
//   GET    /api/sala/CODIGO/ws       conexão ao vivo
//   GET    /j/CODIGO                 página do participante (é o endereço do QR code)
export { Sala } from "./sala.js";
export { Quiz } from "./quiz.js";

const json = (dados, status = 200) => Response.json(dados, { status, headers: { "Cache-Control": "no-store" } });
const erro = (msg, status) => json({ erro: msg }, status);

function novoCodigo() {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 900000;
  return String(100000 + n);
}

function imagem(r) {
  if (!r) return erro("Imagem não encontrada.", 404);
  return new Response(r.bytes, {
    headers: { "Content-Type": r.tipo, "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" }
  });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const partes = url.pathname.split("/").filter(Boolean);

    if (partes[0] === "j") return env.ASSETS.fetch(new Request(new URL("/jogar", url), { headers: req.headers }));

    // Outro site não pode mexer aqui pelo navegador de alguém.
    const origem = req.headers.get("Origin");
    if (origem && origem !== url.origin) return erro("Origem não permitida.", 403);

    if (partes[1] === "quiz") {
      if (partes.length === 2 && req.method === "POST") {
        const chave = crypto.randomUUID().replace(/-/g, "");
        await env.QUIZZES.get(env.QUIZZES.idFromName(chave)).criar();
        return json({ chave });
      }
      const chave = partes[2];
      if (!/^[a-f0-9]{32}$/.test(chave || "")) return erro("Quiz não encontrado.", 404);
      const quiz = env.QUIZZES.get(env.QUIZZES.idFromName(chave));

      if (partes.length === 3) {
        if (req.method === "GET") {
          const q = await quiz.ler();
          return q ? json(q) : erro("Quiz não encontrado.", 404);
        }
        if (req.method === "PUT") {
          const texto = await req.text();
          if (texto.length > 300000) return erro("O quiz ficou grande demais.", 413);
          let dados;
          try {
            dados = JSON.parse(texto);
          } catch {
            return erro("Dados inválidos.", 400);
          }
          const q = await quiz.gravar(dados);
          return q ? json({ ok: true }) : erro("Quiz não encontrado.", 404);
        }
        if (req.method === "DELETE") {
          await quiz.apagar();
          return json({ ok: true });
        }
      }
      if (partes[3] === "imagem" && partes.length === 4 && req.method === "POST") {
        if (Number(req.headers.get("Content-Length")) > 700000) return erro("A imagem é grande demais.", 413);
        const r = await quiz.gravarImagem(await req.arrayBuffer(), (req.headers.get("Content-Type") || "").split(";")[0]);
        return r.id ? json(r) : erro("Não deu para guardar essa imagem.", r.erro);
      }
      if (partes[3] === "imagem" && partes.length === 5 && req.method === "GET") return imagem(await quiz.lerImagem(partes[4]));
      if (partes[3] === "sala" && partes.length === 4 && req.method === "POST") {
        const q = await quiz.ler();
        if (!q) return erro("Quiz não encontrado.", 404);
        for (let i = 0; i < 8; i++) {
          const codigo = novoCodigo();
          const r = await env.SALAS.get(env.SALAS.idFromName(codigo)).criar(codigo, q, chave);
          if (r.ocupado) continue;
          return r.erro ? erro(r.erro, 422) : json(r);
        }
        return erro("Sem código livre agora. Tente de novo.", 503);
      }
    }

    if (partes[1] === "sala" && /^\d{6}$/.test(partes[2] || "")) {
      const sala = env.SALAS.get(env.SALAS.idFromName(partes[2]));
      if (partes[3] === "ws") return sala.fetch(req);
      if (partes[3] === "imagem" && partes[4]) return imagem(await sala.imagem(partes[4]));
      if (partes.length === 3) {
        const r = await sala.existe();
        return r ? json(r) : erro("Não achei uma sala com esse código.", 404);
      }
    }
    return erro("Não encontrado.", 404);
  }
};
