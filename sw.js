// Service worker do Um Jogo Casual.
// Guarda o app no aparelho para abrir sem internet (o Zodiac, o Lies, a Escadinha e o Vinte Dicas e a Vitrola em salas e o Conchavo, o Cem Noção e o De Primeira precisam de internet; a Vitrola e o De Primeira também precisam para tocar os trechos).
// Ao mudar qualquer arquivo do app, aumente a versão abaixo.
const VERSAO = "v33";
const CACHE = "jogo-casual-" + VERSAO;
const ARQUIVOS = [
  "./",
  "index.html",
  "home.css",
  "home.js",
  "musicas/base.js",
  "musicas/trechos.js",
  "musicas/pacotes.js",
  "musicas/previas.js",
  "zodiac/",
  "lies/",
  "esquenta/",
  "esquenta/acoes.js",
  "escadinha/",
  "escadinha/temas.js",
  "conchavo/",
  "vintedicas/",
  "vintedicas/cartas.js",
  "vintedicas/cartas-musica.js",
  "vitrola/",
  "vitrola/regras.js",
  "cemnocao/",
  "cemnocao/temas.js",
  "cemnocao/regras.js",
  "deprimeira/",
  "deprimeira/regras.js",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith("jogo-casual-") && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Páginas: tenta a rede primeiro (pega atualizações), cai para o cache sem internet.
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then(res => {
        // Cada página fica guardada no seu próprio endereço (home, Zodiac e Lies).
        if (res.ok && !res.redirected) { const copia = res.clone(); caches.open(CACHE).then(c => c.put(req, copia)); }
        return res;
      }).catch(async () => (await caches.match(req, { ignoreSearch: true })) || caches.match("index.html"))
    );
    return;
  }

  // Fontes do Google e arquivos do app: cache primeiro, atualiza em segundo plano.
  if (url.origin === location.origin || url.host.endsWith("fonts.googleapis.com") || url.host.endsWith("fonts.gstatic.com")) {
    e.respondWith(
      caches.open(CACHE).then(async c => {
        const salvo = await c.match(req);
        const rede = fetch(req).then(res => { if (res.ok || res.type === "opaque") c.put(req, res.clone()); return res; }).catch(() => salvo);
        return salvo || rede;
      })
    );
  }
});
