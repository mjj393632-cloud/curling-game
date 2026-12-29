// The rink at dusk: lantern strings over a lantern-lit outdoor sheet, pine
// treeline, snow banks, wooden boards, and the ice itself — pebble, painted
// lines, and the house. Everything is drawn with canvas paths; the speckle
// and scratches are seeded once so the ice never shimmers between frames.

import { VIEW, SHEET, SCALE, toScreenX, toScreenY } from "./config.js";
import { makeRng } from "./rng.js";

const decorRng = makeRng(987123);
const PEBBLES = Array.from({ length: 900 }, () => ({
  x: SHEET.leftEdge + decorRng() * (SHEET.rightEdge - SHEET.leftEdge),
  y: (decorRng() * 2 - 1) * SHEET.halfWidth,
  r: 0.6 + decorRng() * 1.5,
  light: decorRng() > 0.5,
}));
const SCRATCHES = Array.from({ length: 46 }, () => ({
  x: SHEET.leftEdge + decorRng() * (SHEET.rightEdge - SHEET.leftEdge),
  y: (decorRng() * 2 - 1) * SHEET.halfWidth,
  len: 20 + decorRng() * 90,
  bend: (decorRng() - 0.5) * 26,
  angle: (decorRng() - 0.5) * 0.5,
}));
const PINES = Array.from({ length: 34 }, (_, i) => ({
  x: (i / 33) * VIEW.width + (decorRng() - 0.5) * 34,
  h: 52 + decorRng() * 66,
  w: 26 + decorRng() * 22,
  shade: decorRng(),
}));
const SNOWFLAKES = Array.from({ length: 90 }, () => ({
  x: decorRng() * VIEW.width,
  y: decorRng() * VIEW.height,
  r: 0.8 + decorRng() * 1.9,
  fall: 9 + decorRng() * 16,
  sway: decorRng() * Math.PI * 2,
}));

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export { roundRect };

function drawSkyAndSnow(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, "#101d3a");
  sky.addColorStop(0.32, "#1b2c50");
  sky.addColorStop(0.55, "#2a3d63");
  sky.addColorStop(1, "#33476e");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Snow ground the sheet sits in, lighter toward the lanterns.
  const ground = ctx.createLinearGradient(0, 150, 0, VIEW.height);
  ground.addColorStop(0, "#8fa5c8");
  ground.addColorStop(0.25, "#b9c9e2");
  ground.addColorStop(1, "#d7e2f2");
  ctx.fillStyle = ground;
  ctx.fillRect(0, 168, VIEW.width, VIEW.height - 168);
}

