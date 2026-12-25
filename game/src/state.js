// Saltwind Post — game state and simulation: walking, sailing, weather,
// the day cycle, NPC wander, shell collecting and parcel handovers.
// Pure logic with no DOM, so the screenshot renderer can stage exact scenes.
import { WORLD_WIDTH, WORLD_HEIGHT, ISLANDS, createWorld, islandAt, islandDistance, dockOf } from './world.js';
import { DELIVERY_ROUND, parcelPoint } from './quests.js';

export const WEATHERS = ['clear', 'breeze', 'rain', 'storm'];
const WEATHER_SECONDS = 55;

/** Fresh game: courier on foot in Brineport, boat moored at its dock. */
export function createGame() {
  const home = ISLANDS[0];
  const dock = dockOf(home);
  return {
    world: createWorld(),
    time: 0,
    dayTime: 0.32, // 0 = midnight, 0.5 = noon
    weather: 'breeze',
    weatherTimer: WEATHER_SECONDS,
    weatherIndex: 1,
    mode: 'foot',
    footIsland: home.id,
    player: { x: home.x + 120, y: home.y + 160, vx: 0, vy: 0, facing: 1, walkPhase: 0, moving: false },
    boat: { x: dock.boatX, y: dock.boatY, vx: 0, vy: 0, heading: Math.atan2(dock.boatY - home.y, dock.boatX - home.x), sail: 0 },
    camera: { x: home.x, y: home.y },
    questIndex: 0,
    questStage: 'pickup',
    coins: 0,
    stamps: 0,
    shells: 0,
    deliveries: 0,
    toast: null,
    dialogue: null,
    waypoint: null,
    finished: false,
    events: [],
  };
}

/** Distance from the player (or boat) to a point. */
export function distanceTo(state, point) {
  const p = state.mode === 'boat' ? state.boat : state.player;
  return Math.hypot(p.x - point.x, p.y - point.y);
}

/** The interact prompt for right now, or null. */
export function interactPrompt(state) {
  const quest = DELIVERY_ROUND[state.questIndex];
  if (state.mode === 'foot') {
    if (quest) {
      const point = parcelPoint(quest, state.questStage);
      if (point.island.id === state.footIsland && distanceTo(state, point) < 95) {
        return state.questStage === 'pickup' ? 'E — collect the parcel' : 'E — hand over the parcel';
      }
    }
    if (distanceTo(state, state.boat) < 150) return 'E — board your boat';
    for (const npc of state.world.npcs) {
      if (npc.island === state.footIsland && distanceTo(state, npc) < 80) return 'E — talk to ' + npc.name;
    }
    return null;
  }
  for (const island of ISLANDS) {
    const dock = dockOf(island);
    if (Math.hypot(state.boat.x - dock.boatX, state.boat.y - dock.boatY) < 170) {
      return 'E — dock at ' + island.town;
    }
  }
  return null;
}

/** Perform the current interaction (board, dock, collect, deliver, talk). */
export function interact(state) {
  const quest = DELIVERY_ROUND[state.questIndex];
  if (state.mode === 'foot') {
    if (quest) {
      const point = parcelPoint(quest, state.questStage);
      if (point.island.id === state.footIsland && distanceTo(state, point) < 95) {
        if (state.questStage === 'pickup') {
          state.questStage = 'deliver';
          state.toast = { title: 'Parcel collected', body: quest.parcel + ' — ' + quest.note, until: state.time + 5 };
          state.events.push('pickup');
        } else {
          state.coins += quest.reward;
          state.stamps += 1;
          state.deliveries += 1;
          state.questIndex += 1;
          state.questStage = 'pickup';
          state.toast = { title: 'Delivered! +' + quest.reward + ' coins', body: 'Stamp ' + state.stamps + ' of 8 in your post book.', until: state.time + 5 };
          state.events.push('deliver');
          if (state.questIndex >= DELIVERY_ROUND.length) {
            state.finished = true;
            state.events.push('finish');
          }
        }
        return true;
      }
    }
    if (distanceTo(state, state.boat) < 150) {
      state.mode = 'boat';
      state.toast = { title: 'Under sail', body: 'WASD to steer, Shift to trim for speed, M for the chart.', until: state.time + 4 };
      state.events.push('board');
      return true;
    }
    for (const npc of state.world.npcs) {
      if (npc.island === state.footIsland && distanceTo(state, npc) < 80) {
        state.dialogue = { name: npc.name, line: npc.line, until: state.time + 4 };
        state.events.push('talk');
        return true;
      }
    }
    return false;
  }
  for (const island of ISLANDS) {
    const dock = dockOf(island);
    if (Math.hypot(state.boat.x - dock.boatX, state.boat.y - dock.boatY) < 170) {
      state.mode = 'foot';
      state.footIsland = island.id;
      state.player.x = dock.x;
      state.player.y = dock.y;
      state.boat.x = dock.boatX;
      state.boat.y = dock.boatY;
      state.boat.vx = 0; state.boat.vy = 0;
      state.toast = { title: island.town, body: island.landmarkName + ' — follow the dotted route.', until: state.time + 4 };
      state.events.push('dock');
      return true;
    }
  }
  return false;
}

