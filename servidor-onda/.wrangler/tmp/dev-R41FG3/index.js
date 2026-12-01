var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/sala.js
import { DurableObject } from "cloudflare:workers";

// src/regras.js
var MIN_JOGADORES = 3;
var MAX_JOGADORES = 20;
var MAX_RESPOSTA = 40;
var MAX_PERGUNTA = 160;
var METAS = [0, 5, 8, 10, 15];
var META_PADRAO = 8;
var ErroJogo = class extends Error {
  static {
    __name(this, "ErroJogo");
  }
};
function exigir(cond, msg) {
  if (!cond) throw new ErroJogo(msg);
}
__name(exigir, "exigir");
var NUMEROS = {
  zero: "0",
  um: "1",
  uma: "1",
  dois: "2",
  duas: "2",
  tres: "3",
  quatro: "4",
  cinco: "5",
  seis: "6",
  sete: "7",
  oito: "8",
  nove: "9",
  dez: "10",
  onze: "11",
  doze: "12",
  treze: "13",
  quatorze: "14",
  catorze: "14",
  quinze: "15",
  dezesseis: "16",
  dezessete: "17",
  dezoito: "18",
  dezenove: "19",
  vinte: "20",
  trinta: "30",
  quarenta: "40",
  cinquenta: "50",
  sessenta: "60",
  setenta: "70",
  oitenta: "80",
  noventa: "90",
  cem: "100",
  mil: "1000"
};
var ARTIGOS = /* @__PURE__ */ new Set(["o", "a", "os", "as", "um", "uma", "uns", "umas"]);
function singular(p) {
  if (p.length < 4 || /\d/.test(p) || p.endsWith("ss")) return p;
  if (p.endsWith("oes") || p.endsWith("aes")) return p.slice(0, -3) + "ao";
  if (p.endsWith("res") || p.endsWith("zes")) return p.slice(0, -2);
  if (p.endsWith("s")) return p.slice(0, -1);
  return p;
}
__name(singular, "singular");
function chave(texto) {
  let s = String(texto || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  s = s.replace(/[^a-z0-9]+/g, " ").trim();
  if (!s) return "";
  let palavras = s.split(" ");
  while (palavras.length > 1 && ARTIGOS.has(palavras[0])) palavras.shift();
  palavras = palavras.map((p) => NUMEROS[p] || p).map(singular);
  return palavras.join(" ");
}
__name(chave, "chave");
function distancia(a, b) {
  if (Math.abs(a.length - b.length) > 1) return 2;
  const ant = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = ant[0];
    ant[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = ant[j];
      ant[j] = Math.min(ant[j] + 1, ant[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return ant[b.length];
}
__name(distancia, "distancia");
function parecidas(a, b) {
  if (a === b) return true;
  if (/\d/.test(a) || /\d/.test(b)) return false;
  const ultimaA = a.split(" ").pop(), ultimaB = b.split(" ").pop();
  if (a.length >= 5 && a.length === b.length && a.slice(0, -1) === b.slice(0, -1) && /[ao]/.test(a.slice(-1)) && /[ao]/.test(b.slice(-1)) && ultimaA.length >= 5 && ultimaB.length >= 5) return true;
  return a.length >= 6 && b.length >= 6 && distancia(a, b) <= 1;
}
__name(parecidas, "parecidas");
function agrupar(respostas, ligacoes = [], cortes = []) {
  const porChave = /* @__PURE__ */ new Map();
  for (const [pid, texto] of Object.entries(respostas)) {
    const k = chave(texto) || "?";
    if (!porChave.has(k)) porChave.set(k, []);
    porChave.get(k).push(pid);
  }
  const chaves = [...porChave.keys()].sort();
  const pai = new Map(chaves.map((k) => [k, k]));
  const raiz = /* @__PURE__ */ __name((k) => {
    while (pai.get(k) !== k) k = pai.get(k);
    return k;
  }, "raiz");
  const unir = /* @__PURE__ */ __name((a, b) => {
    if (!pai.has(a) || !pai.has(b)) return;
    const ra = raiz(a), rb = raiz(b);
    if (ra !== rb) pai.set(ra < rb ? rb : ra, ra < rb ? ra : rb);
  }, "unir");
  const cortadas = new Set(cortes);
  for (let i = 0; i < chaves.length; i++) {
    for (let j = i + 1; j < chaves.length; j++) {
      if (cortadas.has(chaves[i]) || cortadas.has(chaves[j])) continue;
      if (parecidas(chaves[i], chaves[j])) unir(chaves[i], chaves[j]);
    }
  }
  for (const [a, b] of ligacoes) unir(a, b);
  const grupos = /* @__PURE__ */ new Map();
  for (const k of chaves) {
    const r = raiz(k);
    if (!grupos.has(r)) grupos.set(r, { chave: r, chaves: [], pids: [], textos: [] });
    const g = grupos.get(r);
    g.chaves.push(k);
    for (const pid of porChave.get(k)) {
      g.pids.push(pid);
      g.textos.push(String(respostas[pid]).trim());
    }
  }
  return [...grupos.values()].map((g) => {
    const porK = /* @__PURE__ */ new Map();
    g.pids.forEach((pid, i) => {
      const k = chave(g.textos[i]) || "?";
      if (!porK.has(k)) porK.set(k, []);
      porK.get(k).push(g.textos[i]);
    });
    const textosK = [...porK.values()].sort((x, y) => y.length - x.length)[0];
    const conta = /* @__PURE__ */ new Map();
    for (const t of textosK) conta.set(t, (conta.get(t) || 0) + 1);
    let rotulo = [...conta.entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0], "pt"))[0][0];
    rotulo = rotulo.charAt(0).toUpperCase() + rotulo.slice(1);
    const variantes = [...new Set(g.textos.filter((t) => t.toLowerCase() !== rotulo.toLowerCase()))];
    return { chave: g.chave, chaves: g.chaves, rotulo, variantes, pids: g.pids };
  }).sort((x, y) => y.pids.length - x.pids.length || x.rotulo.localeCompare(y.rotulo, "pt"));
}
__name(agrupar, "agrupar");
function apurar(grupos) {
  if (!grupos.length) return { vencedores: [], motivo: "ninguem", chave: null };
  const max = grupos[0].pids.length;
  const topo = grupos.filter((g) => g.pids.length === max);
  if (max < 2) return { vencedores: [], motivo: "todosDiferentes", chave: null };
  if (topo.length > 1) return { vencedores: [], motivo: "empate", chave: null };
  return { vencedores: [...topo[0].pids], motivo: "maioria", chave: topo[0].chave };
}
__name(apurar, "apurar");
function limparPergunta(p) {
  exigir(p && typeof p === "object", "Falta a pergunta.");
  const texto = String(p.texto || "").replace(/\s+/g, " ").trim().slice(0, MAX_PERGUNTA);
  exigir(texto, "Escreva a pergunta.");
  let opcoes = null;
  if (Array.isArray(p.opcoes)) {
    opcoes = [...new Set(p.opcoes.map((o) => String(o || "").replace(/\s+/g, " ").trim().slice(0, MAX_RESPOSTA)).filter(Boolean))].slice(0, 6);
    if (opcoes.length < 2) opcoes = null;
  }
  const id = Number.isInteger(p.id) && p.id >= 0 ? p.id : null;
  return { texto, opcoes, id, cat: typeof p.cat === "string" ? p.cat.slice(0, 20) : null };
}
__name(limparPergunta, "limparPergunta");
function novoJogo(pids, opcoes = {}, aleatorio = Math.random) {
  exigir(pids.length >= MIN_JOGADORES, "O Na Onda precisa de pelo menos " + MIN_JOGADORES + " pessoas.");
  const meta = METAS.includes(opcoes.meta) ? opcoes.meta : META_PADRAO;
  const j = {
    id: Math.floor(aleatorio() * 36 ** 6).toString(36),
    meta,
    rodada: 0,
    fase: "respostas",
    // respostas | juntar | resultado | fim
    pergunta: null,
    respostas: {},
    ligacoes: [],
    cortes: [],
    pontos: Object.fromEntries(pids.map((p) => [p, 0])),
    usadas: [],
    hist: [],
    passo: 0,
    fim: null
  };
  definirPergunta(j, opcoes.pergunta);
  return j;
}
__name(novoJogo, "novoJogo");
function definirPergunta(j, pergunta) {
  const p = limparPergunta(pergunta);
  j.pergunta = p;
  j.respostas = {};
  j.ligacoes = [];
  j.cortes = [];
  j.fase = "respostas";
  j.rodada += 1;
  if (p.id != null && !j.usadas.includes(p.id)) j.usadas.push(p.id);
}
__name(definirPergunta, "definirPergunta");
function entrarNaPartida(j, pid) {
  if (!(pid in j.pontos)) j.pontos[pid] = 0;
}
__name(entrarNaPartida, "entrarNaPartida");
function sairDaPartida(j, pid) {
  delete j.pontos[pid];
  delete j.respostas[pid];
}
__name(sairDaPartida, "sairDaPartida");
function gruposDe(j) {
  return agrupar(j.respostas, j.ligacoes, j.cortes);
}
__name(gruposDe, "gruposDe");
function todosResponderam(j) {
  const quem = Object.keys(j.pontos);
  return quem.length > 0 && quem.every((p) => p in j.respostas);
}
__name(todosResponderam, "todosResponderam");
function agir(j, pid, acao, anfitriao = false) {
  exigir(!j.fim || acao.tipo === "desfazer", "A partida acabou.");
  const soAnfitriao = /* @__PURE__ */ __name(() => exigir(anfitriao, "S\xF3 quem criou a sala pode fazer isso."), "soAnfitriao");
  if (acao.passo != null) exigir(acao.passo === j.passo, "Isso j\xE1 foi feito.");
  switch (acao.tipo) {
    case "responder": {
      exigir(j.fase === "respostas", "As respostas j\xE1 foram reveladas.");
      exigir(pid in j.pontos, "Voc\xEA n\xE3o est\xE1 nesta partida.");
      const texto = String(acao.texto || "").replace(/\s+/g, " ").trim().slice(0, MAX_RESPOSTA);
      exigir(texto, "Escreva uma resposta.");
      if (j.pergunta.opcoes) exigir(j.pergunta.opcoes.includes(texto), "Escolha uma das op\xE7\xF5es.");
      else exigir(chave(texto), "Use letras ou n\xFAmeros na resposta.");
      j.respostas[pid] = texto;
      if (todosResponderam(j)) j.fase = "juntar";
      break;
    }
    case "apagar":
      exigir(j.fase === "respostas", "As respostas j\xE1 foram reveladas.");
      delete j.respostas[pid];
      break;
    case "revelar":
      soAnfitriao();
      exigir(j.fase === "respostas", "As respostas j\xE1 foram reveladas.");
      exigir(Object.keys(j.respostas).length >= 2, "Espere pelo menos 2 respostas.");
      j.fase = "juntar";
      break;
    case "juntar": {
      soAnfitriao();
      exigir(j.fase === "juntar", "Agora n\xE3o d\xE1 para juntar respostas.");
      const grupos = gruposDe(j);
      const ga = grupos.find((g) => g.chaves.includes(acao.a)), gb = grupos.find((g) => g.chaves.includes(acao.b));
      exigir(ga && gb, "Essa resposta n\xE3o existe mais.");
      if (ga === gb) break;
      j.ligacoes.push([ga.chave, gb.chave]);
      const juntas = /* @__PURE__ */ new Set([...ga.chaves, ...gb.chaves]);
      j.cortes = j.cortes.filter((k) => !juntas.has(k));
      break;
    }
    case "separar": {
      soAnfitriao();
      exigir(j.fase === "juntar", "Agora n\xE3o d\xE1 para separar respostas.");
      const g = gruposDe(j).find((x) => x.chaves.includes(acao.k));
      exigir(g, "Essa resposta n\xE3o existe mais.");
      const delas = new Set(g.chaves);
      j.ligacoes = j.ligacoes.filter(([a, b]) => !delas.has(a) && !delas.has(b));
      for (const k of g.chaves) if (!j.cortes.includes(k)) j.cortes.push(k);
      break;
    }
    case "reabrir":
      soAnfitriao();
      exigir(j.fase === "juntar", "S\xF3 d\xE1 para reabrir antes de contar os pontos.");
      j.fase = "respostas";
      j.ligacoes = [];
      j.cortes = [];
      break;
    case "contar": {
      soAnfitriao();
      exigir(j.fase === "juntar", "Revele as respostas primeiro.");
      const grupos = gruposDe(j);
      const r = apurar(grupos);
      for (const p of r.vencedores) if (p in j.pontos) j.pontos[p] += 1;
      j.hist.push({
        rodada: j.rodada,
        pergunta: j.pergunta.texto,
        grupos: grupos.map((g) => ({ rotulo: g.rotulo, pids: g.pids })),
        vencedores: r.vencedores,
        motivo: r.motivo
      });
      j.fase = "resultado";
      if (j.meta > 0) {
        const max = Math.max(...Object.values(j.pontos));
        if (max >= j.meta) j.fim = { vencedores: lideres(j), motivo: "meta" };
      }
      break;
    }
    case "desfazer": {
      soAnfitriao();
      exigir(j.fase === "resultado" && j.hist.length, "N\xE3o tem contagem para desfazer.");
      const ult = j.hist.pop();
      for (const p of ult.vencedores) if (p in j.pontos) j.pontos[p] -= 1;
      j.fim = null;
      j.fase = "juntar";
      break;
    }
    case "pergunta": {
      soAnfitriao();
      exigir(j.fase === "respostas" || j.fase === "resultado", "Conte os pontos antes da pr\xF3xima pergunta.");
      if (j.fase === "respostas") j.rodada -= 1;
      definirPergunta(j, acao.pergunta);
      break;
    }
    case "ajustar": {
      soAnfitriao();
      exigir(acao.alvo in j.pontos, "Essa pessoa n\xE3o est\xE1 na partida.");
      const d = acao.delta === -1 ? -1 : 1;
      j.pontos[acao.alvo] = Math.max(0, j.pontos[acao.alvo] + d);
      break;
    }
    case "encerrar":
      soAnfitriao();
      j.fim = { vencedores: lideres(j), motivo: "encerrada" };
      break;
    default:
      throw new ErroJogo("Jogada desconhecida.");
  }
  j.passo += 1;
  return j;
}
__name(agir, "agir");
function lideres(j) {
  const vals = Object.values(j.pontos);
  if (!vals.length) return [];
  const max = Math.max(...vals);
  if (max <= 0) return [];
  return Object.keys(j.pontos).filter((p) => j.pontos[p] === max);
}
__name(lideres, "lideres");
function visaoDe(j, pid) {
  const revelado = j.fase !== "respostas";
  const ult = j.fase === "resultado" || j.fim ? j.hist[j.hist.length - 1] || null : null;
  return {
    id: j.id,
    meta: j.meta,
    rodada: j.rodada,
    fase: j.fase,
    passo: j.passo,
    pergunta: j.pergunta,
    pontos: j.pontos,
    usadas: j.usadas,
    jaResponderam: Object.keys(j.respostas),
    minhaResposta: j.respostas[pid] ?? null,
    grupos: revelado && j.fase === "juntar" ? gruposDe(j) : null,
    resultado: ult,
    hist: j.hist.map((h) => ({ rodada: h.rodada, pergunta: h.pergunta, vencedores: h.vencedores, motivo: h.motivo, rotulo: h.motivo === "maioria" ? h.grupos[0].rotulo : null })),
    fim: j.fim
  };
}
__name(visaoDe, "visaoDe");

// src/sala.js
var UM_DIA = 24 * 60 * 60 * 1e3;
function novoId() {
  return "j" + crypto.randomUUID().replace(/-/g, "").slice(0, 8);
}
__name(novoId, "novoId");
function limparNome(nome) {
  return String(nome || "").replace(/\s+/g, " ").trim().slice(0, 16);
}
__name(limparNome, "limparNome");
var Sala = class extends DurableObject {
  static {
    __name(this, "Sala");
  }
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    this.s = void 0;
  }
  async carregar() {
    if (this.s === void 0) this.s = await this.ctx.storage.get("sala") || null;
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
      const { codigo, token, nome, meta } = await req.json();
      const n = limparNome(nome);
      if (!n || !token) return new Response("dados", { status: 400 });
      const id = novoId();
      this.s = {
        codigo,
        criador: id,
        fase: "espera",
        // espera | jogo
        meta: METAS.includes(meta) ? meta : META_PADRAO,
        jogadores: [{ id, nome: n, token }],
        jogo: null,
        criada: Date.now()
      };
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
        servidor.close(4004, "sala n\xE3o existe");
      }
      return new Response(null, { status: 101, webSocket: cliente });
    }
    return new Response("n\xE3o encontrado", { status: 404 });
  }
  // ===== Conexões =====
  sockets(exceto) {
    return this.ctx.getWebSockets().filter((ws) => ws !== exceto);
  }
  conectados(exceto) {
    const set = /* @__PURE__ */ new Set();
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
        meta: s.meta,
        jogadores: s.jogadores.map((p) => ({ id: p.id, nome: p.nome, conectado: on.has(p.id) })),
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
    if (!s) return ws.close(4004, "sala n\xE3o existe");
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
      const soCriador = /* @__PURE__ */ __name(() => {
        if (!souCriador) throw new ErroJogo("S\xF3 quem criou a sala pode fazer isso.");
      }, "soCriador");
      switch (m.t) {
        case "opcoes":
          soCriador();
          if (METAS.includes(m.meta)) s.meta = m.meta;
          break;
        case "remover":
          soCriador();
          if (m.pid === s.criador) throw new ErroJogo("Quem criou a sala n\xE3o pode sair dela.");
          s.jogadores = s.jogadores.filter((p) => p.id !== m.pid);
          if (s.jogo) sairDaPartida(s.jogo, m.pid);
          this.expulsar(m.pid, "Voc\xEA saiu da sala.");
          break;
        case "sair":
          if (souCriador) throw new ErroJogo("Quem criou a sala n\xE3o pode sair dela.");
          s.jogadores = s.jogadores.filter((p) => p.id !== eu);
          if (s.jogo) sairDaPartida(s.jogo, eu);
          ws.serializeAttachment({ pid: null });
          break;
        case "assumir": {
          if (souCriador) break;
          if (this.conectados().has(s.criador)) throw new ErroJogo("Quem criou a sala ainda est\xE1 conectado.");
          s.criador = eu;
          break;
        }
        case "comecar":
          soCriador();
          if (s.jogadores.length < MIN_JOGADORES) throw new ErroJogo("Precisa de pelo menos " + MIN_JOGADORES + " pessoas.");
          s.jogo = novoJogo(s.jogadores.map((p) => p.id), { meta: s.meta, pergunta: m.pergunta });
          s.fase = "jogo";
          break;
        case "jogada":
          if (s.fase !== "jogo" || !s.jogo) throw new ErroJogo("A partida n\xE3o est\xE1 rolando.");
          agir(s.jogo, eu, m.acao || {}, souCriador);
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
    const ja = s.jogadores.find((p) => p.token === token);
    if (ja) {
      ws.serializeAttachment({ pid: ja.id });
      this.transmitir();
      return;
    }
    const n = limparNome(nome);
    if (!n) throw new ErroJogo("Escreva seu nome.");
    const mesmo = s.jogadores.find((p) => p.nome.toLowerCase() === n.toLowerCase());
    if (mesmo) {
      if (this.conectados().has(mesmo.id)) throw new ErroJogo("J\xE1 tem algu\xE9m com esse nome conectado na sala. Use outro.");
      mesmo.token = token;
      ws.serializeAttachment({ pid: mesmo.id });
      await this.salvar();
      this.transmitir();
      return;
    }
    if (s.jogadores.length >= MAX_JOGADORES) throw new ErroJogo("A sala j\xE1 tem " + MAX_JOGADORES + " pessoas, o m\xE1ximo.");
    const id = novoId();
    s.jogadores.push({ id, nome: n, token });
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
    if (this.sockets().length === 0 && Date.now() - (s.mexida || 0) >= UM_DIA - 6e4) {
      await this.ctx.storage.deleteAll();
      this.s = null;
    } else {
      await this.ctx.storage.setAlarm(Date.now() + UM_DIA);
    }
  }
};

