/* Página inicial: hero com labirinto, lista de jogos, jeitos de jogar e instalação.
   A lista JOGOS, o estado S e a função esc ficam no index.html.
   Personagens próprios: o dadinho comilão e os peões que correm atrás dele. */

const DADO = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M10 2h20a8 8 0 0 1 8 8v2L19 20l19 8v2a8 8 0 0 1-8 8H10a8 8 0 0 1-8-8V10a8 8 0 0 1 8-8z" fill="#FFD91A"/><path d="M2 27v3a8 8 0 0 0 8 8h20a8 8 0 0 0 8-8v-2l-3-1.300a8 8 0 0 1-7 4.300H12a10 10 0 0 1-10-4z" fill="#F0A800"/><circle cx="21" cy="10" r="3.2" fill="#14120A"/></svg>';
const CORPO_PEAO = "M12 1.500c2.5 0 4.2 1.8 4.2 4 0 .8-.2 1.5-.6 2.2 3.2.9 7 2.7 7 5.2 0 1.7-1.7 2.2-3.3 2.2-.8 0-1.5-.1-2.1-.3.9 2.2 2.9 4.3 3.5 6.1.3 1-.3 1.7-1.3 1.700h-4.500c-.7 0-1.1-.4-1.3-1L12 18.800l-1.6 2.800c-.2.6-.6 1-1.3 1H4.600c-1 0-1.6-.7-1.3-1.7.6-1.8 2.6-3.9 3.5-6.1-.6.2-1.3.3-2.1.3-1.6 0-3.3-.5-3.3-2.2 0-2.5 3.8-4.3 7-5.2-.4-.7-.6-1.4-.6-2.2 0-2.2 1.7-4 4.2-4z";
const CORES_PEAO = ["#FF5A4D", "#B79BFF", "#3DDBB0", "#FF8FC0"];
function peao(cor, extra) {
  return '<g ' + (extra || "") + '><path class="pele" d="' + CORPO_PEAO + '" fill="' + cor + '"/>' +
    '<ellipse cx="9" cy="10.5" rx="2.3" ry="2.8" fill="#fff"/><ellipse cx="15" cy="10.5" rx="2.3" ry="2.8" fill="#fff"/>' +
    '<g class="olhos"><circle cx="9" cy="10.7" r="1.2" fill="#14120A"/><circle cx="15" cy="10.7" r="1.2" fill="#14120A"/></g></g>';
}

// Mesmo desenho dos arquivos em icons/.
const ICONE = '<svg class="icone" viewBox="0 0 512 512" role="img" aria-label="Ícone do app: o dadinho amarelo comendo pastilhas"><rect width="512" height="512" rx="112" fill="#0C102B"/><path d="M-20 256H532" stroke="#3450FF" stroke-width="284"/><path d="M-20 256H532" stroke="#06070F" stroke-width="264"/><g transform="translate(104 156) scale(5)">' + DADO.replace(/<\/?svg[^>]*>/g, "") + '</g><circle cx="300" cy="256" r="15" fill="#FFE7B3"/><circle cx="376" cy="256" r="15" fill="#FFE7B3"/><circle cx="452" cy="256" r="15" fill="#FFE7B3"/></svg>';

/* ===== Lista de jogos ===== */
// "2 a 5" vira [2, 5]; "4 ou mais" vira [4, Infinity].
function faixaPessoas(j) {
  const n = (j.pessoas.match(/\d+/g) || [1]).map(Number);
  return [n[0], n[1] || (/mais/.test(j.pessoas) ? Infinity : n[0])];
}
function cabe(j, n) { const [min, max] = faixaPessoas(j); return n < 2 || (n >= min && n <= max); }
function cadaUmNoSeu(j) { return /seu celular/.test(j.sub); }
function umCelularSo(j) { return !cadaUmNoSeu(j) || /um só/.test(j.sub); }

