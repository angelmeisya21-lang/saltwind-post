// Saltwind Post — staged screenshot scenes (?shot=sail|market|chart|night).
// Each scene puts the real simulation into a representative moment — sailing
// into Brineport, walking Ternmarket square, the full chart, and a stormy
// night off Cinderfall — so screenshots are honest renders of the game.
import { ISLANDS, dockOf, landmarkOf } from './world.js';
import { stepGame } from './state.js';

const idle = { up: false, down: false, left: false, right: false, sprint: false };

function settle(state, seconds) {
  for (let t = 0; t < seconds; t += 1 / 30) stepGame(state, 1 / 30, idle);
  state.camera.x = (state.mode === 'boat' ? state.boat.x : state.player.x);
  state.camera.y = (state.mode === 'boat' ? state.boat.y : state.player.y);
  state.toast = null;
  state.dialogue = null;
}

/** Stage a named scene on a fresh game; returns the screen to draw. */
export function stageShot(name, state) {
  if (name === 'market') {
    const market = ISLANDS.find((i) => i.id === 'market');
    const mark = landmarkOf(market);
    state.mode = 'foot';
    state.footIsland = 'market';
    state.player.x = mark.x - 60;
    state.player.y = mark.y + 210;
    state.player.moving = true;
    state.player.walkPhase = 2.2;
    const dock = dockOf(market);
    state.boat.x = dock.boatX;
    state.boat.y = dock.boatY;
    state.questIndex = 1;
    state.questStage = 'pickup';
    state.coins = 40;
    state.stamps = 1;
    state.shells = 3;
    state.dayTime = 0.38;
    state.weather = 'clear';
    settle(state, 2);
    state.camera.y -= 120;
    state.dialogue = { name: 'Alba', line: 'The grain is by the square, courier!', until: state.time + 99 };
    return 'play';
  }
  if (name === 'chart') {
    const dock = dockOf(ISLANDS[0]);
    state.mode = 'boat';
    state.boat.x = dock.boatX + 300;
    state.boat.y = dock.boatY - 120;
    state.questIndex = 7;
    state.questStage = 'deliver';
    state.coins = 465;
    state.stamps = 7;
    settle(state, 1);
    return 'chart';
  }
  if (name === 'night') {
    const volcano = ISLANDS.find((i) => i.id === 'volcano');
    const dock = dockOf(volcano);
    state.mode = 'boat';
    state.boat.x = 4080;
    state.boat.y = 920;
    state.boat.heading = Math.atan2(dock.boatY - state.boat.y, dock.boatX - state.boat.x);
    state.boat.vx = Math.cos(state.boat.heading) * 190;
    state.boat.vy = Math.sin(state.boat.heading) * 190;
    state.boat.sail = 1;
    state.questIndex = 3;
    state.questStage = 'deliver';
    state.coins = 260;
    state.stamps = 3;
    state.shells = 7;
    state.dayTime = 0.97;
    state.weather = 'storm';
    settle(state, 1.2);
    state.camera.x = 3720;
    state.camera.y = 810;
    state.weather = 'storm';
    state.dayTime = 0.97;
    return 'play';
  }
  // Default 'sail': under sail toward Brineport Light with a parcel aboard.
  const home = ISLANDS[0];
  const dock = dockOf(home);
  state.mode = 'boat';
  state.boat.x = dock.boatX + 380;
  state.boat.y = dock.boatY + 250;
  state.boat.heading = Math.atan2(dock.boatY - state.boat.y, dock.boatX - state.boat.x);
  state.boat.vx = Math.cos(state.boat.heading) * 210;
  state.boat.vy = Math.sin(state.boat.heading) * 210;
  state.boat.sail = 1;
  state.questIndex = 6;
  state.questStage = 'deliver';
  state.coins = 385;
  state.stamps = 6;
  state.shells = 11;
  state.dayTime = 0.34;
  state.weather = 'breeze';
  settle(state, 1.5);
  state.camera.x -= 130;
  state.camera.y -= 90;
  state.weather = 'breeze';
  state.dayTime = 0.34;
  return 'play';
}
