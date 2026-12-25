import { getSetting } from '../systems/Settings';
import { device, type Device } from './device';
import { pads, type PadFamily } from './pads';

// Como se chama, em cada aparelho, o que se aperta: as teclas das placas e da tela CONTROLES (ui/keycaps.ts) e as palavras dos
// avisos. Quem escreve um texto do jogo pensa no teclado; a tradução para o controle e para os botões na tela é feita aqui.

/** O que vem escrito nos botões do controle */
const PRINTED: Record<PadFamily, Record<string, string>> = {
  xbox: { lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', view: 'VIEW', menu: 'MENU', r3: 'R3' },
  sony: { lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2', view: 'SHARE', menu: 'OPTIONS', r3: 'R3' },
  nintendo: { lb: 'L', rb: 'R', lt: 'ZL', rt: 'ZR', view: '-', menu: '+', r3: 'R' },
};
/** Os quatro da direita: o desenho (scripts/art/buttons.mjs) e o nome por extenso */
const FACES: Record<PadFamily, Record<string, [piece: string, name: string]>> = {
  xbox: { a: ['a', 'A'], b: ['b', 'B'], x: ['x', 'X'], y: ['y', 'Y'] },
  sony: { a: ['xis', 'X'], b: ['bola', 'Bola'], x: ['quadrado', 'Quadrado'], y: ['triangulo', 'Triângulo'] },
  nintendo: { a: ['um', 'B'], b: ['dois', 'A'], x: ['tres', 'Y'], y: ['quatro', 'X'] },
};

/** De um nome como `pad-rt`: o que está escrito nele ou, se for desenhado, a peça */
export function padKey(token: string): { text: string } | { piece: string } {
  const button = token.slice('pad-'.length);
  const text = PRINTED[pads.family][button];
  if (text) return { text };
  const face = FACES[pads.family][button];
  return { piece: face ? `botao-${face[0]}` : token };
}

/** As teclas de um texto de teclado e o que fica no lugar delas (as mais compridas antes) */
const SAME: [keyboard: string, pad: string, touch: string][] = [
  ['W ou ESPAÇO', 'pad-a', 'dedo-pula'],
  ['A D', 'pad-anda', 'dedo-anda'],
  ['ESPAÇO', 'pad-a', 'dedo-pula'],
  ['S', 'pad-baixo', 'dedo-baixo'],
  ['rato-esq', 'pad-rt', 'dedo-ataca-1'],
  ['rato-dir', 'pad-lt', 'dedo-braco'],
];

/** Um texto com as teclas do teclado, nas do aparelho em uso; `act` = se quem ataca é a arma de fogo ou a lâmina */
export function keysFor(text: string, act: number, on: Device = device()) {
  if (on === 'mouse') return text;
  let words = ` ${text} `;
  for (const [keyboard, pad, touch] of SAME) words = words.replaceAll(` ${keyboard} `, ` ${on === 'pad' ? pad : touch} `);
  return words.trim().replaceAll('dedo-ataca-1', `dedo-ataca-${act === 2 ? 2 : 1}`);
}

/** Como passar para a arma recém-achada; `slot` = a tecla dela */
export function swapHint(slot: number) {
  if (device() === 'mouse') return `Tecla ${slot} ou Q/E troca de arma`;
  return `${device() === 'pad' ? PRINTED[pads.family].rb : 'Um toque nas setas'} troca de arma; segure para escolher`;
}

const button = (name: string) => () => PRINTED[pads.family][name] ?? FACES[pads.family][name][1];
/** As palavras entre chaves nos textos do jogo */
const WORDS: Record<string, Record<Device, string | (() => string)>> = {
  braço: { mouse: 'Botão direito', pad: button('lt'), touch: 'Botão do braço' },
  investida: { mouse: 'Shift', pad: button('b'), touch: 'Botão »' },
  confirma: { mouse: 'Enter ou clique', pad: button('a'), touch: 'Toque' },
  placar: { mouse: 'TAB', pad: () => `segurar ${button('view')()}`, touch: 'segurar o relógio' },
  fases: {
    mouse: 'Setas escolhem  ·  Enter entra  ·  Esc volta',
    pad: () => `Direcional escolhe  ·  ${button('a')()} entra  ·  ${button('b')()} volta`,
    touch: 'Um toque escolhe  ·  outro entra',
  },
  letras: {
    mouse: 'Enter confirma  ·  Esc volta',
    pad: () => `${button('a')()} escreve  ·  ${button('b')()} apaga ou volta  ·  ${button('menu')()} confirma`,
    touch: '',
  },
  equipamento: { mouse: 'Teclas T, R e F trocam', pad: 'A pausa troca', touch: 'O quadro de cima troca' },
  mira: {
    mouse: 'A mira segue o mouse',
    pad: () => (getSetting('autoAim') ? 'A mira vai no inimigo mais perto' : 'O analógico direito mira'),
    touch: () => (getSetting('autoAim') ? 'A mira vai no inimigo mais perto' : 'Arraste o botão de atirar para mirar'),
  },
};
/** Um texto do jogo, com o que está entre chaves dito para o aparelho em uso */
export const speak = (text: string) =>
  text.replace(/\{(.+?)\}/g, (_, word: string) => {
    const said = WORDS[word][device()];
    return typeof said === 'string' ? said : said();
  });
