// Keyboard and mouse input for Starlight Survey. Keys give a thrust vector; a click
// sets a nav target the ship's computer steers toward on its own. Actions (confirm /
// pause) are consumed once per press so menus do not double-trigger.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

export function createInput(canvas, onNavTarget) {
  const keys = new Set();
  let actions = 0;
  let pointerDown = false;

  function keyName(event) {
    return event.key.length === 1 ? event.key.toLowerCase() : event.key;
  }

  window.addEventListener('keydown', (event) => {
    const key = keyName(event);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    if (key === ' ' || key === 'enter') actions |= ACTION_CONFIRM;
    if (key === 'p' || key === 'escape') actions |= ACTION_PAUSE;
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(keyName(event));
  });
  window.addEventListener('blur', () => {
    keys.clear();
  });

  canvas.addEventListener('pointerdown', (event) => {
    pointerDown = true;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    onNavTarget((event.clientX - rect.left) * scaleX, (event.clientY - rect.top) * scaleY);
  });
  window.addEventListener('pointerup', () => {
    pointerDown = false;
  });

  function direction() {
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('arrowleft')) x -= 1;
    if (keys.has('d') || keys.has('arrowright')) x += 1;
    if (keys.has('w') || keys.has('arrowup')) y -= 1;
    if (keys.has('s') || keys.has('arrowdown')) y += 1;
    if (x !== 0 && y !== 0) {
      const m = Math.hypot(x, y);
      x /= m;
      y /= m;
    }
    return { x, y };
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  function clicked() {
    const was = pointerDown;
    pointerDown = false;
    return was;
  }

  return { direction, takeActions, clicked };
}
