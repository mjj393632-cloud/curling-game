// Mouse and keyboard, translated into game intents. The canvas is scaled to
// fit the window, so pointer positions are mapped back into the 1280x720
// view before anyone else sees them.

import { VIEW } from "./config.js";

export function createInput(canvas, handlers) {
  const input = {
    mouseX: VIEW.width / 2,
    mouseY: VIEW.height / 2,
    mouseDown: false,
    keys: new Set(),
  };

  function toViewCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  canvas.addEventListener("pointermove", (event) => {
    const point = toViewCoords(event);
    input.mouseX = point.x;
    input.mouseY = point.y;
    handlers.onPointerMove(point.x, point.y);
  });

  canvas.addEventListener("pointerdown", (event) => {
    canvas.focus();
    const point = toViewCoords(event);
    input.mouseX = point.x;
    input.mouseY = point.y;
    input.mouseDown = true;
    handlers.onPointerDown(point.x, point.y);
  });

  window.addEventListener("pointerup", () => {
    if (!input.mouseDown) return;
    input.mouseDown = false;
    handlers.onPointerUp(input.mouseX, input.mouseY);
  });

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    input.keys.add(key);
    handlers.onKeyDown(key);
  });

  window.addEventListener("keyup", (event) => {
    const key = event.key.toLowerCase();
    input.keys.delete(key);
    handlers.onKeyUp(key);
  });

  return input;
}

export function isSweepKeyHeld(input) {
  return input.keys.has(" ") || input.mouseDown;
}
