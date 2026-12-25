// Saltwind Post — all drawing: sea, islands, landmarks, towns, the courier
// and her boat, weather and night lighting, HUD, minimap with the dotted
// route, the full chart and the title / help / finish screens. Canvas 2D
// primitives only, so the Node screenshot renderer can replay the same code.
import { WORLD_WIDTH, WORLD_HEIGHT, ISLANDS, shorelinePoint, dockOf, landmarkOf, seededRandom } from './world.js';
import { DELIVERY_ROUND, objectiveText, routeTarget, parcelPoint } from './quests.js';
import { interactPrompt, daylight, clockLabel } from './state.js';

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
const INK = '#17324a';
const PAPER = '#fff6e0';

function circle(ctx, x, y, r, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function polygon(ctx, points, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fill();
}

function line(ctx, x1, y1, x2, y2, colour, width) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function roundedPanel(ctx, x, y, w, h, r, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fill();
}

function text(ctx, value, x, y, size, colour, align = 'left', weight = 'bold') {
  ctx.fillStyle = colour;
  ctx.font = weight + ' ' + size + 'px Georgia, "Times New Roman", serif';
  ctx.textAlign = align;
  ctx.fillText(value, x, y);
}

/** Wrap a sentence into lines of at most `maxChars` for HUD cards. */
export function wrapText(value, maxChars) {
  const words = value.split(' ');
  const lines = [];
  let current = '';
  for (const word of words) {
    if ((current + ' ' + word).trim().length > maxChars && current) {
      lines.push(current);
      current = word;
    } else current = (current + ' ' + word).trim();
  }
  if (current) lines.push(current);
  return lines;
}

// ---------------------------------------------------------------- sea & land

function drawSea(ctx, state, cam) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  const day = daylight(state);
  grad.addColorStop(0, day > 0.4 ? '#2e8fb8' : '#1d4e6e');
  grad.addColorStop(1, day > 0.4 ? '#1f6f9e' : '#143c5a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  // Drifting wave sparkles on a seeded grid, offset by time.
  const rand = seededRandom(777);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 240; i++) {
    const gx = rand() * WORLD_WIDTH, gy = rand() * WORLD_HEIGHT;
    const x = gx - cam.x + VIEW_WIDTH / 2, y = gy - cam.y + VIEW_HEIGHT / 2;
    if (x < -60 || y < -20 || x > VIEW_WIDTH + 60 || y > VIEW_HEIGHT + 20) continue;
    const sway = Math.sin(state.time * 1.4 + gx * 0.02 + gy * 0.013) * 7;
    ctx.beginPath();
    ctx.moveTo(x + sway, y);
    ctx.quadraticCurveTo(x + 14 + sway, y - 5, x + 28 + sway, y);
    ctx.stroke();
  }
}

