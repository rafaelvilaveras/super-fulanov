import Phaser from 'phaser';
import { UI_SCALE, UI_WIDTH, ZOOM } from '../config';
import { fixedCamera } from '../systems/View';
import { setTyping } from '../ui/typing';

export interface CheatData {
  /** Cena pausada por baixo (volta a rodar ao fechar) */
  target: string;
  /** Executa um comando e devolve a resposta (linhas) */
  run: (command: string) => string[];
}

const HEIGHT = 92;
const MAX_LINES = 9;
const MAX_INPUT = 40;
/** Últimos comandos (↑/↓), mantidos entre aberturas */
const history: string[] = [];
const log: string[] = ['CONSOLE: digite CHEATS para ver os comandos. ESC fecha.'];

/**
 * Tecla que abre/fecha o console: aspas (' ou "). No ABNT2 ela fica ao lado do 1 (código Backquote)
 * e pode ser tecla morta, então vale também o código físico.
 */
export function isCheatKey(e: KeyboardEvent): boolean {
  return e.key === "'" || e.key === '"' || e.code === 'Backquote';
}

/** Console de cheats (tecla de aspas na campanha): faixa no alto da tela, com o jogo pausado por baixo. */
export class CheatScene extends Phaser.Scene {
  private input$ = '';
  private historyAt = 0;
  private lines!: Phaser.GameObjects.Text;
  private prompt!: Phaser.GameObjects.Text;
  private data$!: CheatData;
  /** Linhas roladas para cima (0 = mostrando o fim) */
  private scroll = 0;
  private more!: Phaser.GameObjects.Text;

  constructor() {
    super('Cheat');
  }

  create(data: CheatData) {
    this.data$ = data;
    this.input$ = '';
    this.historyAt = history.length;
    setTyping(true);
    fixedCamera(this);
    this.add.rectangle(0, 0, UI_WIDTH, HEIGHT, 0x05060a, 0.95).setOrigin(0);
    this.add.rectangle(0, HEIGHT, UI_WIDTH, 1, 0xffcd75, 0.6).setOrigin(0);
    // Letra de máquina, na resolução real da tela: é um terminal
    const style = { fontFamily: 'monospace', resolution: ZOOM * UI_SCALE, fontSize: '7px', lineSpacing: 1 };
    this.lines = this.add.text(4, 3, '', { ...style, color: '#94b0c2', wordWrap: { width: UI_WIDTH - 8 } });
    this.prompt = this.add.text(4, HEIGHT - 11, '', { ...style, color: '#ffcd75' });
    this.time.addEvent({ delay: 450, loop: true, callback: () => this.drawPrompt(this.prompt.getData('blink') !== true) });
    this.more = this.add.text(UI_WIDTH - 4, HEIGHT - 11, '', { ...style, color: '#566c86' }).setOrigin(1, 0);
    this.input.keyboard!.on('keydown', this.onKey, this);
    // Roda do mouse (e PgUp/PgDn) rolam o histórico
    this.scroll = 0;
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => this.scrollBy(dy < 0 ? 2 : -2));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => setTyping(false));
    this.drawLog();
    this.drawPrompt(true);
  }

  private onKey(e: KeyboardEvent) {
    e.preventDefault();
    if (e.key === 'Escape' || isCheatKey(e)) return this.close();
    if (e.key === 'Enter') return this.submit();
    if (e.key === 'PageUp') return this.scrollBy(4);
    if (e.key === 'PageDown') return this.scrollBy(-4);
    if (e.key === 'Backspace') this.input$ = this.input$.slice(0, -1);
    else if (e.key === 'ArrowUp' && history.length) {
      this.historyAt = Math.max(0, this.historyAt - 1);
      this.input$ = history[this.historyAt];
    } else if (e.key === 'ArrowDown' && history.length) {
      this.historyAt = Math.min(history.length, this.historyAt + 1);
      this.input$ = history[this.historyAt] ?? '';
    } else if (e.key.length === 1 && !e.ctrlKey && !e.altKey && this.input$.length < MAX_INPUT) this.input$ += e.key;
    this.drawPrompt(true);
  }

  private submit() {
    const command = this.input$.trim();
    this.input$ = '';
    if (!command) return this.drawPrompt(true);
    if (history[history.length - 1] !== command) history.push(command);
    this.historyAt = history.length;
    // CLEAR/CLS/LIMPAR: apaga o que já foi escrito
    if (/^(clear|cls|limpar)$/i.test(command)) {
      log.length = 0;
      this.drawLog();
      return this.drawPrompt(true);
    }
    this.scroll = 0;
    log.push('> ' + command);
    // A resposta pode fechar o console (trocar de fase): a cena some antes de redesenhar
    const answer = this.data$.run(command);
    if (!this.scene.isActive()) return;
    log.push(...answer);
    this.drawLog();
    this.drawPrompt(true);
  }

  private scrollBy(n: number) {
    this.scroll = Phaser.Math.Clamp(this.scroll + n, 0, Math.max(0, log.length - 1));
    this.drawLog();
  }

  /** Linhas que cabem acima do prompt, terminando `scroll` linhas antes do fim (linhas longas quebram e ocupam mais) */
  private drawLog() {
    const end = log.length - this.scroll;
    let shown = log.slice(Math.max(0, end - MAX_LINES), end);
    this.lines.setText(shown.join('\n'));
    while (shown.length > 1 && this.lines.y + this.lines.height > HEIGHT - 13) {
      shown = shown.slice(1);
      this.lines.setText(shown.join('\n'));
    }
    const above = end - shown.length;
    this.more.setText([above > 0 ? `▲ ${above}` : '', this.scroll > 0 ? `▼ ${this.scroll}` : ''].filter(Boolean).join('  '));
  }

  private drawPrompt(cursor: boolean) {
    this.prompt.setData('blink', cursor);
    this.prompt.setText('> ' + this.input$ + (cursor ? '_' : ''));
  }

  close() {
    const { target } = this.data$;
    if (this.scene.isPaused(target)) this.scene.resume(target);
    this.scene.stop();
  }
}
