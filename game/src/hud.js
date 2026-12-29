// Heads-up display in the sport's own spirit: an ends-by-ends scoreboard
// with the hammer marked, stones remaining as pips, a weight meter zoned
// the way skips call it, a turn indicator, banners, and the title, end
// summary, and match-result panels. Buttons are declared once here and
// hit-tested by the input code from the same list.

import { VIEW, MATCH, TEAMS, WEIGHT } from "./config.js";
import { roundRect } from "./sheet-render.js";
import { stonesLeft, chargeSpeed } from "./match.js";
import { lyingCount } from "./scoring.js";
import { DIFFICULTIES } from "./ai-opponent.js";

const PANEL = "rgba(13,22,42,0.92)";
const PANEL_EDGE = "rgba(255,190,110,0.55)";
const INK = "#f2f6fd";
const DIM = "#a9bcd9";
const GOLD = "#f5b921";

export function getButtons(state, ui) {
  const buttons = [
    { id: "sound", x: 1104, y: 642, w: 40, h: 34, label: ui.muted ? "✕♪" : "♪" },
    { id: "help", x: 1152, y: 642, w: 40, h: 34, label: "?" },
    { id: "restart", x: 1200, y: 642, w: 40, h: 34, label: "↺" },
  ];
  if (state.phase === "title") {
    buttons.push({ id: "play", x: 150, y: 518, w: 300, h: 54, label: "▶  Play the match" });
    DIFFICULTIES.forEach((level, i) => {
      buttons.push({
        id: `difficulty-${i}`, x: 150 + i * 158, y: 460, w: 146, h: 40,
        label: level.name, selected: state.difficulty === i,
      });
    });
  }
  if (state.phase === "summary") {
    buttons.push({ id: "next", x: 130, y: 442, w: 280, h: 54, label: "Next end  ▶" });
  }
  if (state.phase === "match-end") {
    buttons.push({ id: "again", x: 150, y: 448, w: 300, h: 58, label: "↺  Play again" });
  }
  if (ui.showHelp) {
    buttons.push({ id: "close-help", x: 820, y: 150, w: 44, h: 40, label: "✕" });
  }
  return buttons;
}