function islandPath(ctx, island, k, cam) {
  ctx.beginPath();
  for (let i = 0; i <= 56; i++) {
    const p = shorelinePoint(island, (i / 56) * Math.PI * 2, k);
    const x = p.x - cam.x + VIEW_WIDTH / 2, y = p.y - cam.y + VIEW_HEIGHT / 2;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawIsland(ctx, state, island, cam) {
  const cx = island.x - cam.x + VIEW_WIDTH / 2, cy = island.y - cam.y + VIEW_HEIGHT / 2;
  if (cx < -island.radius * 1.5 || cy < -island.radius * 1.5
    || cx > VIEW_WIDTH + island.radius * 1.5 || cy > VIEW_HEIGHT + island.radius * 1.5) return;
  islandPath(ctx, island, 1.13, cam);
  ctx.fillStyle = 'rgba(120,220,225,0.45)';
  ctx.fill();
  islandPath(ctx, island, 1.04, cam);
  ctx.fillStyle = island.sand;
  ctx.fill();
  islandPath(ctx, island, 0.94, cam);
  ctx.fillStyle = island.grass;
  ctx.fill();
  islandPath(ctx, island, 0.62, cam);
  ctx.fillStyle = island.dark;
  ctx.globalAlpha = 0.35;
  ctx.fill();
  ctx.globalAlpha = 1;
  // Path from the dock to the landmark.
  const dock = dockOf(island), mark = landmarkOf(island);
  ctx.strokeStyle = 'rgba(240,220,170,0.9)';
  ctx.lineWidth = 17;
  ctx.beginPath();
  ctx.moveTo(dock.x - cam.x + VIEW_WIDTH / 2, dock.y - cam.y + VIEW_HEIGHT / 2);
  ctx.quadraticCurveTo(cx, cy, mark.x - cam.x + VIEW_WIDTH / 2, mark.y - cam.y + VIEW_HEIGHT / 2);
  ctx.stroke();
  // Dock boards reaching into the shallows.
  const dx = dock.boatX - dock.x, dy = dock.boatY - dock.y;
  const len = Math.hypot(dx, dy) || 1;
  for (let t = 0; t <= 1; t += 0.14) {
    const x = dock.x + dx * t - cam.x + VIEW_WIDTH / 2;
    const y = dock.y + dy * t - cam.y + VIEW_HEIGHT / 2;
    line(ctx, x - (dy / len) * 26, y + (dx / len) * 26, x + (dy / len) * 26, y - (dx / len) * 26, '#8a6844', 9);
  }
  text(ctx, island.name, cx, cy - island.radius * island.squash * 0.72, 25, 'rgba(23,50,74,0.75)', 'center');
}

function drawTree(ctx, tree, x, y) {
  ellipse(ctx, x + 5, y + tree.size * 0.55, tree.size * 0.85, tree.size * 0.32, 'rgba(20,60,40,0.25)');
  if (tree.palm) {
    line(ctx, x, y + tree.size * 0.6, x + 6, y - tree.size * 0.5, '#8a6844', 6);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + tree.tone;
      line(ctx, x + 6, y - tree.size * 0.5, x + 6 + Math.cos(a) * tree.size * 1.05,
        y - tree.size * 0.5 + Math.sin(a) * tree.size * 0.45 - 6, '#3f9e57', 5);
    }
  } else {
    line(ctx, x, y + tree.size * 0.6, x, y, '#7a5a3a', 7);
    circle(ctx, x, y - tree.size * 0.35, tree.size * 0.72, tree.tone > 0.5 ? '#3e8f4f' : '#57a85c');
    circle(ctx, x - tree.size * 0.4, y - tree.size * 0.1, tree.size * 0.48, '#6cb96a');
    circle(ctx, x + tree.size * 0.42, y - tree.size * 0.12, tree.size * 0.45, '#4c9a55');
  }
}

function drawHouse(ctx, house, x, y, lit) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(house.rot);
  ellipse(ctx, 6, house.h * 0.62, house.w * 0.62, house.h * 0.3, 'rgba(20,50,40,0.25)');
  ctx.fillStyle = '#fdf3d8';
  ctx.fillRect(-house.w / 2, -house.h / 2, house.w, house.h);
  polygon(ctx, [[-house.w / 2 - 8, -house.h / 2], [0, -house.h / 2 - house.h * 0.62], [house.w / 2 + 8, -house.h / 2]], house.roof);
  ctx.fillStyle = '#7a5a3a';
  ctx.fillRect(-7, house.h / 2 - 24, 14, 24);
  ctx.fillStyle = lit ? '#ffd166' : '#9fd4e8';
  ctx.fillRect(-house.w / 2 + 8, -8, 13, 13);
  ctx.fillRect(house.w / 2 - 21, -8, 13, 13);
  ctx.restore();
}

