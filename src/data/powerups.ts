import { suitTexture, weaponTexture } from '../art/sprites';
import { mkPowerup } from './campaign';
import { isArm, isGun, WEAPON_IDS, weaponName, type WeaponId } from './weapons';
// Itens coletáveis. O id é o mesmo usado nos mapas (objeto "powerup", propriedade "id").
export interface PowerUpDef {
  /** Habilidade liberada (verificada pelo Player) ou upgrade de vida */
  kind: 'ability' | 'hpUp' | 'weaponUp' | 'armorUp';
  /** weaponUp: arma que sobe para o Mk II */
  weapon?: WeaponId;
  title: string;
  hint: string;
  color: number;
  /** Desenho: item do atlas (art/items.ts) ou textura própria (arma, roupa) */
  look: string;
}

export const POWERUPS: Record<string, PowerUpDef> = {
  doubleJump: {
    kind: 'ability',
    title: 'PULO DUPLO',
    hint: 'Aperte pulo de novo no ar',
    color: 0x38b764,
    look: 'doublejump',
  },
  // Ato 2: investida (Shift); atravessa correntes e quebra paredes de coral
  dash: {
    kind: 'ability',
    title: 'INVESTIDA',
    hint: '{investida}: arranca e quebra coral',
    color: 0x7ff0e0,
    look: 'dash',
  },
  // Tanques de vida: um id por tanque (Ato 1: 1-5, fases 2 a 6, vida 100 → 200; Ato 2: 6-10, fases 9 a 13)
  ...Object.fromEntries(
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => [
      `hpUp${n}`,
      { kind: 'hpUp', title: 'TANQUE DE VIDA', hint: 'Vida máxima +20', color: 0xb13e53, look: 'tank' } satisfies PowerUpDef,
    ]),
  ),
  // Armaduras (patentes): cada uma reduz mais 10% do dano recebido e troca o visual do Fulanov
  ...Object.fromEntries(
    [1, 2, 3].map((n) => [
      `armor${n}`,
      { kind: 'armorUp', title: `ARMADURA ${['', 'I', 'II', 'III'][n]}`, hint: `-${n * 10}% de dano`, color: 0xd8aa40, look: suitTexture(n) } satisfies PowerUpDef,
    ]),
  ),
  // Ato 2: patentes do traje de mergulho (mesmos -10% por nível; as armaduras do Ato 1 ficam para trás)
  ...Object.fromEntries(
    [1, 2, 3].map((n) => [
      `abyss${n}`,
      { kind: 'armorUp', title: `PATENTE ${['', 'I', 'II', 'III'][n]}`, hint: `-${n * 10}% de dano`, color: 0x7ff0e0, look: suitTexture(n, 2) } satisfies PowerUpDef,
    ]),
  ),
  // Mk II de cada arma, lâmina e forma do braço (nos segredos da fase dela): +25% de dano e desenho novo
  ...Object.fromEntries(
    WEAPON_IDS.map((id) => [
      mkPowerup(id),
      {
        kind: 'weaponUp',
        weapon: id,
        title: weaponName(id, 1).toUpperCase(),
        hint: isArm(id) ? '+25% de dano, e alcança mais longe' : '+25% de dano',
        color: isGun(id) ? 0x5ae8ff : 0xff5a3a,
        look: weaponTexture(id, 1, ''),
      } satisfies PowerUpDef,
    ]),
  ),
};
