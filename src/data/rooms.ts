// Mapas carregados no Preload (arquivos em public/assets/maps/<chave>.json)
/** Fases da campanha, em ordem (a saída de cada uma leva à seguinte) */
export const CAMPAIGN = ['campo', 'cripta', 'masmorras', 'catedral', 'fosso', 'fundicao', 'claustro', 'covil', 'ressaca', 'porto', 'canais', 'mercado', 'farol', 'cisternas', 'palacio', 'fenda'] as const;
/** Fases do Ato 2 (Cidade afogada), depois da Abominação */
export const ACT2: readonly string[] = ['ressaca', 'porto', 'canais', 'mercado', 'farol', 'cisternas', 'palacio', 'fenda'];
/** Ato de um mapa (1 = dungeon, 2 = Cidade afogada) */
export const actOf = (room: string) => (ACT2.includes(room) ? 2 : 1);
/** As fases de cada ato, em ordem; a primeira ensina a jogar: ele acorda sem nada nas mãos */
export const ACTS = [1, 2].map((act) => CAMPAIGN.filter((room) => actOf(room) === act));
export const isAwakening = (room: string) => ACTS.some(([first]) => first === room);

// Campanha + treino, arena PvP e os mapas de teste das mecânicas (DSL)
/** Arenas do PvP (o host escolhe no lobby) */
export const ARENAS = [
  { key: 'ruinas', name: 'Ruínas Suspensas' },
  { key: 'profunda', name: 'Masmorra Profunda' },
  { key: 'arena-01', name: 'Anel de Câmaras' },
] as const;

export const MAP_KEYS = [...CAMPAIGN, ...ARENAS.map((a) => a.key), 'training', 'teste', 'bestiario'] as const;

/** Nome da arena pela chave (mapa desconhecido cai na primeira) */
export const arenaKey = (key: unknown) => ARENAS.find((a) => a.key === key)?.key ?? ARENAS[0].key;

/** ?mapa=<chave> na URL: a campanha começa (e recomeça ao morrer) nesse mapa. Para testar mapas. */
const urlMap = new URLSearchParams(location.search).get('mapa');
export const TEST_MAP = urlMap && (MAP_KEYS as readonly string[]).includes(urlMap) ? urlMap : null;

export const START = { room: TEST_MAP ?? CAMPAIGN[0], spawn: 'start' } as const;

/** Nome de cada mapa */
const MAP_NAMES: Record<string, string> = {
  campo: 'Campo Santo',
  cripta: 'Cripta dos Esquecidos',
  masmorras: 'Masmorras de Ferro',
  catedral: 'Catedral Profana',
  fosso: 'Fosso do Abismo',
  fundicao: 'Fundição Rubra',
  claustro: 'Claustro dos Lamentos',
  teste: 'Câmara de Testes',
  bestiario: 'Bestiário',
  covil: 'Covil da Abominação',
  ressaca: 'Praia da Ressaca',
  porto: 'Porto Naufragado',
  canais: 'Canais da Maré',
  mercado: 'Mercado Submerso',
  farol: 'Farol Afundado',
  cisternas: 'Cisternas Profundas',
  palacio: 'Palácio Inundado',
  fenda: 'Fenda Abissal',
  training: 'Sala de Treino',
  ...Object.fromEntries(ARENAS.map(({ key, name }) => [key, name])),
};
export const mapName = (key: string) => MAP_NAMES[key] ?? key;

/** A frase de cada fase, embaixo do nome dela */
const MAP_LINES: Record<string, string> = {
  campo: 'Onde ninguém devia acordar',
  cripta: 'Ninguém veio buscar estes mortos',
  masmorras: 'Três andares de ferro e esquecimento',
  catedral: 'O sino ainda chama os mortos',
  fosso: 'O que cai aqui não volta',
  fundicao: 'O fogo que nunca pediu lenha',
  claustro: 'Os que rezaram pela coisa errada',
  covil: 'Tudo aqui está vivo',
  ressaca: 'O mar devolve o que não quis',
  porto: 'Onde os navios vêm para morrer',
  canais: 'A cidade respira pelos ralos',
  mercado: 'Ainda há quem venda, ninguém compra',
  farol: 'A luz que chamava para as pedras',
  cisternas: 'A água guarda o que a cidade esqueceu',
  palacio: 'A corte continua dançando',
  fenda: 'Mais fundo que o mar',
};
export const mapLine = (key: string) => MAP_LINES[key] ?? '';
