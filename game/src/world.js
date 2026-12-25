// Saltwind Post — the archipelago: seven hand-placed islands with named
// landmarks, ports and towns, dressed with seeded trees, rocks, houses and
// market stalls. Everything is deterministic from WORLD_SEED, so the same
// world (and the same screenshots) come out of every run.
export const WORLD_WIDTH = 5200;
export const WORLD_HEIGHT = 3800;
export const WORLD_SEED = 20261225;

/** Small deterministic PRNG (mulberry32) used for all world dressing. */
export function seededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The seven islands: position, shape, biome colours, landmark and town. */
export const ISLANDS = [
  { id: 'brineport', name: 'Brineport', x: 820, y: 2650, radius: 560, squash: 0.78, angle: -0.3,
    sand: '#e8d29a', grass: '#69b96a', dark: '#4c9455', landmark: 'lighthouse', landmarkName: 'Brineport Light',
    town: 'Brineport', houses: 14, trees: 90, hue: '#e4572e' },
  { id: 'market', name: 'Ternmarket', x: 2050, y: 1750, radius: 640, squash: 0.82, angle: 0.25,
    sand: '#eed9a4', grass: '#7cc46a', dark: '#579e57', landmark: 'market', landmarkName: 'Ternmarket Square',
    town: 'Ternmarket', houses: 20, trees: 80, hue: '#f2a03d' },
  { id: 'windmill', name: 'Galeholm', x: 1250, y: 820, radius: 500, squash: 0.8, angle: 0.5,
    sand: '#e6cf92', grass: '#93c75f', dark: '#6da34c', landmark: 'windmill', landmarkName: 'Galeholm Windmill',
    town: 'Galeholm', houses: 9, trees: 70, hue: '#3d8bfd' },
  { id: 'volcano', name: 'Cinderfall', x: 3350, y: 760, radius: 600, squash: 0.86, angle: -0.15,
    sand: '#cbb59a', grass: '#7fae62', dark: '#5d8a52', landmark: 'volcano', landmarkName: 'Mount Cinderfall',
    town: 'Cinderfall Dock', houses: 7, trees: 55, hue: '#d64541' },
  { id: 'observatory', name: 'Starfall Isle', x: 4250, y: 1850, radius: 520, squash: 0.8, angle: 0.35,
    sand: '#e9d6a8', grass: '#5fb08a', dark: '#438a6b', landmark: 'observatory', landmarkName: 'Starfall Observatory',
    town: 'Starfall', houses: 8, trees: 95, hue: '#7b61b8' },
  { id: 'orchard', name: 'Plumhaven', x: 2900, y: 2950, radius: 580, squash: 0.76, angle: -0.45,
    sand: '#eedcae', grass: '#86c664', dark: '#63a34f', landmark: 'orchard', landmarkName: 'Plumhaven Orchards',
    town: 'Plumhaven', houses: 11, trees: 130, hue: '#c65d8f' },
  { id: 'ruins', name: 'Old Saltspire', x: 4450, y: 3200, radius: 430, squash: 0.84, angle: 0.1,
    sand: '#dfc491', grass: '#a9bd6b', dark: '#849855', landmark: 'ruins', landmarkName: 'Saltspire Ruins',
    town: 'Saltspire Camp', houses: 4, trees: 45, hue: '#8a7a5b' },
];

/** Point on an island's wobbly shoreline at angle `a`, scaled by `k`. */
export function shorelinePoint(island, a, k = 1) {
  const wobble = 1 + 0.10 * Math.sin(a * 3 + island.x * 0.01) + 0.06 * Math.sin(a * 5 + island.y * 0.01);
  const rx = island.radius * wobble * k;
  const ry = island.radius * island.squash * wobble * k;
  const cos = Math.cos(island.angle), sin = Math.sin(island.angle);
  const lx = Math.cos(a) * rx, ly = Math.sin(a) * ry;
  return { x: island.x + lx * cos - ly * sin, y: island.y + lx * sin + ly * cos };
}

/** Normalised distance to an island centre: below 1 is dry land. */
export function islandDistance(island, x, y) {
  const dx = x - island.x, dy = y - island.y;
  const cos = Math.cos(-island.angle), sin = Math.sin(-island.angle);
  const lx = dx * cos - dy * sin, ly = dx * sin + dy * cos;
  const wobble = 1 + 0.10 * Math.sin(Math.atan2(ly, lx) * 3 + island.x * 0.01)
    + 0.06 * Math.sin(Math.atan2(ly, lx) * 5 + island.y * 0.01);
  return Math.hypot(lx / (island.radius * wobble), ly / (island.radius * island.squash * wobble));
}

/** The island whose land contains (x, y), or null for open sea. */
export function islandAt(x, y) {
  for (const island of ISLANDS) if (islandDistance(island, x, y) < 0.98) return island;
  return null;
}

/** True when (x, y) is shallow water a boat may enter but not cross. */
export function isShallows(x, y) {
  for (const island of ISLANDS) {
    const d = islandDistance(island, x, y);
    if (d >= 0.98 && d < 1.14) return true;
  }
  return false;
}

