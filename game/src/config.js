// Lantern & Granite — sheet geometry, teams, and match constants.
// World units are metres-ish: the sheet runs left (hack) to right (house),
// y is across the sheet with 0 on the centre line. The real sheet is compressed
// lengthwise so the whole sheet and a big house fit one 16:9 view from above.

export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  hackX: 0,            // delivery point
  hogX: 11.0,          // a delivered stone must fully cross this line
  teeX: 16.8,          // centre of the house
  backX: 18.9,         // stones fully past this line are out of play
  halfWidth: 3.1,      // side lines at y = +/- halfWidth
  leftEdge: -1.6,      // ice drawn from here...
  rightEdge: 20.1,     // ...to here (boards just beyond)
  rings: [1.83, 1.22, 0.61, 0.16], // 12-foot, 8-foot, 4-foot, button
};

export const STONE_RADIUS = 0.19;
export const FRICTION = 1.3;          // ice deceleration, units per second^2
export const SWEPT_FRICTION = 0.87;   // fraction of friction left while sweeping
export const SWEPT_CURL = 0.55;       // fraction of curl left while sweeping
export const CURL_STRENGTH = 0.34;    // lateral acceleration from a full turn
export const RESTITUTION = 0.93;      // stone-on-stone bounce
export const STOP_SPEED = 0.045;      // below this a stone is at rest

export const MATCH = {
  ends: 4,
  stonesPerEnd: 6,     // per team, per end
};

export const TEAMS = [
  {
    id: 0,
    name: "Ember Red",
    short: "RED",
    handle: "#d92b2b",
    handleDark: "#8f1414",
    jacket: "#b4232a",
    isPlayer: true,
  },
  {
    id: 1,
    name: "Frost Blue",
    short: "BLU",
    handle: "#2456c8",
    handleDark: "#14337e",
    jacket: "#274b9f",
    isPlayer: false,
  },
];

// Delivery speed range the weight meter covers, and the words skips call out.
export const WEIGHT = { minSpeed: 3.6, maxSpeed: 9.6, drawSpeed: 6.65 };

export function weightCallForStopX(stopX, speed) {
  if (stopX < SHEET.hogX) return "Hog weight — too light!";
  if (stopX < SHEET.teeX - SHEET.rings[0]) return "Guard weight";
  if (stopX < SHEET.teeX + 0.7) return "Draw weight";
  if (speed > 8.6) return "Peel weight!";
  if (speed > 7.3) return "Take-out weight";
  return "Hack weight";
}

// Screen mapping: one uniform scale so the house rings stay round.
export const SCALE = 51.5;                       // pixels per world unit
export const ORIGIN = { x: 128, y: 372 };        // screen px of world (0, 0)
export function toScreenX(worldX) { return ORIGIN.x + worldX * SCALE; }
export function toScreenY(worldY) { return ORIGIN.y + worldY * SCALE; }
export function toWorldX(screenX) { return (screenX - ORIGIN.x) / SCALE; }
export function toWorldY(screenY) { return (screenY - ORIGIN.y) / SCALE; }
