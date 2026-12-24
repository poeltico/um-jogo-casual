// Uma sala do Cem Noção: um Durable Object por código de sala.
// Guarda a partida e a fila, recebe as jogadas pelos WebSockets e manda a cada celular só o que ele pode ver
// (o número dos outros só sai daqui depois da revelação).
import { DurableObject } from "cloudflare:workers";
import {
  novoJogo, agir, visaoDe, entrarNaPartida, sairDaPartida, ErroJogo, MAX_JOGADORES, MIN_JOGADORES, MODOS, NIVEIS
} from "./regras.js";

// Opções da sala: modo (normal ou extremo), nível e categorias dos temas (a página sorteia o tema com elas).
function mudarOpcoes(s, o) {
  if (MODOS.includes(o.modo)) s.modo = o.modo;
  if (typeof o.nivel === "string" && Object.hasOwn(NIVEIS, o.nivel)) s.nivel = o.nivel;
  if (Array.isArray(o.cats)) s.cats = o.cats.filter(c => typeof c === "string").map(c => c.slice(0, 20)).slice(0, 20);
}

const UM_DIA = 24 * 60 * 60 * 1000;

function novoId() {
  return "j" + crypto.randomUUID().replace(/-/g, "").slice(0, 8);
}

function limparNome(nome) {
  return String(nome || "").replace(/\s+/g, " ").trim().slice(0, 16);
}