/** Dock position for an island: on its shore, facing the archipelago centre. */
export function dockOf(island) {
  const a = Math.atan2(WORLD_HEIGHT / 2 - island.y, WORLD_WIDTH / 2 - island.x) - island.angle;
  const shore = shorelinePoint(island, a, 1.0);
  const out = shorelinePoint(island, a, 1.16);
  return { x: shore.x, y: shore.y, boatX: out.x, boatY: out.y, angle: a + island.angle };
}

/** Landmark position: near the island centre, offset toward its high ground. */
export function landmarkOf(island) {
  return { x: island.x + island.radius * 0.12, y: island.y - island.radius * 0.18 };
}

const NPC_NAMES = ['Mara', 'Tobin', 'Ines', 'Pell', 'Sanna', 'Rook', 'Alba', 'Fen', 'Odile', 'Cas', 'Yara', 'Bram'];
const NPC_LINES = [
  'Fair wind today, courier!', 'Mind the reef by the buoys.',
  'The gulls stole my lunch again.', 'Saltwind Post never sleeps.',
  'Storms roll in fast past Cinderfall.', 'Best plums in the archipelago, here.',
  'I saw the lighthouse beam all night.', 'Trade winds favour the patient.',
];
const NPC_COLOURS = ['#e4572e', '#3d8bfd', '#f2a03d', '#7b61b8', '#2a9d8f', '#c65d8f', '#e9c46a'];

/** Build the full dressed world: trees, rocks, houses, stalls, NPCs, shells. */
export function createWorld() {
  const rand = seededRandom(WORLD_SEED);
  const world = { trees: [], rocks: [], houses: [], stalls: [], npcs: [], shells: [], buoys: [], clouds: [], gulls: [] };
  for (const island of ISLANDS) {
    const dock = dockOf(island);
    const mark = landmarkOf(island);
    const place = (minD, maxD, clear = 150) => {
      for (let tries = 0; tries < 40; tries++) {
        const a = rand() * Math.PI * 2;
        const k = minD + rand() * (maxD - minD);
        const p = shorelinePoint(island, a, k);
        if (Math.hypot(p.x - dock.x, p.y - dock.y) < 130) continue;
        if (Math.hypot(p.x - mark.x, p.y - mark.y) < clear) continue;
        return p;
      }
      return { x: island.x, y: island.y };
    };
    for (let i = 0; i < island.trees; i++) {
      const p = place(0.15, 0.92);
      world.trees.push({ x: p.x, y: p.y, size: 16 + rand() * 20, tone: rand(), palm: islandDistance(island, p.x, p.y) > 0.8 });
    }
    for (let i = 0; i < 16; i++) {
      const a = rand() * Math.PI * 2;
      const p = shorelinePoint(island, a, 0.99 + rand() * 0.1);
      world.rocks.push({ x: p.x, y: p.y, size: 10 + rand() * 22, rot: rand() * Math.PI });
    }
    for (let i = 0; i < island.houses; i++) {
      const p = place(0.12, 0.66, 265);
      world.houses.push({ x: p.x, y: p.y, w: 54 + rand() * 34, h: 42 + rand() * 26, roof: island.hue, rot: (rand() - 0.5) * 0.5 });
    }
    if (island.landmark === 'market') {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        world.stalls.push({ x: mark.x + Math.cos(a) * 190, y: mark.y + Math.sin(a) * 150, rot: a, colour: NPC_COLOURS[i % NPC_COLOURS.length] });
      }
    }
    const npcCount = 3 + Math.floor(rand() * 3);
    for (let i = 0; i < npcCount; i++) {
      const p = place(0.1, 0.7);
      world.npcs.push({
        name: NPC_NAMES[Math.floor(rand() * NPC_NAMES.length)],
        line: NPC_LINES[Math.floor(rand() * NPC_LINES.length)],
        colour: NPC_COLOURS[Math.floor(rand() * NPC_COLOURS.length)],
        home: p, x: p.x, y: p.y, phase: rand() * Math.PI * 2, island: island.id,
      });
    }
    for (let i = 0; i < 5; i++) {
      const a = rand() * Math.PI * 2;
      const p = shorelinePoint(island, a, 0.94);
      world.shells.push({ x: p.x, y: p.y, taken: false, tone: rand() });
    }
  }
  // Buoy lines marking the safe channels between neighbouring ports.
  const routes = [['brineport', 'market'], ['market', 'windmill'], ['market', 'volcano'],
    ['market', 'orchard'], ['volcano', 'observatory'], ['orchard', 'ruins'], ['observatory', 'ruins']];
  for (const [fromId, toId] of routes) {
    const from = dockOf(ISLANDS.find((i) => i.id === fromId));
    const to = dockOf(ISLANDS.find((i) => i.id === toId));
    for (let t = 0.18; t < 0.9; t += 0.16) {
      world.buoys.push({ x: from.boatX + (to.boatX - from.boatX) * t, y: from.boatY + (to.boatY - from.boatY) * t });
    }
  }
  for (let i = 0; i < 26; i++) {
    world.clouds.push({ x: rand() * WORLD_WIDTH, y: rand() * WORLD_HEIGHT, size: 180 + rand() * 320, speed: 6 + rand() * 10 });
  }
  for (let i = 0; i < 22; i++) {
    world.gulls.push({ x: rand() * WORLD_WIDTH, y: rand() * WORLD_HEIGHT, phase: rand() * Math.PI * 2, radius: 60 + rand() * 140 });
  }
  return world;
}
