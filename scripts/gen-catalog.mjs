// Catálogo de inimigos e armas: nome + sprite (e os números principais), num HTML só, com as imagens embutidas.
// Uso: pnpm gen:catalog  →  docs/catalogo.html  (rodar depois de pnpm gen:sprites / gen:assets para atualizar)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
// rooms.ts lê ?mapa= da URL: fora do navegador, uma URL vazia
globalThis.location ??= { search: '' };
const { MONSTERS } = await import('../src/data/monsters.ts');
const { ARM_IDS, BLADE_IDS, GUN_IDS, WEAPONS } = await import('../src/data/weapons.ts');
const { BLADES } = await import('../src/data/blades.ts');
const { ARM_HINTS, STOLEN } = await import('../src/data/arm.ts');
const { CAMPAIGN, mapName } = await import('../src/data/rooms.ts');
const { MONSTERS: SHEETS } = await import('./art/bake.mjs');
const { columns } = await import('./art/atlas.mjs');

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root));
const png = (name) => `data:image/png;base64,${read(`public/assets/sprites/${name}.png`).toString('base64')}`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// Tamanho dos quadros de cada monstro e forma de chefe (lido de src/art/sprites.ts, que depende do Phaser)
const FRAMES = Object.fromEntries(
  [...read('src/art/sprites.ts').toString().matchAll(/^  (\w+): \[(\d+), (\d+), \d+\],$/gm)].map(([, k, w, h]) => [k, [+w, +h]]),
);
// Formas dos chefes (src/data/bosses.ts): o guerreiro vem antes do corpo original, e o fantasma depois
const form = (boss, part) => {
  const own = read('src/data/bosses.ts').toString().split(`\n  ${boss}: {`)[1].split(/\r?\n {2}\},/)[0];
  const [, name, kind, hp, damage] = own.match(new RegExp(`${part}: \\{\\s+name: '([^']+)'[\\s\\S]*?anim: '(\\w+)'[\\s\\S]*?\\bhp: (\\d+),\\s+damage: (\\d+)`));
  return { kind, name, hp, damage };
};

// Em que fases cada inimigo aparece
const where = {};
CAMPAIGN.forEach((key, i) => {
  const map = JSON.parse(read(`public/assets/maps/${key}.json`));
  for (const o of map.layers.find((l) => l.type === 'objectgroup').objects) {
    if (o.type !== 'enemy' && o.type !== 'boss') continue;
    const kind = o.properties?.find((p) => p.name === 'kind')?.value ?? o.name;
    (where[kind] ??= new Set()).add(`${i + 1}. ${mapName(key)}`);
  }
});

const ACT2 = new Set(['drowned', 'crab', 'jelly', 'eel', 'barnacle', 'banshee', 'angler', 'tidemother']);
const BOSSES = new Set(['abomination', 'tidemother']);
const card = (kind, m, tag, note) => {
  const [fw, fh] = FRAMES[kind];
  const s = fw > 130 ? 1.5 : fw > 76 ? 2 : 3;
  const n = SHEETS[kind].frames.length;
  const cols = columns(fw, n);
  return `<div class="card"><div class="sprite" style="width:${fw * s}px;height:${fh * s}px;background-image:url(${png(`monster-${kind}`)});background-size:${cols * fw * s}px auto" data-n="${n}" data-cols="${cols}"></div>
  <b>${esc(m.name)}${tag ? ` <span class="tag">${tag}</span>` : ''}</b><small>${kind}</small>
  <span>Vida ${m.hp} · dano ${m.damage}${m.speed ? ` · velocidade ${m.speed}` : ''}</span><span class="where">${esc(note)}</span></div>`;
};
const enemyCard = (kind) => {
  const phases = where[kind] ? [...where[kind]].join(' · ') : '—';
  if (!BOSSES.has(kind)) return card(kind, MONSTERS[kind], '', phases);
  const [warrior, phantom] = [form(kind, 'warrior'), form(kind, 'phantom')];
  return card(warrior.kind, warrior, 'chefe, forma 1', phases) + card(kind, MONSTERS[kind], 'chefe, forma 2', phases) + card(phantom.kind, phantom, 'chefe, forma 3', phases);
};
const kinds = Object.keys(MONSTERS).filter((k) => FRAMES[k]);

