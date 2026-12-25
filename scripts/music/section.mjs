// Um trecho de música: tantos compassos num andamento, tocados numa mesa. Os instantes são ditos em compassos e tempos.
import { Desk } from './desk.mjs';
import { phrase } from './notes.mjs';
import { D, RATE } from './tools.mjs';

export class Section {
  /** `tail` = segundos que o eco ainda soa depois do último compasso; `loose` = quanto cada nota foge do instante exato (s) */
  constructor(seed, { bpm, beats = 4, bars = 8, tail = 4.2, loose = 0.007 }) {
    this.r = new D.Rng(seed);
    this.beats = beats;
    this.bars = bars;
    // Um tempo dura um número inteiro de amostras: o jogo emenda os trechos sem erro
    this.beat = Math.round((60 / bpm) * RATE) / RATE;
    this.bar = this.beat * beats;
    this.length = this.bar * bars;
    this.loose = loose;
    this.desk = new Desk(this.length + tail);
  }
  /** Canais: { nome: [volume em dB, opções] } */
  channels(list) {
    for (const [name, [level, options]] of Object.entries(list)) this.desk.channel(name, { level, ...options });
    return this;
  }
  /** Toca um som no compasso `bar` (a partir de 0), `beat` tempos depois */
  play(channel, sound, bar, beat = 0, g = 1, pan = 0) {
    const at = bar * this.bar + beat * this.beat + this.r.between(-this.loose, this.loose);
    this.desk.play(channel, sound, Math.max(0, at), g, pan);
  }
  /** Uma melodia, nota por nota: `make(nota, segundos, índice)` devolve o som. `legato` = quanto da nota soa */
  sing(channel, text, make, { bar = 0, g = 1, pan = 0, legato = 0.96 } = {}) {
    const list = typeof text === 'string' ? phrase(text, this.beats) : text;
    list.forEach((n, i) => {
      const sound = make(n, n.dur * this.beat * legato, i);
      if (sound) this.play(channel, sound, bar, n.at, g, pan);
    });
  }
  /** Um compasso de batidas escrito em texto ('X..x'), repetido nos compassos pedidos: `hit(letra, tempo, compasso, passo)` */
  drum(pattern, hit, { from = 0, to = this.bars, skip } = {}) {
    const steps = pattern.replace(/[\s|]/g, '');
    const perBar = steps.length;
    for (let bar = from; bar < to; bar++)
      for (let i = 0; i < perBar; i++) if (steps[i] !== '.' && !skip?.(bar, i / perBar)) hit(steps[i], (i * this.beats) / perBar, bar, i);
  }
  close(options) {
    return this.desk.close(options);
  }
}
