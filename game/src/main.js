// Saltwind Post — browser entry: keyboard + mouse input, the frame loop,
// screen switching (title / play / chart / help / finish) and event sounds.
import { createGame, stepGame, interact } from './state.js';
import { drawGame, VIEW_WIDTH, VIEW_HEIGHT } from './render.js';
import { stageShot } from './shots.js';
import { startAudio, playEvent, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const state = createGame();
const params = new URLSearchParams(location.search);
let screen = 'title';
if (params.has('shot')) screen = stageShot(params.get('shot'), state);

const keys = {};
const input = { up: false, down: false, left: false, right: false, sprint: false };

function refreshInput() {
  input.up = !!(keys.KeyW || keys.ArrowUp);
  input.down = !!(keys.KeyS || keys.ArrowDown);
  input.left = !!(keys.KeyA || keys.ArrowLeft);
  input.right = !!(keys.KeyD || keys.ArrowRight);
  input.sprint = !!(keys.ShiftLeft || keys.ShiftRight);
}

window.addEventListener('keydown', (event) => {
  startAudio();
  keys[event.code] = true;
  refreshInput();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  if (event.code === 'Enter' && (screen === 'title' || screen === 'finish')) screen = 'play';
  else if (event.code === 'KeyM') screen = screen === 'chart' ? 'play' : 'chart';
  else if (event.code === 'KeyH') screen = screen === 'help' ? 'play' : 'help';
  else if (event.code === 'KeyP') screen = screen === 'pause' ? 'play' : 'pause';
  else if (event.code === 'Escape') screen = 'play';
  else if (event.code === 'KeyN') toggleMute();
  else if (event.code === 'KeyE' && screen === 'play') interact(state);
});
window.addEventListener('keyup', (event) => {
  keys[event.code] = false;
  refreshInput();
});
canvas.addEventListener('pointerdown', (event) => {
  startAudio();
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width * VIEW_WIDTH;
  const y = (event.clientY - rect.top) / rect.height * VIEW_HEIGHT;
  if (screen === 'title' || screen === 'finish') { screen = 'play'; return; }
  if (screen === 'play') {
    state.waypoint = { x: state.camera.x + x - VIEW_WIDTH / 2, y: state.camera.y + y - VIEW_HEIGHT / 2 };
    state.toast = { title: 'Waypoint marked', body: 'Follow the dotted route to your parcel.', until: state.time + 2.5 };
  }
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (screen === 'play' && !params.has('shot')) {
    stepGame(state, dt, input);
    for (const event of state.events.splice(0)) {
      playEvent(event);
      if (event === 'finish') screen = 'finish';
    }
  } else if (params.has('shot')) {
    stepGame(state, dt, { up: false, down: false, left: false, right: false, sprint: false });
    state.events.splice(0);
  }
  drawGame(ctx, state, screen === 'pause' ? 'play' : screen);
  if (screen === 'pause') {
    ctx.fillStyle = 'rgba(13,38,60,0.55)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.fillStyle = '#fff6e0';
    ctx.font = 'bold 54px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — P to resume', VIEW_WIDTH / 2, VIEW_HEIGHT / 2);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
