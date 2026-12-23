import Phaser from 'phaser';
import { FIGHTER_ORIGIN, fighterKey, MODELS, orderName, SKINS } from '../art/sprites';
import { UI_WIDTH } from '../config';
import { ARENAS } from '../data/rooms';
import { ArmRig } from '../entities/ArmRig';
import { inviteLink, NetClient, NetHost, setNet, type Net } from '../net/Peer';
import type { HostMsg, LobbyPlayer } from '../net/protocol';
import { play } from '../systems/Audio';
import { arenaGuns, readyMenus } from '../systems/SoundCast';
import { loadProfile, NAME_MAX, saveProfile, type Profile } from '../systems/Profile';
import { fixedCamera } from '../systems/View';
import { Menu, TEXT_STYLE } from '../ui/Menu';
import { setTyping } from '../ui/typing';
import { backToTitle } from './PauseScene';

const CODE_LEN = 4;

/** Sala de espera do PvP: criar partida (mostra o código), entrar com código ou jogar solo. */
export class LobbyScene extends Phaser.Scene {
  /** Braços e arma da prévia do personagem */
  private rig?: ArmRig;
  private view: Phaser.GameObjects.GameObject[] = [];
  private menu?: Menu;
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
  private profile!: Profile;
  private codeText?: Phaser.GameObjects.Text;
  private unbind: (() => void)[] = [];

  constructor() {
    super('Lobby');
  }

