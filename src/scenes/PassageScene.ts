import Phaser from 'phaser';
import { sceneData, sceneTexture, loadScene, type SceneData } from '../art/scenes';
import { weaponTexture } from '../art/sprites';
import { GAME_HEIGHT as VH, GAME_WIDTH as VW, UI_HEIGHT, UI_WIDTH } from '../config';
import { actOf, CAMPAIGN, mapLine, mapName } from '../data/rooms';
import type { WeaponId } from '../data/weapons';
import { duckMusic, play } from '../systems/Audio';
import { Cataract } from '../systems/Cataract';
import { CARD, CINEMA, type Card } from '../systems/Cinema';
import type { LevelStats } from '../systems/Level';
import type { RoomTarget } from '../systems/Rooms';
import { unlockedPhases, type LevelSave } from '../systems/Save';
import { during, FRAME, Scripts, type Script } from '../systems/Script';
import { crossedToAct2 } from '../systems/State';
import { fixedCamera } from '../systems/View';
import { BacklitHero, type HeroLook } from '../ui/BacklitHero';
import { Curtain } from '../ui/Curtain';
import { Gloom } from '../ui/Gloom';
import { band, rule } from '../ui/ornaments';
import { INK, piece, PIECES, PX, write } from '../ui/type';
import { backToTitle } from './PauseScene';

// A passagem de uma fase para a outra. A tela se fecha (fogo no Ato 1, água no Ato 2), vêm os resultados e a viagem: o herói
// corre contra a paisagem da próxima fase enquanto uma luz anda pela corrente de medalhas; depois a tela se abre lá. A
// próxima fase é carregada nesse meio-tempo. Também abre o jogo a partir do título e conta a queda para o Ato 2.

export interface PassageData {
  /** Aonde se vai (sem fase = fim do jogo) */
  to: RoomTarget;
  /** De onde se vem, quando é o fim de uma fase */
  done?: { room: string; stats: LevelStats; side: 1 | -1; hero: HeroLook };
}

const { FloatBetween: between, Linear: mix, Clamp: clamp } = Phaser.Math;
const { Easing } = Phaser.Math;
const CX = UI_WIDTH / 2;

/** Tempos (ms) da cortina: fechar na saída, fechar no fim da viagem, abrir na fase */
const CURTAIN = { leave: 1050, go: 620, open: 1000 } as const;
/** Chão da viagem (px do mundo) e onde o herói corre */
const GROUND = 322;
const HERO_X = 214;
const RUN = 205;
/** Quanto a paisagem anda para cada px do chão, e em quantos segundos ela inteira pode passar */
const DRIFT = { far: 0.14, mid: 0.36 } as const;
const TRIP_S = 22;

/** Corrente das medalhas do ato */
const CHAIN = { x: 34, step: 42, y: 25 } as const;
const LOCKED = 0x2e2a36;

/** Luz de cada paisagem no contorno do herói */
const RIM: Record<string, number> = {
  cripta: 0xa8ccd4,
  masmorras: 0xe09a50,
  catedral: 0xff7a58,
  fosso: 0x98c0d0,
  fundicao: 0xffb850,
  claustro: 0xb0c4e4,
  covil: 0xff7a58,
  porto: 0xc0d4e8,
  canais: 0xb0e4d0,
  mercado: 0xf0a860,
  farol: 0x68c0b4,
  cisternas: 0xbce8d8,
  palacio: 0x8cc4f4,
  fenda: 0xffa878,
};

/** A queda para o Ato 2 */
const FALL_LINES = [
  'A Abominação tomba, e o chão do covil se abre.',
  'O Fulanov cai nas águas negras; a armadura se parte',
  'e as armas afundam no escuro.',
  'Quando acorda, veste um velho traje de mergulho.',
];
/** Armas que afundam ao longe, e as de perto: [peça, x, y, px/s] */
const LOST: WeaponId[] = ['rail', 'plasma', 'dshotgun', 'lightning', 'grenade', 'disintegrator', 'pistol'];
const SINKING: [string, number, number, number][] = [
  ['perdida-mg', 128, -30, 21],
  ['perdida-rocket', 520, -96, 26],
  ['perdido-elmo', 236, -150, 34],
  ['perdida-shotgun', 440, -260, 30],
];
/** O sol que nasce na paisagem da última fase: a coluna dele e a linha do mar (px da imagem `far`; vistas/abyss.mjs) */
const SUNRISE = { x: 1226, sea: 268 };
const EPILOGUE = [
  'A Mãe das Marés se cala, e a cidade enfim afunda em paz.',
  'O Fulanov sobe até onde a água é clara.',
  'Pela primeira vez em muito tempo, amanhece.',
];