// Armas de cada grupo, na ordem das teclas: nome, o que faz e os três níveis
const bySlot = (ids) => ids.map((id) => WEAPONS[id]).sort((a, b) => (a.slot || 10) - (b.slot || 10));
const table = (ids, prefix, about) =>
  `<table>${bySlot(ids)
    .map((w) => {
      const imgs = ['', '-mk2', '-mk3'].map((mk, i) => `<img src="${png(`${prefix}-${w.id}${mk}`)}" title="Mk ${['I', 'II', 'III'][i]}">`).join('');
      return `<tr><td class="key">${w.slot}</td><td><b>${esc(w.name)}</b><small>${esc(about(w))}</small></td><td class="imgs">${imgs}</td></tr>`;
    })
    .join('')}</table>`;
const SHOT = { hitscan: 'instantâneo', beam: 'feixe', projectile: 'projétil' };
const aboutGun = (w) => `dano ${w.damage}${w.pellets ? `×${w.pellets}` : ''} · a cada ${w.cooldown} ms · ${SHOT[w.kind]}`;
const aboutBlade = ({ id }) => {
  const { cuts, hint } = BLADES[id];
  return `${hint} · dano ${cuts.map((c) => c.damage).join(', ')} · alcance ${Math.max(...cuts.map((c) => c.reach))}`;
};
const aboutArm = ({ id }) => `${ARM_HINTS[id].replace('{braço}', 'Botão direito')}${id === 'maw' ? ` (${Object.values(STOLEN).map((p) => p.name).join(', ')})` : ''}`;

const html = `<!DOCTYPE html><html lang="pt-BR"><meta charset="utf-8"><title>Super Fulanov — catálogo de inimigos e armas</title>
<style>
body{background:#0e0c12;color:#e8e0d0;font:14px system-ui;margin:28px;max-width:1200px}h1{color:#ffcd75}h2{color:#ffcd75;margin-top:36px;border-bottom:1px solid #2a2430;padding-bottom:6px}
.grid{display:flex;flex-wrap:wrap;gap:14px}.card{background:#18141e;border:1px solid #2a2430;border-radius:8px;padding:12px;display:flex;flex-direction:column;gap:4px;width:min-content;min-width:260px}.card b{white-space:nowrap}
.sprite{image-rendering:pixelated;background-repeat:no-repeat;margin:0 auto 6px}small{color:#9a90a0;display:block}.where{color:#7ff0e0;font-size:12px}.tag{background:#b13e53;color:#fff;border-radius:4px;padding:0 5px;font-size:11px}
table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #2a2430;padding:8px;text-align:left;vertical-align:middle}th{color:#ffcd75}
.imgs img{image-rendering:pixelated;height:48px;margin-right:10px;vertical-align:middle}.key{font-size:20px;color:#ffcd75;text-align:center}
</style>
<h1>Super Fulanov — catálogo</h1><p>Gerado por <code>pnpm gen:catalog</code> a partir dos sprites e dos números do jogo. Os inimigos andam pelos quadros da animação.</p>
<h2>Inimigos — Ato 1</h2><div class="grid">${kinds.filter((k) => !ACT2.has(k)).map(enemyCard).join('')}</div>
<h2>Inimigos — Ato 2 (Cidade afogada)</h2><div class="grid">${kinds.filter((k) => ACT2.has(k)).map(enemyCard).join('')}</div>
<h2>Armas de fogo — Ato 1, treino e PvP</h2><p>Mk I, Mk II e Mk III da esquerda para a direita (o Mk II dá +25% de dano, o Mk III +50%). O número é a tecla.</p>
${table(GUN_IDS, 'weapon', aboutGun)}
<h2>Lâminas — Ato 2, mão direita (botão esquerdo)</h2><p>O dano é o de cada golpe da sequência. Com a fúria cheia, segurar o botão solta o golpe especial.</p>
${table(BLADE_IDS, 'blade', aboutBlade)}
<h2>O braço — Ato 2, mão esquerda (botão direito)</h2><p>Um toque na hora do golpe apara; segurando, o braço age. Cada nível alcança mais longe.</p>
${table(ARM_IDS, 'arm', aboutArm)}
<script>
// Anima as folhas dos inimigos: passa por todos os quadros, 7 por segundo
const cards=[...document.querySelectorAll('.sprite')].map(el=>({el,n:+el.dataset.n,cols:+el.dataset.cols,w:parseFloat(el.style.width),h:parseFloat(el.style.height)}));
let f=0;setInterval(()=>{f++;for(const {el,n,cols,w,h} of cards){const i=f%n;el.style.backgroundPosition=-(i%cols)*w+'px '+-Math.floor(i/cols)*h+'px'}},140);
</script></html>`;

mkdirSync(new URL('docs/', root), { recursive: true });
writeFileSync(new URL('docs/catalogo.html', root), html);
console.log(`catálogo: ${kinds.length} inimigos, ${Object.keys(WEAPONS).length} armas → docs/catalogo.html`);