// Peõezinhos: a cor mostra quem joga junto.
const CORES_DISPUTA = { "Colaborativo": [2, 2, 2], "Em grupos": [0, 0, 2, 2], "Cada um por si": [0, 1, 2] };
function peoesDisputa(d) {
  const cores = CORES_DISPUTA[d] || [];
  return '<svg viewBox="0 0 ' + (cores.length * 25) + ' 24" aria-hidden="true">' + cores.map((c, i) => '<path transform="translate(' + i * 25 + ' 0)" d="' + CORPO_PEAO + '" fill="' + CORES_PEAO[c] + '"/>').join("") + '</svg>';
}
const NIVEIS_JOGO = ["Fácil", "Dificuldade média", "Difícil"];
function cartaoJogo(j) {
  return '<article class="jogo" data-jogo="' + j.id + '"' + (passaNoFiltro(j) ? "" : " hidden") + ' style="--tom:' + (j.tom || j.fundo || j.cor || "var(--accent)") + '">' +
    '<div class="cabeca"><div class="arte">' + j.logo + '</div><h3>' + esc(j.nome) + '</h3></div><p>' + esc(j.resumo) + '</p>' +
    (j.disputa ? '<div class="disputa">' + peoesDisputa(j.disputa) + esc(j.disputa) + '</div>' : "") +
    '<div class="ficha">' + esc(j.pessoas) + ' pessoas<br>' + esc(j.duracao) + ' · ' + esc(j.idade) + ' anos</div>' +
    (j.nivel ? '<div class="nivel"><span class="pontos" aria-hidden="true">' + [1, 2, 3].map(n => '<i' + (n <= j.nivel ? ' class="on"' : "") + '></i>').join("") + '</span>' + NIVEIS_JOGO[j.nivel - 1] + '</div>' : "") +
    '<div class="acoes">' + (j.pronto
      ? '<button class="abrir" data-act="' + j.acao + '">Jogar<span class="so-leitor"> ' + esc(j.nome) + '</span></button>' + (j.tutorial ? '<button class="tutorial" data-act="' + j.tutorial + '">Como jogar</button>' : "")
      : '<span>Em breve</span>') + '</div></article>';
}

/* ===== Filtros =====
   S.filtro guarda pessoas (1 = tanto faz), disputa e nivel (null = tanto faz). */
function filtroAtual() { return S.filtro || (S.filtro = { pessoas: 1, disputa: null, nivel: null }); }
function passaNoFiltro(j) {
  const f = filtroAtual();
  return cabe(j, f.pessoas) && (!f.disputa || j.disputa === f.disputa) && (!f.nivel || j.nivel === f.nivel);
}
function textoPessoas(n) { return n < 2 ? "Tanto faz" : (n === 10 ? "10 ou mais" : n) + " pessoas"; }
function botoesFiltro(campo, titulo, opcoes) {
  return '<div class="filtro" role="group" aria-label="' + titulo + '"><span>' + titulo + '</span><div class="opcoes">' + opcoes.map(([v, nome, icone]) =>
    '<button data-act="filtro" data-campo="' + campo + '" data-v="' + v + '" aria-pressed="false">' + (icone || "") + nome + '</button>').join("") + '</div></div>';
}
function mudarFiltro(campo, valor) {
  const f = filtroAtual();
  if (campo === "limpar") S.filtro = null;
  else if (campo === "pessoas") f.pessoas = +valor;
  else { const v = campo === "nivel" ? +valor : valor; f[campo] = f[campo] === v ? null : v; } // tocar de novo desliga
  aplicarFiltros();
}
// Atualiza só o que mudou, sem redesenhar a página (o labirinto continua rodando).
function aplicarFiltros() {
  const f = filtroAtual(), q = JOGOS.filter(passaNoFiltro).length, barra = document.getElementById("pessoas");
  const ativo = f.pessoas > 1 || f.disputa || f.nivel;
  barra.value = f.pessoas; barra.setAttribute("aria-valuetext", textoPessoas(f.pessoas));
  document.getElementById("pessoas-txt").textContent = textoPessoas(f.pessoas);
  document.querySelectorAll('[data-act="filtro"][data-v]').forEach(b => b.setAttribute("aria-pressed", String(f[b.dataset.campo]) === b.dataset.v));
  JOGOS.forEach(j => { document.querySelector('[data-jogo="' + j.id + '"]').hidden = !passaNoFiltro(j); });
  document.getElementById("achados").textContent = !ativo ? "" : q === 0 ? "Nenhum jogo combina com essa escolha." : q === 1 ? "1 jogo combina." : q + " jogos combinam.";
  document.getElementById("limpar").hidden = !ativo;
}

