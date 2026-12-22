// Fase 1 — Cripta dos Esquecidos ("queda no ossuário"). Armas: Pistola (início), Escopeta.
// Em cima, cinco salas de alturas diferentes levam ao portão de ferro trancado (Z). Antes dele, um buraco sem volta
// derruba no ossuário (X), que corre para oeste até a chave. A alavanca (Y) ao lado da chave abre a grade do poço
// de atalho, que sobe direto à sala do início; dali se volta ao portão.
//
// O cenário desta fase é desenhado em cima desta planta (scripts/art/scene/cripta.mjs): mudou a planta, rode também
// `pnpm gen:scenes`. As tochas ficam lá, junto com o resto da arte.
import { createMap } from './lib.mjs';

export default function cripta() {
  const m = createMap('cripta', 150, 40, { carved: true });

  // ---------- em cima ----------
  // 1. Entrada desabada: o teto abriu até a superfície; a Escopeta espera sobre um túmulo, antes da primeira larva
  m.carve(5, 12, 13, 7).carve(9, 1, 5, 11);
  m.spawn('start', 7, 18);
  m.solid(14, 18, 3, 1).weapon('shotgun', 15, 17);
  m.carve(18, 14, 4, 5); // passagem baixa

  // 2. Nave dos túmulos: a sala alta; andaimes sobem até as duas galerias
  m.carve(22, 5, 26, 14).carve(31, 19, 7, 1);
  m.solid(26, 18, 3, 1).solid(41, 18, 3, 1);
  m.beam(30, 16, 5).beam(35, 13, 5).beam(29, 10, 5).beam(41, 15, 3);
  m.solid(22, 9, 5, 2).item('health25', 23, 8);
  m.solid(44, 12, 4, 2).item('a-shotgun', 46, 11);
  m.enemy('larva', 25, 18).enemy('larva', 34, 19).enemy('ghoul', 40, 18);
  m.solid(46, 18, 2, 1); // degrau para a capela

  // 3. Capela: teto baixo, checkpoint
  m.carve(48, 11, 12, 6).checkpoint(54, 16);

  // 4. Ponte partida: dois fossos com espinhos; no fim, o buraco para o ossuário
  m.carve(60, 4, 16, 13).carve(63, 17, 3, 3).carve(68, 17, 3, 3);
  m.spikes(63, 19, 3).spikes(68, 19, 3);
  m.beam(62, 14, 3).beam(66, 11, 4).item('health25', 68, 10);
  m.enemy('ghoul', 73, 16).enemy('carcass', 69, 8, { air: true });
  m.carve(76, 6, 7, 11).carve(76, 17, 3, 11);

  // 5. Átrio do portão (Z), dois degraus abaixo
  m.carve(83, 7, 16, 11).carve(84, 18, 15, 1);
  m.beam(87, 16, 4).item('health25', 88, 15);
  m.enemy('gunner', 92, 18);
  m.gate('cripta', 99, 16, 3, { key: 'ferro' });

  // ---------- ossuário (piso na linha 35), de leste para oeste ----------
  m.carve(71, 28, 15, 7); // onde se cai
  // Capela dos ossos: abóbada alta e o checkpoint sobre um estrado
  m.carve(56, 26, 15, 9).solid(62, 34, 9, 1).checkpoint(66, 33);
  m.enemy('ghoul', 58, 34);
  m.carve(50, 30, 6, 5).item('a-shotgun', 52, 34); // passagem baixa
  // Grande ossuário
  m.carve(33, 27, 17, 8);
  m.beam(44, 32, 5).item('a-shotgun', 45, 31);
  m.enemy('gunner', 48, 34).enemy('larva', 40, 34).enemy('larva', 34, 34);
  // Passagem dos espinhos; ao lado deles, uma viga no piso (agachar + pulo desce) leva a uma cripta escondida
  m.carve(27, 29, 6, 6).spikes(28, 34, 3).beam(27, 32, 5);
  m.beam(31, 35, 1).carve(26, 36, 11, 2);
  m.secret(26, 36, 11, 2).powerup('mk-pistol', 34, 37);
  // Galeria dos jazigos
  m.carve(13, 28, 14, 7).beam(20, 32, 6).item('health25', 21, 31);
  m.enemy('carcass', 25, 31, { air: true }).enemy('ghoul', 16, 34);
  // Câmara da chave (X)
  m.carve(1, 27, 12, 8).key('ferro', 8, 34);

  // ---------- poço de atalho (oeste) ----------
  // Alavanca (Y) embaixo, grade no topo. O jump pad lança direto ao topo; os degraus são a volta a pé. O último
  // fica rente ao piso da sala de cima: sai-se pelo portão andando.
  m.carve(1, 10, 3, 17);
  m.lever('atalho', 3, 34).jumppad(1, 34, 2, { vy: -1400 });
  for (const y of [32, 29, 26, 23, 21, 19]) m.beam(1, y, 3);
  m.gate('atalho', 4, 16, 3);

  // ---------- depois do portão ----------
  // Patamar e escadaria que desce ao salão da saída
  m.carve(100, 10, 38, 9).carve(116, 19, 32, 6).carve(138, 14, 10, 5);
  m.solid(116, 21, 2, 4).solid(118, 23, 2, 2);
  m.checkpoint(103, 18).item('a-shotgun', 106, 18);
  m.enemy('ghoul', 110, 18).enemy('gunner', 114, 18);
  m.enemy('carcass', 125, 21, { air: true }).enemy('ghoul', 132, 24).enemy('larva', 138, 24);
  m.spikes(128, 24, 3).beam(127, 22, 5);
  // Segredo no teto: vigas a partir do patamar
  m.beam(113, 16, 3).beam(116, 14, 2).beam(118, 12, 3).beam(121, 9, 3).carve(119, 7, 8, 2);
  m.secret(119, 7, 8, 2).powerup('mk-shotgun', 125, 8);
  // Porta para as Masmorras, no alto de um degrau
  m.solid(143, 24, 5, 1).item('health25', 141, 24);
  m.exit(147, 21, 1, 3, { to: 'masmorras' });
  return m.write();
}
