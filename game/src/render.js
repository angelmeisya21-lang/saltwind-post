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

/** Soft drop shadow + panel, so HUD cards lift off the world. */
function panel(ctx, x, y, w, h, r, colour) {
  roundedPanel(ctx, x + 3, y + 5, w, h, r, 'rgba(10,32,52,0.28)');
  roundedPanel(ctx, x, y, w, h, r, colour);
}

/** Map label on a paper pill: stays readable over grass, sea and night. */
function label(ctx, value, x, y, size, colour = INK) {
  const w = value.length * size * 0.56 + 18;
  roundedPanel(ctx, x - w / 2, y - size - 5, w, size + 13, (size + 13) / 2, 'rgba(255,246,224,0.82)');
  text(ctx, value, x, y, size, colour, 'center');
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
  grad.addColorStop(0, day > 0.4 ? '#35a3c4' : '#24597e');
  grad.addColorStop(1, day > 0.4 ? '#1c6a9c' : '#173f61');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  // Broad depth patches so the water is not one flat sheet.
  const depth = seededRandom(31337);
  for (let i = 0; i < 90; i++) {
    const gx = depth() * WORLD_WIDTH, gy = depth() * WORLD_HEIGHT;
    const x = gx - cam.x + VIEW_WIDTH / 2, y = gy - cam.y + VIEW_HEIGHT / 2;
    const rx = 90 + depth() * 190, ry = rx * (0.32 + depth() * 0.2);
    if (x < -rx || y < -ry || x > VIEW_WIDTH + rx || y > VIEW_HEIGHT + ry) continue;
    ctx.globalAlpha = 0.10;
    ellipse(ctx, x, y, rx, ry, depth() > 0.5 ? '#0f4d78' : '#7fd4e8');
    ctx.globalAlpha = 1;
  }
  // Drifting wave sparkles on a seeded grid, offset by time: two layers,
  // pale crests over darker troughs, for a woven-water feel.
  const rand = seededRandom(777);
  for (let layer = 0; layer < 2; layer++) {
    ctx.strokeStyle = layer ? 'rgba(255,255,255,0.42)' : 'rgba(13,74,110,0.35)';
    ctx.lineWidth = layer ? 2.4 : 3.2;
    const layerRand = seededRandom(777 + layer * 131);
    for (let i = 0; i < 240; i++) {
      const gx = layerRand() * WORLD_WIDTH, gy = layerRand() * WORLD_HEIGHT;
      const x = gx - cam.x + VIEW_WIDTH / 2, y = gy - cam.y + VIEW_HEIGHT / 2 + layer * 6;
      if (x < -60 || y < -20 || x > VIEW_WIDTH + 60 || y > VIEW_HEIGHT + 20) continue;
      const sway = Math.sin(state.time * 1.4 + gx * 0.02 + gy * 0.013) * 7;
      ctx.beginPath();
      ctx.moveTo(x + sway, y);
      ctx.quadraticCurveTo(x + 14 + sway, y - 5, x + 28 + sway, y);
      ctx.stroke();
    }
  }
  void rand;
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
  // Layered shallows: deep rim, lagoon shelf, foam edge, then sand.
  islandPath(ctx, island, 1.24, cam);
  ctx.fillStyle = 'rgba(64,170,200,0.35)';
  ctx.fill();
  islandPath(ctx, island, 1.13, cam);
  ctx.fillStyle = 'rgba(140,228,228,0.5)';
  ctx.fill();
  islandPath(ctx, island, 1.055, cam);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 5;
  ctx.stroke();
  islandPath(ctx, island, 1.04, cam);
  ctx.fillStyle = island.sand;
  ctx.fill();
  islandPath(ctx, island, 0.94, cam);
  ctx.fillStyle = island.grass;
  ctx.fill();
  // Sunlit meadow shoulder + shaded heart: cheap hill volume.
  islandPath(ctx, island, 0.80, cam);
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.10;
  ctx.fill();
  ctx.globalAlpha = 1;
  islandPath(ctx, island, 0.62, cam);
  ctx.fillStyle = island.dark;
  ctx.globalAlpha = 0.35;
  ctx.fill();
  ctx.globalAlpha = 1;
  // Grass texture: seeded speckles and flower flecks inside the shore.
  const tex = seededRandom(island.x * 3 + island.y);
  for (let i = 0; i < 260; i++) {
    const a = tex() * Math.PI * 2, rr = Math.sqrt(tex()) * 0.88;
    const px = island.x + Math.cos(a + island.angle) * island.radius * rr;
    const py = island.y + Math.sin(a + island.angle) * island.radius * island.squash * rr;
    const x = px - cam.x + VIEW_WIDTH / 2, y = py - cam.y + VIEW_HEIGHT / 2;
    if (x < -10 || y < -10 || x > VIEW_WIDTH + 10 || y > VIEW_HEIGHT + 10) continue;
    const tone = tex();
    ctx.globalAlpha = 0.16 + tone * 0.14;
    ellipse(ctx, x, y, 7 + tone * 13, 3.5 + tone * 5, tone > 0.86 ? '#fff3b0' : (tone > 0.5 ? island.dark : '#ffffff'));
    ctx.globalAlpha = 1;
  }
  // Path from the dock to the landmark, with a worn centre line.
  const dock = dockOf(island), mark = landmarkOf(island);
  ctx.strokeStyle = 'rgba(240,220,170,0.9)';
  ctx.lineWidth = 19;
  ctx.beginPath();
  ctx.moveTo(dock.x - cam.x + VIEW_WIDTH / 2, dock.y - cam.y + VIEW_HEIGHT / 2);
  ctx.quadraticCurveTo(cx, cy, mark.x - cam.x + VIEW_WIDTH / 2, mark.y - cam.y + VIEW_HEIGHT / 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(190,155,100,0.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 14]);
  ctx.beginPath();
  ctx.moveTo(dock.x - cam.x + VIEW_WIDTH / 2, dock.y - cam.y + VIEW_HEIGHT / 2);
  ctx.quadraticCurveTo(cx, cy, mark.x - cam.x + VIEW_WIDTH / 2, mark.y - cam.y + VIEW_HEIGHT / 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Dock boards reaching into the shallows.
  const dx = dock.boatX - dock.x, dy = dock.boatY - dock.y;
  const len = Math.hypot(dx, dy) || 1;
  for (let t = 0; t <= 1; t += 0.14) {
    const x = dock.x + dx * t - cam.x + VIEW_WIDTH / 2;
    const y = dock.y + dy * t - cam.y + VIEW_HEIGHT / 2;
    line(ctx, x - (dy / len) * 26, y + (dx / len) * 26, x + (dy / len) * 26, y - (dx / len) * 26, '#8a6844', 9);
  }
  label(ctx, island.name, cx, cy - island.radius * island.squash * 0.72, 24);
}

function drawTree(ctx, tree, x, y) {
  ellipse(ctx, x + 9, y + tree.size * 0.62, tree.size * 0.95, tree.size * 0.34, 'rgba(16,52,34,0.32)');
  ellipse(ctx, x + 4, y + tree.size * 0.56, tree.size * 0.7, tree.size * 0.26, 'rgba(16,52,34,0.22)');
  if (tree.palm) {
    line(ctx, x, y + tree.size * 0.6, x + 6, y - tree.size * 0.5, '#8a6844', 6);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + tree.tone;
      line(ctx, x + 6, y - tree.size * 0.5, x + 6 + Math.cos(a) * tree.size * 1.05,
        y - tree.size * 0.5 + Math.sin(a) * tree.size * 0.45 - 6, '#3f9e57', 5);
    }
  } else {
    line(ctx, x, y + tree.size * 0.6, x, y, '#7a5a3a', 7);
    circle(ctx, x, y - tree.size * 0.35, tree.size * 0.72, tree.tone > 0.5 ? '#357a43' : '#4c9a55');
    circle(ctx, x - tree.size * 0.4, y - tree.size * 0.1, tree.size * 0.48, '#57a85c');
    circle(ctx, x + tree.size * 0.42, y - tree.size * 0.12, tree.size * 0.45, '#3e8f4f');
    // Sunlit crown flecks.
    circle(ctx, x - tree.size * 0.28, y - tree.size * 0.55, tree.size * 0.3, 'rgba(190,240,170,0.55)');
    circle(ctx, x + tree.size * 0.18, y - tree.size * 0.42, tree.size * 0.2, 'rgba(190,240,170,0.4)');
  }
}

