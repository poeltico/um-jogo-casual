# Um Jogo Casual

Jogos para a turma jogar na mesma sala, cada um no seu celular (ou passando um celular só).
É um app web instalável: abre no navegador e pode ir para a tela inicial do celular.

## Jogos

### Pabla
Cantarole uma música sem nenhuma palavra e faça seu time adivinhar o artista e o título.

- Modos: Clássico (em times, quem acerta continua), Uma vez por time (sugerido com mais de 15 pessoas), Corrida (cada um por si) e Blitz (10 músicas em 1 minuto, 1 ponto por acerto, 10 rodadas por time por padrão (dá para mudar na preparação); as músicas já tocadas não repetem neste celular).
- Carta com 3 músicas e 1 Desafio, que vale o dobro.
- 40 segundos por música, com apito quando faltam 15 (aí a coreografia está liberada).
- Artista vale 3, título vale 5. Vence quem chegar a 50 pontos.
- Funciona hoje no modo de celular único. Próximos passos: um celular por time e juiz por voz.

O plano completo do jogo está no documento do projeto.

### Zodiac
Jogo cooperativo de 2 a 5 pessoas, cada uma no seu celular: acendam as constelações de Escorpião, Touro, Leão, Virgem e Gêmeos, da estrela 1 à 5, sem ver as próprias cartas.

- Dicas gastam lunetas (8). Carta errada vira nuvem; na 3ª nuvem a partida acaba com 0 pontos.
- Antes de começar, cada celular pergunta quem está sentado à esquerda; a vez anda no sentido horário e quem criou a sala escolhe quem começa (ou sorteia).
- As cartas não mudam de lugar: a mais velha fica à esquerda, a nova entra à direita.
- Níveis: Fácil (o app lembra todas as dicas e anota o complemento, "não é 1"), Normal (só as cartas apontadas na última rodada) e Difícil (nada fica anotado). No Fácil e no Normal cada um pode anotar suas suspeitas.
- À prova de pizza: se alguém cai, a partida pausa para todos e volta quando todos reconectam.
- Página: `zodiac/index.html`. Servidor das salas: pasta `servidor/`.

### Lies
Jogo de blefe de 5 a 10 pessoas, cada uma no seu celular (modo básico: Resistência contra Espiões).

