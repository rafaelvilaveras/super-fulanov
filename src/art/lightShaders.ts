// Shaders da luz por pixel (systems/PixelLight.ts), em GLSL do WebGL 1. Trabalham na resolução do mundo (1 texel = 1 px).
//
// Mapa de normais da vista: vermelho e verde = direção da superfície (x para a direita, y para baixo; 128 = de frente);
// azul = o que o pixel é (PLANE). Personagem virado para a esquerda chega com o azul pela metade: o x é invertido aqui.

/** Valores do canal azul do mapa de normais (os do cenário vêm prontos de scripts/art/scene/) */
export const PLANE = { front: 4, actor: 200, far: 252, glass: 253, glow: 255 } as const;
/** Tinta que marca um personagem espelhado (o azul cai pela metade) */
export const MIRROR_TINT = 0xffff80;
export const MAX_LIGHTS = 20;
export const MAX_SHAFTS = 8;
export const MAX_POOLS = 4;

/** Pontilhado 4x4 (disfarça a passagem entre os degraus de luz) e ruído */
const NOISE = `
float dither2(vec2 a) { a = mod(floor(a), 2.); return fract(a.x * .5 + a.y * a.y * .75); }
float dither(vec2 a) { return dither2(a * .5) * .25 + dither2(a) + .03125; }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}
`;
const COMMON = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 outTexCoord;
uniform vec2 uSize;
uniform vec2 uCam;
uniform float uTime;
uniform float uVignette;
uniform int uCount;
uniform vec4 uPos[${MAX_LIGHTS}];
uniform sampler2D uRock;
uniform vec2 uWorld;
uniform int uPools;
uniform vec4 uPool[${MAX_POOLS}];
// Largura (px) da passagem entre dois corpos d'água vizinhos, ou entre a água e a rocha seca ao lado dela
const float SEAM = 90.;
${NOISE}
float vignette(vec2 uv) { return 1. - uVignette * smoothstep(.32, .86, length((uv - vec2(.5, .52)) * vec2(1., .82))); }
bool actor(float plane) { return plane > 90. && plane < 210.; }
vec3 normalOf(vec4 n, float plane) {
  vec2 d = n.rg * 2. - 1.;
  if (actor(plane) && plane < 150.) d.x = -d.x;
  float l = dot(d, d);
  if (l > .98) d *= sqrt(.98 / l);
  return vec3(d, sqrt(1. - min(.98, l)));
}
// Distância (px) até a rocha: positiva no espaço livre, negativa dentro dela
float rock(vec2 p) { return (texture2D(uRock, vec2(p.x / uWorld.x, 1. - p.y / uWorld.y)).r * 255. - 128.) / 1.6; }
// Quantos px abaixo da superfície da água o ponto está (-1 fora dela). Onde dois corpos d'água de alturas diferentes se
// encostam (um sifão, por exemplo), a passagem de um para o outro é gradual, sem emenda; onde a água acaba dentro da
// rocha, a cor dela também some aos poucos, metade de cada lado da divisa.
float sunk(vec2 w) {
  float below = -1.;
  float edge = SEAM;
  float beside = 0.;
  int own = -1;
  bool joined = false;
  for (int i = 0; i < ${MAX_POOLS}; i++) {
    if (i >= uPools) break;
    vec4 p = uPool[i];
    if (w.x < p.x || w.x > p.y || w.y < p.z || w.y > p.w) continue;
    below = w.y - p.z;
    // A borda do mapa não é divisa
    edge = min(p.x < 1. ? SEAM : w.x - p.x, p.y > uWorld.x - 1. ? SEAM : p.y - w.x);
    own = i;
    break;
  }
  for (int i = 0; i < ${MAX_POOLS}; i++) {
    if (i >= uPools) break;
    vec4 p = uPool[i];
    float aside = max(p.x - w.x, w.x - p.y);
    if (i == own || aside < 0. || aside > SEAM || w.y < p.z || w.y > p.w) continue;
    float near = .5 * (1. - smoothstep(0., SEAM, aside));
    if (own < 0) beside = max(beside, (w.y - p.z) * near);
    else { below = mix(below, w.y - p.z, near); joined = true; }
  }
  if (own < 0) return beside > 0. && rock(w) < -2. ? beside : -1.;
  if (joined || edge >= SEAM || rock(w) > -2.) return below;
  return below * (.5 + .5 * smoothstep(0., SEAM, edge));
}
`;

/** Quanto a cor de cada pixel é multiplicada (dividido por 2, para caber até 2x) */
export const LIGHT_FRAGMENT = `${COMMON}
uniform sampler2D uNormals;
uniform vec4 uColor[${MAX_LIGHTS}];
uniform vec3 uAmbient[3];
uniform vec3 uFar;
uniform vec3 uGrade;
uniform float uWet;
uniform vec3 uDeep;
uniform vec3 uCaustic;

