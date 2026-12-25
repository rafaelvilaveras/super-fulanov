import Phaser from 'phaser';
import { warmScene } from '../art/scenes';
import { fighterKey, MODELS, orderName, SKINS } from '../art/sprites';
import { UI_WIDTH } from '../config';
import { device, HANDHELD, onDevice } from '../controls/device';
import { speak } from '../controls/words';
import { arenaKey, ARENAS, mapName } from '../data/rooms';
import { CODE_CHARS, inviteLink, NetClient, NetHost, setNet, type Net } from '../net/Peer';
import { MAX_PLAYERS, type HostMsg, type LobbyPlayer } from '../net/protocol';
import { play, startMusic } from '../systems/Audio';
import { loadProfile, NAME_MAX, saveProfile, type Profile } from '../systems/Profile';
import { loadSave } from '../systems/Save';
import { arenaGuns, readyMenus } from '../systems/SoundCast';
import { fixedCamera } from '../systems/View';
import { arenaCard } from '../ui/arenaCard';
import { Champion } from '../ui/Champion';
import { Gloom } from '../ui/Gloom';
import { LetterGrid } from '../ui/LetterGrid';
import { LetterPlates } from '../ui/LetterPlates';
import { Menu, type MenuItem, type MenuLook } from '../ui/Menu';
import { Motes } from '../ui/motes';
import { heading, panel, type Screen } from '../ui/panel';
import { INK, write, type Hand } from '../ui/type';
import { setTyping } from '../ui/typing';
import { backToTitle } from './PauseScene';

const CODE_LEN = 4;
const NAME_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ';
/** Escrevendo com as letras na tela: o meio do que já se escreveu e o da primeira fileira de letras */
const SPELL = { y: 45, grid: 75 } as const;
const CX = UI_WIDTH / 2;
/** Tela de escolha: o chão do personagem e o meio da coluna do menu */
const HERO = { x: 76, y: 126 } as const;
const COLUMN = { x: 229, w: 152 } as const;
/** Sala de espera: o primeiro jogador e a distância entre eles */
const SQUAD = { x: 50, gap: 73.5, y: 122 } as const;

/** Sala de espera do PvP: criar partida (mostra o código), entrar com código ou jogar solo. */
export class LobbyScene extends Phaser.Scene {
  private view: Screen[] = [];
  private gloom!: Gloom;
  private motes!: Motes;
  /** Digitando o código da sala ou o nome */
  private typingField: 'code' | 'name' | null = null;
  /** Campo sendo digitado; enquanto houver um, N (som) e M (mapa) não disparam */
  private get typing() {
    return this.typingField;
  }
  private set typing(field: 'code' | 'name' | null) {
    this.typingField = field;
    setTyping(field !== null);
  }
  private typed = '';
  private drawTyped: () => void = () => {};
  private profile!: Profile;
  private unbind: (() => void)[] = [];

  constructor() {
    super('Lobby');
  }