function panel(ctx, x, y, w, h, radius = 14) {
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function drawHammerIcon(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(-0.6);
  ctx.fillStyle = "#c98d4b";
  roundRect(ctx, -2.4, -2, 4.8, 17, 2);
  ctx.fill();
  ctx.fillStyle = "#d7dee9";
  roundRect(ctx, -10, -11, 20, 9.5, 2.5);
  ctx.fill();
  ctx.fillStyle = "#93a3ba";
  ctx.fillRect(-10, -11, 5, 9.5);
  ctx.restore();
}

function drawScoreboard(ctx, state) {
  const columns = MATCH.ends + (state.extraEnd || state.endScores[0].length > MATCH.ends ? 1 : 0);
  const cellW = 48;
  const labelW = 152;
  const totalW = 62;
  const width = labelW + columns * cellW + totalW;
  const x = (VIEW.width - width) / 2;
  const y = 8;
  panel(ctx, x - 10, y, width + 20, 78, 12);

  ctx.textAlign = "center";
  ctx.font = "700 13px system-ui, sans-serif";
  ctx.fillStyle = DIM;
  for (let end = 0; end < columns; end++) {
    ctx.fillText(end < MATCH.ends ? `END ${end + 1}` : "EXTRA",
      x + labelW + end * cellW + cellW / 2, y + 20);
  }
  ctx.fillText("TOTAL", x + labelW + columns * cellW + totalW / 2, y + 20);

  TEAMS.forEach((team, teamIndex) => {
    const rowY = y + 30 + teamIndex * 27;
    ctx.fillStyle = team.handle;
    ctx.beginPath();
    ctx.arc(x + 13, rowY + 8, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    roundRect(ctx, x + 6, rowY + 6, 14, 4.4, 2.2);
    ctx.fill();
    ctx.textAlign = "left";
    ctx.font = "800 16px system-ui, sans-serif";
    ctx.fillStyle = INK;
    ctx.fillText(team.short, x + 27, rowY + 14);
    if (state.hammer === teamIndex && state.phase !== "title") {
      drawHammerIcon(ctx, x + 82, rowY + 9, 0.95);
      ctx.font = "700 10px system-ui, sans-serif";
      ctx.fillStyle = GOLD;
      ctx.fillText("HAMMER", x + 94, rowY + 13);
    }
    ctx.textAlign = "center";
    ctx.font = "800 19px system-ui, sans-serif";
    for (let end = 0; end < columns; end++) {
      const cellX = x + labelW + end * cellW;
      const isCurrent = end === state.end - 1 && !state.extraEnd
        || (state.extraEnd && end === columns - 1);
      if (isCurrent && state.phase !== "title") {
        ctx.fillStyle = "rgba(245,185,33,0.18)";
        roundRect(ctx, cellX + 3, rowY - 2, cellW - 6, 24, 5);
        ctx.fill();
      }
      const points = state.endScores[teamIndex][end];
      ctx.fillStyle = points > 0 ? GOLD : DIM;
      ctx.fillText(points === undefined ? "·" : String(points),
        cellX + cellW / 2, rowY + 15);
    }
    ctx.font = "900 23px system-ui, sans-serif";
    ctx.fillStyle = INK;
    ctx.fillText(String(state.scores[teamIndex]),
      x + labelW + columns * cellW + totalW / 2, rowY + 16);
  });
}

function drawMatchStatus(ctx, state) {
  panel(ctx, 12, 8, 330, 78, 12);
  ctx.textAlign = "left";
  ctx.fillStyle = GOLD;
  ctx.font = "900 21px system-ui, sans-serif";
  ctx.fillText("LANTERN & GRANITE", 28, 36);
  ctx.fillStyle = INK;
  ctx.font = "800 19px system-ui, sans-serif";
  const endLabel = state.phase === "title"
    ? `${MATCH.ends} ends · ${MATCH.stonesPerEnd} stones each`
    : state.extraEnd ? "EXTRA END" : `END ${state.end} OF ${MATCH.ends}`;
  ctx.fillText(endLabel, 28, 64);
  if (state.phase !== "title") {
    drawHammerIcon(ctx, 196, 58, 1.05);
    ctx.font = "700 15px system-ui, sans-serif";
    ctx.fillStyle = TEAMS[state.hammer].handle === "#d92b2b" ? "#ff9a9a" : "#9db9ff";
    ctx.fillText(`${TEAMS[state.hammer].name} hammer`, 212, 64);
  }
}

function drawTurnAndStones(ctx, state) {
  panel(ctx, 938, 8, 330, 78, 12);
  ctx.textAlign = "left";
  if (state.phase === "title") {
    ctx.fillStyle = INK;
    ctx.font = "800 17px system-ui, sans-serif";
    ctx.fillText("You are Ember Red", 956, 36);
    ctx.fillStyle = DIM;
    ctx.font = "600 14px system-ui, sans-serif";
    ctx.fillText("Frost Blue's skip is waiting…", 956, 60);
    return;
  }
  const team = TEAMS[state.turnTeam];
  ctx.fillStyle = team.handle;
  ctx.beginPath();
  ctx.arc(966, 30, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = "800 18px system-ui, sans-serif";
  const turnText = state.phase === "summary" ? "End complete"
    : state.phase === "match-end" ? "Match complete"
      : team.isPlayer ? "Your stone, Ember Red" : "Frost Blue to play";
  ctx.fillText(turnText, 984, 37);
  // Stones remaining as little granite pips, both teams.
  TEAMS.forEach((t, teamIndex) => {
    const rowY = 56 + teamIndex * 0; // one row: red pips then blue pips
    const startX = 956 + teamIndex * 150;
    ctx.font = "700 12px system-ui, sans-serif";
    ctx.fillStyle = DIM;
    ctx.fillText(t.short, startX, rowY + 4);
    for (let i = 0; i < MATCH.stonesPerEnd; i++) {
      const px = startX + 38 + i * 17;
      const left = i < stonesLeft(state, teamIndex);
      ctx.fillStyle = left ? "#aeb9c9" : "rgba(140,155,180,0.25)";
      ctx.beginPath();
      ctx.arc(px, rowY, 6.4, 0, Math.PI * 2);
      ctx.fill();
      if (left) {
        ctx.fillStyle = t.handle;
        roundRect(ctx, px - 5, rowY - 1.8, 10, 3.6, 1.8);
        ctx.fill();
      }
    }
  });
}

const WEIGHT_ZONES = [
  { label: "HOG", toSpeed: 5.75, colour: "#5a6a86" },
  { label: "GUARD", toSpeed: 6.25, colour: "#3f7fbf" },
  { label: "DRAW", toSpeed: 6.95, colour: "#37a06b" },
  { label: "HACK", toSpeed: 7.35, colour: "#c9a227" },
  { label: "TAKE-OUT", toSpeed: 8.6, colour: "#d96c2c" },
  { label: "PEEL", toSpeed: WEIGHT.maxSpeed, colour: "#c62f36" },
];

function drawWeightMeter(ctx, state) {
  const x = 372;
  const y = 662;
  const w = 536;
  const speedToX = (speed) => x + ((speed - WEIGHT.minSpeed)
    / (WEIGHT.maxSpeed - WEIGHT.minSpeed)) * w;
  ctx.textAlign = "center";
  ctx.font = "800 13px system-ui, sans-serif";
  let zoneStart = WEIGHT.minSpeed;
  for (const zone of WEIGHT_ZONES) {
    const zx = speedToX(zoneStart);
    const zw = speedToX(zone.toSpeed) - zx;
    ctx.fillStyle = zone.colour;
    roundRect(ctx, zx + 1, y, zw - 2, 20, 4);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    if (zw > 30) ctx.fillText(zone.label, zx + zw / 2, y + 14.5);
    zoneStart = zone.toSpeed;
  }
  const charging = state.phase === "charging";
  const speed = charging ? chargeSpeed(state.charge) : WEIGHT.drawSpeed;
  const needleX = speedToX(speed);
  ctx.fillStyle = charging ? "#ffffff" : "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.moveTo(needleX - 7, y - 12);
  ctx.lineTo(needleX + 7, y - 12);
  ctx.lineTo(needleX, y - 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(needleX - 1.6, y - 2, 3.2, 24);
  ctx.font = "900 17px system-ui, sans-serif";
  ctx.fillStyle = charging ? GOLD : DIM;
  ctx.fillText(
    charging ? "RELEASE TO DELIVER" : "WEIGHT — hold mouse / SPACE, release to deliver",
    x + w / 2, y - 20);
}

function drawTurnIndicator(ctx, state) {
  const x = 972;
  const y = 662;
  ctx.textAlign = "center";
  ctx.fillStyle = DIM;
  ctx.font = "800 13px system-ui, sans-serif";
  ctx.fillText("TURN  (A / D)", x, y - 20);
  // A curved arrow bending the way the stone will curl.
  const bend = state.aimSpin;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - 52, y + 10);
  ctx.quadraticCurveTo(x, y + 10 + bend * 4, x + 48, y + 10 + bend * 17);
  ctx.stroke();
  const tipY = y + 10 + bend * 17;
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(x + 58, tipY + bend * 3);
  ctx.lineTo(x + 44, tipY - 6);
  ctx.lineTo(x + 44, tipY + 7);
  ctx.closePath();
  ctx.fill();
  ctx.font = "700 13px system-ui, sans-serif";
  ctx.fillStyle = INK;
  const label = Math.abs(bend) < 0.12 ? "straight"
    : bend > 0 ? "curls down-screen" : "curls up-screen";
  ctx.fillText(label, x, y + 40);
}

function drawBottomBar(ctx, state, time) {
  panel(ctx, 12, 632, VIEW.width - 24, 80, 12);
  ctx.textAlign = "left";
  ctx.fillStyle = INK;
  ctx.font = "800 17px system-ui, sans-serif";
  let headline = "";
  let detail = "";
  const lying = lyingCount(state.stones);
  if (state.phase === "title") {
    headline = "A lantern-lit rink, four ends, one hammer.";
    detail = "Mouse aims · hold to set weight · A/D turn · sweep with SPACE";
  } else if (state.phase === "aim") {
    headline = "Aim with the mouse";
    detail = lying
      ? `${TEAMS[lying.team].name} lies ${lying.count} — what is the call, skip?`
      : "House is empty — draw one in, or guard the front";
  } else if (state.phase === "charging") {
    headline = "Setting the weight…";
    detail = "Release to deliver · A/D still adjusts the turn";
  } else if (state.phase === "ai-aim") {
    headline = `Frost Blue calls: ${state.aiPlan ? state.aiPlan.label : "…"}`;
    detail = "Watch her line — you will want it back";
  } else if (state.phase === "running") {
    if (TEAMS[state.turnTeam].isPlayer) {
      headline = state.sweepingNow ? "SWEEPING — straighter and longer!"
        : "SWEEP! Hold SPACE or mouse";
      detail = `${state.lastCall} · sweeping bends the line back and carries it farther`;
    } else {
      headline = state.sweepingNow ? "Frost Blue is sweeping it home"
        : `Frost Blue: ${state.shotSnapshot?.label ?? "stone running"}`;
      detail = state.lastCall;
    }
  } else if (state.phase === "summary") {
    headline = "Counting the end…";
    detail = "Gold rings mark the stones that count";
  } else if (state.phase === "match-end") {
    headline = "Good curling!";
    detail = "Press R or Play again for another match";
  }
  const flashing = state.phase === "running" && TEAMS[state.turnTeam].isPlayer
    && !state.sweepingNow && Math.sin(time * 7) > 0;
  ctx.fillStyle = flashing ? GOLD : INK;
  ctx.fillText(headline, 30, 664);
  ctx.fillStyle = DIM;
  ctx.font = "600 14.5px system-ui, sans-serif";
  ctx.fillText(detail, 30, 690);

  if (["aim", "charging", "ai-aim"].includes(state.phase)) {
    drawWeightMeter(ctx, state);
    drawTurnIndicator(ctx, state);
  } else if (state.phase === "running") {
    drawTurnIndicator(ctx, state);
    ctx.textAlign = "center";
    ctx.fillStyle = state.sweepingNow ? GOLD : DIM;
    ctx.font = "900 24px system-ui, sans-serif";
    ctx.fillText(state.sweepingNow ? "🧹 SWEEPING" : "stone running…", 640, 678);
  }
  ctx.textAlign = "right";
  ctx.fillStyle = DIM;
  ctx.font = "600 12.5px system-ui, sans-serif";
  ctx.fillText("M sound · H help · R restart", VIEW.width - 30, 704);
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const { text, sub } = state.banner;
  ctx.font = "900 34px system-ui, sans-serif";
  const textWidth = ctx.measureText(text).width;
  ctx.font = "600 16px system-ui, sans-serif";
  const subWidth = sub ? ctx.measureText(sub).width : 0;
  const w = Math.max(textWidth, subWidth) + 64;
  const x = (VIEW.width - w) / 2;
  const y = 98;
  panel(ctx, x, y, w, sub ? 76 : 56, 16);
  ctx.textAlign = "center";
  ctx.fillStyle = GOLD;
  ctx.font = "900 34px system-ui, sans-serif";
  ctx.fillText(text, VIEW.width / 2, y + 40);
  if (sub) {
    ctx.fillStyle = INK;
    ctx.font = "600 16px system-ui, sans-serif";
    ctx.fillText(sub, VIEW.width / 2, y + 64);
  }
}

function drawButton(ctx, button, ui) {
  const hover = ui.mouseX >= button.x && ui.mouseX <= button.x + button.w
    && ui.mouseY >= button.y && ui.mouseY <= button.y + button.h;
  const primary = ["play", "next", "again"].includes(button.id);
  ctx.fillStyle = button.selected ? "#8a5a14"
    : primary ? (hover ? "#e8a81c" : "#c98a12")
      : hover ? "rgba(70,95,140,0.95)" : "rgba(30,45,75,0.95)";
  roundRect(ctx, button.x, button.y, button.w, button.h, 12);
  ctx.fill();
  ctx.strokeStyle = button.selected ? GOLD : PANEL_EDGE;
  ctx.lineWidth = button.selected ? 2.6 : 1.4;
  ctx.stroke();
  ctx.fillStyle = primary || button.selected ? "#fff8ea" : INK;
  ctx.font = primary ? "900 22px system-ui, sans-serif"
    : button.w <= 44 ? "800 18px system-ui, sans-serif"
      : "800 16px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(button.label, button.x + button.w / 2, button.y + button.h / 2 + 7);
}

function drawTitlePanel(ctx, state) {
  panel(ctx, 70, 100, 560, 486, 20);
  ctx.textAlign = "left";
  ctx.fillStyle = GOLD;
  ctx.font = "900 44px system-ui, sans-serif";
  ctx.fillText("Lantern & Granite", 104, 162);
  ctx.fillStyle = INK;
  ctx.font = "700 19px system-ui, sans-serif";
  ctx.fillText("Curling under the lanterns — you skip Ember Red", 104, 192);
  ctx.fillStyle = DIM;
  ctx.font = "600 16.5px system-ui, sans-serif";
  const lines = [
    `${MATCH.ends} ends, ${MATCH.stonesPerEnd} stones each. Closest to the button scores;`,
    "only one team scores per end. The hammer is last stone.",
    "",
    "🖱  Mouse aims — the dotted line shows the curl",
    "✊  Hold mouse / SPACE to set weight, release to deliver",
    "↩  A / D puts turn on the stone (it bends late)",
    "🧹  Hold SPACE / mouse while it runs to sweep:",
    "     straighter, longer, and a polished brush trail",
    "⚠  Cross the hog line or the stone is removed",
  ];
  lines.forEach((line, i) => ctx.fillText(line, 104, 230 + i * 23));
  ctx.fillStyle = INK;
  ctx.font = "800 15px system-ui, sans-serif";
  ctx.fillText("FROST BLUE'S SKIP", 104, 448);
}

function drawSummaryPanel(ctx, state) {
  const summary = state.summary;
  if (!summary) return;
  panel(ctx, 70, 140, 470, 368, 20);
  ctx.textAlign = "left";
  ctx.fillStyle = GOLD;
  ctx.font = "900 34px system-ui, sans-serif";
  ctx.fillText(summary.extraEnd ? "Extra end" : `End ${summary.end} counted`, 104, 196);
  ctx.fillStyle = INK;
  ctx.font = "800 24px system-ui, sans-serif";
  if (summary.points > 0) {
    ctx.fillText(
      `${TEAMS[summary.team].name} scores ${summary.points}`,
      104, 240);
    ctx.fillStyle = DIM;
    ctx.font = "600 16.5px system-ui, sans-serif";
    ctx.fillText("Gold-ringed stones are the ones that count —", 104, 272);
    ctx.fillText("every one closer than the opponent's best.", 104, 296);
  } else {
    ctx.fillText("Blank end — nobody scores", 104, 240);
    ctx.fillStyle = DIM;
    ctx.font = "600 16.5px system-ui, sans-serif";
    ctx.fillText("The hammer stays where it was.", 104, 272);
  }
  ctx.fillStyle = INK;
  ctx.font = "900 26px system-ui, sans-serif";
  ctx.fillText(
    `Ember Red ${state.scores[0]} — ${state.scores[1]} Frost Blue`, 104, 348);
  drawHammerIcon(ctx, 116, 386, 1.15);
  ctx.font = "700 17px system-ui, sans-serif";
  ctx.fillStyle = GOLD;
  ctx.fillText(`${TEAMS[summary.nextHammer].name} takes the hammer`, 136, 392);
}

function drawMatchEndPanel(ctx, state) {
  const playerWon = state.scores[0] > state.scores[1];
  panel(ctx, 70, 140, 560, 380, 20);
  ctx.textAlign = "left";
  ctx.fillStyle = GOLD;
  ctx.font = "900 40px system-ui, sans-serif";
  ctx.fillText(playerWon ? "🏆 Ember Red wins!" : "Frost Blue takes it", 104, 204);
  ctx.fillStyle = INK;
  ctx.font = "900 34px system-ui, sans-serif";
  ctx.fillText(
    `Ember Red ${state.scores[0]} — ${state.scores[1]} Frost Blue`, 104, 262);
  ctx.fillStyle = DIM;
  ctx.font = "600 17px system-ui, sans-serif";
  const lines = playerWon
    ? ["The lanterns are lit for you, skip.", "Frost Blue demands a rematch — champion level?"]
    : ["Her draws were buried and her take-outs true.", "Sweep earlier, guard the shot stone, go again."];
  lines.forEach((line, i) => ctx.fillText(line, 104, 308 + i * 27));
}

function drawHelpPanel(ctx) {
  panel(ctx, 360, 130, 560, 430, 20);
  ctx.textAlign = "left";
  ctx.fillStyle = GOLD;
  ctx.font = "900 30px system-ui, sans-serif";
  ctx.fillText("How to curl", 396, 182);
  ctx.fillStyle = INK;
  ctx.font = "600 16.5px system-ui, sans-serif";
  const lines = [
    "Aim: mouse (or ↑ / ↓). The dotted arc is the",
    "predicted line at draw weight, curl included.",
    "",
    "Weight: hold mouse or SPACE — the meter fills",
    "through Guard, Draw, Hack, Take-out, Peel.",
    "Release to deliver. The call matches the shot.",
    "",
    "Turn: A / D. More turn bends the stone later",
    "and harder. Sweeping straightens it back out.",
    "",
    "Sweep: hold SPACE or mouse while your stone",
    "runs. It travels farther and curls less.",
    "",
    "Rules: cross the hog line or be removed;",
    "stones through the back or sides are out.",
    "Closest team scores, one per counting stone.",
    "No score, no hammer change. Tie after four",
    "ends? An extra end decides it.",
  ];
  lines.forEach((line, i) => ctx.fillText(line, 396, 214 + i * 20));
}

export function drawHud(ctx, state, ui, time) {
  drawMatchStatus(ctx, state);
  drawScoreboard(ctx, state);
  drawTurnAndStones(ctx, state);
  drawBottomBar(ctx, state, time);
  drawBanner(ctx, state);
  if (state.phase === "title") drawTitlePanel(ctx, state);
  if (state.phase === "summary") drawSummaryPanel(ctx, state);
  if (state.phase === "match-end") drawMatchEndPanel(ctx, state);
  if (ui.showHelp) drawHelpPanel(ctx);
  for (const button of getButtons(state, ui)) drawButton(ctx, button, ui);
}