  /** `code`: entra direto nesta sala (link de convite) */
  create(data: { code?: string }) {
    fixedCamera(this);
    this.profile = loadProfile();
    readyMenus(this.arena, arenaGuns());
    this.add.text(UI_WIDTH / 2, 22, 'PVP', { ...TEXT_STYLE, fontSize: '16px', color: '#ffcd75' }).setOrigin(0.5);
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => this.onType(e));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unbindNet();
      this.typing = null;
    });

    if (data.code) void this.join(data.code);
    else this.showMenu();
  }

  // ---------- Telas ----------

  private clear() {
    this.rig?.destroy();
    this.rig = undefined;
    this.menu?.destroy();
    this.menu = undefined;
    this.view.forEach((o) => o.destroy());
    this.view = [];
    this.typing = null;
    this.unbindNet();
  }

  private text(y: number, content: string, color = '#f4f4f4', size = 8) {
    const t = this.add
      .text(UI_WIDTH / 2, y, content, { ...TEXT_STYLE, fontSize: `${size}px`, color, align: 'center' })
      .setOrigin(0.5, 0);
    this.view.push(t);
    return t;
  }

  private showMenu(error?: string, selected = 0) {
    this.clear();
    setNet(null);
    if (error) this.text(38, error, '#b13e53');
    const { name, skin, model } = this.profile;
    // Prévia do jogador com o modelo e a cor escolhidos
    const key = fighterKey(model, skin);
    const preview = this.add
      .sprite(UI_WIDTH / 2 - 110, 128, key, 0)
      .setOrigin(...FIGHTER_ORIGIN)
      .setDepth(1)
      .play(`${key}-idle`);
    this.view.push(preview);
    this.rig = new ArmRig(this, key).setDepth(1).setVisible(true).setWeapon('mg').follow(preview, 0.35);
    // Modelos com ordens (Bastião): o nome da ordem da cor escolhida embaixo da prévia
    const order = orderName(model, skin);
    if (order)
      this.view.push(
        this.add
          .text(preview.x, preview.y + 4, order.toUpperCase(), { ...TEXT_STYLE, fontSize: '6px', color: '#94b0c2', align: 'center', wordWrap: { width: 80 } })
          .setOrigin(0.5, 0),
      );
    this.menu = new Menu(
      this,
      UI_WIDTH / 2,
      62,
      [
        { label: 'CRIAR PARTIDA', action: () => void this.host() },
        { label: 'ENTRAR COM CÓDIGO', action: () => this.askCode() },
        { label: `NOME: ${name}`, action: () => this.askName() },
        { label: `MODELO: ${MODELS[model].name.toUpperCase()}`, action: () => this.nextModel() },
        { label: `COR: ${SKINS[skin].name.toUpperCase()}`, action: () => this.nextSkin() },
        { label: `MAPA: ${ARENAS[this.profile.arena].name.toUpperCase()}`, action: () => this.nextArena() },
        { label: 'SOLO (ALVOS)', action: () => this.startArena('solo', this.arena) },
        { label: 'VOLTAR', back: true, action: () => backToTitle(this) },
      ],
      selected,
    );
  }

  private nextModel() {
    this.profile.model = (this.profile.model + 1) % MODELS.length;
    saveProfile(this.profile);
    this.showMenu(undefined, 3);
  }

  private nextSkin() {
    this.profile.skin = (this.profile.skin + 1) % SKINS.length;
    saveProfile(this.profile);
    this.showMenu(undefined, 4);
  }

  private nextArena() {
    this.profile.arena = (this.profile.arena + 1) % ARENAS.length;
    saveProfile(this.profile);
    this.showMenu(undefined, 5);
  }

  private get arena() {
    return ARENAS[this.profile.arena].key;
  }

  private askName() {
    this.clear();
    this.text(50, 'SEU NOME', '#94b0c2');
    this.codeText = this.text(66, '', '#ffcd75', 16);
    this.text(96, 'Enter confirma  ·  Esc volta', '#94b0c2', 7);
    this.typed = this.profile.name;
    this.typing = 'name';
    this.drawTyped();
  }

  private async host() {
    this.clear();
    this.text(70, 'Criando sala...');
    try {
      const net = await NetHost.create(this.profile);
      setNet(net);
      this.showHosting(net);
    } catch (e) {
      this.showMenu((e as Error).message);
    }
  }

  private showHosting(net: NetHost) {
    this.clear();
    this.text(38, 'CÓDIGO DA SALA', '#94b0c2');
    this.text(48, net.code, '#ffcd75', 16);
    const copied = this.text(68, 'Passe o código ou o link para os amigos', '#94b0c2', 7);
    void navigator.clipboard
      ?.writeText(inviteLink(net.code))
      .then(() => copied.setText('Link de convite copiado!'))
      .catch(() => undefined);
    this.text(76, `MAPA: ${ARENAS[this.profile.arena].name.toUpperCase()}`, '#94b0c2', 7);
    const list = this.text(88, '');
    const refresh = (players: LobbyPlayer[]) => list.setText(this.roster(players));
    refresh(net.players);
    this.bindNet(net, 'lobby', refresh);

    this.menu = new Menu(this, UI_WIDTH / 2, 142, [
      {
        label: 'INICIAR',
        action: () => {
          net.started = true;
          net.broadcast({ t: 'start', map: this.arena });
          this.startArena('host', this.arena);
        },
      },
      { label: 'CANCELAR', back: true, action: () => this.showMenu() },
    ]);
  }

  private askCode() {
    this.clear();
    this.text(50, 'DIGITE O CÓDIGO DA SALA', '#94b0c2');
    this.codeText = this.text(66, '', '#ffcd75', 16);
    this.text(96, 'Enter entra  ·  Esc volta', '#94b0c2', 7);
    this.typed = '';
    this.typing = 'code';
    this.drawTyped();
  }

  private onType(e: KeyboardEvent) {
    if (!this.typing) return;
    const name = this.typing === 'name';
    if (e.key === 'Escape') return this.showMenu(undefined, name ? 2 : 1);
    if (e.key === 'Enter') {
      if (!name && this.typed.length === CODE_LEN) return void this.join(this.typed);
      if (name && this.typed.trim()) {
        this.profile.name = this.typed.trim();
        saveProfile(this.profile);
        return this.showMenu(undefined, 2);
      }
      return;
    }
    const max = name ? NAME_MAX : CODE_LEN;
    const allowed = name ? /^[a-z0-9 ]$/i : /^[a-z]$/i;
    if (e.key === 'Backspace') this.typed = this.typed.slice(0, -1);
    else if (allowed.test(e.key) && this.typed.length < max) this.typed += e.key.toUpperCase();
    else return;
    play('ui.tick');
    this.drawTyped();
  }

  private drawTyped() {
    if (this.typing === 'name') this.codeText?.setText(this.typed.padEnd(NAME_MAX, '_'));
    else this.codeText?.setText(this.typed.padEnd(CODE_LEN, '_').split('').join(' '));
  }

  private async join(code: string) {
    this.clear();
    this.text(70, `Entrando na sala ${code}...`);
    try {
      const net = await NetClient.join(code, this.profile);
      setNet(net);
      this.showWaiting(net);
    } catch (e) {
      this.clear();
      this.text(50, (e as Error).message, '#b13e53');
      this.menu = new Menu(this, UI_WIDTH / 2, 80, [
        { label: 'TENTAR DE NOVO', action: () => void this.join(code) },
        { label: 'VOLTAR', back: true, action: () => this.showMenu() },
      ]);
    }
  }

  private showWaiting(net: NetClient) {
    this.clear();
    this.text(38, `SALA ${net.code}`, '#ffcd75', 12);
    const list = this.text(60, '');
    const refresh = (players: LobbyPlayer[]) => list.setText(this.roster(players, net.myId));
    refresh(net.players);
    this.text(122, 'Aguardando o host iniciar...', '#94b0c2', 7);
    this.bindNet(net, 'lobby', refresh);
    this.bindNet(net, 'msg', (msg: HostMsg) => msg.t === 'start' && this.startArena('client', msg.map));
    this.bindNet(net, 'closed', (reason: string) => this.showMenu(reason));
    this.menu = new Menu(this, UI_WIDTH / 2, 142, [{ label: 'SAIR', back: true, action: () => this.showMenu() }]);
  }

  private roster(players: LobbyPlayer[], me = 'h') {
    return players
      .map(
        (p) =>
          `${p.id === me ? '> ' : '  '}${p.name.padEnd(NAME_MAX)} ${(MODELS[p.model]?.name ?? '').padEnd(10)}` +
          `${(SKINS[p.skin]?.name ?? '').padEnd(8)}${p.id === 'h' ? ' host' : '     '}`,
      )
      .concat(players.length < 2 ? ['', 'Esperando jogadores...'] : [])
      .join('\n');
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

