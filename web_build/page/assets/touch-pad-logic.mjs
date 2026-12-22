export const KEYS = {
  ArrowLeft: { key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37 },
  ArrowUp: { key: 'ArrowUp', code: 'ArrowUp', keyCode: 38 },
  ArrowRight: { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39 },
  ArrowDown: { key: 'ArrowDown', code: 'ArrowDown', keyCode: 40 },
  KeyR: { key: 'r', code: 'KeyR', keyCode: 82 },
  Space: { key: ' ', code: 'Space', keyCode: 32 },
  ShiftLeft: { key: 'Shift', code: 'ShiftLeft', keyCode: 16 },
  Enter: { key: 'Enter', code: 'Enter', keyCode: 13 },
  KeyZ: { key: 'z', code: 'KeyZ', keyCode: 90 },
  KeyN: { key: 'n', code: 'KeyN', keyCode: 78 },
  PageUp: { key: 'PageUp', code: 'PageUp', keyCode: 33 },
  PageDown: { key: 'PageDown', code: 'PageDown', keyCode: 34 },
};

function keySpec(code) {
  const found = KEYS[code];
  if (!found) throw new Error(`Unknown key ${code}`);
  return found;
}

function keyEvent(type, code) {
  const spec = keySpec(code);
  return { type, key: spec.key, code: spec.code, keyCode: spec.keyCode };
}

export function createKeyLedger() {
  const fingerCode = new Map();
  const fingerCount = new Map();
  const keyboard = new Set();
  return {
    fingerDown(pointerId, code) {
      if (fingerCode.has(pointerId)) return [];
      keySpec(code);
      fingerCode.set(pointerId, code);
      const next = (fingerCount.get(code) || 0) + 1;
      fingerCount.set(code, next);
      if (next === 1 && !keyboard.has(code)) return [keyEvent('keydown', code)];
      return [];
    },
    fingerUp(pointerId) {
      if (!fingerCode.has(pointerId)) return [];
      const code = fingerCode.get(pointerId);
      fingerCode.delete(pointerId);
      const next = fingerCount.get(code) - 1;
      fingerCount.set(code, next);
      if (next === 0 && !keyboard.has(code)) return [keyEvent('keyup', code)];
      return [];
    },
    tap(code) {
      if (keyboard.has(code)) return [];
      return [keyEvent('keydown', code), keyEvent('keyup', code)];
    },
    trustedDown(code) {
      if (!KEYS[code]) return [];
      keyboard.add(code);
      return [];
    },
    trustedUp(code) {
      if (!KEYS[code]) return [];
      keyboard.delete(code);
      if ((fingerCount.get(code) || 0) > 0) return [keyEvent('keydown', code)];
      return [];
    },
    releaseFingers() {
      const codes = [...new Set(fingerCode.values())];
      fingerCode.clear();
      const events = [];
      for (const code of codes) {
        fingerCount.set(code, 0);
        if (!keyboard.has(code)) events.push(keyEvent('keyup', code));
      }
      return events;
    },
  };
}

export function createRepeater(intervalMs, setTimer, clearTimer) {
  const handles = new Map();
  return {
    start(id, fire) {
      if (handles.has(id)) return;
      let active = true;
      const tick = () => {
        if (active) fire();
      };
      tick();
      handles.set(id, { handle: setTimer(tick, intervalMs), disarm() { active = false; } });
    },
    stop(id) {
      const entry = handles.get(id);
      if (!entry) return;
      entry.disarm();
      clearTimer(entry.handle);
      handles.delete(id);
    },
  };
}

export function defineKeyCode(event, keyCode) {
  for (const name of ['keyCode', 'which']) {
    Object.defineProperty(event, name, { configurable: true, get: () => keyCode });
  }
  return event;
}

export function padMode(coarse, width, height) {
  if (!coarse) return 'hidden';
  if (width > height) return 'landscape';
  return 'portrait';
}

export function slugFromPath(pathname) {
  const match = String(pathname).match(/\/play\/([^/]+)/);
  return match ? match[1] : '';
}

export function createGoGesture(threshold = 12) {
  let origin = null;
  let last = null;
  let dragged = false;
  function clear() {
    origin = null;
    last = null;
    dragged = false;
  }
  return {
    start(x, y) {
      origin = { x, y };
      last = { x, y };
      dragged = false;
      return null;
    },
    move(x, y) {
      if (!origin) return null;
      last = { x, y };
      const distance = Math.hypot(x - origin.x, y - origin.y);
      if (!dragged && distance < threshold) return null;
      if (!dragged) {
        dragged = true;
        return { kind: 'drag-start', origin: { x: origin.x, y: origin.y }, x, y };
      }
      return { kind: 'drag-move', x, y };
    },
    end(x, y) {
      if (!origin) return null;
      const result = dragged ? { kind: 'drag-end', x, y } : { kind: 'click', x, y };
      clear();
      return result;
    },
    cancel() {
      if (!origin || !dragged) {
        clear();
        return null;
      }
      const result = { kind: 'drag-end', x: last.x, y: last.y };
      clear();
      return result;
    },
  };
}