function drawLandmark(ctx, state, island, cam) {
  const mark = landmarkOf(island);
  const x = mark.x - cam.x + VIEW_WIDTH / 2, y = mark.y - cam.y + VIEW_HEIGHT / 2;
  if (x < -320 || y < -360 || x > VIEW_WIDTH + 320 || y > VIEW_HEIGHT + 320) return;
  const day = daylight(state);
  if (island.landmark === 'lighthouse') {
    polygon(ctx, [[x - 34, y + 90], [x - 20, y - 130], [x + 20, y - 130], [x + 34, y + 90]], '#f7f3e8');
    polygon(ctx, [[x - 29, y + 30], [x - 25, y - 28], [x + 25, y - 28], [x + 29, y + 30]], '#d64541');
    polygon(ctx, [[x - 23, y - 82], [x - 21, y - 128], [x + 21, y - 128], [x + 23, y - 82]], '#d64541');
    ctx.fillStyle = INK;
    ctx.fillRect(x - 24, y - 158, 48, 30);
    circle(ctx, x, y - 143, 13, day < 0.5 ? '#ffe9a3' : '#bfe6f2');
    polygon(ctx, [[x - 30, y - 158], [x, y - 192], [x + 30, y - 158]], INK);
    if (day < 0.55) {
      const sweep = Math.sin(state.time * 0.5) * 0.7;
      ctx.globalAlpha = 0.30;
      polygon(ctx, [[x, y - 143],
        [x + Math.cos(sweep) * 620, y - 143 + Math.sin(sweep) * 620 - 90],
        [x + Math.cos(sweep) * 620, y - 143 + Math.sin(sweep) * 620 + 90]], '#ffe9a3');
      ctx.globalAlpha = 1;
    }
  } else if (island.landmark === 'windmill') {
    polygon(ctx, [[x - 42, y + 95], [x - 24, y - 95], [x + 24, y - 95], [x + 42, y + 95]], '#f3e5c3');
    polygon(ctx, [[x - 34, y - 92], [x, y - 140], [x + 34, y - 92]], '#8a6844');
    const spin = state.time * (state.weather === 'storm' ? 2.6 : 1.1);
    for (let i = 0; i < 4; i++) {
      const a = spin + (i * Math.PI) / 2;
      const tx = x + Math.cos(a) * 118, ty = y - 105 + Math.sin(a) * 118;
      line(ctx, x, y - 105, tx, ty, '#6b4f30', 8);
      polygon(ctx, [[tx, ty], [tx + Math.cos(a + 1.2) * 44, ty + Math.sin(a + 1.2) * 44],
        [x + Math.cos(a) * 46, y - 105 + Math.sin(a) * 46]], 'rgba(255,246,224,0.92)');
    }
    circle(ctx, x, y - 105, 12, INK);
  } else if (island.landmark === 'volcano') {
    polygon(ctx, [[x - 260, y + 130], [x - 60, y - 170], [x + 60, y - 170], [x + 260, y + 130]], '#6e5a52');
    polygon(ctx, [[x - 150, y + 130], [x - 45, y - 60], [x + 45, y - 60], [x + 150, y + 130]], '#857065');
    ellipse(ctx, x, y - 168, 62, 18, '#3d3230');
    ellipse(ctx, x, y - 170, 44, 12, '#ff7b3d');
    polygon(ctx, [[x - 12, y - 160], [x + 14, y - 160], [x + 34, y + 60], [x + 6, y + 130], [x - 22, y + 40]], '#ff8c42');
    for (let i = 0; i < 7; i++) {
      const rise = ((state.time * 22 + i * 47) % 190);
      circle(ctx, x + Math.sin(i * 2.4 + state.time * 0.4) * (14 + rise * 0.22), y - 190 - rise,
        16 + rise * 0.16, 'rgba(240,240,245,' + (0.55 - rise / 420) + ')');
    }
  } else if (island.landmark === 'observatory') {
    ctx.fillStyle = '#e8e2f2';
    ctx.fillRect(x - 78, y - 10, 156, 105);
    ctx.beginPath();
    ctx.arc(x, y - 8, 82, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = '#7b61b8';
    ctx.fill();
    ctx.save();
    ctx.translate(x + 18, y - 62);
    ctx.rotate(-0.62);
    ctx.fillStyle = '#d9c98a';
    ctx.fillRect(0, -13, 150, 26);
    ctx.fillStyle = INK;
    ctx.fillRect(138, -17, 18, 34);
    ctx.restore();
    ctx.fillStyle = day < 0.5 ? '#ffd166' : '#9fd4e8';
    for (let i = 0; i < 4; i++) ctx.fillRect(x - 58 + i * 34, y + 34, 18, 26);
    circle(ctx, x, y - 96, 7, '#ffe9a3');
  } else if (island.landmark === 'market') {
    circle(ctx, x, y + 30, 46, '#cbb59a');
    polygon(ctx, [[x - 12, y + 40], [x - 7, y - 120], [x + 7, y - 120], [x + 12, y + 40]], '#8a6844');
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      line(ctx, x, y - 118, x + Math.cos(a) * 210, y - 40 + Math.sin(a) * 130, 'rgba(255,246,224,0.85)', 3);
      const fx = x + Math.cos(a) * 150, fy = y - 82 + Math.sin(a) * 92;
      polygon(ctx, [[fx, fy], [fx + 26, fy + 8], [fx, fy + 17]], ['#e4572e', '#f2a03d', '#3d8bfd', '#2a9d8f'][i % 4]);
    }
    circle(ctx, x, y - 126, 12, '#f2a03d');
  } else if (island.landmark === 'orchard') {
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 5; col++) {
        const tx = x - 190 + col * 92 + (row % 2) * 30, ty = y - 90 + row * 78;
        line(ctx, tx, ty + 26, tx, ty, '#7a5a3a', 8);
        circle(ctx, tx, ty - 26, 40, '#4c9a55');
        circle(ctx, tx - 24, ty - 8, 28, '#63b364');
        for (let f = 0; f < 7; f++) {
          const a = f * 2.4 + row;
          circle(ctx, tx + Math.cos(a) * 30, ty - 22 + Math.sin(a) * 24, 6, '#8e4a9e');
        }
      }
    }
  } else if (island.landmark === 'ruins') {
    for (let i = 0; i < 6; i++) {
      const px = x - 170 + i * 68;
      const h = 120 + Math.sin(i * 1.9) * 55;
      ctx.fillStyle = '#d8cdb4';
      ctx.fillRect(px - 17, y + 80 - h, 34, h);
      ctx.fillStyle = '#b8a888';
      ctx.fillRect(px - 22, y + 72 - h, 44, 13);
      ctx.fillRect(px - 22, y + 68, 44, 13);
    }
    ctx.fillStyle = '#c9bb9c';
    ctx.fillRect(x - 195, y - 128, 390, 24);
    polygon(ctx, [[x - 120, y - 128], [x, y - 205], [x + 120, y - 128]], '#d8cdb4');
    circle(ctx, x, y - 152, 20, '#f2a03d');
  }
  text(ctx, island.landmarkName, x, y + 168, 21, 'rgba(23,50,74,0.85)', 'center');
}

// ---------------------------------------------------------------- characters