  /** `code`: entra direto nesta sala (link de convite) */
  create(data: { code?: string }) {
    this.view = [];
    this.unbind = [];
    fixedCamera(this);
    this.profile = loadProfile();
    startMusic(loadSave()?.cleared ? 'epilogue' : 'title');
    readyMenus(this.arena, arenaGuns());
    this.gloom = new Gloom(this, false, 0.75);
    this.motes = new Motes(this, false, 24);
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => this.onType(e));
    // Largou o teclado no meio do nome, ou voltou a ele: segue de onde estava
    onDevice(this, () => this.typing && this.ask(this.typing, this.typed));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unbindNet();
      this.typing = null;
    });
    this.cameras.main.fadeIn(250, 0, 0, 0);

    if (data.code) void this.join(data.code);
    else this.showMenu();
  }

  update(_time: number, delta: number) {
    this.gloom.update();
    this.motes.update(delta);
  }

  // ---------- Telas ----------

  private clear() {
    this.view.forEach((o) => o.destroy());
    this.view = [];
    this.typing = null;
    this.unbindNet();
  }

  private keep<T extends Screen>(o: T) {
    this.view.push(o);
    return o;
  }
  private text(x: number, y: number, content: string, hand: Hand = {}) {
    return this.keep(write(this, x, y, content, { align: 0.5, ...hand }));
  }
  private menu(x: number, y: number, items: MenuItem[], selected = 0, look: MenuLook = {}) {
    return this.keep(new Menu(this, x, y, items, selected, { align: 0.5, line: 11.5, ...look }));
  }

  private showMenu(error?: string, selected = 0) {
    this.clear();
    setNet(null);
    const p = this.profile;
    const hero = this.keep(new Champion(this, HERO.x, HERO.y)).enter();
    const model = this.text(HERO.x, HERO.y + 17, '', { face: 'titulo', color: INK.gold });
    const order = this.text(HERO.x, HERO.y + 31, '', { color: INK.dim });
    this.keep(heading(this, COLUMN.x, 16, 'PVP', 1, 56));
    const card = this.keep(arenaCard(this, COLUMN.x, 151, this.arena));
    const dress = () => {
      hero.wear(fighterKey(p.model, p.skin));
      model.setText(MODELS[p.model].name.toUpperCase());
      // Modelos com ordens (Bastião): cada cor é uma
      order.setText(orderName(p.model, p.skin) ?? '');
    };
    const swap = (field: 'model' | 'skin' | 'arena', count: number) => (dir: -1 | 1) => {
      p[field] = Phaser.Math.Wrap(p[field] + dir, 0, count);
      saveProfile(p);
      if (field !== 'arena') return dress();
      card.show(this.arena);
      readyMenus(this.arena, arenaGuns());
    };
    dress();
    if (error) this.text(COLUMN.x, 121.5, error, { color: INK.ember });
    const back = () => backToTitle(this);
    this.menu(
      COLUMN.x - COLUMN.w / 2,
      36,
      [
        { label: 'CRIAR PARTIDA', action: () => void this.host() },
        { label: 'ENTRAR COM CÓDIGO', action: () => this.ask('code') },
        { label: 'SOLO (ALVOS)', action: () => this.startArena('solo', this.arena) },
        { label: 'NOME', value: () => p.name, action: () => this.ask('name', p.name) },
        { label: 'MODELO', value: () => MODELS[p.model].name.toUpperCase(), turn: swap('model', MODELS.length) },
        { label: 'COR', value: () => SKINS[p.skin].name.toUpperCase(), turn: swap('skin', SKINS.length) },
        { label: 'MAPA', value: () => ARENAS[p.arena].name.toUpperCase(), turn: swap('arena', ARENAS.length) },
        { label: 'VOLTAR', back: true, action: back },
      ],
      selected,
      { align: 0, width: COLUMN.w, escape: back },
    );
  }

  private get arena() {
    return ARENAS[this.profile.arena].key;
  }

  /** Quadro no meio da tela com um título */
  private box(title: string, hint: string) {
    this.keep(panel(this, CX - 92, 46, 184, 88));
    this.keep(heading(this, CX, 62, title, 1, 74));
    return this.text(CX, 124, hint, { color: INK.dim });
  }

  /** Pede o nome dele ou o código da sala: com o teclado, é só escrever; no controle e no toque, com as letras na tela */
  private ask(field: 'name' | 'code', typed = '') {
    this.clear();
    const name = field === 'name';
    const title = name ? 'SEU NOME' : 'CÓDIGO DA SALA';
    const byHand = device() === 'mouse';
    const y = byHand ? 96 : SPELL.y;
    if (byHand) this.box(title, speak('{letras}'));
    else {
      this.keep(heading(this, CX, 14, title, 1, 74));
      this.keep(
        new LetterGrid(this, CX, SPELL.grid, name ? NAME_CHARS : CODE_CHARS, {
          type: (letter) => this.type(letter),
          erase: () => this.erase(),
          back: () => (this.typed ? this.erase() : this.leaveField()),
          leave: () => this.leaveField(),
          done: () => this.submit(),
        }),
      );
      this.text(CX, 171, speak('{letras}'), { color: INK.iron });
    }
    this.typed = typed;
    this.typing = field;
    if (name) this.drawTyped = this.nameLine(y);
    else {
      const plates = this.keep(new LetterPlates(this, CX, y - 1, CODE_LEN));
      this.drawTyped = () => plates.show(this.typed, true);
    }
    this.drawTyped();
  }

  /** O nome sendo escrito, com uma marca por letra que ainda cabe */
  private nameLine(y: number) {
    const line = this.keep(this.add.graphics());
    const label = this.text(CX, y, '', { face: 'titulo' });
    return () => {
      label.setText(this.typed);
      line
        .clear()
        .fillStyle(INK.iron)
        .fillRect(CX - 62, y + 11, 124, 0.5);
      for (let i = 0; i < NAME_MAX; i++) line.fillStyle(i < this.typed.length ? INK.gold : INK.iron).fillRect(CX - 60 + i * 12.2, y + 13, 10, 1);
    };
  }

  private onType(e: KeyboardEvent) {
    if (!this.typing) return;
    if (e.key === 'Escape') this.leaveField();
    else if (e.key === 'Enter') this.submit();
    else if (e.key === 'Backspace') this.erase();
    else this.type(e.key.toUpperCase());
  }
  private type(letter: string) {
    const [allowed, max] = this.typing === 'name' ? [NAME_CHARS, NAME_MAX] : ['ABCDEFGHIJKLMNOPQRSTUVWXYZ', CODE_LEN];
    if (letter.length !== 1 || !allowed.includes(letter) || this.typed.length >= max) return;
    this.typed += letter;
    play('ui.tick');
    this.drawTyped();
  }
  private erase() {
    this.typed = this.typed.slice(0, -1);
    play('ui.tick');
    this.drawTyped();
  }
  private leaveField() {
    this.showMenu(undefined, this.typing === 'name' ? 3 : 1);
  }
  private submit() {
    const typed = this.typed.trim();
    if (this.typing === 'code') return typed.length === CODE_LEN ? void this.join(typed) : undefined;
    if (!typed) return;
    this.profile.name = typed;
    saveProfile(this.profile);
    this.showMenu(undefined, 3);
  }

  /** Espera da rede: três losangos que acendem em fila */
  private busy(title: string, note: string) {
    this.clear();
    this.box(title, note);
    const beads = [-1, 0, 1].map((i) => this.keep(this.add.rectangle(CX + i * 10, 94, 4, 4, INK.gold).setAngle(45)));
    beads.forEach((targets, i) => {
      targets.setAlpha(0.2);
      this.tweens.add({ targets, alpha: 1, duration: 420, delay: i * 160, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    });
  }

  private async host() {
    this.busy('CRIANDO SALA', 'Falando com o servidor de salas');
    try {
      const net = await NetHost.create(this.profile, this.arena);
      setNet(net);
      this.showHosting(net);
    } catch (e) {
      this.showMenu((e as Error).message);
    }
  }

  private showHosting(net: NetHost) {
    const note = this.showRoom(net, 'Passe o código ou o link para os amigos');
    const url = inviteLink(net.code);
    void navigator.clipboard
      ?.writeText(url)
      .then(() => note.active && note.setText('Link de convite copiado!'))
      .catch(() => undefined);
    const cancel = () => this.showMenu();
    const start = () => {
      net.started = true;
      net.broadcast({ t: 'start', map: net.map });
      this.startArena('host', net.map);
    };
    // No celular, o convite vai pelo aplicativo que ele escolher
    const invite = () => void navigator.share({ title: 'Super Fulanov', text: `Entre na minha sala: ${net.code}`, url }).catch(() => undefined);
    const items: MenuItem[] = [
      { label: 'INICIAR', action: start },
      ...(HANDHELD && 'share' in navigator ? [{ label: 'CONVIDAR', action: invite }] : []),
      { label: 'CANCELAR', back: true, action: cancel },
    ];
    const tight = items.length > 2;
    this.menu(CX, tight ? 152.5 : 158, items, 0, { escape: cancel, start: true, line: tight ? 10.5 : 11.5 });
  }

  /** A sala: o código em cima e os quatro lugares, com quem já chegou */
  private showRoom(net: Net, note: string) {
    this.clear();
    this.text(80, 8, 'CÓDIGO DA SALA', { color: INK.dim });
    this.keep(new LetterPlates(this, 80, 27, CODE_LEN)).show(net.code);
    const slots = Array.from({ length: MAX_PLAYERS }, (_, i) => {
      const x = SQUAD.x + i * SQUAD.gap;
      const body = this.keep(new Champion(this, x, SQUAD.y));
      const name = this.text(x, SQUAD.y + 11, '', { face: 'menu' });
      const tag = this.text(x, SQUAD.y + 21, '', { color: INK.dim });
      let last: string | null | undefined;
      return (p: LobbyPlayer | undefined) => {
        const sheet = p ? fighterKey(p.model, p.skin) : null;
        body.wear(sheet);
        if (sheet && last !== undefined && !last) play('ui.confirm');
        if (sheet !== last) body.enter(last === undefined ? i * 70 : 0);
        last = sheet;
        name.setText(p?.name ?? '').setTint(p ? (SKINS[p.skin] ?? SKINS[0]).dot : INK.iron);
        const role = [p?.id === 'h' && 'criou a sala', p?.id === net.myId && 'você'].filter((s) => !!s).join('  ·  ');
        tag.setText(p ? role : 'esperando').setTint(p ? INK.dim : INK.iron);
      };
    });
    let place: string | null = null;
    const refresh = (players: LobbyPlayer[]) => {
      slots.forEach((show, i) => show(players[i]));
      // Quem entrou só fica sabendo da arena com a primeira lista de jogadores
      if (net.map && place !== net.map) this.showPlace((place = net.map));
    };
    refresh(net.players);
    this.bindNet(net, 'lobby', refresh);
    return this.text(80, 45, note, { color: INK.dim });
  }

  /** A arena da partida: o cartão-postal dela e, por trás, o cenário e os sons já a caminho */
  private showPlace(map: string) {
    const key = arenaKey(map);
    this.keep(arenaCard(this, 258, 28, key, mapName(key)));
    warmScene(this, key);
    readyMenus(key, arenaGuns());
  }

  private async join(code: string) {
    this.busy(`SALA ${code}`, 'Procurando quem criou a sala');
    try {
      const net = await NetClient.join(code, this.profile);
      setNet(net);
      this.showWaiting(net);
    } catch (e) {
      this.clear();
      this.box('NÃO DEU', (e as Error).message).setTint(INK.ember);
      const back = () => this.showMenu();
      this.menu(
        CX,
        86,
        [
          { label: 'TENTAR DE NOVO', action: () => void this.join(code) },
          { label: 'VOLTAR', back: true, action: back },
        ],
        0,
        { line: 14, escape: back },
      );
    }
  }

  private showWaiting(net: NetClient) {
    this.showRoom(net, 'Quem criou a sala começa a partida');
    this.bindNet(net, 'msg', (msg: HostMsg) => msg.t === 'start' && this.startArena('client', msg.map));
    this.bindNet(net, 'closed', (reason: string) => this.showMenu(reason));
    const leave = () => this.showMenu();
    this.menu(CX, 164, [{ label: 'SAIR', back: true, action: leave }], 0, { escape: leave });
  }

  // ---------- Rede ----------

  private bindNet(net: Net, event: string, fn: (...args: never[]) => void) {
    net.on(event, fn);
    this.unbind.push(() => net.off(event, fn));
  }

  private unbindNet() {
    this.unbind.forEach((off) => off());
    this.unbind = [];
  }

  private startArena(mode: 'solo' | 'host' | 'client', map: string) {
    if (mode === 'solo') setNet(null);
    this.unbindNet();
    this.scene.start('Arena', { mode, map });
    this.scene.launch('UI');
  }
}
