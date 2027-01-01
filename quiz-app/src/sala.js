// Uma partida ao vivo: um Durable Object por código de sala.
import { DurableObject } from "cloudflare:workers";
import {
  novaPartida, entrar, responder, talvezFechar, relogio, avancar, encerrar, reiniciar, visaoTela, visaoJogador, ErroQuiz
} from "./regras.js";

const VALIDADE = 12 * 60 * 60 * 1000; // a sala some 12 horas depois da última mexida

export class Sala extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    this.s = undefined;
  }

  async carregar() {
    if (this.s === undefined) this.s = (await this.ctx.storage.get("sala")) || null;
    return this.s;
  }

  async salvar() {
    this.s.mexida = Date.now();
    await this.ctx.storage.put("sala", this.s);
    await this.ctx.storage.setAlarm(this.s.fim || Date.now() + VALIDADE);
  }

  async criar(codigo, quiz, quizId) {
    if (await this.carregar()) return { ocupado: true };
    try {
      const chave = crypto.randomUUID();
      this.s = { ...novaPartida(quiz), codigo, quizId, chave };
      await this.salvar();
      return { codigo, chave };
    } catch (e) {
      this.s = null;
      if (e instanceof ErroQuiz) return { erro: e.message };
      throw e;
    }
  }

  async existe() {
    const s = await this.carregar();
    return s ? { titulo: s.titulo, fase: s.fase } : null;
  }

  // Só entrega a imagem da pergunta que já apareceu, para ninguém espiar as próximas.
  async imagem(id) {
    const s = await this.carregar();
    if (!s || !s.perguntas.some((p, i) => p.imagem === id && i <= s.atual)) return null;
    return this.env.QUIZZES.get(this.env.QUIZZES.idFromName(s.quizId)).lerImagem(id);
  }

  async fetch(req) {
    if (req.headers.get("Upgrade") !== "websocket") return new Response("não encontrado", { status: 404 });
    const s = await this.carregar();
    const [cliente, servidor] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(servidor);
    servidor.serializeAttachment({});
    if (!s) {
      servidor.send(JSON.stringify({ t: "naoExiste" }));
      servidor.close(4004, "sala não existe");
    }
    return new Response(null, { status: 101, webSocket: cliente });
  }

  conexoes(exceto) {
    return this.ctx.getWebSockets().filter(ws => ws !== exceto).map(ws => ({ ws, a: ws.deserializeAttachment() || {} }));
  }

  enviar(ws, msg) {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // já desconectou
    }
  }

  conectados(cs) {
    return new Set(cs.map(c => c.a.pid).filter(Boolean));
  }

  avisarTelas(exceto) {
    const cs = this.conexoes(exceto);
    const v = { t: "tela", codigo: this.s.codigo, ...visaoTela(this.s, this.conectados(cs), Date.now()) };
    for (const { ws, a } of cs) if (a.tela) this.enviar(ws, v);
  }

  avisarTodos(exceto) {
    this.avisarTelas(exceto);
    for (const { ws, a } of this.conexoes(exceto)) if (a.pid) this.avisarJogador(ws, a.pid);
  }

  avisarJogador(ws, pid) {
    const v = visaoJogador(this.s, pid, Date.now());
    if (v) this.enviar(ws, { t: "jogador", ...v });
  }

  async webSocketMessage(ws, texto) {
    const s = await this.carregar();
    if (!s) return ws.close(4004, "sala não existe");
    if (typeof texto !== "string" || texto.length > 2000) return;
    let m;
    try {
      m = JSON.parse(texto);
    } catch {
      return;
    }
    if (!m || typeof m !== "object") return;
    const a = ws.deserializeAttachment() || {};
    const agora = Date.now();
    try {
      // Se o despertador atrasar, a primeira mensagem que chegar depois da hora vira a fase.
      if (relogio(s, agora)) {
        await this.salvar();
        this.avisarTodos();
      }
      if (m.t === "tela") {
        if (m.chave !== s.chave) return this.enviar(ws, { t: "semChave" });
        ws.serializeAttachment({ tela: true });
        return this.avisarTelas();
      }
      if (m.t === "entrar") return await this.entrar(ws, m);
      if (m.t === "hora") return; // só para acordar o relógio, acima
      if (m.t === "responder") {
        if (!a.pid) throw new ErroQuiz("Entre na sala primeiro.");
        try {
          responder(s, a.pid, m.i, m.op, agora);
        } catch (e) {
          this.avisarJogador(ws, a.pid);
          throw e;
        }
        const fechou = talvezFechar(s, this.conectados(this.conexoes()), agora);
        await this.salvar();
        if (fechou) return this.avisarTodos();
        this.avisarJogador(ws, a.pid);
        return this.avisarTelas();
      }
      if (m.t === "sair") {
        if (!a.pid) return;
        return await this.tirar(a.pid, null);
      }
      if (!a.tela) throw new ErroQuiz("Só quem apresenta pode fazer isso.");
      if (m.t === "avancar") {
        if (!avancar(s, m.de, agora)) return;
      } else if (m.t === "remover") return await this.tirar(m.id, "Quem apresenta tirou você da sala.");
      else if (m.t === "encerrar") {
        if (s.fase === "espera") throw new ErroQuiz("O quiz ainda não começou.");
        if (s.fase === "respondendo") avancar(s, "respondendo", agora);
        encerrar(s);
      } else if (m.t === "deNovo") {
        if (s.fase !== "fim") return;
        reiniciar(s);
      } else return;
      await this.salvar();
      this.avisarTodos();
    } catch (e) {
      if (!(e instanceof ErroQuiz)) console.error(e);
      this.enviar(ws, { t: "erro", msg: e instanceof ErroQuiz ? e.message : "Algo deu errado. Tente de novo." });
    }
  }

  async tirar(pid, msg) {
    const s = this.s;
    s.jogadores = s.jogadores.filter(j => j.id !== pid);
    for (const { ws, a } of this.conexoes()) {
      if (a.pid !== pid) continue;
      ws.serializeAttachment({});
      this.enviar(ws, { t: "fora", msg });
    }
    const fechou = talvezFechar(s, this.conectados(this.conexoes()), Date.now());
    await this.salvar();
    if (fechou) this.avisarTodos();
    else this.avisarTelas();
  }

  async entrar(ws, { token, nome }) {
    const s = this.s;
    if (typeof token !== "string" || token.length < 16 || token.length > 64) throw new ErroQuiz("Falta a chave do celular.");
    let j = s.jogadores.find(x => x.token === token);
    if (!j) {
      if (!nome) return this.enviar(ws, { t: "pedirNome", titulo: s.titulo });
      j = entrar(s, { id: crypto.randomUUID().slice(0, 8), nome, token });
      await this.salvar();
    }
    ws.serializeAttachment({ pid: j.id });
    this.avisarJogador(ws, j.id);
    this.avisarTelas();
  }

  async webSocketClose(ws) {
    const s = await this.carregar();
    if (!s) return;
    const a = ws.deserializeAttachment() || {};
    if (!a.pid) return;
    // Se quem saiu era o único que faltava responder, a pergunta fecha.
    if (talvezFechar(s, this.conectados(this.conexoes(ws)), Date.now())) {
      await this.salvar();
      this.avisarTodos(ws);
    } else this.avisarTelas(ws);
  }

  async webSocketError(ws) {
    await this.webSocketClose(ws);
  }

  async alarm() {
    const s = await this.carregar();
    if (!s) return;
    if (s.fim) {
      if (relogio(s, Date.now())) {
        await this.salvar();
        this.avisarTodos();
      } else await this.ctx.storage.setAlarm(s.fim);
      return;
    }
    if (Date.now() - s.mexida < VALIDADE - 60000) return void (await this.ctx.storage.setAlarm(s.mexida + VALIDADE));
    for (const { ws } of this.conexoes()) ws.close(4004, "sala encerrada");
    await this.ctx.storage.deleteAll();
    this.s = null;
  }
}
