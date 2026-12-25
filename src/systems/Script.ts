// Roteiros: golpes de chefe e cenas escritos em sequência, com as pausas no meio do texto (funções geradoras):
//   *slash() { this.pose('windup'); yield 420; this.pose('slash'); yield () => this.onFloor; }
// `yield 420` espera 420 ms; `yield () => ...` espera até dar verdadeiro, conferindo uma vez por quadro. Interromper é
// largar o roteiro: nada fica agendado para depois (só o `finally` dele roda), e ele congela junto com quem o toca.

/** Pausa: tantos ms, ou até a condição valer */
export type Beat = number | (() => boolean);
/** Cada `yield` devolve quantos ms durou o quadro em que o roteiro continuou */
export type Script = Generator<Beat, void, number>;

/** Espera só até o próximo quadro */
export const FRAME = () => true;

/** Chama `step` a cada quadro durante `ms` (`k` vai de 0 a 1; `dt` = ms do quadro); ele acaba antes se devolver false */
export function* during(ms: number, step: (k: number, dt: number) => boolean | void): Script {
  for (let t = 0; t < ms;) {
    const dt = yield FRAME;
    t += dt;
    if (step(Math.min(1, t / ms), dt) === false) return;
  }
}

/** Toca um roteiro de cada vez */
export class Scripts {
  private script: Script | null = null;
  private wait = 0;
  private until: (() => boolean) | null = null;
  /** O que está rodando neste instante: um roteiro pode parar o próprio tocador ou pôr outro no lugar */
  private running: Script | null = null;

  get busy() {
    return !!this.script;
  }

  /** Começa um roteiro (o que estava tocando para onde estiver); o primeiro trecho roda já */
  run(script: Script) {
    this.stop();
    this.script = script;
    this.wait = 0;
    this.until = null;
    this.step(0);
  }

  stop() {
    const { script } = this;
    this.script = null;
    if (script !== this.running) script?.return();
  }

  update(delta: number) {
    const { script } = this;
    if (!script) return;
    if (this.until) {
      if (!this.until()) return;
      this.until = null;
      this.wait = 0;
    } else this.wait -= delta;
    // O que sobra de uma pausa conta para a seguinte: a duração não depende dos quadros por segundo
    while (this.script === script && !this.until && this.wait <= 0) this.step(delta);
  }

  private step(delta: number) {
    const script = this.script!;
    const before = this.running;
    this.running = script;
    const { value, done } = script.next(delta);
    this.running = before;
    if (this.script !== script) script.return();
    else if (done) this.script = null;
    else if (typeof value === 'number') this.wait += Math.max(1, value);
    else this.until = value;
  }
}