/* ===== Página ===== */
function nomes(lista) {
  const n = lista.map(j => esc(j.nome));
  return n.length < 2 ? n.join("") : n.slice(0, -1).join(", ") + " e " + n[n.length - 1];
}
const CELULAR = '<rect width="18" height="30" rx="4" fill="#14120A"/><rect x="2.5" y="3.5" width="13" height="23" rx="1.5" fill="#fff"/>';
function turma(comCelular) {
  return '<svg viewBox="0 0 440 150" aria-hidden="true">' + CORES_PEAO.map((c, i) =>
    '<ellipse cx="' + (58 + i * 108) + '" cy="137" rx="44" ry="7" fill="#E0B400"/>' + peao(c, 'transform="translate(' + (4 + i * 108) + ' 16) scale(4.5 5.2)"') +
    (comCelular ? '<g transform="translate(' + (76 + i * 108) + ' 72) rotate(10) scale(1.350)">' + CELULAR + '</g>' : "")).join("") +
    (comCelular ? "" : '<g transform="translate(200 82) rotate(8) scale(1.7)">' + CELULAR + '</g>') + '</svg>';
}

function telaMenu() {
  const g = S.game, prontos = JOGOS.filter(j => j.pronto);
  return '<header class="topo"><a class="marca" href="./">' + DADO + 'Um Jogo Casual</a><nav aria-label="Página"><a href="#jogos">Jogos</a><a href="#jeitos">Como funciona</a><a href="#instalar">Instalar</a></nav></header>' +
    (g && g.winner == null ? '<div class="retomar"><b>Tem uma partida de Pabla em andamento.</b><button data-act="continuar">Continuar</button><button data-act="descartar">Começar nova</button></div>' : "") +
    '<main><section class="hero" id="hero"><svg aria-hidden="true"></svg><div class="sala"><h1>Bora<br>jogar?</h1>' +
      '<p>Jogos casuais para jogar com a turma presencialmente. Não precisa de tabuleiro.</p><a class="jogar" href="#jogos">Escolher um jogo</a></div></section>' +
    '<p class="legenda">Toque no labirinto para guiar o dadinho.</p>' +
    '<section class="faixa" id="jogos"><div class="miolo"><h2>Escolha o jogo</h2><div class="filtros">' +
      '<div class="filtro quantos"><label for="pessoas"><span>Quantas pessoas?</span><output id="pessoas-txt" for="pessoas"></output></label>' +
      '<input type="range" id="pessoas" min="1" max="10" step="1" value="1"></div>' +
      botoesFiltro("disputa", "Tipo de jogo", Object.keys(CORES_DISPUTA).map(d => [d, d, peoesDisputa(d)])) +
      botoesFiltro("nivel", "Dificuldade", [[1, "Fácil"], [2, "Média"], [3, "Difícil"]]) + '</div>' +
      '<div class="achados"><span id="achados" role="status"></span><button data-act="filtro" data-campo="limpar" id="limpar" hidden>Limpar filtros</button></div>' +
      '<div class="grade">' + JOGOS.map(cartaoJogo).join("") + '</div></div></section>' +
    '<section class="faixa jeitos" id="jeitos"><div class="miolo"><h2>Dois jeitos de jogar</h2><div class="par">' +
      '<div>' + turma(true) + '<h3>Cada um no seu celular</h3><p>Uma pessoa cria a sala e passa o código. Cada um entra pelo próprio celular e vê só o que é seu. Precisa de internet.</p><p class="quais">' + nomes(prontos.filter(cadaUmNoSeu)) + '</p></div>' +
      '<div>' + turma(false) + '<h3>Um celular para todos</h3><p>Ninguém precisa entrar em sala. O mesmo aparelho atende a turma inteira, e o app avisa com quem ele deve ficar.</p><p class="quais">' + nomes(prontos.filter(umCelularSo)) + '</p></div>' +
    '</div></div></section>' +
    '<section class="faixa instalar" id="instalar"><div class="miolo">' + ICONE + '<div><h2>Deixe na tela inicial</h2>' +
      '<p>O site vira um app no celular, sem passar por loja.</p><button class="jogar" data-act="instalar" id="btn-instalar"' + (pedidoInstalar ? "" : " hidden") + '>Instalar agora</button>' +
      '<dl><div><dt>iPhone</dt><dd>No Safari, toque em Compartilhar e depois em Adicionar à Tela de Início.</dd></div><div><dt>Android</dt><dd>No Chrome, abra o menu de três pontos e toque em Instalar app ou Adicionar à tela inicial.</dd></div></dl></div></div></section></main>' +
    '<footer class="rodape"><div class="miolo"><a class="marca" href="./">' + DADO + 'Um Jogo Casual</a><p>Mais jogos em breve.</p></div></footer>';
}