function drawPerson(ctx, x, y, colour, facing, walkPhase, moving, hat, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.translate(-x, -y);
  ellipse(ctx, x + 3, y + 26, 17, 6, 'rgba(20,50,40,0.3)');
  const swing = moving ? Math.sin(walkPhase) * 9 : 0;
  line(ctx, x, y + 8, x - 7 + swing, y + 27, INK, 7);
  line(ctx, x, y + 8, x + 7 - swing, y + 27, INK, 7);
  polygon(ctx, [[x - 13, y + 12], [x - 10, y - 16], [x + 10, y - 16], [x + 13, y + 12]], colour);
  line(ctx, x - 11, y - 10, x - 19 - swing * 0.6, y + 8, colour, 7);
  line(ctx, x + 11, y - 10, x + 19 + swing * 0.6, y + 8, colour, 7);
  circle(ctx, x, y - 27, 12, '#f2c49b');
  if (hat) {
    ellipse(ctx, x, y - 36, 19, 6, '#f2a03d');
    ctx.fillStyle = '#e4572e';
    ctx.fillRect(x - 11, y - 50, 22, 15);
  } else {
    ctx.beginPath();
    ctx.arc(x, y - 30, 12, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = '#5a4030';
    ctx.fill();
  }
  circle(ctx, x + facing * 5, y - 27, 2.2, INK);
  ctx.restore();
}

function drawBoat(ctx, state, x, y) {
  const b = state.boat;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(b.heading);
  const bob = Math.sin(state.time * 2.2) * 2.5;
  ctx.translate(0, bob);
  ellipse(ctx, -6, 8, 74, 24, 'rgba(10,50,80,0.35)');
  // Wake
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 30) {
    ctx.globalAlpha = Math.min(0.6, speed / 420);
    polygon(ctx, [[-58, -10], [-58 - speed * 0.55, -34], [-58 - speed * 0.55, 34], [-58, 10]], '#dff6ff');
    ctx.globalAlpha = 1;
  }
  polygon(ctx, [[-62, -21], [38, -25], [74, 0], [38, 25], [-62, 21], [-72, 0]], '#a85f38');
  polygon(ctx, [[-54, -15], [34, -18], [60, 0], [34, 18], [-54, 15]], '#c97e4a');
  ctx.fillStyle = '#8a4f2c';
  ctx.fillRect(-58, -4, 96, 8);
  // Top-down sail: a cream triangle bellied out to leeward of the mast.
  const belly = 30 + b.sail * 34;
  polygon(ctx, [[16, 0], [-44, -6], [-6, -belly]], '#fff6e0');
  polygon(ctx, [[16, 0], [-6, -belly], [22, -belly * 0.55]], 'rgba(255,240,205,0.92)');
  line(ctx, 16, 0, -44, -6, '#6b4f30', 5);
  circle(ctx, 16, 0, 7, '#6b4f30');
  polygon(ctx, [[16, 0], [44, -9], [18, -16]], '#e4572e');
  circle(ctx, -40, 9, 9, '#f2a03d');
  circle(ctx, -40, 9, 4.5, '#c97e4a');
  ctx.restore();
  if (state.mode === 'boat') {
    drawPerson(ctx, x - Math.cos(b.heading) * 34, y - Math.sin(b.heading) * 34 - 4, '#e4572e', 1, 0, false, true, 0.72);
  }
}

// ---------------------------------------------------------------- overlays

function drawRoute(ctx, state, cam) {
  const target = routeTarget(state);
  if (!target) return;
  const from = state.mode === 'boat' ? state.boat : state.player;
  const x1 = from.x - cam.x + VIEW_WIDTH / 2, y1 = from.y - cam.y + VIEW_HEIGHT / 2;
  const x2 = target.x - cam.x + VIEW_WIDTH / 2, y2 = target.y - cam.y + VIEW_HEIGHT / 2;
  ctx.strokeStyle = 'rgba(255,209,102,0.95)';
  ctx.lineWidth = 4;
  ctx.setLineDash([12, 11]);
  ctx.lineDashOffset = -state.time * 34;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, Math.min(y1, y2) - 60, x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);
  const pulse = 1 + Math.sin(state.time * 4) * 0.18;
  circle(ctx, x2, y2, 15 * pulse, 'rgba(255,209,102,0.4)');
  polygon(ctx, [[x2, y2 - 34], [x2 + 11, y2 - 12], [x2, y2 - 4], [x2 - 11, y2 - 12]], '#e4572e');
  circle(ctx, x2, y2 - 19, 4.5, PAPER);
}

