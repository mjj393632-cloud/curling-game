// End scoring, exactly as the sport counts it: only the team with the stone
// closest to the button scores, one point for each of its stones that lies
// closer than the opponent's best. Stones must touch the house to count.

import { SHEET, STONE_RADIUS } from "./config.js";

export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.teeX, stone.y);
}

export function isInHouse(stone) {
  return stone.inPlay
    && distanceToButton(stone) <= SHEET.rings[0] + STONE_RADIUS;
}

// Stones in the house, closest first.
export function houseStonesByDistance(stones) {
  return stones
    .filter(isInHouse)
    .map((stone) => ({ stone, dist: distanceToButton(stone) }))
    .sort((a, b) => a.dist - b.dist);
}

// Who is lying what right now: { team, count } or null for a blank house.
export function lyingCount(stones) {
  const ranked = houseStonesByDistance(stones);
  if (ranked.length === 0) return null;
  const team = ranked[0].stone.team;
  let count = 0;
  for (const entry of ranked) {
    if (entry.stone.team !== team) break;
    count++;
  }
  return { team, count, bestDist: ranked[0].dist };
}

// Final score of a finished end, with the counting stones named so the
// summary can ring them in gold.
export function scoreEnd(stones) {
  const lying = lyingCount(stones);
  if (!lying) return { team: -1, points: 0, countingIds: [] };
  const ranked = houseStonesByDistance(stones);
  const countingIds = ranked.slice(0, lying.count).map((e) => e.stone.id);
  return { team: lying.team, points: lying.count, countingIds };
}

// The hammer (last stone) goes to the team that did not score; a blank end
// keeps the hammer where it was.
export function nextHammer(currentHammer, endResult) {
  if (endResult.points === 0) return currentHammer;
  return 1 - endResult.team;
}

export function describeLying(stones, teamNames) {
  const lying = lyingCount(stones);
  if (!lying) return "House is empty";
  return `${teamNames[lying.team]} lies ${lying.count}`;
}