let pedidoInstalar = null;
function mostrarInstalar() { const b = document.getElementById("btn-instalar"); if (b) b.hidden = !pedidoInstalar; }
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); pedidoInstalar = e; mostrarInstalar(); });
window.addEventListener("appinstalled", () => { pedidoInstalar = null; mostrarInstalar(); });
function instalarApp() { const p = pedidoInstalar; pedidoInstalar = null; mostrarInstalar(); if (p) p.prompt(); }

document.documentElement.style.setProperty("--dado", 'url("data:image/svg+xml,' + encodeURIComponent(DADO.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"')) + '")');

/* ===== Labirinto =====
   Uma malha de nós cobre a largura da tela, com um buraco no meio para o texto.
   Tiramos ligações em pares espelhados, sem criar beco sem saída nem ilhas. */
function criarLabirinto(W, alvoH, textoW, textoH) {
  const estreito = W < 700, corredor = estreito ? 32 : 40, m = corredor / 2 + 4, folga = estreito ? 8 : 24;
  const C = Math.max(5, Math.round((W - 2 * m) / (estreito ? 56 : 74)) + 1), p = (W - 2 * m) / (C - 1);
  let c1 = Math.floor(((W - textoW) / 2 - folga - corredor / 2 - m) / p);
  c1 = Math.max(0, Math.min(c1, Math.floor((C - 1) / 2) - 1));
  const vao = Math.max(3, Math.ceil((textoH + corredor + 2 * folga) / p));
  const borda = Math.max(estreito ? 2 : 1, Math.min(3, Math.floor((alvoH - 2 * m - vao * p) / 2 / p)));
  const c2 = C - 1 - c1, r1 = borda, r2 = borda + vao, R = r2 + borda + 1;
  let semente = 7 * C + R;
  const sorte = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };
  const id = (c, r) => r * C + c, dentro = (c, r) => c > c1 && c < c2 && r > r1 && r < r2;
  const nos = [], arestas = [];
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (!dentro(c, r)) nos[id(c, r)] = { x: m + c * p, y: m + r * p, viz: [] };
  const anel = (c, r) => (c === c1 || c === c2) && r >= r1 && r <= r2 || (r === r1 || r === r2) && c >= c1 && c <= c2;
  const ligar = (a, b) => { nos[a].viz.push(b); nos[b].viz.push(a); };
  const soltar = (a, b) => { nos[a].viz = nos[a].viz.filter(x => x !== b); nos[b].viz = nos[b].viz.filter(x => x !== a); };
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) for (const [dc, dr] of [[1, 0], [0, 1]]) {
    const c3 = c + dc, r3 = r + dr;
    if (c3 >= C || r3 >= R || dentro(c, r) || dentro(c3, r3)) continue;
    ligar(id(c, r), id(c3, r3));
    const naParede = anel(c, r) && anel(c3, r3) && (dc ? r === r1 || r === r2 : c === c1 || c === c2);
    if (!naParede && c + c3 <= C - 1) arestas.push([id(c, r), id(c3, r3), id(C - 1 - c, r), id(C - 1 - c3, r3)]);
  }
  const total = nos.reduce(s => s + 1, 0), inteiro = () => distancias(nos, id(0, 0)).size === total;
  for (let i = arestas.length - 1; i > 0; i--) { const j = Math.floor(sorte() * (i + 1)); [arestas[i], arestas[j]] = [arestas[j], arestas[i]]; }
  let tirar = Math.round(arestas.length * .42);
  for (const [a, b, e, f] of arestas) {
    if (!tirar) break;
    const par = !(a === f && b === e || a === e && b === f);
    soltar(a, b); if (par) soltar(e, f);
    if ([a, b, e, f].some(n => nos[n].viz.length < 2) || !inteiro()) { ligar(a, b); if (par) ligar(e, f); } else tirar--;
  }
  return { nos, p, corredor, W, H: 2 * m + (R - 1) * p, inicio: id(Math.floor(C / 2), r2), casa: id(Math.floor(C / 2), r1),
    cantos: [id(0, 0), id(C - 1, 0), id(0, R - 1), id(C - 1, R - 1)] };
}
function distancias(nos, de) {
  const d = new Map([[de, 0]]), fila = [de];
  for (const n of fila) for (const v of nos[n].viz) if (!d.has(v)) { d.set(v, d.get(n) + 1); fila.push(v); }
  return d;
}

