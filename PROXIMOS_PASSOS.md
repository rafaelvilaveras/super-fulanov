# Super Fulanov — próximos passos

> Atualizado em 2026-12-25. Ler junto com o `CLAUDE.md` (estado do código e regras de trabalho).
> Plano completo da fase 3: `~/.claude/plans/nome-super-fulanov-resolu-o-concurrent-micali.md` (só existe na máquina do trabalho; o essencial está aqui).
> Regra de trabalho: **todo item visual novo ganha 3 versões numa página de comparação** (scratchpad) antes de entrar no repo, salvo quando o usuário dispensar.

## LEVA DE 2026-12-24 (no site, aguardando teste)

Dez pedidos do usuário. O que cada um faz está no `CHANGELOG.md`; as escolhas dele e onde ajustar, no `CLAUDE.md`, "Estado atual".

| Pedido | O que conferir no teste |
| --- | --- |
| IA dos inimigos, mais difícil mas justa | Se o aviso de cada golpe é visto a tempo; se algum monstro fica parado sem motivo; se a dificuldade sobe bem ao longo das fases. Do segundo pedido (Cuspidor com 75% de acerto, todos mais agressivos): se a cuspida parece justa. Do terceiro (menos frenéticos, com pausa entre os ataques, maior em quem atira): se algum ainda passa do ponto e se algum ficou parado demais |
| Uma mira por arma | Leitura em fundo claro e escuro; o que cada mira mostra (recarga, carga, espalhamento) |
| Objetos que quebram | Se dá para saber o que quebra; se cai item na medida |
| Combate do Ato 2 (lâmina e braço) | Ritmo das seis lâminas; a janela de aparar (250 ms); a fome; botão direito e tecla L |
| Música | Gosto e volume (OPÇÕES → MÚSICA, padrão 2); as trocas de clima; os três movimentos de cada chefe |
| Fase inicial em cada ato | Se quem nunca jogou entende só pelas placas; se as lições por cumprir, que agora ficam no canto de baixo da tela (pedido dele), não atrapalham a luta |
| Dificuldades FÁCIL, DIFÍCIL e PEDRO | Se o DIFÍCIL é mesmo um passo acima do FÁCIL; se o PEDRO é difícil sem ser injusto; em que fase ou chefe se morre demais. Números em `src/data/difficulty.ts` |
| Objetos grandes que reagem | Os quatro sinos do campanário da Catedral e o das Ruínas; volume dos 14 sons; se 30 segundos é um bom tempo |
| Munição nos objetos, agora por arma (v1.1.0) | Se o punhado de cada arma está na medida. FÁCIL: Metralhadora 12 a 18, Raio 20 a 30, Plasma 8 a 12, Escopeta 3 ou 4, Dupla e Trilho 2 ou 3, granadas e foguetes 1 ou 2; DIFÍCIL, 60% disso; PEDRO, 35%. Números em `HANDFUL`, `src/data/loot.ts` |
| Carniçal justo, pedido de 2026-12-25 (v1.1.0) | Se dá para ver o golpe vir e escapar; se cada pose diz qual golpe é; se ele não ficou manso demais. Números em `ghoul`, `src/data/monsters.ts` |
| Braço e lâminas que não se confundem (v1.1.0) | Se dá para saber a forma e a lâmina só de olhar; se o jato da Glândula não ficou forte demais; se o estrangulamento do Tentáculo não prende o jogador tempo demais; os sons novos |
| Paredes rachadas com carga de pólvora | Se dá para entender, sem explicação, que é para atirar nos barriletes (Masmorras, duas paredes; Claustro, a laje da descida) |

Ideias que ficaram de fora: a lâmina cortar o objeto ao meio; mais objetos na Fundição e na Fenda.

Respondido em 2026-12-24: a versão é a **v1.0.0**, com tag; a Escopeta fica como está ("O MK1 é para ser fraco mesmo, o MK2 e 3 já são fortes o suficiente").