function drawWeatherAndNight(ctx, state) {
  const day = daylight(state);
  if (day < 0.85) {
    ctx.fillStyle = 'rgba(10,24,58,' + ((0.85 - day) * 0.62) + ')';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    if (day < 0.35) {
      const rand = seededRandom(4242);
      for (let i = 0; i < 130; i++) {
        const x = rand() * VIEW_WIDTH, y = rand() * VIEW_HEIGHT * 0.75;
        ctx.globalAlpha = 0.35 + rand() * 0.6;
        circle(ctx, x, y, 1.6, '#ffffff');
      }
      ctx.globalAlpha = 1;
      circle(ctx, 1140, 86, 30, '#f6ecd2');
      circle(ctx, 1128, 78, 26, 'rgba(10,24,58,0.85)');
    }
  }
  if (state.weather === 'rain' || state.weather === 'storm') {
    ctx.strokeStyle = 'rgba(210,235,255,0.55)';
    ctx.lineWidth = 2;
    const slant = state.weather === 'storm' ? 16 : 8;
    const rand = seededRandom(99);
    for (let i = 0; i < (state.weather === 'storm' ? 260 : 150); i++) {
      const x = (rand() * (VIEW_WIDTH + 200) + state.time * 260) % (VIEW_WIDTH + 200) - 100;
      const y = (rand() * VIEW_HEIGHT + state.time * 640) % VIEW_HEIGHT;
      line(ctx, x, y, x - slant, y + 24, 'rgba(210,235,255,0.55)', 2);
    }
    ctx.fillStyle = 'rgba(40,60,90,0.16)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  }
  // Cloud shadows drifting over the world.
  const cam = state.camera;
  for (const cloud of state.world.clouds) {
    const x = cloud.x - cam.x + VIEW_WIDTH / 2, y = cloud.y - cam.y + VIEW_HEIGHT / 2;
    if (x < -cloud.size || y < -cloud.size || x > VIEW_WIDTH + cloud.size || y > VIEW_HEIGHT + cloud.size) continue;
    ctx.globalAlpha = 0.07;
    ellipse(ctx, x, y, cloud.size * 0.62, cloud.size * 0.3, '#10304a');
    ellipse(ctx, x + cloud.size * 0.3, y + 18, cloud.size * 0.45, cloud.size * 0.24, '#10304a');
    ctx.globalAlpha = 1;
  }
}

function drawHud(ctx, state) {
  // Title + purse, top-left.
  roundedPanel(ctx, 18, 16, 330, 92, 16, 'rgba(255,246,224,0.94)');
  text(ctx, 'SALTWIND POST', 38, 52, 30, INK);
  text(ctx, state.coins + ' coins   ' + state.stamps + '/8 stamps   ' + state.shells + ' shells', 38, 86, 19, '#7a5a2e', 'left', 'normal');
  // Quest card, top-right.
  roundedPanel(ctx, VIEW_WIDTH - 408, 16, 390, 118, 16, 'rgba(23,50,74,0.92)');
  const quest = DELIVERY_ROUND[state.questIndex];
  text(ctx, quest ? 'DELIVERY ' + (state.questIndex + 1) + ' OF 8' : 'ROUND COMPLETE', VIEW_WIDTH - 384, 48, 19, '#ffd166');
  const lines = wrapText(objectiveText(state), 33).slice(0, 3);
  lines.forEach((l, i) => text(ctx, l, VIEW_WIDTH - 384, 76 + i * 24, 19, PAPER, 'left', 'normal'));
  // Clock + weather, top-centre.
  roundedPanel(ctx, VIEW_WIDTH / 2 - 118, 16, 236, 46, 14, 'rgba(255,246,224,0.9)');
  const weatherLabel = { clear: 'Clear skies', breeze: 'Trade breeze', rain: 'Rain', storm: 'Storm!' }[state.weather];
  text(ctx, clockLabel(state) + '  ·  ' + weatherLabel, VIEW_WIDTH / 2, 47, 20, INK, 'center');
  // Controls hint, bottom-left.
  roundedPanel(ctx, 18, VIEW_HEIGHT - 58, 560, 42, 12, 'rgba(23,50,74,0.78)');
  text(ctx, state.mode === 'boat'
    ? 'W sail · A/D steer · Shift trim · E dock · M chart · H help'
    : 'WASD walk · Shift run · E interact · M chart · H help', 36, VIEW_HEIGHT - 30, 18, PAPER, 'left', 'normal');
  // Interact prompt.
  const prompt = interactPrompt(state);
  if (prompt) {
    roundedPanel(ctx, VIEW_WIDTH / 2 - 190, VIEW_HEIGHT - 122, 380, 48, 14, 'rgba(255,209,102,0.96)');
    text(ctx, prompt, VIEW_WIDTH / 2, VIEW_HEIGHT - 90, 22, INK, 'center');
  }
  if (state.toast) {
    roundedPanel(ctx, VIEW_WIDTH / 2 - 300, 84, 600, 84, 16, 'rgba(255,246,224,0.96)');
    text(ctx, state.toast.title, VIEW_WIDTH / 2, 120, 26, INK, 'center');
    text(ctx, state.toast.body, VIEW_WIDTH / 2, 150, 18, '#5a4a30', 'center', 'normal');
  }
  if (state.dialogue) {
    roundedPanel(ctx, VIEW_WIDTH / 2 - 300, VIEW_HEIGHT - 196, 600, 62, 14, 'rgba(255,246,224,0.96)');
    text(ctx, state.dialogue.name + ': "' + state.dialogue.line + '"', VIEW_WIDTH / 2, VIEW_HEIGHT - 158, 20, INK, 'center', 'normal');
  }
}

function drawMinimap(ctx, state) {
  const w = 300, h = 218, x0 = VIEW_WIDTH - w - 18, y0 = VIEW_HEIGHT - h - 18;
  roundedPanel(ctx, x0 - 8, y0 - 8, w + 16, h + 16, 16, 'rgba(23,50,74,0.92)');
  ctx.fillStyle = '#2e7fae';
  ctx.fillRect(x0, y0, w, h);
  const sx = (wx) => x0 + (wx / WORLD_WIDTH) * w;
  const sy = (wy) => y0 + (wy / WORLD_HEIGHT) * h;
  for (const island of ISLANDS) {
    ellipse(ctx, sx(island.x), sy(island.y), island.radius / WORLD_WIDTH * w, island.radius * island.squash / WORLD_HEIGHT * h, island.grass);
    text(ctx, island.name, sx(island.x), sy(island.y) + 4, 12, INK, 'center');
  }
  const target = routeTarget(state);
  const from = state.mode === 'boat' ? state.boat : state.player;
  if (target) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(sx(from.x), sy(from.y));
    ctx.lineTo(sx(target.x), sy(target.y));
    ctx.stroke();
    ctx.setLineDash([]);
    circle(ctx, sx(target.x), sy(target.y), 7, '#e4572e');
  }
  circle(ctx, sx(from.x), sy(from.y), 6, '#ffffff');
  circle(ctx, sx(from.x), sy(from.y), 3.5, '#e4572e');
  text(ctx, 'CHART · M', x0 + 8, y0 + 20, 14, PAPER);
}

