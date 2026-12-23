// Os shaders das telas, em GLSL do WebGL 1, na resolução do mundo (640x360). A cor sai já multiplicada pela opacidade: com
// mais cor do que opacidade, o brilho soma no que está por trás.

export const SHEET_SIZE = [640, 360] as const;

const HEAD = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 outTexCoord;
// Segundos; água (1) ou fogo (0)
uniform float uTime;
uniform float uWater;
const vec2 SIZE = vec2(${SHEET_SIZE.map((v) => `${v}.`).join(', ')});

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}
float dither2(vec2 a) { a = mod(floor(a), 2.); return fract(a.x * .5 + a.y * a.y * .75); }
float dither(vec2 a) { return dither2(a * .5) * .25 + dither2(a) + .03125; }
`;

/** A cortina que fecha uma fase e abre a outra: no Ato 1 a tela queima a partir de um lado; no Ato 2 a água sobe e cobre tudo */
export const CURTAIN_FRAGMENT = `${HEAD}
// 0 = aberta, 1 = fechada; lado por onde entra (1 = direita, -1 = esquerda)
uniform float uClose;
uniform float uSide;

// Quantos px o ponto já está dentro do queimado (negativo: ainda não chegou nele)
float burnt(vec2 p) {
  float x = uSide > 0. ? SIZE.x - p.x : p.x;
  float ragged = noise(p * .012 + 3.) * .56 + noise(p * .034) * .28 + noise(p * .1) * .16;
  return (uClose * 1.7 - .35) * SIZE.x - x - (ragged - .5) * 330.;
}
vec4 fire(vec2 p) {
  float d = burnt(p);
  float grain = dither(p);
  // Papel escurecendo antes da chama, com o clarão dela por cima
  float heat = clamp(1. + d / 74., 0., 1.);
  if (d < 0.) {
    float char = floor(heat * heat * 5. + grain * .9) / 5. * .86;
    float light = floor(heat * heat * heat * 6. + grain) / 6.;
    return vec4(vec3(.62, .22, .05) * light * .8, char);
  }
  // A borda acesa, em degraus, até virar carvão
  float band = d * (.75 + .5 * noise(p * .07 + vec2(0., uTime * 1.6))) + grain * 5.;
  vec3 c = band < 4. ? vec3(1., .98, .86) : band < 8. ? vec3(1., .84, .42) : band < 15. ? vec3(1., .6, .16) : band < 25. ? vec3(.86, .34, .08) : band < 40. ? vec3(.5, .12, .04) : band < 62. ? vec3(.2, .05, .03) : vec3(.016, .012, .02);
  // Brasas que ainda pulsam no carvão
  float coal = hash(floor(p / 2.));
  float left = 1. - smoothstep(30., 230., d);
  if (band > 40. && coal > .985 - .02 * left && left > .02) c += vec3(.95, .34, .08) * left * (.35 + .65 * noise(vec2(coal * 90., uTime * 3.)));
  return vec4(c, 1.);
}
// Fagulhas que sobem da borda: uma por casa de 26 px
vec3 sparks(vec2 p) {
  vec3 sum = vec3(0.);
  vec2 home = floor(p / 26.);
  for (int j = 0; j < 4; j++) for (int i = -1; i < 2; i++) {
    vec2 cell = home + vec2(float(i), float(j));
    float seed = hash(cell);
    float life = fract(uTime * (.9 + seed * .7) + seed * 7.);
    vec2 from = (cell + vec2(hash(cell + 9.), hash(cell + 4.))) * 26.;
    float d = burnt(from);
    if (d < -6. || d > 70.) continue;
    vec2 at = floor(from + vec2(sin(life * 5. + seed * 20.) * 9. - uSide * life * 26., -life * 74.));
    vec2 off = abs(floor(p) - at);
    float size = seed > .6 ? 1. : 0.;
    if (off.x <= size && off.y <= size) sum += (life < .35 ? vec3(1., .92, .62) : life < .7 ? vec3(1., .56, .16) : vec3(.62, .18, .05));
  }
  return min(sum, vec3(1.));
}

