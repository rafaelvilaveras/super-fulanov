import Phaser from 'phaser';
import { UI_SCALE } from '../config';
import { onDevice } from '../controls/device';
import { EXECUTE } from '../data/blades';
import type { Player } from '../entities/Player';
import { HUD_LESSONS, type HudLessons } from '../ui/hud';
import { LessonPlate } from '../ui/LessonHud';
import { TOAST, TOAST_MS } from '../ui/Toasts';
import { play } from './Audio';
import { OVERLAY_DEPTH } from './Lighting';
import type { LevelSave } from './Save';

// As lições das fases que ensinam a jogar: o comando aparece numa placa, no lugar em que se precisa dele, com a tecla afundando do
// jeito certo (um toque, segurar, uma depois da outra). Depois de aparecer ela não se perde mais: quem segue em frente a leva
// para o canto da tela (ui/LessonHud.ts), onde ela espera até ser cumprida ou a fase acabar. Quem já usou o comando não a vê.

/**
 * Da DSL dos mapas (`sign`): `deed` = o feito que a cumpre; `here` = antes de a placa aparecer, ele não vale; `more` = o resto da
 * frase, para quando ela já está longe do lugar dela
 */
export interface SignDef {
  deed: string;
  keys: string;
  verb: string;
  more: string;
  here: boolean;
  x: number;
  y: number;
}

/** De que distância do jogador ela aparece (px) */
const NEAR = { x: 220, y: 200 };
const FADE_MS = 160;
/** O golpe de fúria só se ensina com alguém para levá-lo (px) */
const IN_SIGHT = 240;
/** Acima da cabeça de quem ela acompanha, a altura de uma placa sobre a outra e a folga até o alto da tela (px) */
const OVERHEAD = 54;
const STACK = 56;
const TOP = 24;
/** Mais perto que isto, uma placa passa por cima da outra (px) */
const CROSS = { x: 120, y: STACK };
/** Quem acorda vê primeiro o nome do lugar: até ele sumir, nenhuma placa nova (ms). Nos avisos do alto da tela, o mesmo */
const HUSH_MS = 3300;
/** Andar conta depois de tanto tempo andando (ms) */
const WALK_MS = 260;

/** Quem uma placa acompanha */
type Host = Pick<Phaser.Physics.Arcade.Sprite, 'x'> & { body: { top: number } };

interface Sign {
  def: SignDef;
  id: string;
  plate: LessonPlate | null;
  /** Já foi a vez dela: daqui em diante, só some cumprida */
  met: boolean;
  /** Onde a placa estava na tela quando ele a deixou para trás */
  from?: { x: number; y: number };
}

export class Signs {
  private signs: Sign[] = [];
  /** As que esperam no canto da tela, na ordem em que foram para lá */
  private pending: Sign[] = [];
  private lessons: NonNullable<LevelSave['lessons']> = {};
  private walked = 0;
  private hush: number;