function drawPine(ctx, x, baseY, w, h, shade) {
  const trunk = "#2a1f18";
  ctx.fillStyle = trunk;
  ctx.fillRect(x - 2, baseY - 8, 4, 10);
  const greens = ["#12291f", "#173626", "#1d4230"];
  ctx.fillStyle = greens[Math.floor(shade * 3) % 3];
  for (let tier = 0; tier < 3; tier++) {
    const tierW = w * (1 - tier * 0.26);
    const tierBase = baseY - 6 - tier * h * 0.3;
    const tierTop = tierBase - h * 0.46;
    ctx.beginPath();
    ctx.moveTo(x - tierW / 2, tierBase);
    ctx.lineTo(x, tierTop);
    ctx.lineTo(x + tierW / 2, tierBase);
    ctx.closePath();
    ctx.fill();
    // Snow resting on the tier's shoulders.
    ctx.fillStyle = "rgba(226,236,250,0.5)";
    ctx.beginPath();
    ctx.moveTo(x - tierW * 0.3, tierBase - h * 0.1);
    ctx.lineTo(x, tierTop + 2);
    ctx.lineTo(x + tierW * 0.3, tierBase - h * 0.1);
    ctx.lineTo(x, tierBase - h * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = greens[Math.floor(shade * 3) % 3];
  }
}

function drawTreeline(ctx) {
  for (const pine of PINES) drawPine(ctx, pine.x, 186, pine.w, pine.h, pine.shade);
}

const LANTERN_COLOURS = ["#ffb84d", "#ff8a5c", "#ffd98a", "#7fd4c9", "#ff6b6b"];

function drawLanternString(ctx, x0, y0, x1, y1, sag, count, phase) {
  ctx.strokeStyle = "rgba(16,20,34,0.85)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + sag * 2, x1, y1);
  ctx.stroke();
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * ((x0 + x1) / 2) + t * t * x1;
    const y = (1 - t) * (1 - t) * y0
      + 2 * (1 - t) * t * (Math.max(y0, y1) + sag * 2) + t * t * y1;
    const colour = LANTERN_COLOURS[(i + phase) % LANTERN_COLOURS.length];
    const glow = ctx.createRadialGradient(x, y + 13, 1, x, y + 13, 30);
    glow.addColorStop(0, colour + "aa");
    glow.addColorStop(1, colour + "00");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y + 13, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(16,20,34,0.8)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 4);
    ctx.stroke();
    // Paper lantern body with ribs.
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(x, y + 13, 9.5, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(90,40,10,0.35)";
    ctx.lineWidth = 1;
    for (const rib of [-5.5, 0, 5.5]) {
      ctx.beginPath();
      ctx.ellipse(x, y + 13, Math.max(1.5, 9.5 - Math.abs(rib) * 1.1), 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = "#5a3418";
    ctx.fillRect(x - 3.5, y + 4.5, 7, 2.4);
    ctx.fillRect(x - 3.5, y + 19.5, 7, 2.4);
  }
}

function drawBoards(ctx) {
  const x0 = toScreenX(SHEET.leftEdge) - 16;
  const x1 = toScreenX(SHEET.rightEdge) + 16;
  const y0 = toScreenY(-SHEET.halfWidth) - 16;
  const y1 = toScreenY(SHEET.halfWidth) + 16;
  // Wooden boards with a cap of snow.
  ctx.fillStyle = "#4c3520";
  roundRect(ctx, x0, y0, x1 - x0, y1 - y0, 14);
  ctx.fill();
  ctx.fillStyle = "#5f4228";
  for (let x = x0 + 8; x < x1 - 8; x += 46) {
    ctx.fillRect(x, y0 + 3, 2, 10);
    ctx.fillRect(x, y1 - 13, 2, 10);
  }
  ctx.fillStyle = "#e8eff9";
  roundRect(ctx, x0 - 3, y0 - 6, x1 - x0 + 6, 12, 6);
  ctx.fill();
  roundRect(ctx, x0 - 3, y1 - 6, x1 - x0 + 6, 12, 6);
  ctx.fill();
}

function drawIce(ctx) {
  const x0 = toScreenX(SHEET.leftEdge);
  const x1 = toScreenX(SHEET.rightEdge);
  const y0 = toScreenY(-SHEET.halfWidth);
  const y1 = toScreenY(SHEET.halfWidth);
  const ice = ctx.createLinearGradient(x0, y0, x1, y1);
  ice.addColorStop(0, "#dfeaf6");
  ice.addColorStop(0.5, "#eef4fb");
  ice.addColorStop(1, "#e2edf8");
  ctx.fillStyle = ice;
  roundRect(ctx, x0, y0, x1 - x0, y1 - y0, 10);
  ctx.fill();

  ctx.save();
  roundRect(ctx, x0, y0, x1 - x0, y1 - y0, 10);
  ctx.clip();
  // Pebble: the frozen droplets that make a stone curl.
  for (const pebble of PEBBLES) {
    ctx.fillStyle = pebble.light
      ? "rgba(255,255,255,0.5)" : "rgba(150,175,205,0.35)";
    ctx.beginPath();
    ctx.arc(toScreenX(pebble.x), toScreenY(pebble.y), pebble.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Old skate scratches.
  ctx.strokeStyle = "rgba(170,195,225,0.4)";
  ctx.lineWidth = 1;
  for (const scratch of SCRATCHES) {
    const sx = toScreenX(scratch.x);
    const sy = toScreenY(scratch.y);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(
      sx + Math.cos(scratch.angle) * scratch.len * 0.5,
      sy + Math.sin(scratch.angle) * scratch.len * 0.5 + scratch.bend * 0.3,
      sx + Math.cos(scratch.angle) * scratch.len,
      sy + Math.sin(scratch.angle) * scratch.len + scratch.bend * 0.3);
    ctx.stroke();
  }
  // A soft lantern glow pooling on the ice.
  for (const gx of [0.22, 0.52, 0.82]) {
    const glow = ctx.createRadialGradient(
      VIEW.width * gx, (y0 + y1) / 2, 10, VIEW.width * gx, (y0 + y1) / 2, 330);
    glow.addColorStop(0, "rgba(255,190,110,0.13)");
    glow.addColorStop(1, "rgba(255,190,110,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  }
  // The rink's name painted under the ice, the way club sheets carry theirs.
  ctx.fillStyle = "rgba(46,95,163,0.16)";
  ctx.font = "900 44px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("LANTERN & GRANITE", toScreenX(4.6), toScreenY(0) + 15);
  ctx.font = "700 17px system-ui, sans-serif";
  ctx.fillStyle = "rgba(46,95,163,0.22)";
  ctx.fillText("· CURLING CLUB ·", toScreenX(4.6), toScreenY(0) + 44);
  drawHouseAndLines(ctx);
  ctx.restore();

  ctx.strokeStyle = "rgba(90,120,160,0.55)";
  ctx.lineWidth = 2;
  roundRect(ctx, x0, y0, x1 - x0, y1 - y0, 10);
  ctx.stroke();
}

function paintRing(ctx, cx, cy, radius, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawHouseAndLines(ctx) {
  const teeX = toScreenX(SHEET.teeX);
  const teeY = toScreenY(0);
  const y0 = toScreenY(-SHEET.halfWidth);
  const y1 = toScreenY(SHEET.halfWidth);

  // Guard zone tint between hog line and house.
  ctx.fillStyle = "rgba(70,130,200,0.07)";
  ctx.fillRect(toScreenX(SHEET.hogX), y0,
    toScreenX(SHEET.teeX - SHEET.rings[0]) - toScreenX(SHEET.hogX), y1 - y0);

  // The house: blue twelve-foot, white, red four-foot, white button.
  paintRing(ctx, teeX, teeY, SHEET.rings[0] * SCALE, "#2e5fa3");
  paintRing(ctx, teeX, teeY, SHEET.rings[1] * SCALE, "#f4f8fc");
  paintRing(ctx, teeX, teeY, SHEET.rings[2] * SCALE, "#c62f36");
  paintRing(ctx, teeX, teeY, SHEET.rings[3] * SCALE + 3, "#f4f8fc");
  ctx.strokeStyle = "rgba(30,50,90,0.35)";
  ctx.lineWidth = 1.4;
  for (const ring of SHEET.rings.slice(0, 3)) {
    ctx.beginPath();
    ctx.arc(teeX, teeY, ring * SCALE, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Centre line, tee line, back line.
  ctx.strokeStyle = "rgba(40,70,120,0.5)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(toScreenX(SHEET.leftEdge), teeY);
  ctx.lineTo(toScreenX(SHEET.rightEdge), teeY);
  ctx.stroke();
  for (const lineX of [SHEET.teeX, SHEET.backX]) {
    ctx.beginPath();
    ctx.moveTo(toScreenX(lineX), y0);
    ctx.lineTo(toScreenX(lineX), y1);
    ctx.stroke();
  }
  // Hog line, thick and red, with its label.
  ctx.fillStyle = "rgba(198,47,54,0.85)";
  ctx.fillRect(toScreenX(SHEET.hogX) - 4, y0, 8, y1 - y0);
  ctx.fillStyle = "rgba(120,20,26,0.9)";
  ctx.font = "700 13px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.save();
  ctx.translate(toScreenX(SHEET.hogX) - 14, teeY);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("HOG LINE", 0, 4);
  ctx.restore();
  ctx.fillStyle = "rgba(40,70,120,0.75)";
  ctx.fillText("BACK LINE", toScreenX(SHEET.backX) + 26, y0 + 18);

  // The hack: two footholds the deliverer pushes from.
  ctx.fillStyle = "#33507e";
  for (const side of [-1, 1]) {
    roundRect(ctx, toScreenX(SHEET.hackX) - 16,
      toScreenY(side * 0.34) - 6, 26, 12, 5);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(40,70,120,0.75)";
  ctx.fillText("HACK", toScreenX(SHEET.hackX), y0 + 18);
}

// Spare stones racked in the snow below the sheet, and a bench with mugs.
function drawRinkFurniture(ctx) {
  const rackY = 576;
  ctx.fillStyle = "#4c3520";
  roundRect(ctx, 120, rackY + 16, 300, 10, 4);
  ctx.fill();
  for (let i = 0; i < 6; i++) {
    const x = 148 + i * 48;
    ctx.fillStyle = "rgba(30,40,70,0.25)";
    ctx.beginPath();
    ctx.ellipse(x, rackY + 18, 17, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createRadialGradient(x - 5, rackY - 5, 2, x, rackY, 17);
    body.addColorStop(0, "#aeb8c4");
    body.addColorStop(1, "#6d7887");
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, rackY, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i % 2 ? "#2456c8" : "#d92b2b";
    roundRect(ctx, x - 11, rackY - 3.5, 22, 7, 3.5);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(40,60,100,0.8)";
  ctx.font = "600 12px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("spare granite, kept cold", 120, rackY + 44);

  // Bench with two steaming mugs on the right.
  const benchX = 930;
  ctx.fillStyle = "#5f4228";
  roundRect(ctx, benchX, rackY + 8, 220, 12, 4);
  ctx.fill();
  ctx.fillRect(benchX + 14, rackY + 20, 10, 18);
  ctx.fillRect(benchX + 196, rackY + 20, 10, 18);
  for (const mugX of [benchX + 52, benchX + 150]) {
    ctx.fillStyle = "#c62f36";
    roundRect(ctx, mugX, rackY - 8, 16, 16, 3);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mugX + 5, rackY - 12);
    ctx.quadraticCurveTo(mugX + 2, rackY - 20, mugX + 6, rackY - 27);
    ctx.stroke();
  }
}

function drawFallingSnow(ctx, time) {
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  for (const flake of SNOWFLAKES) {
    const y = (flake.y + time * flake.fall) % VIEW.height;
    const x = flake.x + Math.sin(time * 0.7 + flake.sway) * 9;
    ctx.beginPath();
    ctx.arc(x, y, flake.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Whole background: sky, treeline, lanterns, snow, boards, ice, furniture.
export function drawRink(ctx, time) {
  drawSkyAndSnow(ctx);
  drawTreeline(ctx);
  drawLanternString(ctx, 30, 96, 640, 84, 30, 9, 0);
  drawLanternString(ctx, 640, 84, 1252, 98, 30, 9, 2);
  drawBoards(ctx);
  drawIce(ctx);
  drawRinkFurniture(ctx);
  drawFallingSnow(ctx, time);
}