/** Full-chart overlay: every island, landmark, route and the courier. */
export function drawChart(ctx, state) {
  ctx.fillStyle = 'rgba(16,42,66,0.97)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  text(ctx, 'THE SALTWIND ARCHIPELAGO', VIEW_WIDTH / 2, 58, 36, PAPER, 'center');
  const x0 = 90, y0 = 92, w = VIEW_WIDTH - 180, h = VIEW_HEIGHT - 190;
  ctx.fillStyle = '#2e7fae';
  ctx.fillRect(x0, y0, w, h);
  const sx = (wx) => x0 + (wx / WORLD_WIDTH) * w;
  const sy = (wy) => y0 + (wy / WORLD_HEIGHT) * h;
  for (const buoy of state.world.buoys) circle(ctx, sx(buoy.x), sy(buoy.y), 3, 'rgba(255,255,255,0.7)');
  for (const island of ISLANDS) {
    ellipse(ctx, sx(island.x), sy(island.y), island.radius / WORLD_WIDTH * w * 1.05,
      island.radius * island.squash / WORLD_HEIGHT * h * 1.05, island.sand);
    ellipse(ctx, sx(island.x), sy(island.y), island.radius / WORLD_WIDTH * w * 0.92,
      island.radius * island.squash / WORLD_HEIGHT * h * 0.92, island.grass);
    const mark = landmarkOf(island);
    circle(ctx, sx(mark.x), sy(mark.y), 7, island.hue);
    text(ctx, island.name, sx(island.x), sy(island.y) - island.radius * island.squash / WORLD_HEIGHT * h - 8, 20, PAPER, 'center');
    text(ctx, island.landmarkName, sx(mark.x), sy(mark.y) + 26, 15, 'rgba(255,246,224,0.9)', 'center', 'normal');
  }
  const target = routeTarget(state);
  const from = state.mode === 'boat' ? state.boat : state.player;
  if (target) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(sx(from.x), sy(from.y));
    ctx.quadraticCurveTo((sx(from.x) + sx(target.x)) / 2, Math.min(sy(from.y), sy(target.y)) - 46, sx(target.x), sy(target.y));
    ctx.stroke();
    ctx.setLineDash([]);
    circle(ctx, sx(target.x), sy(target.y), 11, '#e4572e');
    text(ctx, 'NEXT: ' + target.label, sx(target.x), sy(target.y) - 22, 18, '#ffd166', 'center');
  }
  circle(ctx, sx(from.x), sy(from.y), 9, '#ffffff');
  circle(ctx, sx(from.x), sy(from.y), 5, '#e4572e');
  text(ctx, 'YOU', sx(from.x), sy(from.y) - 18, 16, PAPER, 'center');
  // Compass rose.
  const cx = VIEW_WIDTH - 120, cy = 150;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    line(ctx, cx, cy, cx + Math.cos(a) * (i % 2 ? 30 : 48), cy + Math.sin(a) * (i % 2 ? 30 : 48), '#ffd166', 3);
  }
  text(ctx, 'N', cx, cy - 58, 22, PAPER, 'center');
  text(ctx, 'M or Esc — back to the sea', VIEW_WIDTH / 2, VIEW_HEIGHT - 34, 19, 'rgba(255,246,224,0.85)', 'center', 'normal');
}

