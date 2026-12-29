// Lantern & Granite — boot, main loop, and wiring. Input intents become
// match actions here; match events become sound; each frame draws the rink,
// trails, stones, curlers, and HUD in that order.

import { VIEW, SHEET, STONE_RADIUS, TEAMS, WEIGHT, toWorldX, toWorldY } from "./config.js";
import {
  createMatch, startMatch, deliverStone, advanceFromSummary,
  updateMatch, chargeSpeed,
} from "./match.js";
import { predictStop, clamp, stoneSpeed } from "./physics.js";
import { lyingCount } from "./scoring.js";
import { drawRink } from "./sheet-render.js";
import {
  drawStone, drawBrushTrail, drawSweepers, drawDeliverer, drawSkip,
  drawAimArc, drawIceDust,
} from "./stone-render.js";
import { drawHud, getButtons } from "./hud.js";
import { createInput, isSweepKeyHeld } from "./input.js";
import { RinkAudio } from "./audio.js";
import { applyShotScene, seedTitlePosition } from "./shots.js";

const canvas = document.getElementById("game");
const statusLine = document.getElementById("status");
const ctx = canvas.getContext("2d");
const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
canvas.width = VIEW.width * pixelRatio;
canvas.height = VIEW.height * pixelRatio;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get("seed")) || 20261229;
const state = createMatch(seed);
seedTitlePosition(state);
const shotName = params.get("shot");
if (shotName) applyShotScene(state, shotName);

const audio = new RinkAudio();
const ui = { showHelp: false, muted: false, mouseX: 0, mouseY: 0 };

function handleButton(id) {
  audio.ensureStarted();
  audio.uiClick();
  if (id === "play" || id === "again") startMatch(state);
  else if (id === "next") advanceFromSummary(state);
  else if (id.startsWith("difficulty-")) state.difficulty = Number(id.slice(-1));
  else if (id === "sound") {
    ui.muted = !ui.muted;
    audio.setMuted(ui.muted);
  } else if (id === "help" || id === "close-help") ui.showHelp = !ui.showHelp;
  else if (id === "restart") {
    state.phase = "title";
    state.frozen = false;
    seedTitlePosition(state);
  }
}

function buttonAt(x, y) {
  return getButtons(state, ui).find((button) =>
    x >= button.x && x <= button.x + button.w
    && y >= button.y && y <= button.y + button.h);
}

function beginCharge() {
  if (state.phase !== "aim") return;
  audio.ensureStarted();
  state.phase = "charging";
  state.charge = 0;
}

function releaseDelivery() {
  if (state.phase !== "charging") return;
  deliverStone(state, state.aimAngle, chargeSpeed(state.charge), state.aimSpin);
}

const input = createInput(canvas, {
  onPointerMove(x, y) {
    ui.mouseX = x;
    ui.mouseY = y;
    if (state.phase === "aim" || state.phase === "charging") {
      const worldX = toWorldX(x);
      const worldY = toWorldY(y);
      if (worldX > SHEET.hackX + 1.5) {
        state.aimAngle = clamp(
          Math.atan2(worldY, worldX - SHEET.hackX), -0.085, 0.085);
      }
    }
  },
  onPointerDown(x, y) {
    audio.ensureStarted();
    const button = buttonAt(x, y);
    if (button) {
      handleButton(button.id);
      return;
    }
    if (ui.showHelp) return;
    beginCharge();
  },
  onPointerUp() {
    releaseDelivery();
  },
  onKeyDown(key) {
    audio.ensureStarted();
    if (key === "m") handleButton("sound");
    else if (key === "h") ui.showHelp = !ui.showHelp;
    else if (key === "escape") {
      if (ui.showHelp) ui.showHelp = false;
      else if (state.phase === "charging") state.phase = "aim";
    } else if (key === "r" && state.phase !== "title") startMatch(state);
    else if (key === " " || key === "enter") {
      if (state.phase === "title") startMatch(state);
      else if (state.phase === "summary") advanceFromSummary(state);
      else if (state.phase === "match-end") startMatch(state);
      else if (key === " ") beginCharge();
    } else if (["1", "2", "3"].includes(key) && state.phase === "title") {
      state.difficulty = Number(key) - 1;
    }
  },
  onKeyUp(key) {
    if (key === " ") releaseDelivery();
  },
});

