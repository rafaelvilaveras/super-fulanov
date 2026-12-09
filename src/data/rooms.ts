// Mapas carregados no Preload (arquivos em public/assets/maps/<chave>.json)
/** Fases da campanha, em ordem (a saída de cada uma leva à seguinte) */
export const CAMPAIGN = ['cripta', 'masmorras', 'catedral', 'fosso', 'fundicao', 'claustro', 'covil'] as const;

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
};
export const mapName = (key: string) => MAP_NAMES[key] ?? key;
