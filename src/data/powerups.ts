import { armorKey, WEAPON_IDS, weaponTexture } from '../art/sprites';
import { mkPowerup } from './campaign';
import { weaponName, type WeaponId } from './weapons';
// Itens coletáveis. O id é o mesmo usado nos mapas (objeto "powerup", propriedade "id").
export interface PowerUpDef {
  /** Habilidade liberada (verificada pelo Player) ou upgrade de vida */
  kind: 'ability' | 'hpUp' | 'weaponUp' | 'armorUp';
  /** weaponUp: arma que sobe para o Mk II */
  weapon?: WeaponId;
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
  // Tanques de vida: um id por tanque (5, nos segredos das fases 2 a 6; vida máxima 100 → 200)
  ...Object.fromEntries(
    [1, 2, 3, 4, 5].map((n) => [
      `hpUp${n}`,
      { kind: 'hpUp', title: 'TANQUE DE VIDA', hint: 'Vida máxima +20', color: 0xb13e53, texture: 'item-hptank' } satisfies PowerUpDef,
    ]),
  ),
  // Armaduras (patentes): cada uma reduz mais 10% do dano recebido e troca o visual do Fulanov
  ...Object.fromEntries(
    [1, 2, 3].map((n) => [
      `armor${n}`,
      { kind: 'armorUp', title: `ARMADURA ${['', 'I', 'II', 'III'][n]}`, hint: `-${n * 10}% de dano`, color: 0xd8aa40, texture: armorKey(n) } satisfies PowerUpDef,
    ]),
  ),
  // Mk II de cada arma (segredos da fase da arma): +25% de dano e desenho novo
  ...Object.fromEntries(
    WEAPON_IDS.map((id) => [
      mkPowerup(id),
      {
        kind: 'weaponUp',
        weapon: id,
        title: weaponName(id, 1).toUpperCase(),
        hint: '+25% de dano',
        color: 0xff8a30,
        texture: weaponTexture(id, 1),
      } satisfies PowerUpDef,
    ]),
  ),
};