// Rede de luz que dança debaixo d'água, de 0 a 1: cristas onde duas ondas se cruzam
float caustic(vec2 w) {
  vec2 p = w * vec2(.027, .042);
  float a = noise(p + vec2(uTime * .23, -uTime * .13));
  float b = noise(p * 1.9 + vec2(-uTime * .28, uTime * .19) + a * 1.7);
  float r = max(0., 1. - abs(a + b - 1.) * 2.5);
  return floor(r * r * r * 5. + dither(w) * .8) / 5.;
}

// Caminha do ponto até a luz; quanto mais perto da rocha passa, mais escura a penumbra
float shadow(vec2 from, vec2 to, float start) {
  vec2 d = to - from;
  float len = length(d);
  if (len < start + 3.) return 1.;
  d /= len;
  float r = 1.;
  float t = start;
  for (int i = 0; i < 22; i++) {
    if (t > len - 5. || r <= 0.) break;
    float h = rock(from + d * t);
    r = min(r, .5 + h * 5. / t);
    t += max(3., abs(h) * .8);
  }
  return smoothstep(0., 1., r);
}

void main() {
  vec2 uv = vec2(outTexCoord.x, 1. - outTexCoord.y);
  vec2 q = floor(uv * uSize);
  vec4 n = texture2D(uNormals, outTexCoord);
  float plane = floor(n.b * 255. + .5);
  vec3 k;
  vec2 w = q + uCam + .5;
  float below = sunk(w);
  if (plane > 253.5 || (plane > 120. && plane < 136.)) k = vec3(1.1);
  else if (plane > 252.5) k = vec3(.92 + .05 * sin(uTime * .7 + q.x * .02));
  else if (plane > 248.) k = uFar;
  else {
    bool body = actor(plane);
    bool front = plane > 3.5 && !body;
    float depth = body ? 3. : plane < .5 ? 30. : plane < 1.5 ? 22. : 16.;
    vec3 ambient = plane < .5 ? uAmbient[0] : plane < 1.5 ? uAmbient[1] : uAmbient[2];
    vec3 N = normalOf(n, plane);
    float inside = rock(w);
    float surface = smoothstep(-40., -3., inside); // some na rocha funda
    float start = inside < 0. ? min(18., 6. - inside) : plane < .5 ? 5. : 3.;
    vec3 sum = vec3(0.);
    vec3 shine = vec3(0.);
    for (int i = 0; i < ${MAX_LIGHTS}; i++) {
      if (i >= uCount) break;
      vec4 P = uPos[i];
      vec2 d = P.xy - w;
      float len = length(d);
      if (len > P.w) continue;
      float fall = 1. - len / P.w;
      fall *= fall * (1.4 - .4 * fall);
      vec3 dir = normalize(vec3(d, P.z + depth));
      vec4 C = uColor[i];
      vec3 c = C.rgb * fall * (C.a > .5 ? shadow(w, P.xy, start) : 1.);
      sum += c * max(0., dot(N, dir) * .86 + .14);
      if (uWet > 0.) shine += c * pow(max(0., dot(N, normalize(dir + vec3(0., 0., 1.)))), 22.) * uWet;
    }
    sum *= surface;
    // Degraus de luz com pontilhado: combina com a pixel art
    float top = max(sum.r, max(sum.g, sum.b));
    if (top > .001) {
      float s = max(0., floor(top * 13. + (dither(q) - .5) * .7 + .5) / 13.);
      sum *= s / (1. + .28 * s * s) / top;
    }
    float sky = .78 - .3 * N.y;
    if (front) k = ambient * .34 + sum * .5 * pow(1. - N.z, 1.5);
    else {
      k = ambient * sky * (plane > 1.5 && !body ? mix(.5, 1., surface) : 1.) + sum * (body ? 1.05 : 1.5) + shine * 2.2 * surface;
      if (body) k += ambient * .22;
      if (below >= 0.) k += uCaustic * caustic(w) * exp(-below / 105.) * surface * (.62 - .38 * N.y);
    }
  }
  // A paisagem de baixo d'água já vem na cor certa
  if (below >= 0. && plane < 248.) k *= mix(vec3(1.), uDeep, 1. - exp(-below / 150.));
  gl_FragColor = vec4(k * .5 * vignette(uv) * mix(vec3(1.), uGrade, .5), 1.);
}
`;

/** O que se soma por cima: halos das luzes, fachos, névoa, poeira e a luz de borda dos personagens */
export const GLOW_FRAGMENT = `${COMMON}
uniform sampler2D uLight;
uniform sampler2D uNormals;
uniform vec4 uHalo[${MAX_LIGHTS}];
uniform int uShafts;
uniform vec4 uShaftBox[${MAX_SHAFTS}];
uniform vec4 uShaftLook[${MAX_SHAFTS}];
uniform vec3 uShaftColor;
uniform vec3 uSunShaft;
uniform vec4 uFog;
uniform vec3 uDust;
uniform vec3 uHaze;

// Poeira: um grão por quadrado de 76 px, que flutua devagar e pisca
float dust(vec2 p, float seed) {
  p += floor(vec2(uTime * (3. + seed), -uTime * 2.4));
  vec2 cell = floor(p / 76.);
  float a = hash(cell + seed);
  vec2 at = floor(vec2(a, hash(cell + seed + 9.)) * 68. + 4. + 3. * sin(uTime * .5 + a * 40.));
  vec2 f = floor(p - cell * 76.);
  return f == at ? .1 + .16 * (.5 + .5 * sin(uTime * 1.3 + a * 60.)) : 0.;
}

