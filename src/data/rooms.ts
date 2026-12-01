// Salas carregadas no Preload (arquivos em public/assets/maps/<chave>.json)
export const ROOM_KEYS = ['room-01', 'room-02', 'room-03', 'room-04', 'room-05', 'room-06'] as const;

// Mapas fora da campanha (treino e, depois, arenas PvP)
export const MAP_KEYS = [...ROOM_KEYS, 'training', 'arena-01'] as const;

export const START = { room: 'room-01', spawn: 'start' } as const;
