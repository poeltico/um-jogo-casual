// Regras do quiz, sem nada de rede: dá para testar com `npm test`.
// Fases: espera -> lendo -> respondendo -> resultado -> ranking -> (próxima pergunta) ... -> fim

export const LIMITES = { perguntas: 100, texto: 200, opcao: 100, titulo: 80, nome: 20, jogadores: 300 };
export const TEMPOS = [10, 20, 30, 45, 60, 90, 120];
export const PONTOS = [0, 1, 2]; // sem pontos, normal, em dobro
export const PONTOS_MAX = 1000;

export class ErroQuiz extends Error {}

const linha = (t, max) => String(t ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export const limparNome = n => linha(n, LIMITES.nome);

// Deixa só o que o app conhece, no formato certo. Aceita quiz incompleto (é um rascunho em edição).
export function limparQuiz(q) {
  const perguntas = Array.isArray(q?.perguntas) ? q.perguntas.slice(0, LIMITES.perguntas) : [];
  return {
    titulo: linha(q?.titulo, LIMITES.titulo),
    perguntas: perguntas.map(p => {
      const vf = p?.tipo === "vf";
      let opcoes = (Array.isArray(p?.opcoes) ? p.opcoes : []).slice(0, vf ? 2 : 4)
        .map(o => ({ texto: linha(o?.texto, LIMITES.opcao), certa: o?.certa === true }));
      if (vf) opcoes = ["Verdadeiro", "Falso"].map((texto, i) => ({ texto, certa: opcoes[i]?.certa === true }));
      return {
        tipo: vf ? "vf" : "multipla",
        texto: linha(p?.texto, LIMITES.texto),
        imagem: /^[a-z0-9]{16}$/.test(p?.imagem) ? p.imagem : null,
        opcoes,
        tempo: TEMPOS.includes(p?.tempo) ? p.tempo : 20,
        pontos: PONTOS.includes(p?.pontos) ? p.pontos : 1
      };
    })
  };
}

// O que falta numa pergunta para ela poder ser jogada (null = nada).
export function faltaNaPergunta(p) {
  if (!p.texto) return "falta escrever a pergunta";
  const cheias = p.opcoes.filter(o => o.texto);
  if (cheias.length < 2) return "precisa de pelo menos 2 respostas";
  if (!cheias.some(o => o.certa)) return "falta marcar a resposta certa";
  return null;
}

export function novaPartida(quiz) {
  if (!quiz.perguntas.length) throw new ErroQuiz("O quiz ainda não tem perguntas.");
  quiz.perguntas.forEach((p, i) => {
    const f = faltaNaPergunta(p);
    if (f) throw new ErroQuiz("Pergunta " + (i + 1) + ": " + f + ".");
  });
  return {
    titulo: quiz.titulo || "Quiz",
    perguntas: quiz.perguntas.map(p => ({ ...p, opcoes: p.opcoes.filter(o => o.texto) })),
    fase: "espera",
    atual: -1,
    inicio: 0, // quando a fase começou
    fim: 0, // quando a fase acaba sozinha (0 = espera o apresentador)
    jogadores: [], // { id, nome, token, pontos, seq, acertos, r: { i, op, ms, certa, ganhou } }
    resumo: [] // por pergunta: { contagem, acertos, total }
  };
}

export function entrar(s, { id, nome, token }) {
  const n = limparNome(nome);
  if (!n) throw new ErroQuiz("Escreva seu nome.");
  if (s.fase === "fim") throw new ErroQuiz("Este quiz já acabou.");
  if (s.jogadores.length >= LIMITES.jogadores) throw new ErroQuiz("A sala está cheia.");
  if (s.jogadores.some(j => j.nome.toLowerCase() === n.toLowerCase())) throw new ErroQuiz("Já tem alguém com esse nome. Escolha outro.");
  const j = { id, nome: n, token, pontos: 0, seq: 0, acertos: 0, r: null, antes: 0 };
  s.jogadores.push(j);
  return j;
}

const tempoDeLeitura = p => Math.min(8000, 3000 + p.texto.length * 25 + (p.imagem ? 1000 : 0));

function abrirPergunta(s, i, agora) {
  s.atual = i;
  s.fase = "lendo";
  s.inicio = agora;
  s.fim = agora + tempoDeLeitura(s.perguntas[i]);
  s.antigas = posicoes(s);
  for (const j of s.jogadores) j.r = null;
}

function abrirRespostas(s, agora) {
  s.fase = "respondendo";
  s.inicio = agora;
  s.fim = agora + s.perguntas[s.atual].tempo * 1000;
}

function fecharPergunta(s, agora) {
  const p = s.perguntas[s.atual];
  const contagem = p.opcoes.map(() => 0);
  let acertos = 0;
  for (const j of s.jogadores) {
    const r = j.r;
    if (!r) { j.seq = 0; continue; }
    contagem[r.op]++;
    r.certa = p.opcoes[r.op].certa;
    r.ganhou = r.certa ? valor(p, r.ms) : 0;
    j.pontos += r.ganhou;
    j.seq = r.certa ? j.seq + 1 : 0;
    if (r.certa) { j.acertos++; acertos++; }
  }
  s.resumo[s.atual] = { contagem, acertos, total: s.jogadores.length };
  s.fase = "resultado";
  s.inicio = agora;
  s.fim = 0;
}

// Na hora vale tudo; no último segundo, metade.
export function valor(p, ms) {
  const f = Math.min(1, Math.max(0, ms / (p.tempo * 1000)));
  return Math.round(PONTOS_MAX * (1 - f / 2)) * p.pontos;
}

export function responder(s, id, i, op, agora) {
  const j = s.jogadores.find(x => x.id === id);
  if (!j) throw new ErroQuiz("Você não está nesta sala.");
  if (s.fase !== "respondendo" || i !== s.atual || agora > s.fim) throw new ErroQuiz("O tempo desta pergunta acabou.");
  if (j.r) throw new ErroQuiz("Você já respondeu.");
  if (!Number.isInteger(op) || !s.perguntas[i].opcoes[op]) throw new ErroQuiz("Resposta inválida.");
  j.r = { op, ms: agora - s.inicio };
}

// Fecha a pergunta quando todo mundo que está conectado já respondeu.
export function talvezFechar(s, conectados, agora) {
  if (s.fase !== "respondendo") return false;
  if (!s.jogadores.some(j => j.r)) return false;
  if (s.jogadores.some(j => !j.r && conectados.has(j.id))) return false;
  fecharPergunta(s, agora);
  return true;
}

// Passa as fases que têm hora para acabar. Devolve true se mudou.
export function relogio(s, agora) {
  if (!s.fim || agora < s.fim) return false;
  if (s.fase === "lendo") abrirRespostas(s, agora);
  else if (s.fase === "respondendo") fecharPergunta(s, agora);
  else return false;
  return true;
}

// O botão "avançar" do apresentador. `de` é a fase que ele estava vendo: evita pular duas com toque repetido.
export function avancar(s, de, agora) {
  if (de !== s.fase) return false;
  if (s.fase === "espera") {
    if (!s.jogadores.length) throw new ErroQuiz("Espere alguém entrar para começar.");
    abrirPergunta(s, 0, agora);
  } else if (s.fase === "lendo") abrirRespostas(s, agora);
  else if (s.fase === "respondendo") fecharPergunta(s, agora);
  else if (s.fase === "resultado") {
    if (s.atual + 1 >= s.perguntas.length) encerrar(s);
    else { s.fase = "ranking"; s.fim = 0; }
  } else if (s.fase === "ranking") abrirPergunta(s, s.atual + 1, agora);
  else return false;
  return true;
}

export function encerrar(s) {
  s.fase = "fim";
  s.fim = 0;
}

// Mesmo quiz, mesma turma, pontos zerados.
export function reiniciar(s) {
  s.fase = "espera";
  s.atual = -1;
  s.fim = 0;
  s.resumo = [];
  s.antigas = null;
  for (const j of s.jogadores) Object.assign(j, { pontos: 0, seq: 0, acertos: 0, r: null });
}

export function classificacao(s) {
  return [...s.jogadores].sort((a, b) => b.pontos - a.pontos || b.acertos - a.acertos || a.nome.localeCompare(b.nome, "pt-BR"));
}

// Empatados em pontos dividem a mesma posição.
function posicoes(s) {
  const pos = {};
  let ultima = 0, pontos = null;
  classificacao(s).forEach((j, i) => {
    if (j.pontos !== pontos) { ultima = i + 1; pontos = j.pontos; }
    pos[j.id] = ultima;
  });
  return pos;
}

function perguntaPara(s, revelar) {
  const p = s.perguntas[s.atual];
  if (!p) return null;
  return {
    i: s.atual,
    tipo: p.tipo,
    texto: p.texto,
    imagem: p.imagem,
    tempo: p.tempo,
    pontos: p.pontos,
    // Durante a leitura as respostas ainda não saem do servidor.
    opcoes: s.fase === "lendo" ? null : p.opcoes.map(o => (revelar ? { texto: o.texto, certa: o.certa } : { texto: o.texto }))
  };
}

const revelada = s => s.fase === "resultado" || s.fase === "ranking" || s.fase === "fim";

function comum(s, agora) {
  return {
    titulo: s.titulo,
    fase: s.fase,
    total: s.perguntas.length,
    resta: s.fim ? Math.max(0, s.fim - agora) : 0,
    pergunta: perguntaPara(s, revelada(s))
  };
}

// O que a tela do apresentador recebe. Não leva a resposta certa antes da hora: a tela está na TV.
export function visaoTela(s, conectados, agora) {
  const v = comum(s, agora);
  const pos = posicoes(s);
  v.jogadores = classificacao(s).map(j => ({
    id: j.id, nome: j.nome, on: conectados.has(j.id), pontos: j.pontos, acertos: j.acertos, pos: pos[j.id],
    antes: s.antigas?.[j.id] ?? null, ganhou: revelada(s) ? j.r?.ganhou ?? 0 : 0
  }));
  v.responderam = s.jogadores.filter(j => j.r).length;
  if (revelada(s)) v.resultado = s.resumo[s.atual] || null;
  if (s.fase === "fim") v.resumo = s.perguntas.map((p, i) => (s.resumo[i] ? { texto: p.texto, ...s.resumo[i] } : null)).filter(Boolean);
  return v;
}

export function visaoJogador(s, id, agora) {
  const v = comum(s, agora);
  const j = s.jogadores.find(x => x.id === id);
  if (!j) return null;
  v.eu = { nome: j.nome, pontos: j.pontos, seq: j.seq, acertos: j.acertos, op: j.r ? j.r.op : null };
  v.pessoas = s.jogadores.length;
  if (revelada(s)) {
    v.eu.certa = j.r?.certa ?? false;
    v.eu.ganhou = j.r?.ganhou ?? 0;
    v.eu.pos = posicoes(s)[id];
  }
  return v;
}