/** Title screen over the live world. */
export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(13,38,60,0.45)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  roundedPanel(ctx, VIEW_WIDTH / 2 - 430, 92, 860, 470, 26, 'rgba(255,246,224,0.97)');
  text(ctx, 'SALTWIND POST', VIEW_WIDTH / 2, 188, 74, INK, 'center');
  text(ctx, 'An open-world courier voyage across seven islands', VIEW_WIDTH / 2, 232, 25, '#7a5a2e', 'center', 'normal');
  const lines = [
    'Walk the ports, board your boat, and sail eight parcels',
    'between lighthouses, markets, a windmill, a volcano and',
    'an observatory. Follow the dotted route on your chart,',
    'mind the weather, and collect shells along the shore.',
  ];
  lines.forEach((l, i) => text(ctx, l, VIEW_WIDTH / 2, 292 + i * 34, 23, '#3d4a55', 'center', 'normal'));
  roundedPanel(ctx, VIEW_WIDTH / 2 - 170, 448, 340, 64, 16, '#e4572e');
  text(ctx, 'SET SAIL  (Enter)', VIEW_WIDTH / 2, 490, 28, '#ffffff', 'center');
  text(ctx, 'WASD move · E interact · M chart · H help · mouse sets a waypoint', VIEW_WIDTH / 2, 640, 19, PAPER, 'center', 'normal');
}

/** Help overlay listing every control and system. */
export function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(13,38,60,0.82)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  roundedPanel(ctx, VIEW_WIDTH / 2 - 420, 70, 840, 580, 24, 'rgba(255,246,224,0.98)');
  text(ctx, 'HOW TO PLAY', VIEW_WIDTH / 2, 132, 42, INK, 'center');
  const rows = [
    ['Walk / sail', 'W A S D or arrow keys'],
    ['Run / trim sails', 'Shift'],
    ['Interact', 'E — collect, deliver, board, dock, talk'],
    ['Chart', 'M — full map with route and landmarks'],
    ['Waypoint', 'Click the sea or land to mark a heading'],
    ['Pause / help', 'P / H'],
    ['The round', '8 parcels, 7 islands, 8 post-book stamps'],
    ['Weather', 'Clear, breeze, rain and storm change your speed'],
    ['Day & night', 'A full day passes every four minutes'],
    ['Shells', '5 coins each, scattered on every shore'],
  ];
  rows.forEach((row, i) => {
    text(ctx, row[0], VIEW_WIDTH / 2 - 370, 196 + i * 44, 22, INK);
    text(ctx, row[1], VIEW_WIDTH / 2 + 370, 196 + i * 44, 22, '#5a4a30', 'right', 'normal');
  });
}

/** Finish screen after the eighth delivery. */
export function drawFinish(ctx, state) {
  ctx.fillStyle = 'rgba(13,38,60,0.55)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  roundedPanel(ctx, VIEW_WIDTH / 2 - 400, 130, 800, 430, 26, 'rgba(255,246,224,0.98)');
  text(ctx, 'ROUND COMPLETE!', VIEW_WIDTH / 2, 226, 56, INK, 'center');
  text(ctx, 'Every parcel delivered across the Saltwind Archipelago.', VIEW_WIDTH / 2, 274, 23, '#7a5a2e', 'center', 'normal');
  text(ctx, state.coins + ' coins earned', VIEW_WIDTH / 2, 344, 32, INK, 'center');
  text(ctx, state.stamps + ' of 8 stamps · ' + state.shells + ' shells collected', VIEW_WIDTH / 2, 392, 24, '#5a4a30', 'center', 'normal');
  roundedPanel(ctx, VIEW_WIDTH / 2 - 200, 436, 400, 60, 16, '#2a9d8f');
  text(ctx, 'KEEP ROAMING  (Enter)', VIEW_WIDTH / 2, 475, 25, '#ffffff', 'center');
}

