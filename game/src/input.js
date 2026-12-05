// Keyboard + mouse input. Keys are read every frame; one-shot actions (confirm, pause,
// restart, mute) are queued and taken by the loop so a single press fires once.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

export function createInput(canvas, onNav) {
  const keys = new Set();
  let actions = 0;
  let mouseScan = false;

  function key(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = key(e);
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === ' ' || k === 'Enter') actions |= ACTION_CONFIRM;
    if (k === 'p' || k === 'Escape') actions |= ACTION_PAUSE;
    if (k === 'r') actions |= ACTION_RESTART;
    if (k === 'm') actions |= ACTION_MUTE;
  });
  window.addEventListener('keyup', (e) => keys.delete(key(e)));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousedown', (e) => {
    mouseScan = true;
    if (e.button === 0 && onNav) onNav(e.clientX, e.clientY);
  });
  window.addEventListener('mouseup', () => { mouseScan = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function direction() {
    let turn = 0;
    if (keys.has('a') || keys.has('ArrowLeft')) turn -= 1;
    if (keys.has('d') || keys.has('ArrowRight')) turn += 1;
    let thrust = 0;
    if (keys.has('w') || keys.has('ArrowUp')) thrust += 1;
    const brake = keys.has('s') || keys.has('ArrowDown');
    const scan = keys.has('e') || keys.has(' ') || mouseScan;
    return { turn, thrust, brake, scan };
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  return { direction, takeActions };
}