Esperando resposta do usuário:
- se começa o Ato 3 (abaixo);
- se quer a mesma revisão nos outros monstros de aviso curto: Larva (330 ms), Enguia (340), segunda espadada do Cavaleiro Caído (350) e Carcaça Alada (390). Quem joga leva uns 400 ms para reagir;
- relay do PvP (em espera a pedido dele);
- **Metralhadora no PvP:** todos nascem com ela, e ela mata quem acabou de nascer (125 de vida) em ~1,4 s só no corpo: ~89 de dano por segundo, com alcance de 800 px, contra 77 da Escopeta Dupla, 80 do Raio e 83 do Plasma. Sobra pouca razão para buscar outra arma. Proposta, só no PvP: 6 de dano por bala em vez de 8 (~1,8 s para matar);
- **nomes** novos para "Metralhadora" e "Raio": sugeridos "Matraca" e "Santelmo".

## CONTROLE E MOBILE (no site desde 2026-12-25, v1.1.0, aguardando teste)

Pedidos: "começar a fazer a compatibilidade para controle e mobile do jogo, com mira automática para o inimigo mais próximo e controle na tela" e "a mira automática deve poder ser desativada e ter uma forma de mirar com o outro analógico". O que cada botão faz está no `CLAUDE.md`, "Controles"; o código, em `src/controls/`.

Só foi provado em navegador simulado. O que conferir em aparelho de verdade:

| O quê | Onde ajustar |
| --- | --- |
| Tamanho e lugar dos botões na mão; se o polegar tapa o que importa | `PLACE`, `STICK` e `UNIT` em `src/controls/touch.ts` |
| Pular empurrando o analógico para cima, sem querer ou sem conseguir | `LEAP`, no mesmo arquivo |
| Mirar arrastando o botão de atacar, com a automática ligada e desligada | `DRAG` e `PRESS_MS`, no mesmo arquivo |
| Se a mira automática vai em quem a pessoa quer; se deixa o jogo fácil demais; no PvP, se é justa contra o mouse | `PACE`, `COST`, `NEAR` e `HAND` em `src/controls/marksman.ts` |
| Quadros por segundo num celular comum, e se a luz simples entra na hora certa | `SLOW` em `src/controls/phone.ts` |
| iPhone: o jogo pela Tela de Início, o som e a tela cheia | `src/controls/phone.ts` |
| Controles PlayStation e Nintendo: os nomes e os desenhos dos botões | `PRINTED` e `FACES` em `src/controls/words.ts` |

Para testar no celular uma mudança ainda não publicada: `pnpm dev --host` e o endereço da rede de casa no celular. Fora do https, o controle, o convite e a tela sempre acesa não funcionam; no site, sim.

Fora do pedido, só se ele quiser: vibração do controle e do celular; mudar os botões de lugar nas opções.

## ATO 3 — a fuga (só começa com o aval do usuário)

Pedido de 2026-12-24. Nada disto existe ainda; o plano se faz com ele quando der o aval.

O que ele já decidiu:
- A Abominação dominou o braço do Fulanov. O Ato 2 passa a ser a busca por uma cura, e o Ato 3, a fuga.
- O ato é mais vertical: uma subida até a superfície.
- Armas diferentes das dos outros dois atos, e um chefe completamente diferente.

O que isso muda no que já está pronto:
- **Começo do Ato 2:** hoje ele acha a Garra (um pedaço da carne da Abominação) numa gruta da Praia da Ressaca. Na história nova, ela já vem no braço dele desde o fim do Covil: mudam a cena da passagem, a gruta e a placa que ensina.
- **Fim do Ato 2:** deixa de ser o fim do jogo. O epílogo, a tela que amanhece e o NOVO JOGO+ vão para o fim do Ato 3; entre os dois entra uma passagem nova, como a queda do Ato 1 para o 2.
- **Código que só conhece dois atos:** `actOf`, `inAct`, `WEAPON_PHASE`, `basicsFor`, HUD, cores das telas, FASES, música (um estilo por ato), saves e o `check:maps`.
- **Subida:** o Farol Afundado (48 x 80 tiles) é a única fase em pé e serve de modelo; a DSL dos mapas recusa mais de um poço com degraus (`shaft`) por fase, regra feita para fases deitadas.