vec4 water(vec2 p) {
  float calm = smoothstep(0., .12, uClose) * (1. - smoothstep(.9, 1., uClose));
  float x = uSide > 0. ? SIZE.x - p.x : p.x;
  // A onda vem mais alta do lado da saída
  float top = SIZE.y * (1.1 - uClose * 1.42) + (x / SIZE.x - .3) * 80. * calm;
  top += sin(p.x * .021 + uTime * 2.6) * 7. + sin(p.x * .053 - uTime * 4.1) * 3.5 + (noise(vec2(p.x * .045, uTime * 2.)) - .5) * 16.;
  float d = p.y - floor(top);
  float grain = dither(p);
  if (d < 0.) {
    // Borrifo
    vec2 cell = floor(p / 9.);
    float seed = hash(cell + floor(uTime * 9.));
    bool drop = seed > .8 && d > -26. * hash(cell + 3.) && distance(floor(p), floor((cell + .5) * 9.)) < 1.2;
    return drop ? vec4(.62, .92, .88, .9) : vec4(0.);
  }
  float depth = d + grain * 9.;
  vec3 c = d < 2. ? vec3(.86, 1., .96) : depth < 9. ? vec3(.5, .94, .88) : depth < 20. ? vec3(.17, .66, .63) : mix(vec3(.05, .33, .37), vec3(.01, .045, .08), clamp(floor(depth / 26.) / 10., 0., 1.));
  // Riscos de luz que descem com a onda
  float ray = noise(vec2(p.x * .03 + p.y * .012, uTime * .7));
  if (d > 14.) c += vec3(.04, .15, .15) * step(.63 + grain * .08, ray) * (1. - smoothstep(40., 250., d));
  // Bolhas
  vec2 home = floor(p / 30.);
  for (int j = 0; j < 3; j++) for (int i = -1; i < 2; i++) {
    vec2 at = home + vec2(float(i), float(j));
    float seed = hash(at + 17.);
    if (seed > .62) continue;
    float life = fract(uTime * (.6 + seed) + seed * 11.);
    vec2 q = p - (at + vec2(hash(at + 2.), .5)) * 30. + vec2(sin(life * 9. + seed * 30.) * 5., life * 62.);
    float r = 1.4 + seed * 4.6;
    float ring = length(q);
    if (d > 8. && ring < r) c = mix(c, vec3(.5, .92, .88), ring > r - 1.1 ? .75 : .12);
    if (d > 8. && length(q + r * .4) < 1. && r > 2.4) c = vec3(.9, 1., .98);
  }
  float dark = 1. - smoothstep(.62, .98, uClose);
  float solid = d < 20. ? .96 : 1.;
  return vec4(c * dark, 1.) * solid;
}

void main() {
  vec2 p = floor(vec2(outTexCoord.x, 1. - outTexCoord.y) * SIZE);
  if (uClose >= 1.) { gl_FragColor = vec4(0., 0., 0., 1.); return; }
  if (uClose <= 0.) { gl_FragColor = vec4(0.); return; }
  if (uWater > .5) { gl_FragColor = water(p); return; }
  vec4 c = fire(p);
  // Só preto quando a cortina fecha de vez
  c.rgb = c.rgb * (1. - smoothstep(.93, 1., uClose)) + sparks(p) * (1. - smoothstep(.85, 1., uClose));
  gl_FragColor = c;
}
`;

/** Fundo das telas: fumaça sobre o clarão de um fogo que não se vê (Ato 1) ou a luz que desce da superfície (Ato 2) */
export const GLOOM_FRAGMENT = `${HEAD}
// Força da luz; quão fundo se está (0 a 1)
uniform float uLight;
uniform float uDeep;

