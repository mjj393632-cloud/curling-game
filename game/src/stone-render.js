// Stones, brush trails, and the little curlers: the deliverer sliding out
// of the hack, two sweepers flanking a running stone, and the skip holding
// a broom target behind the house. Granite is speckled per stone id so each
// stone keeps its own face as it turns.

import { SHEET, STONE_RADIUS, TEAMS, SCALE, toScreenX, toScreenY } from "./config.js";
import { roundRect } from "./sheet-render.js";
import { makeRng } from "./rng.js";

const stoneSpeckles = new Map();
function specklesFor(stone) {
  if (!stoneSpeckles.has(stone.id)) {
    const rng = makeRng(stone.id * 7919 + 13);
    stoneSpeckles.set(stone.id, Array.from({ length: 26 }, () => {
      const angle = rng() * Math.PI * 2;
      const radius = Math.sqrt(rng()) * 0.82;
      return {
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
        r: 0.5 + rng() * 1.1,
        dark: rng() > 0.45,
      };
    }));
  }
  return stoneSpeckles.get(stone.id);
}

// The polished path a swept stone leaves: a glossy ribbon with brush
// striations, fading once the stone rests.
export function drawBrushTrail(ctx, stone) {
  if (stone.trail.length < 2 || !(stone.trailAlpha > 0)) return;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = `rgba(165,205,242,${0.55 * stone.trailAlpha})`;
  ctx.lineWidth = STONE_RADIUS * 2 * SCALE * 1.08;
  ctx.beginPath();
  stone.trail.forEach((point, i) => {
    const x = toScreenX(point.x);
    const y = toScreenY(point.y);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,255,255,${0.8 * stone.trailAlpha})`;
  ctx.lineWidth = STONE_RADIUS * 2 * SCALE * 0.62;
  ctx.beginPath();
  stone.trail.forEach((point, i) => {
    const x = toScreenX(point.x);
    const y = toScreenY(point.y);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.strokeStyle = `rgba(150,190,230,${0.5 * stone.trailAlpha})`;
  ctx.lineWidth = 2;
  for (const offset of [-6, 0, 6]) {
    ctx.beginPath();
    stone.trail.forEach((point, i) => {
      const x = toScreenX(point.x);
      const y = toScreenY(point.y) + offset;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }
  ctx.restore();
}

export function drawStone(ctx, stone, time, counting) {
  if (!stone.inPlay) return;
  const x = toScreenX(stone.x);
  const y = toScreenY(stone.y);
  const r = STONE_RADIUS * SCALE;
  const team = TEAMS[stone.team];

  ctx.fillStyle = "rgba(35,55,95,0.35)";
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 5, r * 1.02, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();

  if (counting) {
    const pulse = 1 + Math.sin(time * 4) * 0.07;
    ctx.strokeStyle = "#f5b921";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.45 * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  const body = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
  body.addColorStop(0, "#aeb9c9");
  body.addColorStop(0.55, "#77869c");
  body.addColorStop(1, "#46536a");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Speckled granite, turning with the stone.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(stone.angle);
  for (const speckle of specklesFor(stone)) {
    ctx.fillStyle = speckle.dark
      ? "rgba(45,55,75,0.55)" : "rgba(240,245,252,0.6)";
    ctx.beginPath();
    ctx.arc(speckle.x * r, speckle.y * r, speckle.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Polished running band and the coloured handle on its posts.
  ctx.strokeStyle = "rgba(240,246,253,0.85)";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "rgba(40,55,80,0.45)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(x, y, r - 0.7, 0, Math.PI * 2);
  ctx.stroke();

  // Team-coloured cap so red and blue read at a glance, handle across it.
  ctx.fillStyle = team.handle;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.66, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.handleDark;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.handleDark;
  for (const postX of [-r * 0.5, r * 0.5]) {
    ctx.beginPath();
    ctx.arc(postX, 0, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#f4f7fb";
  roundRect(ctx, -r * 0.74, -r * 0.23, r * 1.48, r * 0.46, r * 0.23);
  ctx.fill();
  ctx.fillStyle = team.handle;
  roundRect(ctx, -r * 0.74, -r * 0.23, r * 1.48, r * 0.2, r * 0.1);
  ctx.fill();
  ctx.restore();
}

// One curler, token-style from slightly above: jacket, head with a bobble
// hat, and a brush whose head scrubs when sweeping.
function drawCurler(ctx, x, y, team, facing, brushAngle, scrub, time, bobble) {
  ctx.fillStyle = "rgba(35,55,95,0.3)";
  ctx.beginPath();
  ctx.ellipse(x + 2, y + 13, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Brush: pole from hands to a head on the ice.
  const scrubOffset = scrub ? Math.sin(time * 26 + bobble) * 7 : 0;
  const brushX = x + Math.cos(brushAngle) * 30 + scrubOffset * 0.4;
  const brushY = y + 14 + Math.sin(brushAngle) * 10 + scrubOffset;
  ctx.strokeStyle = "#7a5a34";
  ctx.lineWidth = 3.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x + facing * 5, y + 2);
  ctx.lineTo(brushX, brushY);
  ctx.stroke();
  ctx.save();
  ctx.translate(brushX, brushY);
  ctx.rotate(brushAngle + Math.PI / 2);
  ctx.fillStyle = team.handle;
  roundRect(ctx, -11, -3.5, 22, 7, 3);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  for (let bristle = -9; bristle <= 9; bristle += 3) {
    ctx.fillRect(bristle, 3, 1.6, 4);
  }
  ctx.restore();
  if (scrub) {
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 2;
    for (const streak of [-14, 14]) {
      ctx.beginPath();
      ctx.moveTo(brushX + streak, brushY - 8);
      ctx.lineTo(brushX + streak, brushY + 8);
      ctx.stroke();
    }
  }

  // Jacket body leaning into the work, arms to the brush.
  ctx.fillStyle = team.jacket;
  ctx.beginPath();
  ctx.ellipse(x, y + 3, 11.5, 13, facing * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillRect(x - 11, y + 8, 22, 3);
  ctx.strokeStyle = team.jacket;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x + facing * 8, y);
  ctx.lineTo(x + facing * 13, y + 7);
  ctx.stroke();

  // Head with a team bobble hat.
  ctx.fillStyle = "#f0c8a0";
  ctx.beginPath();
  ctx.arc(x, y - 11, 7.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.handle;
  ctx.beginPath();
  ctx.arc(x, y - 13, 7.8, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - 7.8, y - 14.5, 15.6, 3.4);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(x, y - 21.5, 3.1, 0, Math.PI * 2);
  ctx.fill();
}

// Two sweepers flanking the running stone, brushes down in front of it.
export function drawSweepers(ctx, stone, sweeping, time) {
  if (!stone || !stone.moving || !stone.inPlay) return;
  const team = TEAMS[stone.team];
  const x = toScreenX(stone.x);
  const y = toScreenY(stone.y);
  const speed = Math.hypot(stone.vx, stone.vy);
  const ahead = Math.min(46, 20 + speed * 5);
  for (const side of [-1, 1]) {
    const bob = Math.sin(time * (sweeping ? 13 : 7) + side * 2) * 2.2;
    drawCurler(
      ctx,
      x + ahead * 0.55,
      y + side * 34 + bob,
      team, 1,
      side > 0 ? -0.5 : 0.5,
      sweeping, time, side * 3.1);
  }
}

// The deliverer: crouched in the hack while aiming, sliding out behind the
// stone for the first moments after release.
export function drawDeliverer(ctx, state, time) {
  const team = TEAMS[state.turnTeam];
  if (state.phase === "aim" || state.phase === "charging" || state.phase === "ai-aim") {
    const x = toScreenX(SHEET.hackX) - 48;
    const y = toScreenY(0) + Math.sin(time * 2.2) * 1.5;
    drawCurler(ctx, x, y, team, 1, 0.25, false, time, 0);
    // The stone about to be thrown, resting at the hack.
    drawStone(ctx, {
      id: 999001, team: state.turnTeam,
      x: SHEET.hackX, y: 0, angle: state.aimSpin * 0.7,
      inPlay: true, trail: [], trailAlpha: 0,
    }, time, false);
  } else if (state.phase === "running" && state.currentStone
    && state.currentStone.x < 3.4) {
    const stone = state.currentStone;
    drawCurler(
      ctx,
      toScreenX(stone.x) - 44,
      toScreenY(stone.y) + 16,
      team, 1, 0.4, false, time, 1.7);
  }
}

// The skip behind the house, holding a broom up as the aiming target.
export function drawSkip(ctx, state, time) {
  if (!["aim", "charging", "ai-aim", "running"].includes(state.phase)) return;
  const team = TEAMS[state.turnTeam];
  const targetY = Math.tan(state.aimAngle) * (SHEET.teeX - SHEET.hackX);
  const x = toScreenX(SHEET.teeX + 2.75);
  const y = toScreenY(Math.max(-2.6, Math.min(2.6, targetY)));
  drawCurler(ctx, x, y, team, -1, Math.PI + 0.2, false, time, 5.2);
  // Broom head planted on the ice as the line to aim at.
  ctx.strokeStyle = "#7a5a34";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 6, y + 2);
  ctx.lineTo(x - 26, y + 16);
  ctx.stroke();
  ctx.fillStyle = team.handle;
  roundRect(ctx, x - 38, y + 13, 24, 7, 3);
  ctx.fill();
}

// Predicted path while aiming: fading dots along the curl, an X where the
// stone would first touch another, and a ring where it would stop.
export function drawAimArc(ctx, path, contactPoint, stopPoint) {
  ctx.save();
  path.forEach((point, i) => {
    if (i % 2 === 1) return;
    const fade = 1 - i / Math.max(1, path.length);
    ctx.fillStyle = `rgba(255,255,255,${0.28 + fade * 0.62})`;
    ctx.beginPath();
    ctx.arc(toScreenX(point.x), toScreenY(point.y), 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(40,70,120,0.5)";
    ctx.lineWidth = 1;
    ctx.stroke();
  });
  if (contactPoint) {
    const x = toScreenX(contactPoint.x);
    const y = toScreenY(contactPoint.y);
    ctx.strokeStyle = "#f5b921";
    ctx.lineWidth = 3.4;
    ctx.lineCap = "round";
    for (const [dx, dy] of [[-7, -7], [7, 7], [7, -7], [-7, 7]]) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx, y + dy);
      ctx.stroke();
    }
  } else if (stopPoint) {
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(toScreenX(stopPoint.x), toScreenY(stopPoint.y),
      STONE_RADIUS * SCALE, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(40,70,120,0.6)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(toScreenX(stopPoint.x), toScreenY(stopPoint.y),
      STONE_RADIUS * SCALE + 2.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawIceDust(ctx, particles) {
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  for (const particle of particles) {
    ctx.globalAlpha = Math.min(1, particle.life * 2.4);
    ctx.beginPath();
    ctx.arc(toScreenX(particle.x), toScreenY(particle.y), particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