export class Sala extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    // Responde o "ping" do celular sem acordar a sala (não gasta nada).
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
    await this.ctx.storage.setAlarm(Date.now() + UM_DIA);
  }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname.endsWith("/criar") && req.method === "POST") {
      const s = await this.carregar();
      if (s) return new Response("existe", { status: 409 });
      const { codigo, token, nome, ...opcoes } = await req.json();
      const n = limparNome(nome);
      if (!n || !token) return new Response("dados", { status: 400 });
      const id = novoId();
      this.s = {
        codigo,
        criador: id,
        fase: "espera", // espera | jogo
        modo: "normal",
        nivel: "facil",
        cats: [], // vazio = todas
        jogadores: [{ id, nome: n, token }],
        jogo: null,
        criada: Date.now()
      };
      mudarOpcoes(this.s, opcoes);
      await this.salvar();
      return Response.json({ codigo });
    }
    if (req.headers.get("Upgrade") === "websocket") {
      const s = await this.carregar();
      const par = new WebSocketPair();
      const [cliente, servidor] = Object.values(par);
      this.ctx.acceptWebSocket(servidor);
      servidor.serializeAttachment({ pid: null });
      if (!s) {
        servidor.send(JSON.stringify({ t: "naoExiste" }));
        servidor.close(4004, "sala não existe");
      }
      return new Response(null, { status: 101, webSocket: cliente });
    }
    return new Response("não encontrado", { status: 404 });
  }

  // ===== Conexões =====
  sockets(exceto) {
    return this.ctx.getWebSockets().filter(ws => ws !== exceto);
  }

  conectados(exceto) {
    const set = new Set();
    for (const ws of this.sockets(exceto)) {
      const a = ws.deserializeAttachment();
      if (a && a.pid) set.add(a.pid);
    }
    return set;
  }

  estadoPara(pid, exceto) {
    const s = this.s;
    const on = this.conectados(exceto);
    return {
      t: "estado",
      voce: pid,
      sala: {
        codigo: s.codigo,
        fase: s.fase,
        criador: s.criador,
        modo: s.modo,
        nivel: s.nivel,
        cats: s.cats,
        jogadores: s.jogadores.map(p => ({ id: p.id, nome: p.nome, conectado: on.has(p.id) })),
        jogo: s.jogo ? visaoDe(s.jogo, pid) : null
      }
    };
  }

  transmitir(exceto) {
    for (const ws of this.sockets(exceto)) {
      const a = ws.deserializeAttachment();
      if (a && a.pid) this.enviar(ws, this.estadoPara(a.pid, exceto));
    }
  }

  enviar(ws, msg) {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // celular já saiu
    }
  }

  expulsar(pid, msg) {
    for (const w of this.sockets()) {
      const x = w.deserializeAttachment();
      if (x && x.pid === pid) {
        this.enviar(w, { t: "removido", msg });
        w.serializeAttachment({ pid: null });
      }
    }
  }

  // ===== Mensagens =====
  async webSocketMessage(ws, texto) {
    const s = await this.carregar();
    if (!s) return ws.close(4004, "sala não existe");
    let m;
    try {
      m = JSON.parse(texto);
    } catch {
      return;
    }
    const a = ws.deserializeAttachment() || {};
    try {
      if (m.t === "entrar") return await this.entrar(ws, m);
      if (!a.pid) throw new ErroJogo("Entre na sala primeiro.");
      const eu = a.pid;
      const souCriador = eu === s.criador;
      const soCriador = () => {
        if (!souCriador) throw new ErroJogo("Só quem criou a sala pode fazer isso.");
      };
      switch (m.t) {
        case "opcoes":
          soCriador();
          mudarOpcoes(s, m);
          break;
        case "remover":
          soCriador();
          if (m.pid === s.criador) throw new ErroJogo("Quem criou a sala não pode sair dela.");
          s.jogadores = s.jogadores.filter(p => p.id !== m.pid);
          if (s.jogo) sairDaPartida(s.jogo, m.pid);
          this.expulsar(m.pid, "Você saiu da sala.");
          break;
        case "sair":
          if (souCriador) throw new ErroJogo("Quem criou a sala não pode sair dela.");
          s.jogadores = s.jogadores.filter(p => p.id !== eu);
          if (s.jogo) sairDaPartida(s.jogo, eu);
          ws.serializeAttachment({ pid: null });
          break;
        case "assumir": {
          // Se o celular de quem criou a sala morreu, outra pessoa assume o comando.
          if (souCriador) break;
          if (this.conectados().has(s.criador)) throw new ErroJogo("Quem criou a sala ainda está conectado.");
          s.criador = eu;
          break;
        }
        case "comecar":
          soCriador();
          if (s.jogadores.length < MIN_JOGADORES) throw new ErroJogo("Precisa de pelo menos " + MIN_JOGADORES + " pessoas.");
          s.jogo = novoJogo(s.jogadores.map(p => p.id), { modo: s.modo, nivel: s.nivel, tema: m.tema });
          s.fase = "jogo";
          break;
        case "jogada":
          if (s.fase !== "jogo" || !s.jogo) throw new ErroJogo("A partida não está rolando.");
          agir(s.jogo, eu, m.acao || {}, { anfitriao: souCriador, conectados: this.conectados() });
          break;
        case "voltarEspera":
          soCriador();
          s.fase = "espera";
          s.jogo = null;
          break;
        case "ping":
          return;
        default:
          throw new ErroJogo("Mensagem desconhecida.");
      }
      await this.salvar();
      this.transmitir();
    } catch (e) {
      if (e instanceof ErroJogo) this.enviar(ws, { t: "erro", msg: e.message });
      else {
        console.error(e);
        this.enviar(ws, { t: "erro", msg: "Algo deu errado na sala. Tente de novo." });
      }
    }
  }

  async entrar(ws, { token, nome }) {
    const s = this.s;
    if (!token) throw new ErroJogo("Falta a chave do celular.");
    const ja = s.jogadores.find(p => p.token === token);
    if (ja) {
      ws.serializeAttachment({ pid: ja.id });
      this.transmitir();
      return;
    }
    const n = limparNome(nome);
    if (!n) throw new ErroJogo("Escreva seu nome.");
    const mesmo = s.jogadores.find(p => p.nome.toLowerCase() === n.toLowerCase());
    if (mesmo) {
      // Mesmo nome de alguém que caiu: é a pessoa voltando de outro celular, com as cartas dela.
      if (this.conectados().has(mesmo.id)) throw new ErroJogo("Já tem alguém com esse nome conectado na sala. Use outro.");
      mesmo.token = token;
      ws.serializeAttachment({ pid: mesmo.id });
      await this.salvar();
      this.transmitir();
      return;
    }
    if (s.jogadores.length >= MAX_JOGADORES) throw new ErroJogo("A sala já tem " + MAX_JOGADORES + " pessoas, o máximo.");
    const id = novoId();
    s.jogadores.push({ id, nome: n, token });
    // Dá para entrar no meio da partida: recebe carta na próxima rodada.
    if (s.jogo) entrarNaPartida(s.jogo, id);
    ws.serializeAttachment({ pid: id });
    await this.salvar();
    this.transmitir();
  }

  async webSocketClose(ws) {
    const s = await this.carregar();
    if (!s) return;
    this.transmitir(ws);
  }

  async webSocketError(ws) {
    await this.webSocketClose(ws);
  }

  async alarm() {
    const s = await this.carregar();
    if (!s) return;
    if (this.sockets().length === 0 && Date.now() - (s.mexida || 0) >= UM_DIA - 60000) {
      await this.ctx.storage.deleteAll();
      this.s = null;
    } else {
      await this.ctx.storage.setAlarm(Date.now() + UM_DIA);
    }
  }
}
