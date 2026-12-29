// Match flow: ends, turns, the hammer, deliveries, sweeping, hog-line and
// out-of-play rulings, end scoring, and the banners that call the game.
// Rendering and sound live elsewhere; this file only moves the game along
// and queues events ("clack", "score", ...) for the caller to present.

import { SHEET, MATCH, TEAMS, WEIGHT, weightCallForStopX } from "./config.js";
import {
  makeStone, stepStones, anyStoneMoving, applyHogRule, predictStop, clamp,
} from "./physics.js";
import { scoreEnd, nextHammer, lyingCount } from "./scoring.js";
import { chooseAiShot } from "./ai-opponent.js";
import { makeRng } from "./rng.js";

export function createMatch(seed = 20261229) {
  return {
    phase: "title", // title | aim | charging | running | ai-aim | summary | match-end
    stones: [],
    end: 1,
    extraEnd: false,
    scores: [0, 0],
    endScores: [[], []],       // points per finished end, by team
    hammer: 0,                  // team with last stone this end
    turnTeam: 0,
    stonesThrown: [0, 0],
    currentStone: null,
    aimAngle: 0,
    aimSpin: 0.55,
    charge: 0,                  // 0..1 weight meter
    sweepHeld: false,
    sweepingNow: false,
    aiPlan: null,
    aiTimer: 0,
    banner: null,               // { text, sub, secondsLeft }
    lastCall: "",               // weight call of the stone in flight
    countingIds: [],
    difficulty: 1,
    rng: makeRng(seed),
    events: [],
    particles: [],
    time: 0,
    shotSnapshot: null,         // in-play counts before the shot, for calls
    summary: null,
  };
}

export function stonesLeft(state, team) {
  return MATCH.stonesPerEnd - state.stonesThrown[team];
}

export function setBanner(state, text, sub = "", seconds = 2.6) {
  state.banner = { text, sub, secondsLeft: seconds };
}

export function startMatch(state) {
  state.scores = [0, 0];
  state.endScores = [[], []];
  state.end = 1;
  state.extraEnd = false;
  state.hammer = 0; // the player opens with the hammer
  startEnd(state);
}

export function startEnd(state) {
  state.stones = [];
  state.stonesThrown = [0, 0];
  state.currentStone = null;
  state.countingIds = [];
  state.summary = null;
  state.turnTeam = 1 - state.hammer; // without hammer throws first
  setBanner(state,
    state.extraEnd ? "Extra end" : `End ${state.end} of ${MATCH.ends}`,
    `${TEAMS[state.hammer].name} has the hammer — last stone`,
    2.8);
  beginTurn(state);
}

function beginTurn(state) {
  state.charge = 0;
  state.sweepHeld = false;
  state.sweepingNow = false;
  if (TEAMS[state.turnTeam].isPlayer) {
    state.phase = "aim";
    state.aimAngle = 0;
  } else {
    state.phase = "ai-aim";
    state.aiTimer = 1.25;
    state.aiPlan = chooseAiShot(
      state.stones, state.turnTeam,
      stonesLeft(state, state.turnTeam), state.difficulty, state.rng);
    state.aimAngle = state.aiPlan.angle;
    state.aimSpin = state.aiPlan.spin;
  }
}

// Release a stone from the hack. Used by the player, the AI, and test hooks.
export function deliverStone(state, angle, speed, spin) {
  const stone = makeStone(state.turnTeam, SHEET.hackX, 0);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.moving = true;
  state.stones.push(stone);
  state.currentStone = stone;
  state.stonesThrown[state.turnTeam]++;
  state.phase = "running";
  const predicted = predictStop(SHEET.hackX, 0, stone.vx, stone.vy, spin);
  state.lastCall = weightCallForStopX(predicted.x, speed);
  state.shotSnapshot = {
    inPlayByTeam: [0, 1].map((team) =>
      state.stones.filter((s) => s.inPlay && s.team === team && s !== stone).length),
    label: state.aiPlan && !TEAMS[state.turnTeam].isPlayer
      ? state.aiPlan.label : "",
  };
  state.events.push({ type: "delivery" });
  return stone;
}

export function chargeSpeed(charge) {
  return WEIGHT.minSpeed + charge * (WEIGHT.maxSpeed - WEIGHT.minSpeed);
}

// Should the AI's sweepers be working? Sweep a draw that is dying short of
// the house, or any stone in danger of hogging; never sweep a take-out.
function aiShouldSweep(state) {
  const stone = state.currentStone;
  if (!stone || !stone.moving || !state.aiPlan) return false;
  if (/take-out|peel|hit/i.test(state.aiPlan.label)) return false;
  const stop = predictStop(stone.x, stone.y, stone.vx, stone.vy, stone.spin);
  const targetX = /guard/i.test(state.aiPlan.label) ? 13.7 : SHEET.teeX - 0.2;
  return stop.x < targetX - 0.25 && stone.x > SHEET.hogX - 2.5;
}

