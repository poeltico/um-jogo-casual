// Pedaços usados por todas as páginas.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const LETRAS = "ABCD";

export const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const num = n => Number(n).toLocaleString("pt-BR");
export const plural = (n, um, varios) => n + " " + (n === 1 ? um : varios);

export const guarda = {
  ler(k, padrao = null) {
    try { return JSON.parse(localStorage.getItem("nalata:" + k)) ?? padrao; } catch { return padrao; }
  },
  por(k, v) {
    try { localStorage.setItem("nalata:" + k, JSON.stringify(v)); } catch { /* navegação privada */ }
  },
  tirar(k) {
    try { localStorage.removeItem("nalata:" + k); } catch { /* idem */ }
  }
};

export async function api(caminho, opcoes = {}) {
  let r;
  try {
    r = await fetch("/api/" + caminho, opcoes);
  } catch {
    throw new Error("Sem conexão. Confira a internet e tente de novo.");
  }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.erro || "Algo deu errado. Tente de novo."), { status: r.status });
  return d;
}

let relogioAviso;
export function avisar(msg) {
  let el = $(".aviso");
  if (!el) {
    el = document.createElement("div");
    el.className = "aviso";
    el.setAttribute("role", "status");
    document.body.append(el);
  }
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(relogioAviso);
  relogioAviso = setTimeout(() => { el.hidden = true; }, 3500);
}

export async function copiar(texto, msg) {
  try {
    await navigator.clipboard.writeText(texto);
    avisar(msg);
  } catch {
    prompt("Copie o link:", texto);
  }
}

// Conexão ao vivo que volta sozinha quando o celular perde o sinal ou apaga a tela.
export function conectar(codigo, { aoAbrir, aoReceber }) {
  let ws, tentativas = 0, parado = false, ultimo = 0, espera;
  const faixa = document.createElement("div");
  faixa.className = "caindo";
  faixa.textContent = "Reconectando…";
  faixa.hidden = true;
  document.body.append(faixa);

  function abrir() {
    clearTimeout(espera);
    if (parado) return;
    const meu = ws = new WebSocket(location.origin.replace(/^http/, "ws") + "/api/sala/" + codigo + "/ws");
    ultimo = Date.now();
    meu.onopen = () => { if (meu !== ws) return; tentativas = 0; faixa.hidden = true; ultimo = Date.now(); aoAbrir(); };
    meu.onmessage = e => {
      if (meu !== ws) return;
      ultimo = Date.now();
      if (e.data === "pong") return;
      const m = JSON.parse(e.data);
      if (m.t === "naoExiste") parar();
      aoReceber(m);
    };
    meu.onclose = e => {
      if (meu !== ws || parado) return;
      if (e.code === 4004) { parar(); return aoReceber({ t: "naoExiste" }); }
      faixa.hidden = false;
      espera = setTimeout(abrir, Math.min(5000, 400 * 2 ** tentativas++));
    };
  }
  function refazer() {
    const velho = ws;
    ws = null;
    try { velho?.close(); } catch { /* já fechou */ }
    faixa.hidden = false;
    abrir();
  }
  function parar() { parado = true; faixa.hidden = true; clearInterval(pulso); }
  const pulso = setInterval(() => {
    if (ws?.readyState !== 1) return;
    if (Date.now() - ultimo > 25000) return refazer();
    ws.send("ping");
  }, 10000);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden || parado) return;
    if (ws?.readyState !== 1) refazer();
    else if (Date.now() - ultimo > 12000) refazer();
  });
  abrir();
  return { enviar(m) { if (ws?.readyState === 1) { ws.send(JSON.stringify(m)); return true; } return false; }, parar };
}

export function manterAcesa() {
  const pedir = () => { if (!document.hidden) navigator.wakeLock?.request("screen").catch(() => {}); };
  pedir();
  document.addEventListener("visibilitychange", pedir);
}
