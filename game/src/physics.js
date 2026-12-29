// Stone physics: sliding friction, curl from the turn put on the stone,
// stone-on-stone collisions, and the out-of-play lines. Pure functions over
// plain stone objects so the AI can clone a position and simulate shots.

import {
  SHEET, STONE_RADIUS, FRICTION, SWEPT_FRICTION, SWEPT_CURL,
  CURL_STRENGTH, RESTITUTION, STOP_SPEED,
} from "./config.js";

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x, y,
    vx: 0, vy: 0,
    spin: 0,          // -1 (out-turn) .. 1 (in-turn); bends the path
    angle: 0,         // handle rotation, purely visual
    moving: false,
    inPlay: true,
    touchedStone: false, // for the hog-line rule
    trail: [],        // recent positions, for the brush trail
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s, trail: [] }));
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function anyStoneMoving(stones) {
  return stones.some((s) => s.inPlay && s.moving);
}

// Curl grows as a stone slows: a fast take-out runs nearly straight, a draw
// bends late. Sweeping warms the ice, so the stone runs straighter and longer.
function curlAcceleration(stone, sweeping) {
  const speed = stoneSpeed(stone);
  if (speed < 0.05 || stone.spin === 0) return { ax: 0, ay: 0 };
  const grip = 1 - speed / (speed + 2.6);            // 0 fast -> 1 crawling
  const magnitude = stone.spin * CURL_STRENGTH * (0.25 + 0.95 * grip)
    * (sweeping ? SWEPT_CURL : 1);
  // Perpendicular to travel; positive spin curls toward +y when moving +x.
  const px = -stone.vy / speed;
  const py = stone.vx / speed;
  return { ax: px * magnitude, ay: py * magnitude };
}

// Advance every stone by dt. `sweepingStoneId` is the one stone being swept
// (only the delivered stone is ever swept). Returns collision events so the
// caller can play clacks and spark a little ice dust.
export function stepStones(stones, dt, sweepingStoneId = -1) {
  const collisions = [];
  for (const stone of stones) {
    if (!stone.inPlay || !stone.moving) continue;
    const sweeping = stone.id === sweepingStoneId;
    const speed = stoneSpeed(stone);
    if (speed <= STOP_SPEED) {
      stone.vx = 0; stone.vy = 0; stone.moving = false;
      continue;
    }
    const curl = curlAcceleration(stone, sweeping);
    const friction = FRICTION * (sweeping ? SWEPT_FRICTION : 1);
    stone.vx += (curl.ax - (stone.vx / speed) * friction) * dt;
    stone.vy += (curl.ay - (stone.vy / speed) * friction) * dt;
    // Friction alone must never reverse a stone.
    if (stoneSpeed(stone) <= STOP_SPEED && speed < friction * dt * 2) {
      stone.vx = 0; stone.vy = 0; stone.moving = false;
      continue;
    }
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.angle += stone.spin * dt * 1.5;
    if (stone.x - STONE_RADIUS > SHEET.backX
      || Math.abs(stone.y) - STONE_RADIUS > SHEET.halfWidth) {
      stone.inPlay = false;
      stone.moving = false;
      stone.vx = 0; stone.vy = 0;
    }
  }

  // Equal-mass elastic collisions with a whisper of energy loss.
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (!a.inPlay) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (!b.inPlay) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = STONE_RADIUS * 2;
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (closing <= 0) continue;
      const impulse = ((1 + RESTITUTION) / 2) * closing;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = stoneSpeed(a) > STOP_SPEED;
      b.moving = stoneSpeed(b) > STOP_SPEED;
      a.touchedStone = true;
      b.touchedStone = true;
      // A struck stone picks up a little of the shooter's turn.
      b.spin = clamp(b.spin + a.spin * 0.25, -1, 1);
      collisions.push({
        x: (a.x + b.x) / 2, y: (a.y + b.y) / 2,
        strength: Math.min(1, closing / 4),
        shooterTeam: a.moving || stoneSpeed(a) > 0.2 ? a.team : b.team,
      });
    }
  }
  return collisions;
}

export function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

// Simulate a lone stone (no collisions) to predict where a delivery stops.
// Used for the aim arc, the weight call, and the AI's sweep decisions.
export function predictStop(x, y, vx, vy, spin, swept = false) {
  const ghost = makeStone(0, x, y);
  ghost.vx = vx; ghost.vy = vy; ghost.spin = spin; ghost.moving = true;
  const path = [{ x, y }];
  const dt = 1 / 120;
  for (let step = 0; step < 120 * 16 && ghost.moving && ghost.inPlay; step++) {
    stepStones([ghost], dt, swept ? ghost.id : -1);
    if (step % 6 === 0) path.push({ x: ghost.x, y: ghost.y });
  }
  path.push({ x: ghost.x, y: ghost.y });
  return { x: ghost.x, y: ghost.y, path, inPlay: ghost.inPlay };
}

// Full simulation of a candidate shot against a cloned position (AI search).
export function simulateShot(stones, team, angle, speed, spin) {
  const sim = cloneStones(stones.filter((s) => s.inPlay));
  const shooter = makeStone(team, SHEET.hackX, 0);
  shooter.vx = Math.cos(angle) * speed;
  shooter.vy = Math.sin(angle) * speed;
  shooter.spin = spin;
  shooter.moving = true;
  sim.push(shooter);
  const dt = 1 / 120;
  for (let step = 0; step < 120 * 16 && anyStoneMoving(sim); step++) {
    stepStones(sim, dt);
  }
  applyHogRule(shooter);
  return sim;
}

// A delivered stone that never fully crosses the hog line, and touched
// nothing, is removed. Returns true when the stone is hogged.
export function applyHogRule(stone) {
  if (stone.inPlay && !stone.touchedStone
    && stone.x - STONE_RADIUS <= SHEET.hogX) {
    stone.inPlay = false;
    return true;
  }
  return false;
}
