// Itens coletáveis. O id é o mesmo usado nos mapas (objeto "powerup", propriedade "id").
export interface PowerUpDef {
  /** Habilidade liberada (verificada pelo Player) ou upgrade de vida */
  kind: 'ability' | 'hpUp';
  title: string;
  hint: string;
  color: number;
}

export const POWERUPS: Record<string, PowerUpDef> = {
  doubleJump: {
    kind: 'ability',
    title: 'PULO DUPLO',
    hint: 'Aperte pulo de novo no ar',
    color: 0x38b764,
  },
  hpUp1: {
    kind: 'hpUp',
    title: 'TANQUE DE VIDA',
    hint: 'Vida máxima +25',
    color: 0xb13e53,
  },
};