// src/index.js
var LETRAS = "ABCDEFGHJKMNPQRSTUVWXYZ";
function origemOk(origem) {
  if (!origem) return false;
  try {
    const u = new URL(origem);
    return u.hostname === "um-jogo-casual.pages.dev" || u.hostname.endsWith(".um-jogo-casual.pages.dev") || u.hostname === "localhost" || u.hostname === "127.0.0.1";
  } catch {
    return false;
  }
}
__name(origemOk, "origemOk");
function cors(origem) {
  return {
    "Access-Control-Allow-Origin": origem,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}
__name(cors, "cors");
function novoCodigo() {
  const b = crypto.getRandomValues(new Uint8Array(4));
  return [...b].map((x) => LETRAS[x % LETRAS.length]).join("");
}
__name(novoCodigo, "novoCodigo");
var src_default = {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origem = req.headers.get("Origin");
    if (url.pathname === "/") return new Response("Salas do Na Onda no ar.");
    if (!origemOk(origem)) return new Response("origem n\xE3o permitida", { status: 403 });
    if (req.method === "OPTIONS") return new Response(null, { headers: cors(origem) });
    if (url.pathname === "/sala/nova" && req.method === "POST") {
      const dados = await req.json().catch(() => ({}));
      for (let i = 0; i < 8; i++) {
        const codigo = novoCodigo();
        const sala = env.SALAS.get(env.SALAS.idFromName(codigo));
        const r = await sala.fetch("https://sala/criar", { method: "POST", body: JSON.stringify({ ...dados, codigo }) });
        if (r.status === 409) continue;
        return new Response(r.body, { status: r.status, headers: { ...cors(origem), "Content-Type": "application/json" } });
      }
      return new Response("sem c\xF3digo livre", { status: 503, headers: cors(origem) });
    }
    const m = url.pathname.match(/^\/sala\/([A-Z]{4})\/ws$/);
    if (m && req.headers.get("Upgrade") === "websocket") {
      const sala = env.SALAS.get(env.SALAS.idFromName(m[1]));
      return sala.fetch(req);
    }
    return new Response("n\xE3o encontrado", { status: 404 });
  }
};

// node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-oIl5i4/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = src_default;

// node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-oIl5i4/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  Sala,
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=index.js.map