A decidir com ele: quantas fases; como se sobe (escalar, gancho, elevadores, algo que o persegue por baixo); as armas, com três propostas, como nos outros atos; quem é o chefe; se a cura existe e o que acontece com o braço; a roupa.

## VISUAL NOVO (começou em 2026-12-21, completo em 2026-12-23, aguardando teste)

Decisão do usuário: três direções de cenário, para as fases do Ato 1 não terem todas a mesma cara.

| Direção | Fases | Situação |
| --- | --- | --- |
| B, Cripta de calcário | Cripta, Fosso, Claustro | prontas (2026-12-22), aguardando teste |
| A, Fortaleza enferrujada | Masmorras, Fundição | prontas (2026-12-22), aguardando teste |
| C, Catedral carmesim | Catedral, Covil | prontas (2026-12-22), aguardando teste |

1. Roupas, armas e inimigos do Ato 1: prontos no jogo inteiro (etapa 1), aguardando teste.
2. Luz por pixel, cenário e planta nova na Cripta (etapa 2): prontos, aguardando teste.
3. Projéteis e efeitos de tiro, explosão e impacto; espinhos com contraste; save como lugar seguro: prontos (2026-12-22), aguardando teste.
4. Efeitos sonoros (SFX): prontos no jogo inteiro (2026-12-22), aguardando o ouvido do usuário. Volumes em `src/audio/bank.ts`.
5. Itens, power-ups, olho rúnico e estação de salvar: prontos (2026-12-22), aguardando teste.
6. Planta, cenário e luz das outras 6 fases do Ato 1: prontos (2026-12-22), aguardando teste. Fase nova: planta (`scripts/maps/<fase>.mjs`), cenário (`scripts/art/scene/rooms/<fase>.mjs`), `pnpm gen:assets`, `pnpm gen:scenes <fase>`, `pnpm check:maps <fase>` (vale sozinho: já conta com o que as fases anteriores dão).
7. Os 7 monstros do Ato 2 (2026-12-22) e os chefes na ordem nova, com cenas de passagem e IA refeita (2026-12-23): prontos, aguardando teste. Inclui os pedidos "nova ordem das formas" e "revisitar a IA dos chefes".
8. Planta, cenário e água das 7 fases do Ato 2: prontos (2026-12-23), aguardando teste.
9. **Animação de passagem** de uma fase da campanha para a outra (pedido em 2026-12-23): pronta, aguardando teste. "Fase" podia ser também a forma do chefe: as duas têm cena.
10. **Título, telas, HUD, treino e lobby** (HUD melhor e a opção do treino foram pedidos em 2026-12-23): prontos, aguardando teste. O treino tem um quadro à vista para o ato, o nível (Mk I/II/III) e a armadura.
11. Cenário e luz das 3 arenas e da sala de treino: prontos (2026-12-23), aguardando teste.
12. **Armas do MARINE** (pedido em 2026-12-23: mais próximas do universo de Warhammer 40k, com nomes e emblemas próprios): prontas, aguardando teste. Cheat MARINE; com MK2 e MK3 veem-se os outros níveis.
13. **Alternativas para o PvP** (pedido em 2026-12-23): pesquisadas; em espera a pedido do usuário ("vamos esquecer o PvP por enquanto"). Ver "PVP EM REDE CORPORATIVA", logo abaixo.

Em 2026-12-22 o usuário pediu para seguir até o fim sem parar entre as fases; as direções e as linhas dos projéteis já estão escolhidas, o resto não precisa de páginas de versões.

O que conferir no teste das 7 fases: leitura do que é chão e do que é fundo, escuridão, tamanho dos saltos, segredos, altares, portões, tiros e explosões, e LUZ: SIMPLES. Na Cripta, os segredos são o alçapão no ossuário e a câmara no teto, acima da escadaria da saída; no Covil, a luta com o chefe na arena nova (33 x 17 tiles, 6 vigas).