const time = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export class PassageScene extends Phaser.Scene {
  private scripts!: Scripts;
  private curtain!: Curtain;
  private trip!: PassageData;
  /** Alguém pediu para seguir (Enter, Espaço, Z ou clique) */
  private asked = false;
  /** O que cada trecho desenha por quadro */
  private painters: ((delta: number) => void)[] = [];
  /** Fundo preto, enquanto não há jogo atrás */
  private black!: Phaser.GameObjects.Rectangle;
  private stage!: Phaser.GameObjects.Container;
  private loaded = false;

  constructor() {
    super('Passage');
  }

  create(data: PassageData) {
    fixedCamera(this);
    this.trip = data;
    this.asked = false;
    this.loaded = false;
    this.painters = [];
    this.scripts = new Scripts();
    this.black = this.add.rectangle(0, 0, UI_WIDTH, UI_HEIGHT, 0x000000).setOrigin(0).setVisible(false);
    this.stage = this.add.container();
    this.curtain = new Curtain(this, actOf(data.to.room || data.done!.room) === 2, data.done?.side ?? 1);
    const ask = () => (this.asked = true);
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => !e.repeat && ['Enter', 'Space', 'KeyZ'].includes(e.code) && ask());
    this.input.on('pointerdown', ask);
    this.scripts.run(this.play());
  }

  update(_time: number, delta: number) {
    // Um engasgo (a próxima fase sendo montada) não come a animação
    const dt = Math.min(delta, 50);
    this.scripts.update(dt);
    for (const paint of this.painters) paint(dt);
    this.curtain.update(dt);
  }

  // ---------------------------------------------------------------- roteiro
  private *play(): Script {
    const { to, done } = this.trip;
    const falls = !!to.room && actOf(to.room) === 2 && !crossedToAct2(this.registry);
    play(actOf(to.room || done!.room) === 2 ? 'passage.flood' : 'passage.burn');
    yield* this.shut(done ? CURTAIN.leave : CURTAIN.go);
    // Tudo preto: a fase (ou o título) sai de cena
    this.black.setVisible(true);
    this.game.events.emit(CINEMA, false);
    this.scene.setVisible(false, 'UI');
    if (!done) this.scene.stop('Title');
    this.scene.stop('Game');
    yield 60;
    if (to.room) this.fetch(to.room);
    this.curtain.open(1);
    if (done) yield* this.results(done.room, done.stats, !to.room);
    if (!to.room) {
      yield* this.epilogue(done!);
      backToTitle(this);
      return;
    }
    if (falls) yield* this.fall(to.room);
    else if (done) yield* this.travel(done, to.room);
    yield* this.shut(this.curtainMs(!!done || falls));
    this.clear();
    yield* this.waitLoad();
    yield* this.enter(to, !done && !falls);
  }

  /** Fecha a cortina e espera */
  private *shut(ms: number): Script {
    let shut = false;
    this.curtain.close(ms, () => (shut = true));
    yield () => shut;
  }
  /** Vindo do título a tela já está fechada: não há o que cobrir */
  private curtainMs(shown: boolean) {
    return shown ? CURTAIN.go : 1;
  }

  /** Monta a fase atrás da cortina e abre */
  private *enter(to: RoomTarget, card: boolean): Script {
    let ready = false;
    this.scene.get('Game').events.once(Phaser.Scenes.Events.CREATE, () => (ready = true));
    this.scene.launch('Game', to);
    if (!this.scene.isActive('UI')) this.scene.launch('UI');
    yield () => ready;
    yield 80;
    this.scene.setVisible(true, 'UI');
    this.black.setVisible(false);
    const water = actOf(to.room) === 2;
    // A tela se abre a partir de onde o jogador está: ele começa a fase à esquerda
    this.curtain.dress(water, 1);
    play(water ? 'passage.flood' : 'passage.burn', null, { vol: 0.45, pitch: 0.86 });
    let open = false;
    this.curtain.open(CURTAIN.open, () => (open = true));
    if (card && to.spawn === 'start') {
      yield 450;
      this.game.events.emit(CARD, {
        title: mapName(to.room).toUpperCase(),
        line: mapLine(to.room),
        color: water ? INK.tide : INK.gold,
        place: true,
      } satisfies Card);
    }
    yield () => open;
    this.scene.stop();
  }

  // ---------------------------------------------------------------- carregar
  private fetch(room: string) {
    loadScene(this, room);
    if (!this.load.list.size) {
      this.loaded = true;
      return;
    }
    this.load.once(Phaser.Loader.Events.COMPLETE, () => (this.loaded = true));
    this.load.start();
  }
  /** Espera o cenário; se demorar, mostra uma brasa que cresce no pé da tela */
  private *waitLoad(): Script {
    if (this.loaded) return;
    yield 250;
    if (this.loaded) return;
    const bar = this.add.graphics().setDepth(1001);
    const color = actOf(this.trip.to.room) === 2 ? INK.tide : INK.ember;
    while (!this.loaded) {
      const w = 90 * clamp(this.load.progress, 0, 1);
      bar
        .clear()
        .fillStyle(0x2a2430)
        .fillRect(CX - 45, 164, 90, 1)
        .fillStyle(color)
        .fillRect(CX - 45, 164, w, 1)
        .fillStyle(INK.bone)
        .fillRect(CX - 45 + w - 1, 163.5, 1, 2);
      yield FRAME;
    }
    bar.destroy();
  }
  /** As imagens da paisagem já chegaram? (são as primeiras da fila) */
  private seen(room: string) {
    return ['far', 'mid', 'front'].every((name) => this.textures.exists(sceneTexture(room, name)));
  }

  private clear() {
    this.painters = [];
    this.tweens.killAll();
    this.stage.removeAll(true);
  }

  // ---------------------------------------------------------------- resultados
  /** Espera `ms`, ou menos, se alguém tiver pressa */
  private *rest(ms: number): Script {
    for (let t = 0; t < ms && !this.asked;) t += yield FRAME;
  }
  private fadeIn(objects: (Phaser.GameObjects.GameObject & { alpha: number; y: number })[], ms = 260, rise = 3) {
    for (const o of objects) {
      const y = o.y;
      o.alpha = 0;
      o.y = y + rise;
      this.tweens.add({ targets: o, alpha: 1, y, duration: ms, ease: 'Cubic.easeOut' });
    }
  }

  private *results(room: string, stats: LevelStats, last: boolean): Script {
    const { stage } = this;
    const act = actOf(room);
    const accent = act === 2 ? INK.tide : INK.gold;
    const gloom = this.gloom(act === 2, 0);
    this.tweens.add({ targets: gloom, light: 0.85, duration: 900, ease: 'Sine.easeOut' });
    this.motes(act === 2);
    const put = <T extends Phaser.GameObjects.GameObject>(o: T) => (stage.add(o), o);
    duckMusic(0.35, 1.6);

    // A medalha cai no lugar
    const medal = put(piece(this, CX, 43, `medalhao-${room}`));
    const halo = put(this.add.image(CX, 43, 'glow').setTint(accent).setAlpha(0).setScale(0.8).setBlendMode(Phaser.BlendModes.ADD));
    stage.moveDown(halo);
    yield* during(230, (k) => {
      medal.setScale(PX * mix(2.1, 1, Easing.Cubic.In(k))).setAlpha(Math.min(1, k * 1.6));
    });
    medal.setScale(PX);
    play('passage.medal');
    this.cameras.main.shake(140, 0.006);
    halo.setAlpha(0.75);
    this.tweens.add({ targets: halo, alpha: 0.26, duration: 900, ease: 'Quad.easeOut' });
    this.burst(CX, 43, 22, act === 2);
    yield* this.rest(240);

    const title = put(write(this, CX, 82, last ? 'FIM DA JORNADA' : 'FASE CONCLUÍDA', { face: 'titulo', color: accent, align: 0.5 }));
    const line = put(this.rule(CX, 91.5, 92, accent));
    const name = put(write(this, CX, 99, mapName(room), { color: INK.dim, align: 0.5 }));
    this.fadeIn([title, line, name]);
    yield* this.rest(340);

    // Uma linha de cada vez, com o número subindo
    const share = (stats.kills + stats.secrets) / Math.max(1, stats.enemies + stats.totalSecrets);
    const rows: [string, (k: number) => string, boolean][] = [
      ['Tempo', (k) => time(stats.timeMs * k), false],
      ['Abates', (k) => `${Math.round(stats.kills * k)} / ${stats.enemies}`, stats.kills >= stats.enemies],
      ['Segredos', (k) => `${Math.round(stats.secrets * k)} / ${stats.totalSecrets}`, stats.secrets >= stats.totalSecrets],
    ];
    let y = 113;
    for (const [label, value, full] of rows) {
      const dots = put(this.leader(CX - 62, CX + 62, y));
      const left = put(write(this, CX - 62, y, label, { color: INK.dim }));
      const right = put(write(this, CX + 62, y, value(0), { align: 1 }));
      this.fadeIn([dots, left, right], 160, 0);
      let tick = 0;
      yield* during(this.asked ? 1 : 380, (k, dt) => {
        right.setText(value(this.asked ? 1 : Easing.Quadratic.Out(k)));
        if ((tick -= dt) < 0) {
          tick = 52;
          play('ui.tick', null, { vol: 0.7, pitch: 0.9 + k * 0.4 });
        }
        return !this.asked;
      });
      right.setText(value(1));
      if (full && label !== 'Tempo') right.setTint(accent);
      y += 9.5;
    }
    yield* this.rest(160);

    const percent = Math.floor(share * 100);
    const total = put(write(this, CX, y + 4.5, `CONCLUSÃO ${percent}%`, { face: 'menu', color: percent === 100 ? accent : INK.bone, align: 0.5 }));
    this.fadeIn([total]);
    if (percent === 100) {
      yield* this.rest(260);
      // O lacre bate na medalha
      const seal = put(piece(this, CX + 21, 58, 'lacre'));
      yield* during(170, (k) => {
        seal.setScale(PX * mix(2, 1, Easing.Cubic.In(k))).setAlpha(k);
      });
      seal.setScale(PX).setAlpha(1);
      play('passage.seal');
      this.cameras.main.shake(90, 0.004);
      this.burst(CX + 21, 56, 12, false);
      if (stats.prize) this.fadeIn([put(write(this, CX, y + 14, `${stats.prize} mais forte`, { color: accent, align: 0.5 }))]);
    }
    yield* this.rest(500);

    const hint = put(write(this, CX, 172, 'Enter ou clique para seguir', { color: INK.iron, align: 0.5 }));
    this.tweens.add({ targets: hint, alpha: 0.35, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.asked = false;
    yield () => this.asked;
    this.asked = false;
    play('ui.confirm');
    const gone = stage.list.filter((o) => o !== medal);
    this.tweens.killTweensOf(gone);
    this.tweens.add({ targets: gone, alpha: 0, duration: 220 });
    // A medalha segue para o lugar dela na corrente
    if (!last && actOf(this.trip.to.room) === act) {
      const at = CHAIN.x + (CAMPAIGN.indexOf(room as never) % 7) * CHAIN.step;
      this.tweens.add({ targets: medal, x: at, y: CHAIN.y, scale: PX / 2, duration: 420, ease: 'Cubic.easeInOut' });
      yield 430;
    } else {
      this.tweens.add({ targets: medal, alpha: 0, duration: 220 });
      yield 230;
    }
    this.clear();
  }

  // ---------------------------------------------------------------- viagem
  private *travel(done: NonNullable<PassageData['done']>, room: string): Script {
    const { stage } = this;
    const water = actOf(room) === 2;
    const accent = water ? INK.tide : INK.gold;
    const chain = this.chain(room, done.room);
    if (!this.seen(room) && !this.loaded) yield () => this.seen(room) || this.loaded;

    const world = this.add.container().setScale(PX);
    stage.addAt(world, 0);
    const scenery = sceneData(this, room);
    const speed = { ground: RUN };
    if (scenery && this.seen(room)) this.landscape(world, room, scenery, speed);
    const light = RIM[room] ?? INK.bone;
    const hero = new BacklitHero(this, world, done.hero, { rim: light, shade: 0x34323e }, water);
    let x = -50;
    this.painters.push((delta) => hero.move(speed.ground, delta).place(x, GROUND + 1));
    if (scenery && this.seen(room)) this.foreground(world, room, scenery, speed);
    this.motes(water, 34);
    // Sombra no alto, onde fica a corrente; e o preto que se desfaz
    const cover = this.add.rectangle(0, 0, UI_WIDTH, UI_HEIGHT, 0x000000).setOrigin(0);
    stage.addAt(this.band(0, 58, 0.55), 1).addAt(cover, 2);
    this.tweens.add({ targets: cover, alpha: 0, duration: 750, ease: 'Sine.easeOut' });
    this.tweens.addCounter({ from: -50, to: HERO_X, duration: 1500, ease: 'Sine.easeOut', onUpdate: (t) => (x = t.getValue() ?? x) });

    yield* this.rest(520);
    yield* this.light(chain, room);
    const n = CAMPAIGN.indexOf(room as never) + 1;
    this.heading(`FASE ${n}`, mapName(room).toUpperCase(), mapLine(room), accent);
    yield* this.rest(2900);
    this.asked = false;
    play(water ? 'passage.flood' : 'passage.burn', null, { vol: 0.8, pitch: 1.12 });
    this.tweens.addCounter({ from: x, to: VW + 60, duration: 700, ease: 'Quad.easeIn', onUpdate: (t) => (x = t.getValue() ?? x) });
    this.curtain.dress(water, 1);
  }

  /** Nome grande no meio da tela, com o número em cima e a frase embaixo */
  private heading(small: string, big: string, line: string, accent: number, y = 78) {
    const parts = [
      this.band(y + 2, 40, 0.62),
      write(this, CX, y - 13, small, { face: 'menu', color: INK.dim, align: 0.5 }),
      write(this, CX, y, big, { face: 'titulo', color: accent, align: 0.5 }),
      this.rule(CX, y + 9.5, 96, accent),
      write(this, CX, y + 17, line, { color: INK.bone, align: 0.5 }),
    ];
    this.stage.add(parts);
    this.fadeIn(parts, 420);
  }
  private band(y: number, half: number, force: number) {
    const g = this.add.graphics();
    band(g, y, half, force);
    return g;
  }

  /** Paisagem da fase, como se vê do começo dela (ou da saída, com `end`), passando devagar; o chão é preto, com as silhuetas dela */
  private landscape(world: Phaser.GameObjects.Container, room: string, scenery: SceneData, speed: { ground: number }, end = false) {
    const { frontFrames, look } = scenery;
    const layer = (name: 'far' | 'mid') => {
      const share = name === 'far' ? 0.25 : 0.5;
      const image = this.add.image(0, 0, sceneTexture(room, name)).setOrigin(0);
      const start = this.viewOf(room, end);
      const room0 = image.width - VW;
      const from = clamp(Math.floor(start.x * share), 0, room0);
      image.y = -clamp(Math.floor(start.y * share), 0, image.height - VH);
      world.add(image);
      // Nunca acaba antes de a viagem acabar
      const pace = Math.min(DRIFT[name] * RUN, (room0 - from) / TRIP_S);
      let at = from;
      const move = (delta: number) => {
        at = Math.min(room0, at + (pace * (speed.ground / RUN) * delta) / 1000);
        image.x = -Math.floor(at);
      };
      return { image, move };
    };
    const [far, mid] = [layer('far'), layer('mid')];
    this.painters.push(far.move, mid.move);
    const water = Cataract.over(this, room, scenery, VW, VH);
    if (water) {
      world.add(water.image);
      this.painters.push(() => water.paint(-mid.image.x, -mid.image.y));
    }
    // Névoa que sobe do chão
    const [r, g, b, force] = look.fog;
    const fog = Phaser.Display.Color.GetColor(r * 255, g * 255, b * 255);
    const mist = this.add.graphics();
    for (let i = 0; i < 12; i++)
      mist.fillStyle(fog, Math.min(0.5, force * 1.6) * ((i + 1) / 12) ** 1.6 * 0.55).fillRect(0, GROUND - 96 + i * 8, VW, 8);
    world.add(mist);
    const frames = Object.entries(frontFrames);
    const ground = this.add.graphics();
    // Terra irregular: colunas de 2 px com a altura de um ruído que se repete a cada 512 px
    const bump = Array.from({ length: 256 }, (_, i) =>
      Math.round(Math.sin((i / 256) * Math.PI * 14) * 1.2 + Math.sin((i / 256) * Math.PI * 46 + 2) * 1.1 + between(-0.8, 0.8)),
    );
    let gone = 0;
    const props = this.shapes(
      world,
      room,
      frames.filter(([, f]) => f.edge === 'bottom'),
      // No epílogo o herói fica sozinho na margem, contra a água
      { every: [210, 420], y: GROUND + 9, tint: 0x0a080d, first: end ? HERO_X + 230 : 60 },
    );
    world.add(ground);
    this.painters.push((delta) => {
      gone += (speed.ground * delta) / 1000;
      props(gone);
      ground.clear().fillStyle(0x060508);
      const shift = Math.floor(gone);
      for (let i = 0; i <= VW / 2; i++) {
        const top = GROUND + bump[((i * 2 + shift) >> 1) & 255];
        ground.fillRect(i * 2 - (shift & 1), top, 2, VH - top);
      }
    });
    return far.image;
  }

  /** Silhuetas que passam entre o herói e quem olha */
  private foreground(world: Phaser.GameObjects.Container, room: string, { frontFrames }: SceneData, speed: { ground: number }) {
    const frames = Object.entries(frontFrames).filter(([, f]) => f.edge === 'bottom');
    const props = this.shapes(world, room, frames, { every: [520, 900], y: VH + 12, tint: 0x020203, first: 620 });
    let gone = 0;
    this.painters.push((delta) => props((gone += (speed.ground * 1.7 * delta) / 1000)));
  }

  /** Fileira sem fim de silhuetas, sorteadas à medida que chegam; devolve a função que as põe no lugar */
  private shapes(
    world: Phaser.GameObjects.Container,
    room: string,
    frames: [string, SceneData['frontFrames'][string]][],
    { every, y, tint, first = 60 }: { every: [number, number]; y: number; tint: number; first?: number },
  ) {
    const texture = this.textures.get(sceneTexture(room, 'front'));
    for (const [name, { box }] of frames) if (!texture.has(name)) texture.add(name, 0, ...box);
    const live: { image: Phaser.GameObjects.Image; at: number }[] = [];
    // Todas ficam na altura em que esta fileira entrou no recipiente
    const row = this.add.container();
    world.add(row);
    let next = first;
    return (gone: number) => {
      while (frames.length && next < gone + VW + 260) {
        const [name] = Phaser.Utils.Array.GetRandom(frames);
        const image = this.add
          .image(0, y, texture.key, name)
          .setOrigin(0.5, 1)
          .setTint(tint)
          .setTintMode(Phaser.TintModes.FILL)
          .setFlipX(Math.random() < 0.5);
        row.add(image);
        live.push({ image, at: next });
        next += between(...every);
      }
      for (const s of live) s.image.x = Math.floor(s.at - gone);
      while (live.length && live[0].image.x < -260) live.shift()!.image.destroy();
    };
  }

  /** Canto da câmera no começo da fase (px do mundo) */
  private viewOf(room: string, end: boolean) {
    const map = this.make.tilemap({ key: room });
    const spawn = map.getObjectLayer('objects')?.objects.find((o) => (end ? o.type === 'exit' : o.type === 'spawn' && o.name === 'start'));
    const view = {
      x: clamp((spawn?.x ?? 0) - VW / 2, 0, map.widthInPixels - VW),
      y: clamp((spawn?.y ?? 0) - 242, 0, map.heightInPixels - VH),
    };
    map.destroy();
    return view;
  }

  // ---------------------------------------------------------------- medalhas
  /** A corrente do ato: as fases alcançadas acesas, as outras apagadas; `from` = a que acabou agora */
  private chain(room: string, from?: string) {
    const act = actOf(room);
    const phases = CAMPAIGN.slice((act - 1) * 7, act * 7);
    const open = unlockedPhases(CAMPAIGN);
    const saved = (this.registry.get('levels') as Record<string, LevelSave> | undefined) ?? {};
    const at = (i: number) => CHAIN.x + i * CHAIN.step;
    const box = this.add.container();
    this.stage.add(box);
    const lit = (key: string) => key !== room && open.has(key);
    const links = phases.slice(1).map((key, i) => piece(this, at(i) + CHAIN.step / 2, CHAIN.y, `elos-${act}`).setTint(lit(key) ? 0xffffff : LOCKED));
    const medals = phases.map((key, i) => piece(this, at(i), CHAIN.y, `medalha-${key}`).setTint(lit(key) ? 0xffffff : LOCKED));
    box.add([...links, ...medals]);
    phases.forEach((key, i) => saved[key]?.complete && box.add(piece(this, at(i) + 8, CHAIN.y + 9, 'lacre-menor')));
    // A que acabou de vir dos resultados já está no lugar; o resto chega
    const came = from ? phases.indexOf(from as never) : -1;
    const rest = box.list.filter((o) => o !== medals[came]) as Phaser.GameObjects.Image[];
    this.fadeIn(rest, 420, -5);
    return { box, links, medals, phases };
  }

  /** A luz corre da medalha anterior até a da próxima fase e a acende */
  private *light({ links, medals, phases, box }: ReturnType<PassageScene['chain']>, room: string): Script {
    const water = actOf(room) === 2;
    const accent = water ? INK.tide : INK.ember;
    const i = phases.indexOf(room as never);
    const glow = this.add.image(0, CHAIN.y, 'glow').setTint(accent).setScale(0.16).setBlendMode(Phaser.BlendModes.ADD);
    box.addAt(glow, links.length);
    play('passage.links');
    const [x0, x1] = [i ? medals[i - 1].x + 11 : medals[0].x - 30, medals[i].x];
    yield* during(this.asked ? 1 : 800, (k) => {
      const x = mix(x0, x1, Easing.Sine.InOut(k));
      glow.setPosition(x, CHAIN.y).setAlpha(0.7 + 0.3 * Math.sin(k * 40));
      if (Math.random() < 0.5) this.burst(x, CHAIN.y, 1, water, 14);
      if (i && k > 0.3) links[i - 1].setTint(0xffffff);
      return !this.asked;
    });
    if (i) links[i - 1].setTint(0xffffff);
    const next = medals[i];
    next.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.time.delayedCall(70, () => next.active && next.setTintMode(Phaser.TintModes.MULTIPLY));
    this.tweens.add({ targets: next, scale: { from: PX * 1.35, to: PX }, duration: 380, ease: 'Back.easeOut' });
    this.burst(next.x, CHAIN.y, 16, water);
    this.tweens.add({ targets: glow, scale: 0.42, alpha: 0.4, duration: 260 });
    this.tweens.add({ targets: glow, alpha: 0.22, duration: 900, delay: 260, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  // ---------------------------------------------------------------- a queda (Ato 1 → Ato 2) e o fim
  private *fall(room: string): Script {
    const { stage } = this;
    this.asked = false;
    const gloom = this.gloom(true, 1.15);
    const world = this.add.container().setScale(PX);
    stage.add(world);
    // O que ele perde: as armas do Ato 1 ao longe, em silhueta, e umas poucas de perto, junto com o elmo
    const far = LOST.map((id, i) => {
      const image = this.add
        .image(0, 0, weaponTexture(id, 0, 1, ''))
        .setTint([0x1d4d58, 0x133a45][i % 2])
        .setTintMode(Phaser.TintModes.FILL);
      return { image, x: 40 + ((i * 197) % 560), y: -40 - i * 52, v: 30 + (i % 3) * 7, sway: between(0, 6) };
    });
    const near = SINKING.map(([name, x, y, v]) => ({ image: this.relic(name), x, y, v, sway: between(0, 6) }));
    const hero = this.relic('afunda-0');
    world.add([...far.map((s) => s.image.setAngle(between(-70, 70))), ...near.map((s) => s.image), hero]);
    const breath = this.bubbles(world);
    let t = 0;
    let [y, rest] = [-70, 148];
    this.painters.push((delta) => {
      t += delta / 1000;
      gloom.deep = Math.min(0.9, t / 13);
      for (const s of [...far, ...near]) {
        s.y += (s.v * delta) / 1000;
        s.image.setPosition(Math.round(s.x + Math.sin(t * 0.8 + s.sway) * 8), Math.round(s.y));
      }
      // Entra depressa e vai perdendo o embalo
      y += (rest - y) * Math.min(1, (delta / 1000) * 0.85) + (delta / 1000) * 2;
      const x = VW / 2 + 8 + Math.sin(t * 0.55) * 9;
      this.show(hero, `afunda-${Math.floor(t * 5) % 8}`);
      hero.setPosition(Math.round(x), Math.round(y));
      breath(delta, x - 34, y - 26, t < 1.4 ? 26 : 3.2);
    });
    this.motes(true, 40);
    const cover = this.add.rectangle(0, 0, UI_WIDTH, UI_HEIGHT, 0x000000).setOrigin(0);
    stage.add(cover);
    this.tweens.add({ targets: cover, alpha: 0, duration: 700 });
    duckMusic(0.25, 6);
    play('plunge');
    yield* this.rest(1500);
    const shade = this.band(158, 30, 0.5);
    const lines = FALL_LINES.map((line, i) => write(this, CX, 146 + i * 8.5, line, { align: 0.5 }).setAlpha(0));
    stage.add([shade.setAlpha(0), ...lines]);
    this.tweens.add({ targets: shade, alpha: 1, duration: 500 });
    for (const line of lines) {
      this.tweens.add({ targets: line, alpha: 1, duration: 500 });
      yield* this.rest(1250);
    }
    yield* this.rest(1500);
    this.asked = false;
    this.tweens.killTweensOf([shade, ...lines]);
    this.tweens.add({ targets: [shade, ...lines], alpha: 0, duration: 260 });
    rest = 268;
    yield 280;
    const chain = this.chain(room);
    yield* this.rest(420);
    yield* this.light(chain, room);
    this.heading('ATO II', 'CIDADE AFOGADA', `${mapName(room)}: ${mapLine(room).toLowerCase()}`, INK.tide, 72);
    yield* this.rest(3200);
    this.asked = false;
    play('passage.flood', null, { vol: 0.8 });
    this.curtain.dress(true, 1);
  }

  /** Peça grande (scripts/art/portraits.mjs) com um fio de luz por cima, que vem da superfície */
  private relic(name: string) {
    const [edge, body] = [0, 1].map(() => this.add.image(0, 0, PIECES, name));
    edge.setPosition(-1, -1).setTint(0x9ff0e4).setTintMode(Phaser.TintModes.FILL).setAlpha(0.5);
    return this.add.container(0, 0, [edge, body]);
  }
  private show(relic: Phaser.GameObjects.Container, name: string) {
    for (const image of relic.list as Phaser.GameObjects.Image[]) image.setFrame(name);
  }

  /** Bolhas que sobem de um ponto; devolve a função que as solta (`rate` por segundo) e desenha */
  private bubbles(world: Phaser.GameObjects.Container) {
    const g = this.add.graphics();
    world.add(g);
    const live: { x: number; y: number; r: number; v: number; phase: number }[] = [];
    let due = 0;
    return (delta: number, x: number, y: number, rate: number) => {
      for (due += (rate * delta) / 1000; due >= 1; due--)
        live.push({ x: x + between(-14, 14), y: y + between(-8, 8), r: Math.round(between(0.6, 4)), v: between(46, 96), phase: between(0, 6) });
      g.clear();
      for (let i = live.length - 1; i >= 0; i--) {
        const b = live[i];
        b.y -= (b.v * delta) / 1000;
        b.phase += delta / 260;
        if (b.y < -8) live.splice(i, 1);
        const [cx, cy, r] = [Math.round(b.x + Math.sin(b.phase) * 3), Math.round(b.y), b.r];
        g.fillStyle(0x8fe4dc, 0.85);
        if (r < 2) g.fillRect(cx, cy, 1, 1);
        else {
          // Anel de 1 px sem os cantos, com um ponto de luz
          const [side, half] = [2 * r - 3, r - 1];
          g.fillRect(cx - half + 1, cy - half, side - 1 || 1, 1).fillRect(cx - half + 1, cy + half, side - 1 || 1, 1);
          g.fillRect(cx - half, cy - half + 1, 1, side - 1 || 1).fillRect(cx + half, cy - half + 1, 1, side - 1 || 1);
          if (r > 2) g.fillStyle(0xf0fffc).fillRect(cx - half + 1, cy - half + 1, 1, 1);
        }
      }
    };
  }

  /** O fim do jogo: a última paisagem, sem pressa, e de volta ao título */
  private *epilogue(done: NonNullable<PassageData['done']>): Script {
    const { stage } = this;
    const world = this.add.container().setScale(PX);
    stage.add(world);
    const speed = { ground: 0 };
    const scenery = sceneData(this, done.room);
    if (scenery && this.seen(done.room)) this.dawn(world, this.landscape(world, done.room, scenery, speed, true));
    const hero = new BacklitHero(this, world, done.hero, { rim: RIM[done.room] ?? INK.gold, shade: 0x34323e }, true);
    this.painters.push((delta) => hero.move(0, delta).place(HERO_X, GROUND + 1));
    this.motes(true, 20);
    const cover = this.add.rectangle(0, 0, UI_WIDTH, UI_HEIGHT, 0x000000).setOrigin(0);
    stage.add(cover);
    this.tweens.add({ targets: cover, alpha: 0, duration: 2200, ease: 'Sine.easeInOut' });
    yield* this.rest(2000);
    for (const [i, line] of EPILOGUE.entries()) {
      const text = write(this, CX, 40 + i * 11, line, { align: 0.5 });
      stage.add(text);
      this.fadeIn([text], 700);
      yield* this.rest(1900);
    }
    const plus = [
      this.band(84, 13, 0.34),
      write(this, CX, 84, 'NOVO JOGO+ LIBERADO', { face: 'menu', color: INK.gold, align: 0.5 }),
      write(this, CX, 172, 'Enter ou clique para voltar ao título', { color: INK.dim, align: 0.5 }),
    ];
    stage.add(plus);
    this.fadeIn(plus, 500);
    this.asked = false;
    yield () => this.asked;
    yield* this.shut(CURTAIN.go);
  }

  /** O amanhecer: a trilha do sol que cintila na água e as gaivotas, de volta ao céu da cidade */
  private dawn(world: Phaser.GameObjects.Container, far: Phaser.GameObjects.Image) {
    const glints = Array.from({ length: 46 }, () => ({
      depth: Math.random() ** 1.6,
      side: between(-1, 1),
      phase: between(0, 6),
      rate: between(1.2, 3),
    }));
    // As de perto passam mais baixo e mais depressa
    const gulls = Array.from({ length: 8 }, (_, i) => {
      const size = i < 3 ? 9 : 5;
      return {
        x: between(0, VW),
        y: size > 5 ? between(176, 230) : between(130, 200),
        v: size * between(1.6, 2.6) * (i % 3 ? 1 : -1),
        phase: between(0, 6),
        size,
      };
    });
    const sea = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    const sky = this.add.graphics();
    world.addAt([sea, sky], world.getIndex(far) + 1);
    let t = 0;
    this.painters.push((delta) => {
      t += delta / 1000;
      const [sx, line] = [far.x + SUNRISE.x, far.y + SUNRISE.sea];
      sea.clear();
      for (const g of glints) {
        const lit = Math.sin(t * g.rate + g.phase);
        if (lit < 0.1) continue;
        const half = 14 + g.depth * 74;
        sea
          .fillStyle(0xffd890, lit * (0.75 - g.depth * 0.4))
          .fillRect(Math.round(sx + g.side * half), Math.round(line + 2 + g.depth * 66), Math.round(3 + g.depth * 9), 1);
      }
      sky.clear().fillStyle(0x2a1628);
      for (const g of gulls) {
        g.x += (g.v * delta) / 1000;
        if (g.x < -30) g.x = VW + 30;
        else if (g.x > VW + 30) g.x = -30;
        // Batem asas em rajadas e depois planam
        const beat = Math.sin(t * 0.5 + g.phase) > 0.1 ? Math.sin(t * 9 + g.phase) : 0.45;
        const [x, y] = [Math.round(g.x), Math.round(g.y + Math.sin(t * 0.7 + g.phase) * 6)];
        for (let k = 0; k <= g.size; k++) {
          const up = Math.round((k <= g.size * 0.5 ? k : g.size * 0.9 - k * 0.8) * beat);
          for (const s of [-1, 1]) sky.fillRect(x + s * k, y - up, 1, k < g.size * 0.6 && g.size > 5 ? 2 : 1);
        }
        sky.fillRect(x - 2, y, 5, g.size > 5 ? 2 : 1);
      }
    });
  }

  // ---------------------------------------------------------------- peças soltas
  /** Fundo vivo atrás de tudo */
  private gloom(water: boolean, light: number, deep = 0) {
    const gloom = new Gloom(this, water, light, deep);
    this.stage.addAt(gloom.image, 0);
    this.painters.push(() => gloom.update());
    return gloom;
  }
  private rule(x: number, y: number, half: number, color: number) {
    const g = this.add.graphics({ x, y });
    rule(g, 0, 0, half, color);
    return g;
  }
  /** Linha pontilhada entre o nome e o número */
  private leader(x0: number, x1: number, y: number) {
    const g = this.add.graphics();
    g.fillStyle(INK.iron, 0.6);
    for (let x = x0 + 44; x < x1 - 34; x += 3) g.fillRect(x, y + 1.5, 0.5, 0.5);
    return g;
  }

  /** Brasas que sobem (ou bolhas e plâncton, na água), sempre no ar */
  private motes(water: boolean, count = 26) {
    const g = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    this.stage.add(g);
    const spawn = (y = between(0, UI_HEIGHT)) => ({
      x: between(-20, UI_WIDTH + 20),
      y,
      v: between(5, 17),
      phase: between(0, 6),
      size: Math.random() < 0.25 ? 1 : 0.5,
      color: water ? 0x5fd8cc : Math.random() < 0.4 ? 0xffc060 : 0xe05a20,
    });
    const list = Array.from({ length: count }, () => spawn());
    let t = 0;
    this.painters.push((delta) => {
      t += delta / 1000;
      g.clear();
      list.forEach((m, i) => {
        m.y -= (m.v * delta) / 1000;
        if (m.y < -4) list[i] = spawn(UI_HEIGHT + 4);
        const x = Math.round((m.x + Math.sin(t * 0.9 + m.phase) * 5) * 2) / 2;
        g.fillStyle(m.color, 0.35 + 0.35 * Math.sin(t * 3 + m.phase * 3)).fillRect(x, Math.round(m.y * 2) / 2, m.size, m.size);
      });
    });
  }

  /** Punhado de faíscas (ou gotas) que saltam de um ponto */
  private burst(x: number, y: number, count: number, water: boolean, reach = 30) {
    for (let i = 0; i < count; i++) {
      const a = between(0, Math.PI * 2);
      const r = between(reach * 0.4, reach);
      const dot = this.add.rectangle(x, y, 1, 1, water ? 0xa8fff0 : Math.random() < 0.5 ? 0xffe0a0 : 0xff9040);
      this.stage.add(dot);
      this.tweens.add({
        targets: dot,
        x: x + Math.cos(a) * r,
        y: y + Math.sin(a) * r + between(0, 10),
        scale: 0.5,
        alpha: 0,
        duration: between(260, 720),
        ease: 'Quad.easeOut',
        onComplete: () => dot.destroy(),
      });
    }
  }
}
