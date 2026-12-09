# Super Fulanov — próximos passos

> Atualizado em 2026-12-04. Ler junto com o `CLAUDE.md` (estado do código e regras de trabalho).
> Plano completo da fase 3: `~/.claude/plans/nome-super-fulanov-resolu-o-concurrent-micali.md` (só existe na máquina do trabalho; o essencial está aqui).
> Regra de trabalho: **todo item visual novo ganha 3 versões numa página de comparação** (scratchpad) antes de entrar no repo, salvo quando o usuário dispensar.

## RETOMAR AQUI (2026-12-04)

Tudo compila (`npx tsc --noEmit` e `pnpm build` ok), **nada testado no navegador e nada commitado** desde a Etapa 13.

**Em andamento — inimigos novos e dificuldade por fase** (pedido: "distribuir melhor os inimigos, aumentando a dificuldade por fase; mais variedade; zumbis que atiram e derrubam munição"):
- Feito: 5 inimigos novos com arte (`scripts/art/monsters.mjs`), dados (`src/data/monsters.ts`) e IA (`src/entities/enemies/Undead.ts`), registrados em `enemies/index.ts`, `MONSTER_FRAMES` e `anims.ts`:
  - `gunner` Morto Atirador (escopeta, derruba `d-shotgun`)
  - `sentry` Sentinela Morta (rajada de metralhadora, derruba `d-mg`)
  - `herald` Arauto da Ruína (foguete lento, derruba `d-rocket`)
  - `fallen` Cavaleiro Caído (escudo bloqueia 80% de frente, golpe de espada; 50% de chance de `health25`)
  - `wraith` Espectro (voa, orbe arcano; derruba `d-plasma`)
- Feito: munição pequena `d-*` em `src/data/items.ts`; `EnemyContext.drop` + `GameScene.addPickup` (itens da fase e os derrubados).
- **Feito em 2026-12-06:** novos distribuídos nos mapas seguindo a curva abaixo (trocas nos pontos já validados + alguns extras); o `bestiario` agora tem os 10 monstros (`?mapa=bestiario`).
- **Falta:**
  1. ~~Colocar os novos nos mapas e redistribuir~~ (feito). Curva usada:
     - fase 1: larva, carniçal, carcaça, atirador;
     - fase 2: + sentinela, cuspidor, 1–2 brutamontes;
     - fase 3: + cavaleiro caído;
     - fase 4: + arauto, enxames de carcaça;
     - fase 5: + espectro;
     - fase 6: todos os pesados;
     - fase 7: antessala mista.
  2. (Opcional) Multiplicador de vida/dano por fase (ex.: vida ×(1 + 0,08·(fase−1))) aplicado ao criar o inimigo na `GameScene`.
  3. Testar no jogo: mira e alcance dos atiradores, bloqueio do escudo, espectro voando, munição caindo.

**Depois, em ordem:**
1. **Testar no navegador** tudo desta sessão (ver "Como testar"): iluminação, tileset, projéteis/explosões, as 7 fases, as arenas novas e o FPS.
2. **Commits por etapa** (só quando o usuário pedir) + **push**. Sem push, a outra máquina não recebe nada disto.
3. **Etapa 22:**
   - ~~música e sons~~ (feito 2026-12-06, versão 2 "Ritual de guerra"; falta testar e ajustar volumes);
   - tela final da campanha (a saída do covil não leva a lugar definido);
   - título e pausa no tema novo;
   - balanceamento.
4. **Deploy** no GitHub Pages (pede licença).

**Feito nesta sessão (2026-12-04), tudo aguardando teste:**
- iluminação (`Lighting.ts`);
- tileset em volume (mistura das plantas 3 e 2);
- projéteis versão B (`projectileLook.ts`);
- tiros instantâneos e explosões novos;
- campanha de 7 fases (`CAMPAIGN` em `data/rooms.ts`);
- chefes imunes a golpe fatal;
- lava visível;
- arenas `ruinas`/`profunda` com seleção de MAPA no lobby e crédito de queda;
- contador de FPS no HUD.

## Onde paramos

Etapas 14 a 19 da fase 3 estão implementadas (escala ×2, arte, tileset e mecânicas de nível, inimigos + chefe, gore, save v2 + fim de fase), mais a arte no **estilo B "realista sujo"** (`scripts/art/volume.mjs`) e os braços com cinemática inversa (`src/entities/ArmRig.ts`). O usuário testou até a Etapa 17 e aprovou; **18 em diante e a arte nova ainda não foram testadas no navegador**. Nada foi commitado desde a Etapa 13 (ver "Commits").

## 1. Iluminação em volta das tochas (implementada 2026-12-04, aguardando teste)

Feita em `src/systems/Lighting.ts` (escuridão numa RenderTexture redesenhada no `FOLLOW_UPDATE` da câmera, `renderMode` `all`; buracos com a textura `light` em modo ERASE). Tochas registram a luz em `addTorch`; halo do jogador (`followPlayer`); clarões de tiro, feixe e explosão em `visuals.ts`. Escuridão 0.62 na campanha, 0.35 no treino/arena (`DARKNESS`). Testar em `?mapa=teste`. Abaixo, a especificação original.