O que conferir nas arenas: se os itens e os adversários se destacam do fundo, os jump pads das Ruínas, a galeria nova do Anel e a leitura das vigas.

## PVP EM REDE CORPORATIVA (pesquisa de 2026-12-23, esperando a escolha do usuário)

Critérios do usuário: sem custo e que funcione em redes corporativas. Sem TURN.

**Recomendada: relay na internet**, por WebSocket seguro (porta 443), na Cloudflare (Workers + Durable Objects, plano gratuito). O jogo tenta a conexão direta e, se ela não abrir em alguns segundos, passa sozinho para o relay.
- **Por que deve passar:** para a rede é tráfego web comum. No teste do trabalho, o servidor de salas do PeerJS, que usa esse mesmo tipo de conexão, respondeu; só o WebRTC direto falhou. A empresa ainda pode bloquear o endereço `workers.dev`: só um teste lá confirma.
- **Custo:** conta sem cartão. São 100 mil pedidos por dia; 20 mensagens recebidas contam como 1 pedido e as enviadas não contam. Ao passar do limite, para de funcionar até 00:00 UTC (21h de Brasília), sem cobrança.
- **Gasto medido no jogo**, com tiroteio sem parar a 75 quadros/s: 115 mensagens por segundo em 2 jogadores (~28 partidas de 10 min por dia) e 384 em 4 jogadores (~8 por dia), porque o cliente manda um input por quadro e o host repete a mesma mensagem para cada um. Juntando os inputs (30/s) e deixando a repetição com o relay: ~47 e ~23 por dia.
- **Latência:** esse serviço não roda na América do Sul; o Brasil é atendido pelo leste dos EUA, a ~110 ms de ida e volta por jogador, ou ~220 ms entre dois jogadores no Brasil. Simulado com `?lag=110`: o próprio boneco responde na hora, sem trancos. Falta a compensação de atraso: hoje o host confere o tiro na posição atual do alvo, e quem não é o host teria que mirar à frente.
- **O que fazer:** `src/net/relay.ts` já imita a parte do PeerJS usada (trocar `sendFrame`/`listen` por um WebSocket próprio); servidor pequeno numa pasta do repositório, uma sala por Durable Object; direto primeiro, relay depois; juntar mensagens; compensação de atraso no host. Do usuário: criar a conta na Cloudflare e entrar nela uma vez pelo terminal.

**Sem internet, como complemento:**
- **Mesmo prédio:** o relay LAN que já existe (`pnpm dev --host` num PC; os outros abrem o endereço que aparece no terminal). Quase sem atraso. Ainda não testado em 2 PCs, e não funciona se a rede isolar os aparelhos.
- **Mesmo PC:** tela dividida, teclado e mouse contra controle, ou dois controles. A fazer.
- **Bots** no PVP → SOLO, que hoje só tem alvos parados. A fazer.

**Descartadas:** Supabase Realtime (tem São Paulo, mas o limite de 100 mensagens por segundo, somando enviadas e recebidas, só dá para 2 jogadores, sem folga, e o projeto pausa com 1 semana sem uso); Ably (o servidor que atendeu também ficava nos EUA, e o limite é por mês); máquina gratuita da Oracle (pede cartão e um servidor para manter); túneis a partir de um PC (exigem esse PC ligado, e o endereço gratuito muda a cada vez).

