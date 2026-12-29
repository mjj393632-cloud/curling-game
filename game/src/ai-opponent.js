// The Frost Blue skip. She does not follow a script: she lists the shots a
// skip would call — draws, guards, freezes, take-outs, peels — simulates
// each one on a clone of the position with the real physics, scores the
// position it leaves, and plays the best with a little human error.
// Difficulty is only the size of that error.

import { SHEET, WEIGHT } from "./config.js";
import { predictStop, simulateShot, clamp } from "./physics.js";
import { lyingCount, distanceToButton, isInHouse } from "./scoring.js";
import { bellError } from "./rng.js";

export const DIFFICULTIES = [
  { name: "Club night", speedError: 0.028, angleError: 0.0045 },
  { name: "League", speedError: 0.016, angleError: 0.0026 },
  { name: "Champion", speedError: 0.008, angleError: 0.0013 },
];

// Speed that stops a straight, uncurled stone at targetX (friction integral,
// nudged for the curl the shot will carry).
function speedToStopAt(targetX) {
  const distance = Math.max(1, targetX - SHEET.hackX);
  return Math.sqrt(2 * 1.3 * distance) * 1.005;
}

// Aim angle + spin so a stone delivered at `speed` finishes near (tx, ty):
// solve by trying both turns and walking the aim point sideways until the
// predicted stop lands on the target.
function solveDelivery(tx, ty, speed, preferredSpin) {
  let best = null;
  for (const spin of [preferredSpin, -preferredSpin]) {
    let aimY = ty;
    for (let iteration = 0; iteration < 5; iteration++) {
      const angle = Math.atan2(aimY, tx - SHEET.hackX);
      const stop = predictStop(
        SHEET.hackX, 0,
        Math.cos(angle) * speed, Math.sin(angle) * speed, spin,
      );
      const error = ty - stop.y;
      aimY += error * 0.9;
      const miss = Math.hypot(stop.x - tx, stop.y - ty);
      if (!best || miss < best.miss) best = { angle, speed, spin, miss };
      if (Math.abs(error) < 0.01) break;
    }
  }
  return best;
}

function drawCandidate(tx, ty, label) {
  const speed = speedToStopAt(tx);
  const shot = solveDelivery(tx, ty, speed, ty >= 0 ? 0.55 : -0.55);
  return { ...shot, label };
}

function takeoutCandidate(target, label, extraSpeed = 1.15) {
  // Hit weight: arrive at the target still travelling, aiming through its
  // centre with the turn that curls onto it.
  const speed = Math.min(WEIGHT.maxSpeed,
    Math.sqrt(2 * 1.3 * (target.x - SHEET.hackX) + extraSpeed * extraSpeed * 6));
  const shot = solveDelivery(target.x, target.y, speed,
    target.y >= 0 ? 0.4 : -0.4);
  // Hit weight overshoots the target on purpose; the stop-point miss that
  // solveDelivery reports is not a miss for a take-out.
  return { ...shot, label, miss: 0 };
}

// How good is this position for `team`, if the end stopped here? Points are
// king; then shot stone, guards, and stones buried where they are hard to
// remove. A guard in front of your own counting stone is worth real money.
export function evaluatePosition(stones, team, stonesLeftForTeam) {
  const lying = lyingCount(stones);
  let score = 0;
  if (lying) {
    score += (lying.team === team ? 1 : -1) * (10 + lying.count * 6);
  }
  for (const stone of stones) {
    if (!stone.inPlay) continue;
    const mine = stone.team === team;
    const dist = distanceToButton(stone);
    if (isInHouse(stone)) {
      score += (mine ? 1 : -1) * Math.max(0, 2.2 - dist) * 1.6;
    } else if (stone.x > SHEET.hogX && stone.x < SHEET.teeX - 1.2) {
      // A guard: valuable if it covers a counting stone of the same colour,
      // a nuisance if it covers the opponent's.
      const covered = stones.some((other) => other.inPlay
        && other.team === stone.team && isInHouse(other)
        && Math.abs(other.y - stone.y) < 0.55 && other.x > stone.x);
      score += (mine ? 1 : -1) * (covered ? 2.4 : 0.7);
    }
  }
  // With the hammer still to come, lying one is not as urgent.
  if (stonesLeftForTeam > 0 && lying && lying.team !== team) score += 1.5;
  return score;
}

export function listCandidateShots(stones, team) {
  const candidates = [];
  const opponents = stones.filter((s) => s.inPlay && s.team !== team);
  const mine = stones.filter((s) => s.inPlay && s.team === team);
  const lying = lyingCount(stones);

  // Draws: button, and either side of it to hide behind guards.
  candidates.push(drawCandidate(SHEET.teeX, 0, "Draw to the button"));
  candidates.push(drawCandidate(SHEET.teeX - 0.35, 0.75, "Draw to the four-foot"));
  candidates.push(drawCandidate(SHEET.teeX - 0.35, -0.75, "Draw to the four-foot"));
  candidates.push(drawCandidate(SHEET.teeX + 0.55, 0.45, "Draw behind cover"));
  candidates.push(drawCandidate(SHEET.teeX + 0.55, -0.45, "Draw behind cover"));

  // Guards: centre and corner, protecting what is lying.
  candidates.push(drawCandidate(13.6, 0, "Centre guard"));
  candidates.push(drawCandidate(13.9, 0.95, "Corner guard"));
  candidates.push(drawCandidate(13.9, -0.95, "Corner guard"));

  // Take-outs on every opponent stone that matters, plus a softer hit.
  for (const target of opponents) {
    if (isInHouse(target) || (target.x > SHEET.hogX && target.x < SHEET.teeX)) {
      candidates.push(takeoutCandidate(target,
        isInHouse(target) ? "Take-out" : "Peel the guard", 1.5));
      candidates.push(takeoutCandidate(target, "Hit and stay", 0.55));
    }
  }

  // Freeze onto the opponent's shot stone when it is lying.
  if (lying && lying.team !== team) {
    const shotStone = opponents
      .filter(isInHouse)
      .sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];
    if (shotStone) {
      candidates.push(drawCandidate(
        shotStone.x - 0.42, shotStone.y, "Freeze to shot stone"));
    }
  }

  // If we lie shot behind our own guard, draw another one in.
  if (lying && lying.team === team && mine.length > 0) {
    candidates.push(drawCandidate(SHEET.teeX - 0.8, 0, "Draw for two"));
  }
  return candidates;
}

// Pick and humanise the AI's delivery. Returns angle, speed, spin, label.
export function chooseAiShot(stones, team, stonesLeftForTeam, difficulty, rng) {
  const candidates = listCandidateShots(stones, team);
  let best = null;
  for (const candidate of candidates) {
    const result = simulateShot(
      stones, team, candidate.angle, candidate.speed, candidate.spin);
    let value = evaluatePosition(result, team, stonesLeftForTeam - 1);
    // Prefer the called shot to actually be the shot that happens: a wild
    // take-out that luckily scores in simulation is not a plan.
    value -= candidate.miss * 0.4;
    if (!best || value > best.value) best = { ...candidate, value };
  }
  const level = DIFFICULTIES[difficulty] ?? DIFFICULTIES[1];
  return {
    angle: best.angle + bellError(rng) * level.angleError,
    speed: clamp(best.speed * (1 + bellError(rng) * level.speedError),
      WEIGHT.minSpeed, WEIGHT.maxSpeed),
    spin: best.spin,
    label: best.label,
  };
}