function finishShot(state) {
  const stone = state.currentStone;
  const hogged = stone ? applyHogRule(stone) : false;
  const removedOpponent = state.shotSnapshot
    ? state.shotSnapshot.inPlayByTeam[1 - state.turnTeam]
      - state.stones.filter((s) => s.inPlay && s.team !== state.turnTeam).length
    : 0;
  const lying = lyingCount(state.stones);
  const teamName = TEAMS[state.turnTeam].name;

  if (hogged) {
    setBanner(state, "Hogged!", "The stone never crossed the hog line — removed", 2.4);
    state.events.push({ type: "hogged" });
  } else if (removedOpponent > 0) {
    setBanner(state,
      removedOpponent > 1 ? "Double take-out!" : "Take-out!",
      lying
        ? `${TEAMS[lying.team].name} lies ${lying.count}`
        : "The house is cleared",
      2.4);
    state.events.push({ type: "takeout", count: removedOpponent });
  } else if (stone && !stone.inPlay) {
    setBanner(state, "Through the house", `${teamName}'s stone slides out the back`, 2.2);
  } else if (lying) {
    setBanner(state,
      `${TEAMS[lying.team].name} lies ${lying.count}`,
      stonesLeft(state, 0) + stonesLeft(state, 1) > 0
        ? `${TEAMS[1 - state.turnTeam].name} to play` : "",
      2.0);
  } else {
    setBanner(state, "Blank house", `${teamName} leaves nothing counting`, 2.0);
  }
  state.currentStone = null;
  state.aiPlan = null;

  const endOver = stonesLeft(state, 0) === 0 && stonesLeft(state, 1) === 0;
  if (endOver) {
    finishEnd(state);
  } else {
    state.turnTeam = 1 - state.turnTeam;
    beginTurn(state);
  }
}

function finishEnd(state) {
  const result = scoreEnd(state.stones);
  state.countingIds = result.countingIds;
  if (result.points > 0) {
    state.scores[result.team] += result.points;
    state.endScores[result.team].push(result.points);
    state.endScores[1 - result.team].push(0);
  } else {
    state.endScores[0].push(0);
    state.endScores[1].push(0);
  }
  state.summary = {
    end: state.end,
    extraEnd: state.extraEnd,
    team: result.team,
    points: result.points,
    nextHammer: nextHammer(state.hammer, result),
  };
  state.phase = "summary";
  state.events.push({ type: "score", points: result.points, team: result.team });
}

// From the end summary: next end, an extra end on a tie, or the result.
export function advanceFromSummary(state) {
  const tied = state.scores[0] === state.scores[1];
  const lastEnd = state.extraEnd || state.end >= MATCH.ends;
  if (lastEnd && !tied) {
    state.phase = "match-end";
    state.events.push({ type: "match-end" });
    return;
  }
  state.hammer = state.summary.nextHammer;
  if (lastEnd && tied) {
    state.extraEnd = true;
  } else {
    state.end++;
  }
  startEnd(state);
}

// One frame of game time. dt is real seconds; physics runs in fixed slices.
export function updateMatch(state, dt) {
  state.time += dt;
  if (state.banner) {
    state.banner.secondsLeft -= dt;
    if (state.banner.secondsLeft <= 0) state.banner = null;
  }
  for (const particle of state.particles) {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const stone of state.stones) {
    if (stone.trailAlpha > 0 && !stone.moving) {
      stone.trailAlpha = Math.max(0, stone.trailAlpha - dt * 0.12);
    }
  }

  if (state.phase === "charging") {
    state.charge = clamp(state.charge + dt / 1.55, 0, 1);
  }

  if (state.phase === "ai-aim") {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0 && state.aiPlan) {
      deliverStone(state, state.aiPlan.angle, state.aiPlan.speed, state.aiPlan.spin);
    }
  }

  if (state.phase === "running") {
    const stone = state.currentStone;
    state.sweepingNow = Boolean(stone && stone.moving && stone.inPlay
      && (TEAMS[state.turnTeam].isPlayer ? state.sweepHeld : aiShouldSweep(state)));
    const slices = Math.max(1, Math.round(dt / (1 / 240)));
    const sliceDt = dt / slices;
    for (let i = 0; i < slices; i++) {
      const collisions = stepStones(
        state.stones, sliceDt,
        state.sweepingNow && stone ? stone.id : -1);
      for (const hit of collisions) {
        state.events.push({ type: "clack", strength: hit.strength });
        spawnIceDust(state, hit.x, hit.y, hit.strength);
      }
    }
    if (stone && stone.moving && state.sweepingNow) {
      stone.trail.push({ x: stone.x, y: stone.y });
      if (stone.trail.length > 260) stone.trail.shift();
      stone.trailAlpha = 1;
    }
    if (!anyStoneMoving(state.stones)) finishShot(state);
  } else {
    state.sweepingNow = false;
  }
}

function spawnIceDust(state, x, y, strength) {
  const count = Math.round(4 + strength * 14);
  for (let i = 0; i < count; i++) {
    const angle = state.rng() * Math.PI * 2;
    const speed = 0.3 + state.rng() * 1.1 * (0.4 + strength);
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.35 + state.rng() * 0.4,
      size: 1 + state.rng() * 2.2,
    });
  }
}