Fontes: [preço](https://developers.cloudflare.com/durable-objects/platform/pricing/) e [local](https://developers.cloudflare.com/durable-objects/reference/data-location/) dos Durable Objects, [onde eles rodam](https://where.durableobjects.live/), [Workers sem cartão](https://workers.cloudflare.com/), [limites do Supabase Realtime](https://supabase.com/docs/guides/realtime/limits), [limites da Ably](https://ably.com/docs/platform/pricing/limits), [Oracle Free Tier](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier.htm).

## ATO 2 — Cidade afogada (implementado em 2026-12-09, aguardando teste no navegador)

> Desde 2026-12-24 as magias deram lugar às lâminas e ao braço da Abominação, e a `ressaca` abre o ato (ver a leva acima). O que esta seção diz sobre magias, Chicote e SFX líquidos é história.

Decisões do usuário: fases 8-14 depois da Abominação; tema **Cidade afogada**; inimigos e chefe novos, diferentes dos do Ato 1.
- **Passagem:** o Fulanov perde armas, Mk, armaduras e tanques (volta a 100 de vida), mas mantém as habilidades (pulo duplo). Ganha uma roupa nova.
- **Armas:** 10 magias **abissais/de maré**, uma para cada arma antiga, na mesma tecla e com o mesmo papel. Cada magia substitui a arma antiga quando é achada. Mesmo sistema de upgrade (Mk II nos segredos + 100% da fase).
- **Upgrades a mais:** a roupa tem **3 patentes** como no Ato 1 (decisão do usuário) e há **uma habilidade nova**. Os 5 tanques de +20 voltam a aparecer no Ato 2.

Sugestão de nomes (provisórios, originais):
| Tecla | Ato 1 | Ato 2 |
|---|---|---|
| 1 | Serra | Chicote de Maré (corpo a corpo) |
| 2 | Escopeta | Leque de Gelo |
| 3 | Escopeta Dupla | Rajada de Granizo |
| 4 | Metralhadora | Agulhas de Coral |
| 5 | Lança-granadas | Bolhas Abissais (quicam e estouram) |
| 6 | Lança-foguetes | Torpedo de Tinta |
| 7 | Raio | Enguia (feixe elétrico) |
| 8 | Trilho | Arpão de Corrente (atravessa) |
| 9 | Plasma | Orbe Bioluminescente |
| 0 | Desintegrador | Vórtice (puxa e estoura) |

Fases (provisório): 8 Porto Naufragado → 9 Canais → 10 Mercado Submerso → 11 Farol → 12 Cisternas → 13 Palácio Inundado → 14 Fenda Abissal (chefe).
Mecânicas novas: zonas de água (física mais lenta, pulo mais alto), correntes, nível d'água que sobe e desce por alavanca (bloqueio de vai e volta). A habilidade nova abre caminho : **investida** (escolhida 2026-12-09) que atravessa correntes e quebra paredes de coral.

**Revisão (2026-12-09; o usuário achou as fases cópia da primeira, com água sem sentido):**
- Magias no formato **B "Cajados do abismo"** (`scripts/art/magic.mjs`, escolha do usuário).
- Mapas porto→palacio refeitos do zero em volta da água (`fenda` mantido). Sistema `src/systems/Water.ts`: água com id = **comporta** (alavanca/olho com `target` = id da água; nível novo `to`, salvo em `opened`), **maré** (`rise` tiles/s, disparada por `trigger`, no Farol), **fôlego** (`PLAYER.breathMs` 7 s; sem fôlego perde 10% da vida máx. por s; pips sobre a cabeça), **respiros** (`vent`, coluna de bolhas que enche o fôlego). Braçada na superfície = pulo inteiro. DSL: `water(..., {id, to, rise})`, `trigger`, `vent`; viga sobre água no máx. 2 tiles acima da superfície.
- `check:maps` simula nado e comportas (não simula fôlego; maré no nível inicial). Os 7 passam.
- **Chicote de Maré de verdade (tecla 1):** golpe que estala à frente e acerta tudo na linha até a parede (`Combat.whip`, `whip`/`reachUp` em `WeaponDef`; alcance 112/144/176 px e dano 26/33/39 em Mk I/II/III, recarga 0,42 s). Desenho do golpe em `entities/WhipLash.ts` (segue o jogador, estala com faíscas e luz). Arte versão **A "Espinha de enguia"** (escolha do usuário entre 3): `scripts/art/whip.mjs` → cabo `magic-saw*` + folhas `whip-mk1..3`.
- **Projéteis das magias:** versão **V2 "Água viva"** (escolha do usuário), em `scripts/art/tideShots.mjs`. Mk II muda a forma (agulha dupla, tridente, bolha dupla...) e o Mk III é a forma máxima do tema de cada magia, com cor própria (`MK3`, folha 10 px maior): cardume de agulhas em brasa de coral, floco de gelo, estrela-d'alva de gelo, arpão com hélice de maré, olho do abismo na bolha, lula violeta de olhos acesos, sol abissal com anel e luas, voragem com boca dentada (brilho/luz maiores e na cor de cada um em `projectileLook.ts`/`visuals.ts`). Magias instantâneas (Agulhas, Leque, Granizo, Arpão) agora voam como desenho do cano ao alvo (`VisualRenderer.magicShot`; o Arpão puxa uma corda).
- **Pacote de munição geral** (`ammoPack`, kind `ammoAll`): o gerador de mapas põe um em cada sala secreta (chão livre mais perto do prêmio; a câmara de 1 tile do Porto fica sem); pego uma vez só (`pack@x,y` em `taken`). Quantidade sorteada por arma em `ammoPackAmount` (`data/weapons.ts`): 200-450 de dano em munição ÷ dano por disparo, × fator do DPS; Desintegrador/Vórtice 25% de chance de 1. Arte provisória: caixa de munição dourada com "+".
- **Feixe da Enguia:** versão **V3 "Jato elétrico d'água"** (escolha do usuário entre 3): `VisualRenderer.waterJet` quando `weaponAct() === 2` (o Raio segue com o zigue-zague).
- **Cavaleiro Caído:** `lightningMult: 3` (Raio/Enguia passam pelo escudo e fazem o triplo).
- **Seletor de fases** (título → FASES → ATO 1/2): libera até a fase mais adiantada do save (`unlockedPhases` em `Save.ts`); entrar não mexe no save até o próximo checkpoint/fim de fase. Cheat **LIBERARFASES** (fica no localStorage `super-fulanov:unlock-all`; NOCHEAT desliga). Console: **CLEAR**/CLS/LIMPAR.
- **Novo Jogo+:** vencer o chefe final marca `cleared` no save → título mostra NOVO JOGO+n (`startNewGamePlus` em `State.ts`: Cripta, mantém power-ups menos a marca do Ato 2, zera armas/fases/mapa; `ngPlus` no save). Cada volta: inimigos ×(1+0,5n) de vida (`Enemy.hpMult`) e dano recebido ×(1+0,25n) (`Player.damageTakenMult`). Entrar no Ato 2 agora soma os tanques do Ato 2 já achados. Limitação: rejogar fase do Ato 1 pelo seletor depois de chegar ao Ato 2 usa o arsenal do Ato 2 (mesmas teclas).
- **Catálogo:** `pnpm gen:catalog` → `docs/catalogo.html` (inimigos com animação, vida, dano e fases; armas e magias com Mk I/II/III).
- **Treino:** tecla **T** troca entre as armas do Ato 1 e as magias do Ato 2; **R** o nível; **F** a armadura.
- **SFX das magias:** versão 1 **"Líquido"** (escolha do usuário entre 3): `src/audio/sounds/magic.ts`, sons `magic.*`, quando `weaponAct() === 2` (PvP e Ato 1 seguem com o som das armas).

Etapas:
1. Escolhas visuais (3 versões cada): **roupa trocada em 2026-12-21 pelo "Mergulhador autônomo"** (versão A de 3, `scripts/art/diver.mjs`, mesmas folhas `fulanov-b0..b3`); a anterior era **V3 "Cavaleiro abissal"** (escolhida 2026-12-09: carapaça em gomos, elmo com barbatana, capa de algas; início marrom → I barbatana de nácar e viseira acesa → II verde-funda com ombreira e cinto de nácar → III carapaça negra com filetes turquesa, barbatana dupla e capa longa; script `roupa-ato2.mjs` no scratchpad, função `abyssal`); magias = **V1 "Coral vivo"** (escolhida 2026-12-09: osso, coral vermelho e concha com pérolas; Mk II pérolas acesas e pintas bioluminescentes; Mk III coral negro com veias turquesa; formas e materiais em `magias-ato2.mjs` no scratchpad, `SHAPES` + `STYLES[0]`; tiros ainda por desenhar no mesmo estilo); tileset = **V1 "Cais de pedra verde"** (escolhido 2026-12-09: calcário esverdeado com limo e cracas, beirada com algas, fundo de reboco com azulejos, vigas de tábua com corda; `V1` em `scripts/art/tileset-ato2.mjs`; decoração — tocha, corrente, nicho, espinhos — ainda por redesenhar).
2. **Feita (2026-12-09, aguardando teste):** passagem de ato. `ACT2`/`actOf` em `data/rooms.ts`; `enterRoomAct` (`State.ts`) põe `act` no registry e, na 1ª entrada no Ato 2 (power-up `act2`), zera armas, vida máxima (100) e a armadura; sem mudar a versão do save. Tela `ActIntroScene` com o texto da queda. Tileset por ato (`setTileAct`, `tilesetImage`/`tileSheet`/`torchAnim` em `data/tiles.ts`; `tileset-ato2.png` = `CAIS` em `scripts/art/tileset.mjs`). Roupa abissal `fulanov-b0..b3` (`armorKey(level, act)`, `Player.act`), patentes = power-ups `abyss1..3`. Mapa **provisório** `porto` (fase 8) ligado à saída do Covil; testar com `?mapa=porto`. Falta: decoração própria do cais (tocha, corrente, nicho, espinhos; hoje é a do Ato 1 recolorida, e o `dress` ainda põe crânio/sangue).
3. **Feita:** as 10 magias (`MAGIC` em `data/weapons.ts`, arte `scripts/art/magic.mjs`, tiros `bubble/ink/orb/vortex`), Mk II = power-ups `mkm-<arma>`, fase de cada magia em `MAGIC_PHASE` (`data/campaign.ts`). Balanceamento = o das armas do Ato 1.
4. **Feita:** água (`water`: gravidade 0,4, nado), correntes (`current`, barreira sem a investida), coral (`coral`, quebra na investida), investida (Shift/K/botão direito; power-up `dash` no Porto).
5. **Feita:** 7 inimigos (`enemies/Drowned.ts`): Afogado, Caranguejo-sino, Água-viva, Enguia, Craca, Carpideira Afogada, Pescador Abissal.
6. **Feita:** 7 mapas, todos passam no `check:maps` (também com pulo a 97%): `porto` (Chicote, Leque; investida; coral) → `canais` (Agulhas, Bolhas; chave de coral, zigue-zague como as Masmorras) → `mercado` (Enguia, Arpão; alavanca na galeria) → `farol` (Granizo, Torpedo; torre com olho rúnico atrás da grade) → `cisternas` (Orbe; parede rachada + alavanca da comporta) → `palacio` (Vórtice; coral + chave de pérola) → `fenda` (chefe). Tanques `hpUp6..10` (canais a palácio), patentes `abyss1` canais, `abyss2` farol, `abyss3` palácio. `check:maps <fase do Ato 2>` sozinho já assume pulo duplo, investida e Bolhas.
7. **Feita:** chefe **A Mãe das Marés** (`enemies/TideMother.ts`, 2400 de vida): ondas pelo chão, leque de espinhos, redemoinho que puxa (a investida escapa) e descarga; fase 2 chama afogados, fase 3 gêiseres avisados por bolhas. A saída da Fenda leva ao FIM DA JORNADA.
8. Testes no navegador, balanceamento, versão e publicação.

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

Versão B escolhida (sólido + brilho e rastro): sprites em `scripts/art/shots.mjs` (`pnpm gen:sprites efeitos` → `fx-shots.png`), brilho aditivo, luz na escuridão e rastro por tipo em `src/entities/projectileLook.ts` (Missile e projéteis fantasma do cliente). A onda de choque não gira mais de cabeça para baixo quando vai para a esquerda. Tiros instantâneos no mesmo estilo (`visuals.ts`: traçante da Metralhadora, bagos da Escopeta, Trilho com espiral, Raio com ramificações, todos com brilho e luz) e explosões novas (`Fx.explosion`: clarão, bola de fogo, anel, fumaça, fagulhas).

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