- Cada celular mostra o próprio papel; os espiões veem quem são os outros espiões.
- O líder monta a equipe no celular dele, todos votam escondido e os votos aparecem juntos no final. Empate rejeita; 5 rejeições seguidas dão a vitória aos espiões.
- Na missão, só a equipe joga Sucesso ou Fracasso (a Resistência não consegue jogar Fracasso). As cartas são embaralhadas e viradas uma a uma; o servidor nunca guarda quem jogou o quê.
- Opção da sala: histórico de votações e equipes (ligado ou desligado). No fim aparece tudo de qualquer jeito.
- A liderança anda no sentido horário: antes de começar, cada um responde quem está à sua esquerda.
- À prova de pizza: se alguém cai, a partida pausa para todos.
- Página: `lies/index.html`. Servidor das salas: pasta `servidor-lies/` (Worker `lies-salas`, https://lies-salas.poeltico.workers.dev).

### Esquenta
Jogo de festa com um celular só, que fica com a plateia.

- Quem adivinha não vê a tela. O celular mostra uma ação (por exemplo, "rolar no chão") para o resto da turma.
- Quem adivinha se mexe e fala palpites. A plateia não fala: grita e aplaude quando chega perto (quente), vaia quando se afasta (frio).
- Modo Competitivo: de 2 a 4 equipes. A plateia escolhe Fácil, Médio ou Difícil (ou o app sorteia). Pontos no primeiro segundo: 10, 20 e 30; o valor cai em linha reta até 30% no fim do tempo. Tempo acabou ou desistiram: zero. 3 minutos por vez (1, 2, 3 ou 4 min), 5 vezes por equipe (3, 5, 8 ou 10), 1 pulo por vez (0 a 3).
- Modo Casual: sem equipes e sem pontos. O celular passa de pessoa em pessoa, a ação é sorteada sem mostrar o nível, pular é à vontade e o tempo pode ser 1, 2 ou 3 min ou sem limite.
- Antes de tocar em Valendo, trocar a ação é grátis. As ações não repetem na partida, e o celular evita as que já mostrou antes.
- Página: `esquenta/index.html`. Ações: `esquenta/acoes.js` (206 ações, cada uma `"texto|F"`, `"|M"` ou `"|D"`). Os valores de tempo e pontos ficam no topo do script, em `PONTOS`, `MINIMO` e `TEMPO_PADRAO`.

### Escadinha
Jogo de palpites de 2 a 20 pessoas: uma pessoa ordena 5 itens de um tema do jeito dela, do 1º ao 5º degrau, e a turma tenta adivinhar a ordem.

- Cada um no seu celular: quem sobe a escada ordena escondido; os outros montam o palpite no próprio celular. Revela sozinho quando todos terminam (quem sobe ou quem criou a sala pode revelar antes).
- Pontos: 1 por item no degrau certo; os 5 certos valem 8 (bônus de 3). Quem subiu ganha a média dos pontos da turma, arredondada.
- A vez roda pela lista da sala (quem começa é sorteado) até cada um subir 2 vezes (1, 2 ou 3, a sala escolhe). Vence quem tiver mais pontos.
- Quem sobe pode trocar o tema ou escrever um. Quem criou a sala pode pular a vez de quem sumiu, desfazer a revelação, corrigir o placar e encerrar.
- Um celular só (sem internet): quem sobe ordena escondido e entrega o celular; a turma monta um palpite só, conversando, e soma pontos em equipe.
- Página: `escadinha/index.html`. Temas: `escadinha/temas.js` (220 temas com 7 ou 8 itens; o app sorteia 5 a cada vez). Servidor das salas: pasta `servidor-escadinha/` (Worker `escadinha-salas`).

### Conchavo
Jogo de blefe de 2 a 8 pessoas, cada uma no seu celular: intriga na cidade, vence o último com aliado.

- Cada um começa com 2 aliados escondidos e 2 moedas. Personagens: Prefeito (imposto +3, bloqueia vaquinha), Fofoqueira (boato: paga 3 e alguém perde um aliado), Advogada (bloqueia boato), Agiota (cobra 2 moedas de alguém, bloqueia cobrança) e Cartomante (troca aliados com o baralho, bloqueia cobrança). Baralho com 3 de cada (4 de cada com 7 ou 8 pessoas).
- Qualquer um pode Trabalhar (+1), pedir Vaquinha (+2) ou armar um Escândalo (paga 7, alguém perde um aliado; obrigatório com 10 moedas ou mais).
- Ações de personagem podem ser blefe; qualquer um toca em "Duvido!". Quem estava certo faz o outro perder um aliado; quem mostrou a carta pega outra do baralho. O boato pego no blefe devolve as 3 moedas.
- A ação só segue quando todos respondem (Duvido, Bloquear ou Deixar passar). Com 2 pessoas, quem começa tem 1 moeda.
- Página: `conchavo/index.html`. Servidor das salas: pasta `servidor-conchavo/` (Worker `conchavo-salas`, 14 testes das regras).

### Vinte Dicas
Jogo de adivinhação de 2 a 16 pessoas: descubra a pessoa, o personagem, o lugar ou a coisa da carta.

- Cada carta tem 20 dicas escondidas atrás dos números 1 a 20, embaralhadas: umas 8 difíceis, umas 9 médias e só 3 que entregam a resposta.
- A cada carta, uma pessoa é o narrador: só ela vê a resposta e as dicas fechadas, e marca no celular se o chute acertou.
- Na sua vez, a pessoa escolhe um número, a dica abre para todos e ela chuta em voz alta (ou passa). Errou, a vez anda.
- Pontos: 21 menos as dicas abertas (com 1 dica, 20 pontos; com 20, 1). Ninguém acertou depois das 20, ninguém pontua.
- A narração roda pela lista até cada um narrar 2 cartas (1, 2 ou 3, a sala escolhe). Vence quem tiver mais pontos.
- Dois baralhos: o Clássico (pessoas, personagens, lugares e coisas) e o Musical (músicas e artistas; as dicas lembram a letra sem citá-la, e na música basta acertar o título). Dá para jogar com um, com o outro ou com os dois juntos.
- Um celular só (sem internet): o celular fica com o narrador, que lê as dicas em voz alta; dá para jogar em times.
- Página: `vintedicas/index.html`. Cartas: `vintedicas/cartas.js` (200 cartas, temas mais retrô; cada uma `"cat|resposta|20 dicas"`, as 8 primeiras difíceis, as 9 seguintes médias e as 3 últimas fáceis; acrescentar no fim). Baralho Musical: `vintedicas/cartas-musica.js` (232 cartas: 78 músicas `"M|#número na base|20 dicas"` e 154 artistas e bandas `"A|nome|20 dicas"`; o número da carta é 10000 + a posição; acrescentar no fim). Servidor das salas: pasta `servidor-vintedicas/` (Worker `vinte-dicas-salas`, 15 testes das regras).

### Vitrola
Jogo de linha do tempo musical de 2 a 10 pessoas: toca um trecho de música sem o nome e cada um encaixa na sua linha, da mais antiga para a mais nova.

- Cada um começa com uma música aberta (com o ano) e 2 discos. Vence quem juntar 10 músicas primeiro (8, 10 ou 12, a sala escolhe).
- Na vez, toca um trecho de 30 s da prévia do iTunes, sem nome, artista nem ano. A pessoa escolhe o lugar na linha dela. Acertou, a música fica com ela; errou, sai do jogo. Ano igual vale dos dois lados.
- Contestar: quem acha que a pessoa errou paga 1 disco e escolhe outro lugar na linha dela. Se ela errou e quem contestou acertou, a música vai para a linha de quem contestou (vale quem contestou primeiro).
- Falar o nome e o artista antes de revelar vale 1 disco (a mesa confere; máximo 5). Discos servem para trocar a música da vez (1) ou levar a música sem arriscar (3).
- Músicas: só os grandes hits da base única (nível `G`, coisas de conhecimento geral), filtráveis em brasileiras ou internacionais e por época. No sorteio as épocas se revezam, com os anos 2000 saindo o dobro. Se a prévia não tocar, o app pede o endereço novo ao iTunes pelo id e, em último caso, abre a música no YouTube.
- Um celular só: o celular fica no meio da roda e toca para todos; quem contesta escolhe o lugar no mesmo celular.
- Página: `vitrola/index.html`. Regras: `vitrola/regras.js` (usadas pela página e pelo servidor). Músicas: pasta `musicas/`. Servidor das salas: pasta `servidor-vitrola/` (Worker `vitrola-salas`, 19 testes das regras).

### Cem Noção
Jogo cooperativo de 2 a 10 pessoas: cada carta tem um número secreto de 1 a 100, o dono dá um exemplo do tema que valha aquilo e a turma monta uma fila só, do menor para o maior.

- Cada um no seu celular: a fila aparece igual para todos e cada pessoa arrasta só as próprias cartas. Nas dos outros, dá para sugerir "mais para cima" ou "mais para baixo". Quando todos fecham o lugar, os números aparecem um a um. Mover uma carta reabre todo mundo.
- 5 rodadas. Cada carta fora do lugar custa 1 vida (conta o mínimo de cartas que precisariam sair para a fila ficar certa); fila perfeita devolve 1. Chegou ao fim com vida, a turma vence.
- Cartas por pessoa: 3 com 2 pessoas, 2 com 3 ou 4, 1 com 5 ou mais. As vidas vão de 3 (5 cartas) a 11 (10 cartas), calibradas por simulação.
- Modo Normal: 200 temas em 5 categorias. Modo Extremo: 32 temas em que a pessoa faz a cena em vez de dar um exemplo. Também dá para escrever um tema na hora.
- Números folgados (5 ou mais de distância) ou apertados (podem ser vizinhos).
- Quem criou a sala pode mover, fechar ou jogar sem quem caiu.
- Um celular só (sem internet): cada um olha seu número e passa o celular; depois a turma arrasta tudo junto.
- Página: `cemnocao/index.html`. Regras: `cemnocao/regras.js` (usadas pela página e pelo servidor). Temas: `cemnocao/temas.js` (`"categoria|tema|o que vale 1|o que vale 100"`; acrescentar no fim). Servidor das salas: pasta `servidor-cemnocao/` (Worker `cemnocao-salas`, 19 testes das regras).

### De Primeira
Jogo de adivinhar a música ouvindo o mínimo possível, de 1 a 16 pessoas.

- Toca 1 segundo. Quem não sabe passa, e o trecho cresce: 2, 5, 10 e 30 segundos. Valem 10, 8, 5, 3 e 1 ponto. Um palpite por trecho.
- A resposta é escolhida numa busca por música ou artista (a base inteira aparece na busca), então o app confere sozinho. Artista certo com música errada, o app avisa; título certo com outro artista (regravação) não gasta o palpite.
- Cada um no seu celular: o som sai no celular de quem criou a sala (os outros podem ligar o som também), todos respondem escondido e todo mundo que acertar pontua. O trecho cresce quando todos responderam; quem criou a sala pode avançar sem esperar.
- Um celular só: quem souber toca no próprio nome e responde; só o primeiro que acertar pontua. Dá para jogar em times ou sozinho.
- 10 músicas por partida (5, 10, 15 ou 20). Empate: quem acertou mais com 1 segundo, depois com 2, e assim por diante.
- Músicas: as da base que têm prévia no iTunes, em Grandes hits (nível `G`) ou Mais difícil (todos os hits), por origem e época. A prévia é um trecho de 30 s escolhido pela Apple, nem sempre o começo da música.
- O trecho é cortado no aparelho com o tamanho exato, pulando o silêncio do começo.
- Página: `deprimeira/index.html`. Regras: `deprimeira/regras.js` (usadas pela página e pelo servidor; tempos e pontos em `TEMPOS` e `PONTOS`). Servidor das salas: pasta `servidor-deprimeira/` (Worker `deprimeira-salas`, 16 testes das regras).

## Arquivos

| Arquivo | Para quê |
| --- | --- |
| `index.html` | Lista de jogos (`JOGOS`), Pabla, regras e nomes dos pacotes de músicas |
| `home.js`, `home.css` | Página inicial: hero com o labirinto, lista de jogos, jeitos de jogar e instalação |
| `musicas/` | Base única de músicas, usada pelo Pabla, pela Vitrola, pelo De Primeira e pelo Vinte Dicas (ver Músicas, abaixo) |
| `zodiac/index.html` | O Zodiac (telas do jogo; fala com o servidor das salas) |
| `servidor/` | Worker da Cloudflare com as salas do Zodiac (Durable Objects) e os testes das regras |
| `lies/index.html` | O Lies (telas do jogo; fala com o servidor das salas) |
| `servidor-lies/` | Worker da Cloudflare com as salas do Lies (Durable Objects) e os testes das regras |
| `esquenta/index.html` | O Esquenta (quente ou frio, celular único) |
| `esquenta/acoes.js` | Banco de ações do Esquenta |
| `escadinha/index.html` | A Escadinha (telas do jogo; fala com o servidor das salas) |
| `escadinha/temas.js` | Banco de temas da Escadinha |
| `servidor-escadinha/` | Worker da Cloudflare com as salas da Escadinha (Durable Objects) e os testes das regras |
| `conchavo/index.html` | O Conchavo (telas do jogo; fala com o servidor das salas) |
| `servidor-conchavo/` | Worker da Cloudflare com as salas do Conchavo (Durable Objects) e os testes das regras |
| `vintedicas/index.html` | O Vinte Dicas (telas do jogo; fala com o servidor das salas) |
| `vintedicas/cartas.js` | Cartas do Vinte Dicas (baralho Clássico) |
| `vintedicas/cartas-musica.js` | Cartas do baralho Musical do Vinte Dicas |
| `servidor-vintedicas/` | Worker da Cloudflare com as salas do Vinte Dicas (Durable Objects) e os testes das regras |
| `vitrola/index.html` | A Vitrola (telas do jogo e toca-discos; fala com o servidor das salas) |
| `vitrola/regras.js` | Regras da Vitrola, as mesmas na página e no servidor |
| `servidor-vitrola/` | Worker da Cloudflare com as salas da Vitrola (Durable Objects) e os testes das regras |
| `cemnocao/index.html` | O Cem Noção (telas do jogo; fala com o servidor das salas) |
| `cemnocao/regras.js` | Regras do Cem Noção, as mesmas na página e no servidor |
| `cemnocao/temas.js` | Banco de temas do Cem Noção |
| `servidor-cemnocao/` | Worker da Cloudflare com as salas do Cem Noção (Durable Objects) e os testes das regras |
| `deprimeira/index.html` | O De Primeira (telas do jogo e som; fala com o servidor das salas) |
| `deprimeira/regras.js` | Regras do De Primeira, as mesmas na página e no servidor |
| `servidor-deprimeira/` | Worker da Cloudflare com as salas do De Primeira (Durable Objects) e os testes das regras |
| `manifest.webmanifest` | Nome, cores e ícones para instalar na tela inicial |
| `sw.js` | Guarda o app no aparelho para abrir sem internet |
| `icons/` | Ícones do app |
| `_headers` | Regras de cache do Cloudflare Pages |

## Músicas

Todas as músicas do app ficam numa base só, na pasta `musicas/`. Cada música aparece uma vez, com um número que nunca muda, e os jogos apontam para ele. Corrigir um título, um artista ou um ano lá corrige em todos os jogos.

| Arquivo | O que guarda |
| --- | --- |
| `musicas/base.js` | A lista: `"número|Artista|Título|origem|ano|nível"` |
| `musicas/trechos.js` | Trecho da letra de cada música (no máximo duas frases) |
| `musicas/previas.js` | Id e prévia de 30 s no iTunes |
| `musicas/pacotes.js` | Quais músicas estão em cada pacote do Pabla |
| `musicas/conferir.mjs` | Confere tudo: repetidas, números errados, campos faltando |

Quem usa o quê:

- **Pabla**: as músicas dos pacotes, com o trecho da letra. Música que está em dois pacotes escolhidos entra uma vez só.
- **Vitrola**: só os grandes hits (nível `G`), com ano e prévia. Os níveis são `G` (grande hit, conhecimento geral), `H` (hit) e `F` (de fã); no Pabla, `G` e `H` contam como hits.
- **De Primeira**: grandes hits ou todos os hits que têm prévia.
- **Vinte Dicas**: as cartas de música em `vintedicas/cartas-musica.js` apontam para o número (`#12`); as dicas ficam na carta.

Para acrescentar uma música:

1. Ponha a linha no fim de `musicas/base.js`, com o próximo número. Se for nível `G`, com ano, já entra na Vitrola.
2. Se tiver, acrescente o trecho em `trechos.js` e a prévia em `previas.js`, com o mesmo número.
3. Para entrar no Pabla, ponha o número no fim do pacote em `pacotes.js`.
4. Rode `node musicas/conferir.mjs`.

Um jogo novo de música carrega `musicas/base.js` (e os outros arquivos que precisar) e usa `MUSICA[número]`.

## Publicar

O app está no Cloudflare Pages: https://um-jogo-casual.pages.dev

Cada envio para a branch `main` publica sozinho, sem etapa de build (os arquivos da raiz são servidos como estão).
Branches diferentes de `main` ganham um link de prévia próprio.

Depois de mudar algum arquivo do app, aumente `VERSAO` em `sw.js` para os celulares baixarem a versão nova.

## Servidor das salas (Zodiac)

O Zodiac precisa que os celulares conversem. Cada sala é um Durable Object no Worker `zodiac-salas`,
publicado em https://zodiac-salas.poeltico.workers.dev (plano gratuito da Cloudflare).

```bash
cd servidor
npm install
npm test                      # regras do jogo
npx wrangler dev              # servidor local em http://localhost:8787
node test/integracao.mjs      # partida de ponta a ponta contra o servidor local
npx wrangler deploy           # publica o Worker (precisa estar logado na Cloudflare)
```

O site continua no Cloudflare Pages. A página do Zodiac usa o servidor local quando aberta em `localhost`,
e aceita `?servidor=URL` para testar outro endereço. O Worker só aceita pedidos do site e de `localhost`.

## Servidor das salas (Lies)

```bash
cd servidor-lies
npm install
npm test                  # regras do jogo
npx wrangler dev          # servidor local em http://localhost:8787 (a página usa ele quando aberta em localhost)
npx wrangler deploy       # publica o Worker lies-salas
```

A página aceita `?servidor=URL` para testar outro endereço. O Worker só aceita pedidos do site e de `localhost`.

## Servidor das salas (Conchavo)

```bash
cd servidor-conchavo
npm install
npm test                  # regras do jogo
npx wrangler dev          # servidor local em http://localhost:8787 (a página usa ele quando aberta em localhost)
npx wrangler deploy       # publica o Worker conchavo-salas
```

## Servidor das salas (Vinte Dicas)

```bash
cd servidor-vintedicas
npm install
npm test                  # regras do jogo
npx wrangler dev          # servidor local em http://localhost:8787 (a página usa ele quando aberta em localhost)
npx wrangler deploy       # publica o Worker vinte-dicas-salas
```

## Servidor das salas (Vitrola)

```bash
cd servidor-vitrola
npm install
npm test                  # regras do jogo (vitrola/regras.js)
npx wrangler dev          # servidor local em http://localhost:8787 (a página usa ele quando aberta em localhost)
npx wrangler deploy       # publica o Worker vitrola-salas
```

## Servidor das salas (Cem Noção)

```bash
cd servidor-cemnocao
npm install
npm test                  # regras do jogo (cemnocao/regras.js)
npx wrangler dev          # servidor local em http://localhost:8787 (a página usa ele quando aberta em localhost)
npx wrangler deploy       # publica o Worker cemnocao-salas
```

## Servidor das salas (De Primeira)

```bash
cd servidor-deprimeira
npm install
npm test                  # regras do jogo (deprimeira/regras.js)
npx wrangler dev          # servidor local em http://localhost:8787 (a página usa ele quando aberta em localhost)
npx wrangler deploy       # publica o Worker deprimeira-salas
```