/** Draw one full frame. `screen` is play | title | chart | help | finish. */
export function drawGame(ctx, state, screen = 'play') {
  const cam = state.camera;
  drawSea(ctx, state, cam);
  for (const island of ISLANDS) drawIsland(ctx, state, island, cam);
  const toScreen = (p) => ({ x: p.x - cam.x + VIEW_WIDTH / 2, y: p.y - cam.y + VIEW_HEIGHT / 2 });
  for (const buoy of state.world.buoys) {
    const s = toScreen(buoy);
    if (s.x < -40 || s.y < -40 || s.x > VIEW_WIDTH + 40 || s.y > VIEW_HEIGHT + 40) continue;
    const bob = Math.sin(state.time * 2 + buoy.x * 0.05) * 3;
    polygon(ctx, [[s.x - 11, s.y + bob + 8], [s.x, s.y + bob - 16], [s.x + 11, s.y + bob + 8]], '#e4572e');
    circle(ctx, s.x, s.y + bob - 18, 4, '#ffd166');
  }
  for (const shell of state.world.shells) {
    if (shell.taken) continue;
    const s = toScreen(shell);
    if (s.x < -30 || s.y < -30 || s.x > VIEW_WIDTH + 30 || s.y > VIEW_HEIGHT + 30) continue;
    circle(ctx, s.x, s.y, 9, shell.tone > 0.5 ? '#ffb3c8' : '#ffe3ec');
    circle(ctx, s.x, s.y, 4, '#e58bb0');
  }
  const lit = daylight(state) < 0.45;
  const drawables = [];
  for (const rock of state.world.rocks) drawables.push({ y: rock.y, kind: 'rock', item: rock });
  for (const tree of state.world.trees) drawables.push({ y: tree.y, kind: 'tree', item: tree });
  for (const house of state.world.houses) drawables.push({ y: house.y, kind: 'house', item: house });
  for (const stall of state.world.stalls) drawables.push({ y: stall.y, kind: 'stall', item: stall });
  for (const island of ISLANDS) drawables.push({ y: landmarkOf(island).y + 60, kind: 'landmark', item: island });
  for (const npc of state.world.npcs) drawables.push({ y: npc.y, kind: 'npc', item: npc });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) {
    const s = toScreen(d.item);
    if (s.x < -340 || s.y < -380 || s.x > VIEW_WIDTH + 340 || s.y > VIEW_HEIGHT + 380) continue;
    if (d.kind === 'rock') {
      polygon(ctx, [[s.x - d.item.size, s.y + 8], [s.x - d.item.size * 0.4, s.y - d.item.size * 0.8],
        [s.x + d.item.size * 0.5, s.y - d.item.size * 0.6], [s.x + d.item.size, s.y + 8]], '#9aa5a8');
    } else if (d.kind === 'tree') drawTree(ctx, d.item, s.x, s.y);
    else if (d.kind === 'house') drawHouse(ctx, d.item, s.x, s.y, lit);
    else if (d.kind === 'stall') {
      ctx.fillStyle = '#a87c50';
      ctx.fillRect(s.x - 34, s.y - 6, 68, 34);
      polygon(ctx, [[s.x - 44, s.y - 8], [s.x, s.y - 44], [s.x + 44, s.y - 8]], d.item.colour);
      circle(ctx, s.x - 16, s.y + 8, 8, '#f2a03d');
      circle(ctx, s.x + 4, s.y + 10, 8, '#c65d8f');
      circle(ctx, s.x + 20, s.y + 7, 8, '#7cc46a');
    } else if (d.kind === 'landmark') drawLandmark(ctx, state, d.item, cam);
    else if (d.kind === 'npc') {
      drawPerson(ctx, s.x, s.y, d.item.colour, Math.cos(state.time * 0.14 + d.item.phase) > 0 ? 1 : -1, state.time * 7 + d.item.phase, true, false);
      text(ctx, d.item.name, s.x, s.y - 58, 15, 'rgba(23,50,74,0.8)', 'center');
    }
  }
  // Parcel marker at the pickup / handover point.
  const quest = DELIVERY_ROUND[state.questIndex];
  if (quest) {
    const point = parcelPoint(quest, state.questStage);
    const s = toScreen(point);
    if (s.x > -80 && s.y > -80 && s.x < VIEW_WIDTH + 80 && s.y < VIEW_HEIGHT + 80) {
      const bob = Math.sin(state.time * 3) * 5;
      ctx.fillStyle = '#c98a4b';
      ctx.fillRect(s.x - 20, s.y - 16 + bob, 40, 32);
      line(ctx, s.x - 20, s.y + bob, s.x + 20, s.y + bob, '#8a5a2e', 4);
      line(ctx, s.x, s.y - 16 + bob, s.x, s.y + 16 + bob, '#8a5a2e', 4);
      circle(ctx, s.x + 14, s.y - 10 + bob, 7, '#e4572e');
    }
  }
  const boatScreen = toScreen(state.boat);
  drawBoat(ctx, state, boatScreen.x, boatScreen.y);
  if (state.mode === 'foot') {
    const s = toScreen(state.player);
    drawPerson(ctx, s.x, s.y, '#e4572e', state.player.facing, state.player.walkPhase, state.player.moving, true);
    if (state.questStage === 'deliver') {
      ctx.fillStyle = '#c98a4b';
      ctx.fillRect(s.x + state.player.facing * 14 - 11, s.y - 22, 22, 18);
    }
  }
  // Gulls wheeling overhead.
  for (const gull of state.world.gulls) {
    const gx = gull.x + Math.cos(state.time * 0.25 + gull.phase) * gull.radius;
    const gy = gull.y + Math.sin(state.time * 0.25 + gull.phase) * gull.radius * 0.5;
    const s = toScreen({ x: gx, y: gy });
    if (s.x < -40 || s.y < -40 || s.x > VIEW_WIDTH + 40 || s.y > VIEW_HEIGHT + 40) continue;
    const flap = Math.sin(state.time * 9 + gull.phase) * 7;
    line(ctx, s.x - 15, s.y + flap, s.x, s.y, '#ffffff', 3.5);
    line(ctx, s.x, s.y, s.x + 15, s.y + flap, '#ffffff', 3.5);
  }
  drawRoute(ctx, state, cam);
  drawWeatherAndNight(ctx, state);
  if (screen === 'chart') { drawChart(ctx, state); return; }
  drawHud(ctx, state);
  drawMinimap(ctx, state);
  if (screen === 'title') drawTitle(ctx, state);
  else if (screen === 'help') drawHelp(ctx);
  else if (screen === 'finish') drawFinish(ctx, state);
}
