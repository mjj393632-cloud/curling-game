// Deterministic scene setups for screenshots and demos, reached with
// ?shot=cover|aim|sweep|score. Each builds a real mid-match position and,
// where a stone is running, steps the real physics with sweeping held so
// the brush trail and sweepers are exactly what play produces — then the
// scene is frozen for the camera. Harmless in normal play: no query, no-op.

import { makeStone } from "./physics.js";
import { deliverStone, updateMatch, setBanner } from "./match.js";

function placeStone(state, team, x, y, angle = 0.4) {
  const stone = makeStone(team, x, y);
  stone.angle = angle;
  stone.trailAlpha = 0;
  state.stones.push(stone);
  return stone;
}

function setContext(state, context) {
  Object.assign(state, context);
  state.banner = null;
  state.countingIds = [];
}

// Decorative position behind the title panel, so the first screen already
// shows a house worth arguing about.
export function seedTitlePosition(state) {
  state.stones = [];
  placeStone(state, 1, 16.55, 0.3, 0.9);
  placeStone(state, 0, 17.2, -0.55, -0.4);
  placeStone(state, 0, 13.7, 0.15, 0.2);
  placeStone(state, 1, 15.95, -1.0, 1.4);
  placeStone(state, 1, 14.15, 1.15, -1.1);
  placeStone(state, 0, 17.95, 0.8, 0.6);
}

// Run the delivered stone forward with sweepers working until it reaches
// targetX, then freeze the scene mid-shot.
function runStoneTo(state, targetX) {
  for (let step = 0; step < 60 * 12; step++) {
    // Sweepers start work as the stone nears the hog line, as in real play.
    state.sweepHeld = Boolean(state.currentStone && state.currentStone.x > 10.1);
    updateMatch(state, 1 / 60);
    if (!state.currentStone || state.currentStone.x >= targetX) break;
  }
  state.frozen = true;
}

function coverScene(state) {
  // End 3, Ember Red up 4-3 with the hammer, drawing against shot stone.
  setContext(state, {
    end: 3, extraEnd: false, scores: [4, 3],
    endScores: [[3, 1], [0, 3]], hammer: 0, turnTeam: 0,
    stonesThrown: [2, 3], phase: "aim", difficulty: 1,
  });
  state.stones = [];
  placeStone(state, 1, 16.55, 0.28, 0.9);   // blue shot stone
  placeStone(state, 0, 17.15, -0.55, -0.4); // red second
  placeStone(state, 1, 15.9, -0.95, 1.4);
  placeStone(state, 0, 14.0, 0.6, 0.2);     // red guard, off the line
  placeStone(state, 1, 14.1, -1.15, -1.1);  // blue corner guard
  placeStone(state, 0, 17.9, 0.75, 0.6);
  placeStone(state, 1, 15.2, 1.35, 2.0);
  state.aimSpin = 0.55;
  deliverStone(state, -0.045, 6.65, 0.55);
  runStoneTo(state, 12.95);
  setBanner(state, "Sweep! Sweep!",
    "Ember Red drawing for shot — Frost Blue lies 1", 99);
}

function aimScene(state) {
  // End 2: blue lies shot behind red's guard; the take-out is on and the
  // weight meter is wound up to prove it.
  setContext(state, {
    end: 2, extraEnd: false, scores: [2, 0],
    endScores: [[2], [0]], hammer: 1, turnTeam: 0,
    stonesThrown: [2, 2], phase: "charging", difficulty: 1,
  });
  state.stones = [];
  placeStone(state, 1, 16.72, 0.18, 0.9);
  placeStone(state, 0, 13.65, -0.85, 0.2);
  placeStone(state, 1, 17.5, 0.85, 1.4);
  placeStone(state, 0, 15.95, -1.05, -0.4);
  placeStone(state, 1, 14.2, 1.2, -1.1);
  state.aimAngle = -0.016;
  state.aimSpin = 0.55;
  state.charge = 0.74;
  state.frozen = true;
  setBanner(state, "The take-out is on",
    "Frost Blue lies 1 — Ember Red winds up the weight", 99);
}

function sweepScene(state) {
  // Last stone of a tied fourth end, sweepers working it home.
  setContext(state, {
    end: 4, extraEnd: false, scores: [4, 4],
    endScores: [[2, 0, 2], [0, 3, 1]], hammer: 0, turnTeam: 0,
    stonesThrown: [5, 5], phase: "aim", difficulty: 1,
  });
  state.stones = [];
  placeStone(state, 1, 16.6, -0.3, 0.9);
  placeStone(state, 0, 17.2, 0.5, -0.4);
  placeStone(state, 1, 15.85, 0.9, 1.4);
  placeStone(state, 0, 13.8, 1.05, 0.2);
  placeStone(state, 1, 14.2, -1.2, -1.1);
  placeStone(state, 0, 18.1, -0.7, 0.6);
  state.aimSpin = -0.55;
  deliverStone(state, 0.04, 6.6, -0.55);
  runStoneTo(state, 14.55);
  setBanner(state, "Last stone of the end!",
    "Tied 4–4 — sweep it home, skip", 99);
}

function scoreScene(state) {
  // End 3 counted: Ember Red scores two, gold rings on the counting stones.
  setContext(state, {
    end: 3, extraEnd: false, scores: [6, 3],
    endScores: [[3, 1, 2], [0, 3, 0]], hammer: 1, turnTeam: 0,
    stonesThrown: [6, 6], phase: "summary", difficulty: 1,
  });
  state.stones = [];
  const countingA = placeStone(state, 0, 16.55, 0.25, -0.4);
  const countingB = placeStone(state, 0, 17.25, -0.5, 0.7);
  placeStone(state, 1, 15.95, -1.0, 1.4);
  placeStone(state, 1, 17.9, 0.8, 0.9);
  placeStone(state, 0, 13.7, 0.1, 0.2);
  placeStone(state, 1, 14.15, 1.15, -1.1);
  placeStone(state, 0, 18.0, -1.15, 1.9);
  state.countingIds = [countingA.id, countingB.id];
  state.summary = { end: 3, extraEnd: false, team: 0, points: 2, nextHammer: 1 };
  state.frozen = true;
}

export function applyShotScene(state, name) {
  const scenes = {
    cover: coverScene,
    aim: aimScene,
    sweep: sweepScene,
    score: scoreScene,
  };
  if (scenes[name]) scenes[name](state);
  return Boolean(scenes[name]);
}