vec3 embers(vec2 p) {
  float up = (SIZE.y - p.y) / SIZE.y;
  float aside = abs(p.x / SIZE.x - .5) * 2.;
  float smoke = noise(vec2(p.x * .0065 + uTime * .03, p.y * .011 + uTime * .1)) * .55 + noise(vec2(p.x * .017 - uTime * .04, p.y * .026 + uTime * .19)) * .3 + noise(vec2(p.x * .045, p.y * .06 + uTime * .3)) * .15;
  // O fogo está embaixo e dos lados; o meio fica escuro para o texto
  float fire = pow(1. - up, 3.2) * (.75 + aside * .55) + pow(aside, 3.) * pow(1. - up, 1.4) * .3;
  float flick = .92 + .08 * noise(vec2(uTime * 3.1, 2.));
  float k = fire * (.35 + 1.15 * smoothstep(.3, .75, smoke)) * flick * uLight;
  k = floor(k * 12. + dither(p)) / 12.;
  vec3 c = mix(vec3(.014, .011, .018), vec3(.115, .034, .034), smoothstep(0., .34, k));
  c = mix(c, vec3(.33, .1, .042), smoothstep(.3, .66, k));
  return mix(c, vec3(.72, .29, .08), smoothstep(.66, 1.15, k));
}
vec3 abyss(vec2 p) {
  float y = p.y / SIZE.y;
  float light = pow(max(0., 1. - y * (.86 + uDeep * .5)), 1.5) * (1. - uDeep * .62);
  // Fachos tortos, cada um no seu passo
  float lean = p.x + p.y * .52;
  float ray = noise(vec2(lean * .012, uTime * .16)) * .6 + noise(vec2(lean * .034 + 40., uTime * .27)) * .4;
  light *= .5 + 1.05 * smoothstep(.42, .74, ray);
  // Rede de luz junto da superfície
  float net = abs(noise(vec2(p.x * .03 + uTime * .3, p.y * .07 - uTime * .2)) - noise(vec2(p.x * .037 - uTime * .24, p.y * .06 + 9.)));
  light += (1. - smoothstep(.0, .07, net)) * pow(1. - y, 7.) * .5 * (1. - uDeep);
  float k = floor(light * uLight * 14. + dither(p)) / 14.;
  vec3 c = mix(vec3(.006, .017, .034), vec3(.022, .108, .15), smoothstep(0., .34, k));
  c = mix(c, vec3(.06, .29, .33), smoothstep(.3, .72, k));
  return mix(c, vec3(.36, .74, .7), smoothstep(.72, 1.3, k));
}
void main() {
  vec2 p = floor(vec2(outTexCoord.x, 1. - outTexCoord.y) * SIZE);
  gl_FragColor = vec4(uWater > .5 ? abyss(p) : embers(p), 1.);
}
`;

/** O eclipse do título: centro e raio (px) e a linha do mar; as mesmas medidas de scripts/art/cover.mjs */
export const ECLIPSE = { x: 478, y: 116, r: 42, sea: 262 } as const;

/**
 * Céu e mar da tela de título: o sol negro entre nuvens que passam, a trilha de luz na água e, no fundo dela, o brilho da
 * cidade afogada. Para quem venceu o jogo (`uDawn`), o sol de volta, ao amanhecer.
 */
export const TITLE_FRAGMENT = `${HEAD}
uniform float uDawn;
// Quantos px o céu anda para o lado (acompanha o mouse)
uniform float uShift;
const vec2 SUN = vec2(${ECLIPSE.x}., ${ECLIPSE.y}.);
const float R = ${ECLIPSE.r}.;
const float SEA = ${ECLIPSE.sea}.;

float fbm(vec2 p) {
  float v = 0.;
  float a = .5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.; a *= .5; }
  return v / .9375;
}
vec3 mixed(vec3 a, vec3 b, float from, float to, float v) { return mix(a, b, clamp((v - from) / (to - from), 0., 1.)); }
// Do breu à luz do sol, em degraus com pontilhado
vec3 ramp(float v, float grain) {
  v = clamp(floor(clamp(v, .01, .99) * 17. + grain - .5 + .5) / 17., 0., 1.);
  vec3 night = mixed(vec3(.022, .01, .03), vec3(.1, .026, .058), 0., .16, v);
  night = mixed(night, vec3(.25, .058, .085), .16, .32, v);
  night = mixed(night, vec3(.44, .105, .095), .32, .48, v);
  night = mixed(night, vec3(.68, .22, .11), .48, .62, v);
  night = mixed(night, vec3(.92, .45, .18), .62, .76, v);
  night = mixed(night, vec3(1., .74, .38), .76, .88, v);
  night = mixed(night, vec3(1., .95, .78), .88, 1., v);
  if (uDawn < .5) return night;
  vec3 dawn = mixed(vec3(.09, .06, .15), vec3(.2, .13, .27), 0., .16, v);
  dawn = mixed(dawn, vec3(.38, .21, .34), .16, .32, v);
  dawn = mixed(dawn, vec3(.61, .33, .38), .32, .48, v);
  dawn = mixed(dawn, vec3(.83, .5, .4), .48, .62, v);
  dawn = mixed(dawn, vec3(.96, .72, .47), .62, .76, v);
  dawn = mixed(dawn, vec3(1., .88, .64), .76, .88, v);
  return mixed(dawn, vec3(1., .98, .88), .88, 1., v);
}

