import type { Hit } from '../../../combat/types';
import { during, Scripts, type Script } from '../../../systems/Script';
import { rules } from '../../../systems/Settings';
import type { FormBoss } from '../FormBoss';

/** Com que fração do peso concorre o golpe que acabou de sair */
const STALE = 0.2;
/** Quem não sai deste raio (px) está acampado */
const CAMP = 110;

/**
 * Cabeça de uma forma do chefe: entre os golpes ela anda, olha ou paira (`roam`); quando a folga acaba, escolhe um golpe
 * pelo peso que cada um tem naquela situação e o toca como roteiro (systems/Script.ts).
 */
export abstract class Brain<Move extends string = string> {
  protected readonly script = new Scripts();
  /** Folga (ms) até o próximo golpe */
  protected rest = 700;
  /** Há quanto tempo (ms) o jogador não sai do lugar */
  protected camped = 0;
  private last?: Move;
  private anchor = { x: 0, y: 0 };

  constructor(protected readonly boss: FormBoss) {}

  /** Peso de cada golpe agora (0 ou ausente: não serve) */
  protected abstract weights(): Partial<Record<Move, number>>;
  protected abstract perform(move: Move): Script;
  protected abstract roam(time: number, delta: number): void;

  /** Defesa: o golpe que passa por ela */
  guard(hit: Hit) {
    return hit;
  }
  /** Levou dano (as mudanças de humor ficam aqui) */
  hurt() {}
  /** Cor do corpo */
  get tint() {
    return 0xffffff;
  }

  /** O golpe acabou ou foi interrompido: volta ao normal */
  protected settle() {
    const { boss } = this;
    boss.contactDamage = boss.look.damage;
    boss.still();
  }

  /** No meio de um golpe */
  get busy() {
    return this.script.busy;
  }
  /** Aparado: larga o golpe e perde um instante; com `ms`, fica tonto por esse tempo */
  reel(ms = 0) {
    this.stop();
    this.script.run(this.sway(ms || 520, ms > 0));
  }
  private *sway(ms: number, stunned: boolean): Script {
    const { boss } = this;
    boss.contactDamage = 0;
    boss.sag(stunned);
    yield* during(ms, (k) => void boss.body.setVelocityX(-boss.dir * 90 * Math.max(0, 1 - k * (ms / 260))));
  }

  /** Larga o que estiver fazendo */
  stop() {
    this.script.stop();
    this.settle();
  }

  update(time: number, delta: number) {
    const { player } = this.boss;
    if (Math.hypot(player.x - this.anchor.x, player.y - this.anchor.y) > CAMP) {
      this.anchor = { x: player.x, y: player.y };
      this.camped = 0;
    } else this.camped += delta;
    if (this.script.busy) {
      this.script.update(delta);
      if (!this.script.busy) this.settle();
      return;
    }
    this.roam(time, delta);
    this.rest -= delta / rules().bossRest;
    if (this.rest <= 0 && !player.dead) this.start(this.choose());
  }

  /** Começa um golpe */
  start(move: Move) {
    this.last = move;
    this.script.run(this.perform(move));
  }

  private choose(): Move {
    const options = (Object.entries(this.weights()) as [Move, number][]).map(([move, w]): [Move, number] => [
      move,
      move === this.last ? w * STALE : w,
    ]);
    let roll = Math.random() * options.reduce((sum, [, w]) => sum + w, 0);
    for (const [move, w] of options) if ((roll -= w) < 0) return move;
    return options[0][0];
  }

  /** Quanto dura o preparo de um golpe que leva `ms` */
  protected ready(ms: number) {
    return this.boss.ready(ms);
  }
  /** Onde o jogador está: distância de lado, e quanto os pés dele estão acima dos do chefe (px) */
  protected get gap() {
    const { player, x, y } = this.boss;
    return { dx: Math.abs(player.x - x), above: y - player.y };
  }
  /** Fração da vida que resta */
  protected get left() {
    return this.boss.hp / this.boss.maxHp;
  }
}
