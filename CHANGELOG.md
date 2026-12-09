# Versões do Super Fulanov

A versão fica no `package.json` e aparece no canto da tela de título e da pausa (com o commit do build).
Cada versão publicada ganha uma tag git `vX.Y.Z`. Antes da 1.0: o número do meio sobe a cada conjunto de novidades e o último a cada correção.

## v0.12.0 — 2026-12-09

- Armaduras I, II e III (−10/−20/−30% de dano), com visual de patente, escondidas em segredos (Masmorras, Fundição e Covil).
- Cheats ARMOR1..3, CHEATS (lista os comandos) e RESETUPGRADES (tira todos os upgrades).

## v0.11.0 — 2026-12-09

- Console de cheats também no treino.
- Cheats MK2 e MK3: todas as armas em Mk II / Mk III, para testar os upgrades.

## v0.10.0 — 2026-12-09

- Vida máxima 200: 5 tanques de vida de +20.
- Upgrades das armas Mk II (+25%) e Mk III (+50%), com desenho e tiros em brasa. O Mk II de cada arma fica escondido nos segredos; fechar 100% de uma fase (segredos + monstros) sobe um nível as armas dela.
- Tela de fim de fase mostra a porcentagem de conclusão.
- Espinhos com dano progressivo (10, 20, 30... enquanto se fica em cima).
- Saves da v0.9.0 não são aproveitados (a vida e os itens mudaram).

## v0.9.0 — 2026-12-09 (primeira publicação no GitHub Pages)

- Campanha de 7 fases (Cripta → Covil), com chefe no fim, checkpoints, segredos e as 10 armas.
- PvP online P2P até 4 jogadores (arenas Ruínas, Profunda e Arena 01), modelos Cavaleiro, Caçador, Templário e Bastião.
- Treino e PvP solo com alvos.
- Segredos escondidos: câmaras tapadas até serem descobertas, entradas por viga ou parede falsa, com poeira como dica.
- Verificador de mapas (`pnpm check:maps`) acusa lugares sem saída em cada etapa da progressão.
- Console de cheats na tecla de aspas (GODMODE, NOCLIP, NOCHEAT).
