# Super Fulanov — contexto para o Claude Code

> Arquivo de passagem de bastão entre máquinas: lido automaticamente pelo Claude Code ao abrir o repositório.
> Atualize a seção **Estado atual** ao fim de cada sessão.

## Como trabalhar neste projeto

- **Idioma:** português do Brasil em tudo (chat, planos, commits, comentários de código).
- Respostas curtas; o que importa no começo. Código + 1-2 frases de resumo.
- **Commit/push só quando o usuário pedir.** Um commit por etapa, mensagem em pt-BR no estilo `feat: ...`.
- Problema encontrado fora do pedido: expor e dar opções; só corrigir com autorização.
- Deploy, push forçado e mudanças de configuração do GitHub pedem licença. Merge de PR é sempre do usuário.
- Antes de dar algo por pronto: `npx tsc --noEmit` e `pnpm build` sem erros. Nada do jogo é testado automaticamente; o usuário testa no navegador.
- Edições com `node -e`/heredoc: cuidado com `\n` dentro de strings (já quebrou literais); prefira as ferramentas Edit/Write.

## O jogo

Metroidvania 2D original em pixel art (o herói é o Fulanov), com dois modos:
- **Campanha:** salas em circuito (room-01 → 02 → 03 → 04 → 06 → 01; room-05 é secreta, só com pulo duplo), power-ups permanentes, estações de save, inimigos (Crawler).
- **PvP:** arena-01 (100×60 blocos), deathmatch até 4 jogadores online P2P, 15 frags ou 10 min; itens que reaparecem, 9 armas, power-ups. Também há **TREINO** (alvos parados, munição infinita) e **PVP → SOLO** (arena com alvos).

Tudo é original: nomes de armas próprios (Serra, Metralhadora, Escopeta, Lança-granadas, Lança-foguetes, Raio, Trilho, Plasma, Desintegrador). Não copiar nomes/arte de jogos existentes.

## Stack e comandos

- Phaser 4.2.1 (arcade physics), Vite, TypeScript, **pnpm**. Multiplayer: PeerJS 1.5.5 (WebRTC) com o servidor público de sinalização do PeerJS → o site é 100% estático.
- `pnpm dev` (local) · `pnpm dev --host` (testar em 2 PCs da mesma rede) · `pnpm build` (gera `dist/`) · `pnpm gen:assets` (regera tileset e mapas a partir de `scripts/gen-placeholder-assets.mjs`).
- Testar multiplayer: 2 abas → PVP → CRIAR PARTIDA numa, ENTRAR COM CÓDIGO (ou link `?sala=ABCD`) na outra. `?lag=150` na URL simula latência.
- `vite.config.ts` usa `base: './'` (funciona em subpasta, ex.: GitHub Pages).

## Mapa do código (`src/`)

- `config.ts` — resolução interna 320×180, `ZOOM` (canvas até 1920×1080, zoom inteiro), `ARENA_ZOOM`, constantes do jogador.
- `art/sprites.ts` — pixel art em grades de caracteres → texturas (Fulanov e 4 trajes/cores, armas, itens, orbes de power-up).
- `data/weapons.ts` (armas + balanceamento + sorteio por raridade), `data/items.ts` (itens da arena, power-ups), `data/rooms.ts`.
- `combat/` — `Combat` (disparos hitscan/projétil/feixe/corpo a corpo, splash, tiro na cabeça ×2, emite `hit`/`visual`), `Arsenal`, `Vitals` (vida + armadura que absorve 2/3), `visuals.ts` (efeitos serializáveis para a rede), `types.ts`.
- `entities/` — `Player` (só depende de `InputState`; `authority=false` = só previsão no cliente), `RemotePlayer` (interpolado 100 ms), `Missile`, `Pickup`, `Dummy`, `Crawler`.
- `net/` — `protocol.ts` (mensagens, input empacotado com sequência, snapshot), `Peer.ts` (`NetHost`/`NetClient`, código de sala de 4 letras).
- `scenes/` — Boot, Preload, Title, Game (campanha), Lobby, Training, Arena (modos solo/host/client), UI (HUD, minimapa), Pause, GameOver, Score.
- `systems/` — `Input` (teclado + mouse), `Audio` (WebAudio sintetizado), `Minimap` (névoa na campanha, mapa do mundo montado pelas portas), `Rooms`, `Save`/`State`, `Profile` (nome/cor no PvP), `Fx`, `Juice`.
- `ui/` — `Menu` (teclado + mouse), `hud.ts`, `controls.ts` (texto de ajuda), `arenaControls.ts`.