let labAtual = 0; // identifica o labirinto na tela; o laço de um labirinto antigo para sozinho
function montarLabirinto() {
  const hero = document.getElementById("hero"); if (!hero) return;
  const vez = ++labAtual, svg = hero.querySelector("svg"), sala = hero.querySelector(".sala"), W = hero.clientWidth;
  const L = criarLabirinto(W, Math.min(innerHeight - hero.offsetTop - 40, 800), sala.offsetWidth, sala.offsetHeight), { nos, p } = L;
  let trilha = "";
  const pontos = new Map(), chave = (a, b, k) => a < b ? a + "-" + b + "-" + k : b + "-" + a + "-" + (2 - k);
  nos.forEach((n, a) => {
    pontos.set("n" + a, { x: n.x, y: n.y, forte: L.cantos.includes(a) });
    n.viz.forEach(b => { if (a < b) {
      trilha += "M" + n.x + " " + n.y + "L" + nos[b].x + " " + nos[b].y;
      pontos.set(chave(a, b, 1), { x: (n.x + nos[b].x) / 2, y: (n.y + nos[b].y) / 2 });
    } });
  });
  // Arredonda a quina dos blocos onde dois corredores se cruzam.
  const F = 10, quinas = sobra => { let d = ""; nos.forEach(n => {
    const lado = (dx, dy) => n.viz.some(b => Math.sign(Math.round(nos[b].x - n.x)) === dx && Math.sign(Math.round(nos[b].y - n.y)) === dy);
    for (const s of [-1, 1]) for (const t of [-1, 1]) if (lado(s, 0) && lado(0, t)) {
      const h = L.corredor / 2, x = n.x + s * (h + sobra), y = n.y + t * (h + sobra), xf = n.x + s * (h + F), yf = n.y + t * (h + F), r = F - sobra;
      d += "M" + (x - 2 * s) + " " + (y - 2 * t) + "L" + xf + " " + (y - 2 * t) + "L" + xf + " " + y + "A" + r + " " + r + " 0 0 " + (s === t ? 0 : 1) + " " + x + " " + yf + "L" + (x - 2 * s) + " " + yf + "Z";
    }
  }); return d; };
  const linha = (cor, larg) => '<path d="' + quinas((larg - L.corredor) / 2) + '" fill="' + cor + '"/><path d="' + trilha + '" fill="none" stroke="' + cor + '" stroke-width="' + larg + '" stroke-linecap="round" stroke-linejoin="round"/>';
  svg.setAttribute("viewBox", "0 0 " + W + " " + L.H); svg.style.height = L.H + "px";
  svg.innerHTML = '<rect width="100%" height="100%" fill="#0C102B"/>' + linha("#3450FF", L.corredor + 4) + linha("#06070F", L.corredor) +
    '<g id="dadinho"><g><rect x="-20" y="-20" width="40" height="40" rx="9" fill="#FFD91A"/><path d="M-20 7v4a9 9 0 0 0 9 9h22a9 9 0 0 0 9-9v-3a9 9 0 0 1-8 4h-22a10 10 0 0 1-10-5z" fill="#F0A800"/><path class="boca" d="M-3 0L22-13V13z" fill="#06070F"/><circle cx="1" cy="-11" r="3.4" fill="#14120A"/></g></g>' +
    '<g fill="#FFE7B3">' + [...pontos].map(([k, o]) => '<circle data-k="' + k + '" cx="' + o.x + '" cy="' + o.y + '" r="' + (o.forte ? 8 : 3) + '"/>').join("") + '</g>' +
    CORES_PEAO.map(c => peao(c, 'class="peao"')).join("");
  svg.querySelectorAll("circle[data-k]").forEach(el => { pontos.get(el.dataset.k).el = el; });
  const dadoEl = svg.querySelector("#dadinho"), boca = svg.querySelector(".boca"), peoesEl = [...svg.querySelectorAll(".peao")];

  let restam = 0, medo = 0, alvo = null, relogio = 0, dado, peoes;
  const comecar = () => {
    dado = { de: L.inicio, para: L.inicio, t: 1, ang: 0, vel: L.p * 2.6 };
    peoes = CORES_PEAO.map((_, i) => { const n = L.cantos[i]; return { de: n, para: n, t: 1, vel: L.p * (1.2 + i * .1), esperto: .55 - i * .12 }; });
    medo = 0;
  };
  const encher = () => { pontos.forEach(o => { o.comida = false; o.el.style.display = ""; }); restam = pontos.size; };
  const comer = k => { const o = pontos.get(k); if (!o || o.comida) return; o.comida = true; o.el.style.display = "none"; restam--; if (o.forte) medo = 6; };
  const pos = a => ({ x: nos[a.de].x + (nos[a.para].x - nos[a.de].x) * a.t, y: nos[a.de].y + (nos[a.para].y - nos[a.de].y) * a.t });
  const rumo = (de, ate) => { const d = distancias(nos, ate); return nos[de].viz.reduce((a, b) => d.get(b) < d.get(a) ? b : a); };

  function escolherDado() {
    const aqui = dado.para;
    if (alvo === aqui) alvo = null;
    if (alvo != null) return rumo(aqui, alvo);
    // Sozinho: vai à pastilha mais próxima, desviando dos peões quando eles estão perto.
    const perigo = n => medo > 0 ? 0 : Math.max(0, ...peoes.map(q => { const o = pos(q); return 3.2 - Math.hypot(o.x - nos[n].x, o.y - nos[n].y) / p; }));
    let melhor = nos[aqui].viz[0], nota = Infinity;
    nos[aqui].viz.forEach(v => {
      const d = distancias(nos, v); let perto = pontos.get(chave(aqui, v, 1)).comida ? 99 : 0;
      if (perto) d.forEach((dist, n) => { if (!pontos.get("n" + n).comida || nos[n].viz.some(w => !pontos.get(chave(n, w, 1)).comida)) perto = Math.min(perto, dist + 1); });
      const custo = perto + perigo(v) * 5 + (v === dado.de ? .5 : 0);
      if (custo < nota) { nota = custo; melhor = v; }
    });
    return melhor;
  }
  function escolherPeao(q) {
    const saidas = nos[q.para].viz.filter(v => v !== q.de), op = saidas.length ? saidas : nos[q.para].viz;
    if (medo > 0 || Math.random() > q.esperto) return op[Math.floor(Math.random() * op.length)];
    const d = distancias(nos, dado.para); return op.reduce((a, b) => d.get(b) < d.get(a) ? b : a);
  }
  function andar(a, dt, escolher) {
    a.t += a.vel * dt / p;
    if (a.t >= 1) { const prox = escolher(a); a.de = a.para; a.para = prox; a.t = Math.min(a.t - 1, .5); }
  }
  function passo(dt) {
    relogio += dt; medo = Math.max(alvo != null ? 2 : 0, medo - dt); // guiado por um toque, o dadinho fica forte até chegar
    const antes = dado.para; andar(dado, dt, escolherDado);
    if (dado.para !== antes) comer("n" + dado.de);
    if (dado.t > .4) comer(chave(dado.de, dado.para, 1));
    peoes.forEach(q => andar(q, medo > 0 ? dt * .6 : dt, escolherPeao));
    const eu = pos(dado);
    for (const q of peoes) {
      const o = pos(q); if (Math.hypot(o.x - eu.x, o.y - eu.y) > L.corredor * .6) continue;
      if (medo > 0) { q.de = q.para = L.casa; q.t = 1; } else { comecar(); break; }
    }
    if (!restam) { encher(); comecar(); }
  }
  function desenhar() {
    const e = pos(dado), k = L.corredor * .84 / 40, dx = nos[dado.para].x - nos[dado.de].x, dy = nos[dado.para].y - nos[dado.de].y;
    const giro = Math.abs(dx) > 1 ? (dx < 0 ? "scale(-1 1)" : "") : Math.abs(dy) > 1 ? "rotate(" + (dy > 0 ? 90 : -90) + ")" : "";
    dadoEl.setAttribute("transform", "translate(" + e.x + " " + e.y + ") scale(" + k + ")");
    dadoEl.firstChild.setAttribute("transform", giro);
    boca.setAttribute("transform", "scale(1 " + (.25 + .75 * Math.abs(Math.sin(relogio * 9))).toFixed(2) + ")");
    const z = L.corredor * .92 / 24;
    peoes.forEach((q, i) => {
      const o = pos(q), el = peoesEl[i], sx = Math.sign(e.x - o.x) * .8, sy = Math.sign(e.y - o.y) * .8;
      el.setAttribute("transform", "translate(" + (o.x - 12 * z) + " " + (o.y - 12 * z) + ") scale(" + z + ")");
      el.querySelector(".pele").setAttribute("fill", medo > 0 ? (medo < 1.5 && relogio * 6 % 2 < 1 ? "#F6F5FF" : "#3450FF") : CORES_PEAO[i]);
      el.querySelector(".olhos").setAttribute("transform", "translate(" + sx + " " + sy + ")");
    });
  }

  encher(); comecar();
  for (let i = 0; i < 60 * 5; i++) passo(1 / 60); // já abre com o jogo andando
  desenhar();
  svg.onclick = ev => {
    const c = svg.getBoundingClientRect(), x = ev.clientX - c.left, y = ev.clientY - c.top; let d = Infinity;
    nos.forEach((n, i) => { const k = Math.hypot(n.x - x, n.y - y); if (k < d) { d = k; alvo = i; } });
  };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { document.querySelector(".legenda").hidden = true; svg.onclick = null; svg.style.cursor = "auto"; return; }

  let ultimo = 0, rodando = false;
  const quadro = agora => {
    if (vez !== labAtual || !svg.isConnected) { olho.disconnect(); return; }
    if (!rodando) return;
    passo(Math.min(.05, (agora - ultimo) / 1000)); ultimo = agora; desenhar(); requestAnimationFrame(quadro);
  };
  const olho = new IntersectionObserver(v => {
    const visivel = v[v.length - 1].isIntersecting;
    if (visivel && !rodando) { rodando = true; ultimo = performance.now(); requestAnimationFrame(quadro); }
    if (!visivel) rodando = false;
  });
  olho.observe(svg);
}
let larguraLab = 0;
window.addEventListener("resize", () => { if (innerWidth !== larguraLab) { larguraLab = innerWidth; montarLabirinto(); } });
if (document.fonts) document.fonts.ready.then(() => montarLabirinto());
function iniciarHome() { aplicarFiltros(); larguraLab = innerWidth; montarLabirinto(); }