// Força da luz do sol em volta dele
float halo(vec2 p) {
  vec2 off = p - SUN;
  float d = length(off);
  vec2 dir = off / max(d, 1.);
  float flare = .55 + .9 * noise(dir * 2.4 + vec2(uTime * .06, 4.));
  float streak = noise(dir * 8. + vec2(7., uTime * .035)) * noise(dir * 17. + uTime * .02);
  float out0 = max(0., d - R);
  return exp(-out0 / (15. * flare)) * .62 + exp(-out0 / 92.) * .36 + streak * streak * exp(-out0 / 70.) * 1.5;
}
float sky(vec2 p) {
  float d = length(p - SUN);
  // Nuvens esticadas, que se torcem devagar
  vec2 q = vec2(p.x * .0062 + uTime * .0055, p.y * .021);
  float warp = fbm(q * 1.4 + vec2(5., uTime * .008));
  float cloud = fbm(q * vec2(1., 1.25) + warp * 1.5);
  float thick = smoothstep(.46, .72, cloud);
  float lining = exp(-pow((cloud - .5) / .035, 2.));
  float near = exp(-max(0., d - R) / 110.);
  float v = .13 + .2 * smoothstep(-20., SEA, p.y) + (cloud - .5) * .1;
  float light = halo(p) * (uDawn > .5 ? .8 : 1.);
  if (uDawn > .5) v += .16 + .12 * smoothstep(60., SEA, p.y);
  v += light * (1. - thick * .5) + lining * near * .2;
  v -= thick * (.05 + .1 * near);
  if (d < R) {
    if (uDawn > .5) v = .97 - thick * .2;
    else {
      // Disco negro, com o fio de fogo na beira
      v = d > R - 1.6 ? .93 : .015 + .02 * smoothstep(R - 12., R, d);
      v = mix(v, .2, thick * .35);
    }
  }
  return v;
}
float water(vec2 p, float grain) {
  float y = p.y - SEA;
  float near = y / (SIZE.y - SEA);
  // Ondas: longas e juntas no horizonte, largas perto de quem olha
  float wide = 9. + near * 62.;
  float tall = 1.7 + near * 11.;
  vec2 q = vec2(p.x / wide, y / tall);
  float wave = noise(q + vec2(uTime * .22, -uTime * .5)) * .6 + noise(q * vec2(2.3, 1.9) + vec2(-uTime * .34, uTime * .2)) * .4;
  float crest = smoothstep(.5, .74, wave);
  float side = (p.x - SUN.x) / (17. + near * 120.);
  float path = exp(-side * side);
  float v = .1 + .07 * (1. - near) + crest * (.05 + .05 * near);
  v += path * (.1 + smoothstep(.4, .62, wave) * (.62 - near * .3));
  if (uDawn > .5) v += .1;
  // Linha do horizonte
  if (y < 1.5) v += .1;
  return v;
}
void main() {
  vec2 p = floor(vec2(outTexCoord.x, 1. - outTexCoord.y) * SIZE);
  p.x += floor(uShift);
  float grain = dither(p);
  vec3 c = ramp(p.y < SEA ? sky(p) : water(p, grain), grain);
  if (p.y >= SEA) {
    // A cidade afogada ainda acesa, lá embaixo
    float lamps = 0.;
    for (int i = 0; i < 5; i++) {
      float n = float(i);
      vec2 at = vec2(70. + n * 79. + hash(vec2(n, 3.)) * 40., SEA + 34. + hash(vec2(n, 8.)) * 50.);
      vec2 off = (p - at + vec2(sin(p.y * .5 + uTime * 1.4 + n) * 2.5, 0.)) / vec2(34., 12.);
      lamps += exp(-dot(off, off)) * (.62 + .38 * sin(uTime * (.4 + n * .11) + n * 2.));
    }
    lamps = floor(lamps * 7. + grain) / 7. * (1. - uDawn * .7);
    c += vec3(.02, .2, .2) * lamps;
  }
  gl_FragColor = vec4(c, 1.);
}
`;