### Rede (host autoritativo)
Host simula tudo e manda snapshot a 20 Hz + eventos por frame. Cliente manda input a cada frame (com número de sequência), prevê o próprio movimento e corrige comparando com a posição prevista **naquele input** (o host devolve o último processado); outros jogadores interpolados. Host avisa dano real com evento `hurt` (som/tremida + empurrão). Sem servidor TURN: algumas redes não conectam.

### Controles
A/D mover · W/Espaço pular · S agachar · mouse mira, clique atira · 1-9, Q/E ou roda trocam arma · ESC pausa · **M mapa** · **N som** · TAB placar (PvP).

## Estado atual (2026-12-01)

- Etapas 1-13 implementadas (MVP da campanha + fase 2 PvP). A **Etapa 13 (polimento PvP) ainda não foi testada no navegador** pelo usuário, e o multiplayer (Etapa 12) também não foi testado com 2 abas.
- **Histórico git recomeçado de propósito** (os commits antigos usavam a conta do trabalho): há um único commit inicial com a conta pessoal. O repositório local tem identidade própria (`git config` local: nome "Rafael VilaVeras", e-mail noreply do GitHub); a configuração global da máquina do trabalho é outra, não mexer nela.
- O push para `origin` (`rafaelvilaveras/super-fulanov`, público) pode ainda não ter sido feito: conferir com `git status` / `git log origin/main`.
- Itens da Etapa 13 a conferir no teste: nome/cor no lobby, arte dos itens, proteção de 1,5 s ao renascer, avisos de morte, balanceamento das armas, Desintegrador (1 tiro, mata com 1 acerto, explosão r96 que pega o atirador), explosões pegando o atirador com dano inteiro, munição infinita no treino, tiro na cabeça, minimapa (canto) + mapa do mundo (M), correção do tremor de tela do cliente, SAIR no título / pausa.

## Próximos passos

1. **Identidade git:** numa máquina nova, conferir `git config user.email` neste repo; deve ser `99142762+rafaelvilaveras@users.noreply.github.com` (nunca um e-mail corporativo).
2. **Push** para `origin main`, se ainda não foi feito. Se o login salvo no Windows for de outra conta, apontar o remoto com o usuário: `git remote set-url origin https://rafaelvilaveras@github.com/rafaelvilaveras/super-fulanov.git`.
3. **Deploy (Etapa 8)** — pendente de ok do usuário. Plano: GitHub Pages via GitHub Actions (workflow com pnpm install → `pnpm build` → `actions/upload-pages-artifact` com `dist/` → `actions/deploy-pages`; em Settings → Pages, Source = GitHub Actions). Opcional: separar o Phaser num chunk próprio (`build.rollupOptions.output.manualChunks`); o JS hoje tem ~1,5 MB.
4. Testar multiplayer entre redes diferentes depois do deploy.

## Decisões em aberto (perguntar ao usuário)

- O Blaster também é a arma da campanha: com o rebalanceamento o Crawler morre com 5 tiros (eram 3). Manter ou separar um Blaster só da arena?
- Mapa do mundo: o circuito não fecha geometricamente; a ligação room-03 → room-04 aparece "quebrada" no mapa. Deixar ou mudar a geometria das salas?
- Raio da explosão do Desintegrador (96 px): conferir no jogo se não pega a sala inteira.
