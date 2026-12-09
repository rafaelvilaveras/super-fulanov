// Itens coletáveis. O id é o mesmo usado nos mapas (objeto "powerup", propriedade "id").
export interface PowerUpDef {
  /** Habilidade liberada (verificada pelo Player) ou upgrade de vida */
  kind: 'ability' | 'hpUp';
  title: string;
  hint: string;
  color: number;
  /** Textura (PNG de scripts/art/items.mjs) */
  texture: string;
}

export const POWERUPS: Record<string, PowerUpDef> = {
  doubleJump: {
    kind: 'ability',
    title: 'PULO DUPLO',
    hint: 'Aperte pulo de novo no ar',
    color: 0x38b764,
    texture: 'item-doublejump',
  },
  // Tanques de vida: um id por tanque (2 por fase, nos segredos das fases 1 a 6)
  ...Object.fromEntries(
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => [
      `hpUp${n}`,
      { kind: 'hpUp', title: 'TANQUE DE VIDA', hint: 'Vida máxima +25', color: 0xb13e53, texture: 'item-hptank' } satisfies PowerUpDef,
    ]),
  ),
};