function stepWeather(state, dt) {
  state.weatherTimer -= dt;
  if (state.weatherTimer <= 0) {
    state.weatherTimer = WEATHER_SECONDS;
    state.weatherIndex = (state.weatherIndex + 1) % WEATHERS.length;
    state.weather = WEATHERS[state.weatherIndex];
  }
}

function stepFoot(state, dt, input) {
  const p = state.player;
  const speed = input.sprint ? 330 : 215;
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(mx, my) || 1;
  mx /= len; my /= len;
  p.moving = mx !== 0 || my !== 0;
  if (p.moving) {
    p.facing = mx < 0 ? -1 : mx > 0 ? 1 : p.facing;
    p.walkPhase += dt * (input.sprint ? 13 : 9);
    const nx = p.x + mx * speed * dt;
    const ny = p.y + my * speed * dt;
    // Walk only on dry land (or the dock boards near the boat).
    if (islandAt(nx, ny) || Math.hypot(nx - state.boat.x, ny - state.boat.y) < 150) { p.x = nx; p.y = ny; }
    else if (islandAt(nx, p.y)) p.x = nx;
    else if (islandAt(p.x, ny)) p.y = ny;
    const here = islandAt(p.x, p.y);
    if (here) state.footIsland = here.id;
  }
  for (const shell of state.world.shells) {
    if (!shell.taken && Math.hypot(p.x - shell.x, p.y - shell.y) < 42) {
      shell.taken = true;
      state.shells += 1;
      state.coins += 5;
      state.toast = { title: 'Shell found +5 coins', body: state.shells + ' shells in your satchel.', until: state.time + 3 };
      state.events.push('shell');
    }
  }
}

function stepBoat(state, dt, input) {
  const b = state.boat;
  const wind = state.weather === 'storm' ? 1.25 : state.weather === 'breeze' ? 1.1 : state.weather === 'rain' ? 0.9 : 1;
  const thrust = (input.up ? 1 : 0) - (input.down ? 0.45 : 0);
  const turn = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  b.heading += turn * 1.9 * dt * (0.4 + Math.min(1, Math.hypot(b.vx, b.vy) / 220));
  const power = thrust * (input.sprint ? 330 : 235) * wind;
  b.vx += Math.cos(b.heading) * power * dt;
  b.vy += Math.sin(b.heading) * power * dt;
  const drag = Math.exp(-0.55 * dt);
  b.vx *= drag; b.vy *= drag;
  b.sail += ((thrust > 0 ? 1 : 0.25) - b.sail) * Math.min(1, dt * 3);
  const nx = Math.max(60, Math.min(WORLD_WIDTH - 60, b.x + b.vx * dt));
  const ny = Math.max(60, Math.min(WORLD_HEIGHT - 60, b.y + b.vy * dt));
  // Hulls stop at the shoreline: slide along it instead of beaching.
  const clear = (x, y) => ISLANDS.every((island) => islandDistance(island, x, y) >= 1.02);
  if (clear(nx, ny)) { b.x = nx; b.y = ny; }
  else if (clear(nx, b.y)) { b.x = nx; b.vy *= 0.4; }
  else if (clear(b.x, ny)) { b.y = ny; b.vx *= 0.4; }
  else { b.vx *= 0.4; b.vy *= 0.4; }
  state.player.x = b.x;
  state.player.y = b.y;
}

/** Advance the simulation by dt seconds under `input` {up,down,left,right,sprint}. */
export function stepGame(state, dt, input) {
  state.time += dt;
  state.dayTime = (state.dayTime + dt / 240) % 1;
  stepWeather(state, dt);
  if (state.mode === 'boat') stepBoat(state, dt, input);
  else stepFoot(state, dt, input);
  for (const npc of state.world.npcs) {
    npc.x = npc.home.x + Math.cos(state.time * 0.14 + npc.phase) * 70;
    npc.y = npc.home.y + Math.sin(state.time * 0.11 + npc.phase * 1.7) * 52;
  }
  for (const cloud of state.world.clouds) {
    cloud.x += cloud.speed * dt;
    if (cloud.x - cloud.size > WORLD_WIDTH) cloud.x = -cloud.size;
  }
  const focus = state.mode === 'boat' ? state.boat : state.player;
  const look = state.mode === 'boat' ? 90 : 30;
  const tx = focus.x + (state.mode === 'boat' ? Math.cos(state.boat.heading) * look : 0);
  const ty = focus.y + (state.mode === 'boat' ? Math.sin(state.boat.heading) * look : 0);
  const ease = Math.min(1, dt * 3.2);
  state.camera.x += (tx - state.camera.x) * ease;
  state.camera.y += (ty - state.camera.y) * ease;
  if (state.toast && state.time > state.toast.until) state.toast = null;
  if (state.dialogue && state.time > state.dialogue.until) state.dialogue = null;
}

/** Daylight factor 0..1 from the day cycle (for lighting and the HUD clock). */
export function daylight(state) {
  const sun = Math.sin((state.dayTime - 0.25) * Math.PI * 2);
  return Math.max(0, Math.min(1, sun * 1.6 + 0.35));
}

/** Clock label like "07:40" for the HUD. */
export function clockLabel(state) {
  const hours = Math.floor(state.dayTime * 24);
  const minutes = Math.floor((state.dayTime * 24 - hours) * 60);
  return String(hours).padStart(2, '0') + ':' + String(minutes).padStart(2, '0');
}