O usuário escolheu a iluminação da **página de comparação dos tilesets** (a que tinha o botão "Iluminação: tochas"). Reproduzir no jogo:

- **Escuridão** sobre o mundo: cor `0x040308`, alpha **0.62** (campanha). Treino e arenas PvP mais claros (sugestão: 0.3–0.4).
- **Buracos de luz** em volta de cada tocha: gradiente radial apagando a escuridão, raio **~150 px**, tremulando (`raio × (1 + sin(t/90) × 0.04)`).
- **Brilho quente aditivo** por cima: laranja `rgba(255,140,40,0.22)` no centro → 0, raio **~90 px** (as tochas já têm um brilho ADD em `addTorch`, em `src/entities/LevelProps.ts`; ajustar para ficar acima da escuridão).
- Extra combinado: **halo pequeno no jogador** (~70 px) para ele nunca sumir; clarões curtos de disparo e explosão (opcional).
- HUD (cena UI) não escurece.

Como implementar (decidido):
- `src/systems/Lighting.ts`: uma RenderTexture do tamanho da área visível (`cam.width / cam.zoom`), no mundo, reposicionada em `cam.worldView` a cada quadro; `fill(cor, alpha)` e `erase()` com uma imagem de gradiente radial (textura nova `light` em `src/art/levelArt.ts`, gradiente mais suave que o `glow`) para cada luz visível. Profundidade entre o mundo e os efeitos (ex.: depth 8; gibs/gotas estão em 9).
- **Momento de redesenhar:** depois que a câmera calcula a posição do quadro, senão a luz atrasa um quadro quando o jogador anda. No Phaser 4, `Camera.preRender` faz o follow e emite `FOLLOW_UPDATE` (ver `node_modules/phaser/src/cameras/2d/Camera.js`, ~L640); confirmar se `worldView` já está atualizado nesse evento (senão, usar o evento de pré-render da câmera/cena e calcular a vista a partir de `scrollX/scrollY`).
- Luzes vindas do mapa: as tochas (`room.level.torches`). Luzes dinâmicas: jogador (follow) e flashes (`Combat` → visual `shot`/`boom`, com tempo de vida).
- Ligar em `GameScene`, `TrainingScene` e `ArenaScene` (cliente também, pois é só visual).

## 2. Tileset no estilo B (feito 2026-12-04, aguardando teste)

Escolha do usuário: mistura das versões 3 (pedra lavrada 16×16, cinta de ferro forjado, cantoneira, viga de madeira com braçadeiras) e 2 (ferrugem escorrendo, fuligem, cantos lascados, madeira podre). `scripts/art/tileset.mjs` agora sombreia por altura → normal (`shadeTile`); `pnpm gen:assets` regera. Texto original abaixo.


O tileset da dungeon (`scripts/art/tileset.mjs`, versão B "Fortaleza enferrujada") ainda é arte plana e destoa dos personagens/monstros. Refazer as 14 peças no estilo volumétrico de `volume.mjs` (mesmos ids em `src/data/tiles.ts`). Fazer junto com a iluminação (definem o visual dos mapas).

## 2b. Projéteis no estilo B (feito 2026-12-04, aguardando teste)

Versão B escolhida (sólido + brilho e rastro): sprites em `scripts/art/projectiles.mjs` (`pnpm gen:sprites` → `proj-*.png`, 2 quadros), brilho aditivo, luz na escuridão e rastro por tipo em `src/entities/projectileLook.ts` (Missile e projéteis fantasma do cliente). A onda de choque não gira mais de cabeça para baixo quando vai para a esquerda. Tiros instantâneos no mesmo estilo (`visuals.ts`: traçante da Metralhadora, bagos da Escopeta, Trilho com espiral, Raio com ramificações, todos com brilho e luz) e explosões novas (`Fx.explosion`: clarão, bola de fogo, anel, fumaça, fagulhas).

## 3. Etapa 20 — campanha de 7 fases (feita 2026-12-04, aguardando teste)

Pedido do usuário: ~7 fases, todas as armas acessíveis, Desintegrador sem golpe fatal no chefe. `CAMPAIGN` (`src/data/rooms.ts`): 1 cripta (Serra, Escopeta) → 2 masmorras (Metralhadora, Lança-granadas, paredes rachadas) → 3 catedral (Raio, Trilho, pulo duplo, olho rúnico pela grade) → 4 fosso (Lança-foguetes, abismos, jump pads até a ponte da chave de sangue) → 5 fundicao (Plasma, lava visível `addLava`, olho rúnico atrás de janela de grade) → 6 claustro (Desintegrador, laje rachada, chave de osso, poço com alavanca) → 7 covil (antessala + Abominação). As 3 primeiras vieram das plantas comparadas (A, C, B). Chefes: `Enemy.instakillImmune` (golpe fatal vira 250 de dano). Tanques `hpUp1…12` (2 por fase, 1–6). Salas antigas removidas. Itens de munição/vida via `item()` (sem respawn). Serra da campanha reutilizável (`data/campaign.ts`). **Falta:** testar e balancear; remover `teste`/`bestiario` quando não servirem mais. Texto original abaixo.