function drawHouse(ctx, house, x, y, lit) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(house.rot);
  ellipse(ctx, 9, house.h * 0.68, house.w * 0.68, house.h * 0.32, 'rgba(16,44,36,0.3)');
  ctx.fillStyle = '#fdf3d8';
  ctx.fillRect(-house.w / 2, -house.h / 2, house.w, house.h);
  // Shaded east wall + sunlit west wall for volume.
  ctx.fillStyle = 'rgba(190,160,110,0.45)';
  ctx.fillRect(house.w / 6, -house.h / 2, house.w / 3, house.h);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(-house.w / 2, -house.h / 2, house.w / 5, house.h);
  polygon(ctx, [[-house.w / 2 - 8, -house.h / 2], [0, -house.h / 2 - house.h * 0.62], [house.w / 2 + 8, -house.h / 2]], house.roof);
  // Roof shading: darker right slope, bright ridge.
  polygon(ctx, [[0, -house.h / 2 - house.h * 0.62], [house.w / 2 + 8, -house.h / 2], [0, -house.h / 2]], 'rgba(60,30,20,0.22)');
  line(ctx, -house.w / 2 - 6, -house.h / 2 - 2, 0, -house.h / 2 - house.h * 0.62, 'rgba(255,255,255,0.5)', 3);
  line(ctx, 0, -house.h / 2 - house.h * 0.62, house.w / 2 + 6, -house.h / 2 - 2, 'rgba(255,255,255,0.28)', 3);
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
  label(ctx, island.landmarkName, x, y + 172, 20);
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
  ctx.scale(1.28, 1.28); // the courier's boat is the focal point: read it first
  const bob = Math.sin(state.time * 2.2) * 2.5;
  ctx.translate(0, bob);
  ellipse(ctx, -4, 12, 80, 27, 'rgba(8,44,72,0.42)');
  ellipse(ctx, -2, 9, 68, 21, 'rgba(8,44,72,0.3)');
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
  // Top-down sail: a cream triangle bellied out to leeward of the mast,
  // shaded in panels so it reads as cloth, not paper.
  const belly = 30 + b.sail * 34;
  polygon(ctx, [[16, 0], [-44, -6], [-6, -belly]], '#fff6e0');
  polygon(ctx, [[16, 0], [-6, -belly], [22, -belly * 0.55]], 'rgba(255,240,205,0.92)');
  polygon(ctx, [[16, 0], [-44, -6], [-20, -belly * 0.62]], 'rgba(230,205,160,0.55)');
  line(ctx, 16, 0, -20, -belly * 0.62, 'rgba(180,150,105,0.7)', 2.5);
  line(ctx, -44, -6, -6, -belly, 'rgba(180,150,105,0.8)', 3);
  // Hull rim light along the bow.
  line(ctx, 38, -25, 74, 0, 'rgba(255,230,190,0.75)', 4);
  line(ctx, 74, 0, 38, 25, 'rgba(255,230,190,0.4)', 4);
  line(ctx, 16, 0, -44, -6, '#6b4f30', 5);
  circle(ctx, 16, 0, 7, '#6b4f30');
  polygon(ctx, [[16, 0], [44, -9], [18, -16]], '#e4572e');
  circle(ctx, -40, 9, 9, '#f2a03d');
  circle(ctx, -40, 9, 4.5, '#c97e4a');
  ctx.restore();
  if (state.mode === 'boat') {
    drawPerson(ctx, x - Math.cos(b.heading) * 40, y - Math.sin(b.heading) * 40 - 5, '#e4572e', 1, 0, false, true, 0.88);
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
    // Lighter than before: night should feel blue and readable, not muddy.
    ctx.fillStyle = 'rgba(12,30,66,' + ((0.85 - day) * 0.46) + ')';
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
    ctx.fillStyle = 'rgba(40,60,90,0.10)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  }
  // Warm lantern glow around the courier after dark: the eye lands here.
  if (day < 0.6) {
    const cam2 = state.camera;
    const focus = state.mode === 'boat' ? state.boat : state.player;
    const fx = focus.x - cam2.x + VIEW_WIDTH / 2, fy = focus.y - cam2.y + VIEW_HEIGHT / 2;
    for (const [r, a] of [[190, 0.05], [140, 0.07], [95, 0.09], [58, 0.11]]) {
      ctx.globalAlpha = a;
      ellipse(ctx, fx, fy, r, r * 0.72, '#ffd98a');
    }
    ctx.globalAlpha = 1;
    circle(ctx, fx + 26, fy - 34, 6, '#ffe9a3');
    circle(ctx, fx + 26, fy - 34, 3, '#fff6e0');
  }
  // Gentle vignette top/bottom (gradient rects; no hard side bands).
  const vigTop = ctx.createLinearGradient(0, 0, 0, 90);
  vigTop.addColorStop(0, 'rgba(8,28,48,0.20)');
  vigTop.addColorStop(1, 'rgba(8,28,48,0)');
  ctx.fillStyle = vigTop;
  ctx.fillRect(0, 0, VIEW_WIDTH, 90);
  const vigBot = ctx.createLinearGradient(0, VIEW_HEIGHT - 90, 0, VIEW_HEIGHT);
  vigBot.addColorStop(0, 'rgba(8,28,48,0)');
  vigBot.addColorStop(1, 'rgba(8,28,48,0.22)');
  ctx.fillStyle = vigBot;
  ctx.fillRect(0, VIEW_HEIGHT - 90, VIEW_WIDTH, 90);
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
  // Title + purse, top-left. Sized so the purse line never spills.
  panel(ctx, 18, 16, 356, 88, 16, 'rgba(255,246,224,0.95)');
  ctx.fillStyle = '#e4572e';
  roundedPanel(ctx, 26, 28, 7, 64, 3, '#e4572e');
  text(ctx, 'SALTWIND POST', 42, 52, 29, INK);
  text(ctx, state.coins + ' coins · ' + state.stamps + '/8 stamps · ' + state.shells + ' shells', 42, 84, 17, '#7a5a2e', 'left', 'normal');
  // Quest card, top-right: the one dark panel, so the task reads first.
  panel(ctx, VIEW_WIDTH - 408, 16, 390, 118, 16, 'rgba(23,50,74,0.93)');
  ctx.fillStyle = '#ffd166';
  roundedPanel(ctx, VIEW_WIDTH - 400, 28, 7, 94, 3, '#ffd166');
  const quest = DELIVERY_ROUND[state.questIndex];
  text(ctx, quest ? 'DELIVERY ' + (state.questIndex + 1) + ' OF 8' : 'ROUND COMPLETE', VIEW_WIDTH - 384, 48, 19, '#ffd166');
  const lines = wrapText(objectiveText(state), 33).slice(0, 3);
  lines.forEach((l, i) => text(ctx, l, VIEW_WIDTH - 384, 76 + i * 24, 19, PAPER, 'left', 'normal'));
  // Clock + weather, top-centre: quieter and narrower than the quest card.
  panel(ctx, VIEW_WIDTH / 2 - 142, 16, 284, 44, 14, 'rgba(255,246,224,0.92)');
  const weatherLabel = { clear: 'Clear skies', breeze: 'Trade breeze', rain: 'Rain', storm: 'Storm!' }[state.weather];
  text(ctx, clockLabel(state) + '  ·  ' + weatherLabel, VIEW_WIDTH / 2, 46, 19, INK, 'center');
  // Controls hint, bottom-left: small, it is reference not content.
  panel(ctx, 18, VIEW_HEIGHT - 54, 520, 38, 12, 'rgba(23,50,74,0.72)');
  text(ctx, state.mode === 'boat'
    ? 'W sail · A/D steer · Shift trim · E dock · M chart · H help'
    : 'WASD walk · Shift run · E interact · M chart · H help', 34, VIEW_HEIGHT - 29, 16, PAPER, 'left', 'normal');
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

/** One island on a map, drawn with its real shoreline silhouette. */
function chartIsland(ctx, island, sx, sy) {
  for (const [k, colour] of [[1.1, island.sand], [0.94, island.grass], [0.6, island.dark]]) {
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const p = shorelinePoint(island, (i / 40) * Math.PI * 2, k);
      if (i === 0) ctx.moveTo(sx(p.x), sy(p.y)); else ctx.lineTo(sx(p.x), sy(p.y));
    }
    ctx.closePath();
    ctx.globalAlpha = k === 0.6 ? 0.45 : 1;
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawMinimap(ctx, state) {
  const w = 300, h = 218, x0 = VIEW_WIDTH - w - 18, y0 = VIEW_HEIGHT - h - 18;
  panel(ctx, x0 - 8, y0 - 8, w + 16, h + 16, 16, 'rgba(23,50,74,0.93)');
  const seaGrad = ctx.createLinearGradient(0, y0, 0, y0 + h);
  seaGrad.addColorStop(0, '#3593bd');
  seaGrad.addColorStop(1, '#226d99');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(x0, y0, w, h);
  const sx = (wx) => x0 + (wx / WORLD_WIDTH) * w;
  const sy = (wy) => y0 + (wy / WORLD_HEIGHT) * h;
  for (const island of ISLANDS) chartIsland(ctx, island, sx, sy);
  for (const island of ISLANDS) {
    // Clamp labels inside the map so edge islands stay readable.
    const lx = Math.max(x0 + 34, Math.min(x0 + w - 34, sx(island.x)));
    text(ctx, island.name, lx + 1, sy(island.y) + 5, 11, 'rgba(255,246,224,0.85)', 'center');
    text(ctx, island.name, lx, sy(island.y) + 4, 11, INK, 'center');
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
  // Parchment frame + gradient sea with depth patches and wave flecks.
  roundedPanel(ctx, x0 - 14, y0 - 14, w + 28, h + 28, 18, '#e8d9ae');
  const seaGrad = ctx.createLinearGradient(0, y0, 0, y0 + h);
  seaGrad.addColorStop(0, '#3b9cc4');
  seaGrad.addColorStop(1, '#216b96');
  ctx.fillStyle = seaGrad;
  ctx.fillRect(x0, y0, w, h);
  const sx = (wx) => x0 + (wx / WORLD_WIDTH) * w;
  const sy = (wy) => y0 + (wy / WORLD_HEIGHT) * h;
  const flecks = seededRandom(2026);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 130; i++) {
    const fx = x0 + flecks() * w, fy = y0 + flecks() * h;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.quadraticCurveTo(fx + 9, fy - 4, fx + 18, fy);
    ctx.stroke();
  }
  for (const buoy of state.world.buoys) circle(ctx, sx(buoy.x), sy(buoy.y), 3, 'rgba(255,255,255,0.7)');
  for (const island of ISLANDS) chartIsland(ctx, island, sx, sy);
  for (const island of ISLANDS) {
    const mark = landmarkOf(island);
    // Landmark medallion: hue disc, paper ring, initial letter.
    circle(ctx, sx(mark.x), sy(mark.y), 13, PAPER);
    circle(ctx, sx(mark.x), sy(mark.y), 10, island.hue);
    text(ctx, island.landmarkName[0], sx(mark.x), sy(mark.y) + 5, 13, '#ffffff', 'center');
    label(ctx, island.name, sx(island.x), sy(island.y) - island.radius * island.squash / WORLD_HEIGHT * h - 10, 19);
    text(ctx, island.landmarkName, sx(mark.x) + 1, sy(mark.y) + 33, 15, 'rgba(16,42,66,0.8)', 'center', 'normal');
    text(ctx, island.landmarkName, sx(mark.x), sy(mark.y) + 32, 15, PAPER, 'center', 'normal');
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
    label(ctx, 'NEXT: ' + target.label, sx(target.x), sy(target.y) - 30, 17);
  }
  circle(ctx, sx(from.x), sy(from.y), 9, '#ffffff');
  circle(ctx, sx(from.x), sy(from.y), 5, '#e4572e');
  text(ctx, 'YOU', sx(from.x), sy(from.y) - 18, 16, PAPER, 'center');
  // Compass rose.
  const cx = VIEW_WIDTH - 165, cy = 168;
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
      ellipse(ctx, s.x + 4, s.y + 10, d.item.size * 1.05, d.item.size * 0.3, 'rgba(16,44,60,0.3)');
      polygon(ctx, [[s.x - d.item.size, s.y + 8], [s.x - d.item.size * 0.4, s.y - d.item.size * 0.8],
        [s.x + d.item.size * 0.5, s.y - d.item.size * 0.6], [s.x + d.item.size, s.y + 8]], '#8d9a9e');
      polygon(ctx, [[s.x - d.item.size * 0.4, s.y - d.item.size * 0.8], [s.x + d.item.size * 0.5, s.y - d.item.size * 0.6],
        [s.x + d.item.size * 0.15, s.y + 8], [s.x - d.item.size * 0.25, s.y + 8]], '#aeb9bc');
      line(ctx, s.x - d.item.size * 0.4, s.y - d.item.size * 0.8, s.x + d.item.size * 0.5, s.y - d.item.size * 0.6, 'rgba(255,255,255,0.55)', 3);
    } else if (d.kind === 'tree') drawTree(ctx, d.item, s.x, s.y);
    else if (d.kind === 'house') drawHouse(ctx, d.item, s.x, s.y, lit);
    else if (d.kind === 'stall') {
      ellipse(ctx, s.x + 5, s.y + 32, 42, 11, 'rgba(16,44,36,0.28)');
      ctx.fillStyle = '#a87c50';
      ctx.fillRect(s.x - 34, s.y - 6, 68, 34);
      ctx.fillStyle = 'rgba(90,60,35,0.5)';
      ctx.fillRect(s.x + 8, s.y - 6, 26, 34);
      polygon(ctx, [[s.x - 44, s.y - 8], [s.x, s.y - 44], [s.x + 44, s.y - 8]], d.item.colour);
      polygon(ctx, [[s.x, s.y - 44], [s.x + 44, s.y - 8], [s.x, s.y - 8]], 'rgba(60,30,20,0.2)');
      // Striped awning edge.
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(255,246,224,0.85)' : d.item.colour;
        ctx.fillRect(s.x - 42 + i * 14, s.y - 10, 14, 7);
      }
      circle(ctx, s.x - 16, s.y + 8, 8, '#f2a03d');
      circle(ctx, s.x + 4, s.y + 10, 8, '#c65d8f');
      circle(ctx, s.x + 20, s.y + 7, 8, '#7cc46a');
    } else if (d.kind === 'landmark') drawLandmark(ctx, state, d.item, cam);
    else if (d.kind === 'npc') {
      drawPerson(ctx, s.x, s.y, d.item.colour, Math.cos(state.time * 0.14 + d.item.phase) > 0 ? 1 : -1, state.time * 7 + d.item.phase, true, false);
      label(ctx, d.item.name, s.x, s.y - 56, 14);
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
    drawPerson(ctx, s.x, s.y, '#e4572e', state.player.facing, state.player.walkPhase, state.player.moving, true, 1.18);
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
