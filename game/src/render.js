// Rendering: the ASCII map reads at a glance, and the side panel names the
// seed, region, quest, clue and gear so every decision is legible.
import { W, H, REGION_NAMES, GEAR } from './world.js';

const COLORS = {
  '@': '#ffd98a', '#': '#5a6b94', 'T': '#4f9d69', '*': '#dfe9ff', '.': '#39466b',
  '+': '#ffd98a', '>': '#a8e6a1', '?': '#9fd8e8', '~': '#4db8e8', '%': '#bfe8ff',
  ':': '#2a3350', 'X': '#c97b4a', 'W': '#ff9d8a', 'b': '#ff9d8a', 'Y': '#d8a8ff',
  'B': '#ff6b6b', 'R': '#ffe27a', 'S': '#d8a8ff', 'r': '#ffd98a', 'L': '#ffe27a',
  'c': '#ffd98a', 'w': '#d8a8ff', 'o': '#c9c2ae', '!': '#a8e6a1',
};
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function render(state, mapEl, panelEl) {
  const tiles = state.world.regions[state.region];
  const here = state.world.enemies.filter((e) => e.region === state.region && e.hp > 0);
  let html = '';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let glyph = tiles[y][x];
      const foe = here.find((e) => e.x === x && e.y === y);
      if (foe) glyph = foe.telegraph ? '!' : foe.glyph;
      if (state.x === x && state.y === y) glyph = '@';
      const color = COLORS[glyph] || '#e8e4d8';
      const bold = glyph === '@' || glyph === 'B' ? 'font-weight:bold;' : '';
      html += `<span style="color:${color};${bold}">${esc(glyph)}</span>`;
    }
    html += '\n';
  }
  mapEl.innerHTML = html;

  const gearList = Object.keys(GEAR).map((g) => {
    const held = state.gear.includes(g);
    return `<span class="${held ? 'gear' : ''}">${held ? '▣' : '▢'} ${GEAR[g].name} — ${GEAR[g].hint}</span>`;
  }).join('<br>');
  const foe = here
    .map((e) => ({ e, d: Math.abs(e.x - state.x) + Math.abs(e.y - state.y) }))
    .sort((a, b) => a.d - b.d)[0];
  let encounter = 'No enemy in sight. The pass is quiet — for now.';
  if (foe && foe.d <= 7) {
    encounter = foe.e.telegraph
      ? `<span class="warn">${foe.e.name} (${foe.e.hp}/${foe.e.maxHp} HP) crouches — it will LUNGE next turn!</span><br>` +
        'Choose: sidestep off its line, throw a stone (F) to break the lunge, ' +
        'use gear (Q), or step onto hazard ground it will not follow.'
      : `${foe.e.name} (${foe.e.hp}/${foe.e.maxHp} HP) is ${foe.d} steps away. ` +
        'Bump to strike, throw a stone (F), wait (.) to bait its lunge, or retreat toward gear and ground you control.';
  }
  const phase = state.over
    ? `<span class="warn">${esc(state.outcome)}</span>`
    : state.questDone
      ? '<span class="warn">Quest settled — the pass has changed behind you (rockfall X, storm wolves). Return to the trailhead exit (&gt;) in region 1.</span>'
      : 'Cross the nine regions, settle the quest in region 9, then return.';
  panelEl.innerHTML =
    `<h2>Seed ${state.world.seed} · Region ${state.region + 1} of 9 — ${REGION_NAMES[state.region]}</h2>` +
    `HP ${state.hp}/${state.maxHp} · stones ${state.stones} · turn ${state.turn}` +
    (state.shield ? ' · <span class="gear">ward shield up</span>' : '') +
    `<h2>Quest</h2><span class="quest">${esc(state.world.quest.label)}</span><br>${phase}` +
    `<h2>True clue</h2><span class="clue">${esc(state.clue)}</span>` +
    `<h2>Gear you carry</h2>${gearList}` +
    `<h2>Encounter — your choice</h2>${encounter}` +
    `<h2>Log</h2><span class="log">${state.log.slice(-5).map(esc).join('<br>')}</span>`;
}