Descritos com a DSL (`scripts/maps/lib.mjs`), um arquivo por mapa, registrado em `scripts/maps/index.mjs` e em `MAP_KEYS`/`mapName` (`src/data/rooms.ts`). Fases contínuas, fluxo horizontal, **no máximo 1 poço vertical por mapa**, bloqueios de vai e volta, checkpoints a cada ~2 min, segredos (`secret()`), e as **10 armas** distribuídas:

| Fase | Armas | Bloqueio (X → Y libera Z na volta) |
|---|---|---|
| 1. Cripta dos Esquecidos | Blaster (início), Serra, Escopeta | Chave de ferro no ossuário; alavanca no fundo abre atalho de volta ao salão |
| 2. Masmorras de Ferro | Metralhadora, Lança-granadas | Lança-granadas quebra paredes rachadas; uma delas leva à chave de osso (saída) |
| 3. Catedral Profana | Raio, Plasma, Trilho | Única área vertical (nave com jump pads); pulo duplo na cripta; olhos rúnicos atrás de grades abrem a nave |
| 4. Fosso do Abismo | Lança-foguetes, Desintegrador | Abismos/lava; rocket jump até plataformas altas; chave de sangue; Abominação no covil |

Também: ajustes de campanha das armas em `data/campaign.ts` (Serra reutilizável, Desintegrador com munição rara), remover as salas antigas `room-01…06` e os mapas de teste (`teste`, `bestiario`, `covil` → o covil vira o fim da fase 4).

## 4. Etapa 21 — arenas PvP (feita 2026-12-04, aguardando teste)

Arenas `ruinas` (aberta, abismo + jump pads) e `profunda` (fechada, 3 andares) em `scripts/maps/`; a `arena-01` ficou como terceira opção ("Anel de Câmaras"). `ARENAS` em `src/data/rooms.ts`; MAPA no menu do PvP (guardado no `Profile.arena`); `start` leva `map` (também na revanche). `ArenaScene.wireLevel`: jump pads (host e previsão do cliente), abismo só no host, frag da queda para quem acertou nos 4 s anteriores (`Hit.weapon = 'fall'`). Tochas acendem na arena. Texto original abaixo.


- **Ruínas Suspensas** (aberta): ilhas sobre abismo (`hazard` mortal), jump pads levando de volta ao platô; morte por queda dá o frag a quem acertou a vítima nos 4 s anteriores (senão −1).
- **Masmorra Profunda** (fechada): corredores, 3 níveis, sem abismo.
- Seleção de mapa no lobby; protocolo `start` leva `map`; tirar o `'arena-01'` fixo de `ArenaScene`/`Minimap`; remover a arena-01. Jump pads/hazards valem na previsão do cliente e no host (morte decidida pelo host).

## 5. Etapa 22 — som e polimento

Música sombria (drones/órgão sintetizado em `Audio.ts`), sons de monstros/carne/ossos/portões, título e pausa no tema novo, balanceamento geral (vida/dano dos monstros e da Abominação, Blaster da campanha × PvP, raio do Desintegrador).

## Pendências fora das etapas

- **Testar no navegador:** Etapas 18–19, a arte nova (pegada das armas em todas as direções, os 3 modelos, monstros), o minimapa novo (botão visível/parcial/invisível), o relay LAN em 2 PCs, e o multiplayer (Etapas 12–13) com 2 abas.
- **Commits:** nada commitado desde a Etapa 13. Sugestão (quando o usuário pedir): um commit por etapa — relay LAN + log de rede; 14 escala; 15 arte/modelos; 16 tileset/mecânicas; 17 inimigos/chefe; 18 gore; 19 save v2; arte estilo B + ArmRig.
- **Push:** pendente (problema de conta no Windows; ver `CLAUDE.md`).
- **Deploy (Etapa 8):** GitHub Pages via Actions, aguardando ok.

## Como testar o que já existe

`pnpm dev` e abrir `http://localhost:5173/` com:
- `?mapa=teste` — mecânicas de nível (portão/chave, alavanca, runa, grade, parede rachada, espinhos, jump pad, abismo, segredo, checkpoint, saída)
- `?mapa=bestiario` — os 5 inimigos (a saída leva ao covil)
- `?mapa=covil` — a Abominação
- `?debug=net` — painel de log de rede; `?rede=p2p` força WebRTC no dev
- F9 no jogo apaga o save. Regerar arte/mapas: `pnpm gen:sprites` e `pnpm gen:assets`.