void main() {
  vec2 uv = vec2(outTexCoord.x, 1. - outTexCoord.y);
  vec2 q = floor(uv * uSize);
  vec2 w = q + uCam + .5;
  vec3 sum = vec3(0.);
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (i >= uCount) break;
    float a = max(0., 1. - distance(uPos[i].xy, w) / uHalo[i].a);
    sum += uHalo[i].rgb * a * a;
  }
  for (int i = 0; i < ${MAX_SHAFTS}; i++) {
    if (i >= uShafts) break;
    vec4 b = uShaftBox[i];
    vec4 look = uShaftLook[i];
    vec2 p = w - b.xy;
    float v = p.y / b.w;
    if (v < 0. || v > 1.) continue;
    float u = (p.x - v * look.x) / b.z;
    if (u < 0. || u > 1.) continue;
    float side = u * 2. - 1.;
    float a = (1. - side * side) * (1. - pow(v, 1.6) * .85) * smoothstep(0., .05, v);
    a *= .55 + .6 * noise(vec2(u * 7. + b.x, uTime * .12));
    a *= .8 + .3 * noise(vec2(p.x * .05 + uTime * .2, p.y * .03 - uTime * .15));
    sum += mix(uShaftColor, uSunShaft, look.z) * a * look.y;
  }
  for (int i = 0; i < 3; i++) {
    float seed = float(i) * 7.7;
    float v = (q.y / uSize.y * 360. - 150. - float(i) * 60.) / 150.;
    if (v < 0. || v > 1.) continue;
    float a = noise(w * vec2(.013, .04) + vec2(uTime * .09 + seed, seed)) * .6 + noise(w * vec2(.03, .09) - vec2(uTime * .13, seed)) * .4;
    sum += uFog.rgb * uFog.a * smoothstep(.36, .9, a) * sin(v * 3.1416) * sin((q.x + 40.) / (uSize.x + 80.) * 3.1416);
  }
  // Água contra a luz, com raios que descem da superfície (dentro da rocha não há água)
  float below = sunk(w);
  if (below >= 0.) {
    float ray = smoothstep(.48, .92, noise(vec2((w.x + below * .45) * .034 + uTime * .05, uTime * .17)));
    sum += uHaze * (.4 + .6 * exp(-below / 130.) + ray * 1.5 * exp(-below / 95.)) * smoothstep(0., 5., below) * smoothstep(-34., -3., rock(w));
  }
  float top = max(sum.r, max(sum.g, sum.b));
  if (top > .0005) sum *= floor(top * 48. + dither(q)) / 48. / top;
  sum += uDust * (dust(w + uCam * .12, 1.) + dust(w - uCam * .1, 5.));
  // Luz de borda: destaca o personagem do fundo, na cor da luz que bate nele
  vec4 n = texture2D(uNormals, outTexCoord);
  float plane = floor(n.b * 255. + .5);
  if (actor(plane) && (plane < 120. || plane > 136.)) {
    vec3 N = normalOf(n, plane);
    float f = 1. - N.z;
    sum += texture2D(uLight, outTexCoord).rgb * f * f * max(0., .55 - N.y) * .52;
  }
  gl_FragColor = vec4(sum * vignette(uv), 1.);
}
`;

/** Água pintada numa paisagem que passa a descer: clareia e escurece os fios dela, de cima para baixo (systems/Cataract.ts) */
export const CATARACT_FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 outTexCoord;
uniform sampler2D uSheet;
uniform vec2 uSheetSize;
uniform vec2 uSize;
uniform vec2 uAt;
uniform vec4 uBox;
uniform float uTime;
${NOISE}
void main() {
  vec2 p = floor(vec2(outTexCoord.x, 1. - outTexCoord.y) * uSize) + uAt;
  vec4 c = texture2D(uSheet, vec2((p.x + .5) / uSheetSize.x, 1. - (p.y + .5) / uSheetSize.y));
  // Só o que é claro é água: a pedra atrás dela não se mexe
  float water = smoothstep(.17, .42, dot(c.rgb, vec3(.3, .5, .2))) * c.a;
  if (water < .02 || p.x < uBox.x || p.y < uBox.y || p.x >= uBox.z || p.y >= uBox.w) {
    gl_FragColor = vec4(0.);
    return;
  }
  // Cada fio desce no seu ritmo
  float lane = floor(p.x / 2.);
  float pace = 78. + 64. * hash(vec2(lane, 3.));
  float run = noise(vec2(lane * .9, (p.y - uTime * pace) * .06)) * .62 + noise(vec2(p.x * .13, (p.y - uTime * 96.) * .02)) * .38;
  float lit = floor(run * 5. + dither(p) * .9) / 5.;
  gl_FragColor = vec4(c.rgb * (.56 + lit * .92), 1.) * water;
}
`;
