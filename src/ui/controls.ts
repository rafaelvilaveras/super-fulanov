// Comandos do jogo (iguais na campanha, no treino e na arena), para as telas de ajuda.
export const CONTROLS = [
  'A/D mover · W/Espaço pular · S agachar · S + pulo desce da viga',
  'Mouse mira · clique atira · 1-9, Q/E ou roda trocam de arma',
  'Shift ou botão direito: investida (Ato 2) · ESC pausa · M mapa · N som',
];

/** Tela CONTROLES (em OPÇÕES): ação e teclas, uma por linha */
export const CONTROLS_TABLE: [string, string][] = [
  ['MOVER', 'A / D'],
  ['PULAR', 'W / ESPAÇO (no ar: pulo duplo)'],
  ['AGACHAR', 'S'],
  ['DESCER DA VIGA', 'S + PULO'],
  ['MIRAR / ATIRAR', 'MOUSE / CLIQUE'],
  ['TROCAR DE ARMA', '1-9 e 0, Q / E ou RODA'],
  ['INVESTIDA (ATO 2)', 'SHIFT / BOTÃO DIREITO'],
  ['PAUSA', 'ESC'],
  ['MAPA / SOM', 'M / N'],
  ['PLACAR (PVP)', 'TAB'],
  ['MAGIAS (TREINO)', 'T'],
  ['CONSOLE DE CHEATS', "' (ASPAS)"],
];