function applyHeldKeys(dt) {
  if (state.phase !== "aim" && state.phase !== "charging") return;
  if (input.keys.has("a") || input.keys.has("arrowleft")) {
    state.aimSpin = clamp(state.aimSpin - dt * 1.5, -1, 1);
  }
  if (input.keys.has("d") || input.keys.has("arrowright")) {
    state.aimSpin = clamp(state.aimSpin + dt * 1.5, -1, 1);
  }
  if (input.keys.has("arrowup") || input.keys.has("w")) {
    state.aimAngle = clamp(state.aimAngle - dt * 0.045, -0.085, 0.085);
  }
  if (input.keys.has("arrowdown") || input.keys.has("s")) {
    state.aimAngle = clamp(state.aimAngle + dt * 0.045, -0.085, 0.085);
  }
}

function presentEvents() {
  for (const event of state.events) {
    if (event.type === "delivery") audio.deliveryWhoosh();
    else if (event.type === "clack") audio.stoneClack(event.strength);
    else if (event.type === "takeout") audio.crowdSwell();
    else if (event.type === "score" && event.points > 0) {
      audio.scoreChime(event.points);
      if (event.team === 0) audio.crowdSwell();
    } else if (event.type === "match-end" && state.scores[0] > state.scores[1]) {
      audio.scoreChime(4);
      audio.crowdSwell();
    }
  }
  state.events.length = 0;
  const fastest = Math.max(0, ...state.stones
    .filter((stone) => stone.inPlay && stone.moving)
    .map(stoneSpeed));
  audio.updateStoneRumble(fastest, state.sweepingNow);
}

function aimPrediction() {
  const speed = state.phase === "charging"
    ? chargeSpeed(state.charge)
    : state.phase === "ai-aim" && state.aiPlan
      ? state.aiPlan.speed
      : WEIGHT.drawSpeed;
  const spin = state.phase === "ai-aim" && state.aiPlan
    ? state.aiPlan.spin : state.aimSpin;
  const predicted = predictStop(
    SHEET.hackX, 0,
    Math.cos(state.aimAngle) * speed,
    Math.sin(state.aimAngle) * speed,
    spin);
  let contact = null;
  const path = [];
  for (const point of predicted.path) {
    path.push(point);
    const hit = state.stones.find((stone) => stone.inPlay
      && Math.hypot(stone.x - point.x, stone.y - point.y) < STONE_RADIUS * 2);
    if (hit) {
      contact = point;
      break;
    }
  }
  return { path, contact, stop: { x: predicted.x, y: predicted.y } };
}

let lastStatus = "";
function updateStatusLine() {
  const lying = lyingCount(state.stones);
  const text = state.banner
    ? `${state.banner.text} ${state.banner.sub}`
    : `End ${state.end}. Ember Red ${state.scores[0]}, Frost Blue ${state.scores[1]}. `
      + (lying ? `${TEAMS[lying.team].name} lies ${lying.count}.` : "House empty.");
  if (text !== lastStatus) {
    lastStatus = text;
    statusLine.textContent = text;
  }
}

function render() {
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  drawRink(ctx, state.time);
  for (const stone of state.stones) drawBrushTrail(ctx, stone);
  if (["aim", "charging", "ai-aim"].includes(state.phase)) {
    const prediction = aimPrediction();
    drawAimArc(ctx, prediction.path, prediction.contact, prediction.stop);
  }
  drawSkip(ctx, state, state.time);
  const ordered = [...state.stones].sort((a, b) => a.y - b.y);
  for (const stone of ordered) {
    drawStone(ctx, stone, state.time, state.countingIds.includes(stone.id));
  }
  drawDeliverer(ctx, state, state.time);
  drawSweepers(ctx, state.currentStone, state.sweepingNow, state.time);
  drawIceDust(ctx, state.particles);
  drawHud(ctx, state, ui, state.time);
  updateStatusLine();
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (!state.frozen) {
    applyHeldKeys(dt);
    state.sweepHeld = isSweepKeyHeld(input);
    updateMatch(state, dt);
    presentEvents();
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test and demo hooks: drive a match without synthetic pointer events.
window.__lanternGranite = {
  state,
  startMatch: () => startMatch(state),
  deliver: (angle, speed, spin) => deliverStone(state, angle, speed, spin),
  advance: () => advanceFromSummary(state),
  fastForward: (seconds) => {
    const steps = Math.round(seconds * 60);
    for (let i = 0; i < steps; i++) updateMatch(state, 1 / 60);
    state.events.length = 0;
  },
  snapshot: () => ({
    phase: state.phase,
    end: state.end,
    scores: [...state.scores],
    hammer: state.hammer,
    turnTeam: state.turnTeam,
    stonesThrown: [...state.stonesThrown],
    stonesInPlay: state.stones.filter((stone) => stone.inPlay).length,
    lying: lyingCount(state.stones),
  }),
};
