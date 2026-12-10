// Mapas carregados no Preload (arquivos em public/assets/maps/<chave>.json)
/** Fases da campanha, em ordem (a saída de cada uma leva à seguinte) */
export const CAMPAIGN = ['cripta', 'masmorras', 'catedral', 'fosso', 'fundicao', 'claustro', 'covil', 'porto', 'canais', 'mercado', 'farol', 'cisternas', 'palacio', 'fenda'] as const;
/** Fases do Ato 2 (Cidade afogada), depois da Abominação */
export const ACT2: readonly string[] = ['porto', 'canais', 'mercado', 'farol', 'cisternas', 'palacio', 'fenda'];
/** Ato de um mapa (1 = dungeon, 2 = Cidade afogada) */
export const actOf = (room: string) => (ACT2.includes(room) ? 2 : 1);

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

/** Nome de cada fase (tela de fim de fase) */
const MAP_NAMES: Record<string, string> = {
  cripta: 'Cripta dos Esquecidos',
  masmorras: 'Masmorras de Ferro',
  catedral: 'Catedral Profana',
  fosso: 'Fosso do Abismo',
  fundicao: 'Fundição Rubra',
  claustro: 'Claustro dos Lamentos',
  teste: 'Câmara de Testes',
  bestiario: 'Bestiário',
  covil: 'Covil da Abominação',
  porto: 'Porto Naufragado',
  canais: 'Canais da Maré',
  mercado: 'Mercado Submerso',
  farol: 'Farol Afundado',
  cisternas: 'Cisternas Profundas',
  palacio: 'Palácio Inundado',
  fenda: 'Fenda Abissal',
};
export const mapName = (key: string) => MAP_NAMES[key] ?? key;