  constructor(
    private scene: Phaser.Scene,
    private player: Player,
    state: LevelSave,
    defs: SignDef[],
  ) {
    this.hush = player.lying ? HUSH_MS : 0;
    if (!defs.length) return;
    const lessons = (this.lessons = state.lessons ??= {});
    this.signs = defs
      .map((def) => ({ def, id: `${def.deed}${def.here ? `@${def.x},${def.y}` : ''}`, plate: null, met: false }))
      .filter(({ id }) => !lessons[id]);
    // De volta ao altar, ou depois de morrer: as que esperavam continuam esperando. Quem voltou sem a arma, que ainda não tinha
    // achado quando salvou, encontra as lições dela de novo nos lugares
    this.pending = Object.keys(lessons).flatMap((id) => this.signs.find((s) => s.id === id && this.able(s.def.deed)) ?? []);
    for (const s of this.pending) s.met = true;
    this.tell();
    player
      .on('jump', () => this.done(player.inWater ? 'swim' : 'jump'))
      .on('shot', () => this.done('shoot'))
      .on('parry', () => this.done('parry'))
      .on('devour', () => this.done('devour'))
      .on('deed', (deed: string) => {
        this.done(deed);
        // O golpe de fúria também é um golpe carregado
        if (deed === 'fury') this.done('charge');
      });
    // Com outro aparelho nas mãos, a mesma placa com as teclas dele
    onDevice(scene, () => {
      for (const s of this.signs) {
        const old = s.plate?.root;
        if (!old) continue;
        s.plate = this.plateOf(s.def);
        s.plate.root.setPosition(old.x, old.y).setAlpha(old.alpha);
        old.destroy();
      }
    });
    const { events } = scene.game;
    const wait = () => (this.hush = Math.max(this.hush, TOAST_MS));
    events.on(TOAST, wait);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      events.off(TOAST, wait);
      scene.registry.set(HUD_LESSONS, null);
    });
  }

  update(delta: number) {
    if (!this.signs.length) return;
    const { player } = this;
    this.walked = player.onGround && Math.abs(player.body.velocity.x) > 60 ? this.walked + delta : 0;
    if (this.walked > WALK_MS) this.done('walk');
    if (player.crouching) this.done('crouch');
    this.hush -= delta;
    const { x, y } = player.body.center;
    const top = this.scene.cameras.main.worldView.y + TOP + STACK;
    const above = (host: Host) => Math.round(Math.max(top, host.body.top - OVERHEAD));
    const hosts = new Map(this.signs.map((s) => [s, this.hostOf(s.def.deed)]));
    // Dos lugares, a vez é da placa mais perto. Ela a cede à lição nova que venha num inimigo (podem ser duas, executar ou devorar,
    // empilhadas) e à placa que lhe passe por cima
    const far = ({ def }: Sign) => Math.hypot(def.x - x, def.y - y);
    const [here] = this.signs
      .filter((s) => hosts.get(s) === undefined && !this.pending.includes(s) && Math.abs(s.def.x - x) < NEAR.x && Math.abs(s.def.y - y) < NEAR.y)
      .sort((a, b) => far(a) - far(b));
    const crosses = (host: Host, { def }: Sign) => Math.abs(host.x - def.x) < CROSS.x && Math.abs(above(host) - def.y) < CROSS.y;
    const busy = !!here && [...hosts].some(([s, host]) => host && (!this.pending.includes(s) || crosses(host, here)));
    const stacked = new Map<Host, number>();
    for (const s of this.signs) {
      const { def } = s;
      const host = hosts.get(s);
      const near = !!host || (s === here && !busy && (!!s.plate || this.hush <= 0));
      s.met ||= near || s === here;
      // Passou a vez dela (ele se afastou, o inimigo se recompôs): vai para o canto da tela
      if (!near && s.met && (s.plate || s !== here) && !this.pending.includes(s)) this.keep(s);
      if (!near && !s.plate) continue;
      const { root } = (s.plate ??= this.plateOf(def));
      if (host) {
        const nth = stacked.get(host) ?? 0;
        stacked.set(host, nth + 1);
        root.setPosition(Math.round(host.x), above(host) - nth * STACK);
      } else if (host === undefined) root.setPosition(def.x, def.y);
      root.setAlpha(Phaser.Math.Clamp(root.alpha + ((near ? 1 : -1) * delta) / FADE_MS, 0, 1)).setVisible(root.alpha > 0);
      s.plate.update(delta);
    }
  }

  private plateOf(def: SignDef) {
    const plate = new LessonPlate(this.scene, def, this.player.act);
    plate.root.setScale(UI_SCALE).setDepth(OVERLAY_DEPTH).setAlpha(0);
    return plate;
  }

  /** Ele já tem com que fazer? */
  private able(deed: string) {
    const { arsenal, duelist } = this.player;
    switch (deed) {
      case 'shoot':
        return arsenal.list().length > 0;
      case 'cut':
      case 'charge':
      case 'execute':
      case 'fury':
        return !!duelist?.blade;
      case 'pull':
      case 'cling':
      case 'leap':
      case 'grab':
      case 'devour':
        return !!duelist?.arm;
      default:
        return true;
    }
  }

  /** Quem a placa acompanha; undefined: fica no lugar dela; null: ainda não é hora */
  private hostOf(deed: string): Host | null | undefined {
    if (!this.able(deed)) return null;
    const { player } = this;
    const duelist = player.duelist!;
    switch (deed) {
      case 'pull':
      case 'cling':
        return duelist.clinging ? null : undefined;
      case 'leap':
        return duelist.clinging ? player : null;
      case 'grab':
        return (!duelist.clinging && duelist.preyNear()) || null;
      case 'execute':
      case 'devour':
        return duelist.exposedNear(EXECUTE.reach) ?? null;
      case 'fury':
        return duelist.furious && duelist.foeNear(IN_SIGHT) && !duelist.exposedNear(EXECUTE.reach) ? player : null;
      default:
        return undefined;
    }
  }

  /** Vai para o canto da tela, a partir de onde a placa está */
  private keep(s: Sign) {
    const root = s.plate?.root;
    if (root && root.alpha > 0.3) {
      const { x, y } = this.scene.cameras.main.worldView;
      s.from = { x: (root.x - x) / UI_SCALE, y: (root.y - y) / UI_SCALE };
    }
    root?.setAlpha(0);
    this.pending.push(s);
    this.lessons[s.id] = false;
    this.tell();
  }

  private done(deed: string) {
    this.signs = this.signs.filter((s) => {
      if (s.def.deed !== deed || (s.def.here && !s.met)) return true;
      this.lessons[s.id] = true;
      const root = s.plate?.root;
      // Aprendeu: a placa sobe e se apaga; no canto da tela, quem apaga a linha é o HUD
      if (this.pending.includes(s) || (root && root.alpha > 0.3)) play('ui.tick');
      if (root)
        this.scene.tweens.add({ targets: root, y: root.y - 14, alpha: 0, duration: 260, ease: 'Quad.easeOut', onComplete: () => root.destroy() });
      return false;
    });
    const waiting = this.pending.filter((s) => this.signs.includes(s));
    if (waiting.length === this.pending.length) return;
    this.pending = waiting;
    this.tell();
  }

  /** Fim da fase: o que ficou por cumprir não espera mais. Quem voltar a ela encontra as placas nos lugares delas */
  finish() {
    for (const { id } of this.pending) delete this.lessons[id];
  }

  /** Diz ao HUD quem espera no canto da tela */
  private tell() {
    const list = this.pending.map(({ id, def: { keys, verb, more }, from }) => ({ id, keys, verb, more, from }));
    this.scene.registry.set(HUD_LESSONS, { act: this.player.act, list } satisfies HudLessons);
  }
}
