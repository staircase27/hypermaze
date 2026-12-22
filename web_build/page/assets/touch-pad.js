import {
  KEYS, createGoGesture, createKeyLedger, createRepeater, defineKeyCode, padMode,
} from './touch-pad-logic.mjs';

const LAYOUTS = {
  'sailing-the-sea': {
    targets: ['window'],
    hold: ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'],
    step: [],
    tap: ['KeyR'],
    names: {
      ArrowLeft: 'Left', ArrowUp: 'Up', ArrowRight: 'Right', ArrowDown: 'Down', KeyR: 'Reset',
    },
  },
  'drifting-huskarl': {
    targets: ['canvas'],
    hold: [],
    step: ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'],
    tap: ['Space'],
    names: {
      ArrowLeft: 'Left', ArrowUp: 'Up', ArrowRight: 'Right', ArrowDown: 'Down', Space: 'Continue',
    },
  },
  'the-adventures-of-trollface': {
    targets: ['window', 'canvas'],
    hold: ['ArrowLeft', 'ArrowRight', 'ShiftLeft'],
    step: [],
    tap: ['Space', 'Enter'],
    names: {
      ArrowLeft: 'Left', ArrowRight: 'Right', ShiftLeft: 'Run', Space: 'Jump', Enter: 'Start',
    },
  },
  'khan-dema': {
    targets: ['window', 'canvas'],
    hold: ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'],
    step: [],
    tap: ['KeyZ', 'KeyN'],
    names: {
      ArrowLeft: 'Left', ArrowUp: 'Up', ArrowRight: 'Right', ArrowDown: 'Down',
      KeyZ: 'Shoot', KeyN: 'Start',
    },
  },
  'hypermaze': {
    targets: ['window', 'canvas'],
    hold: [],
    step: ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'PageUp', 'PageDown'],
    tap: [],
    names: {
      ArrowLeft: 'Left', ArrowUp: 'Up', ArrowRight: 'Right', ArrowDown: 'Down',
      PageUp: 'Page up', PageDown: 'Page down',
    },
  },
  'gooverthere': {
    targets: ['canvas'],
    go: true,
    hold: [],
    step: [],
    tap: [],
    names: {},
  },
};

const MOVE_CELL = {
  ArrowUp: [2, 1], ArrowLeft: [1, 2], ArrowRight: [3, 2], ArrowDown: [2, 3],
  PageUp: [3, 1], PageDown: [3, 3],
};

function isMoveCode(code) {
  return code.startsWith('Arrow') || code === 'PageUp' || code === 'PageDown';
}

function installGo(canvas) {
  if (!canvas) return;
  canvas.style.touchAction = 'none';
  const gesture = createGoGesture();
  let active = false;
  function mouse(type, x, y) {
    canvas.dispatchEvent(new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      clientX: x,
      clientY: y,
      button: 0,
      buttons: type === 'mouseup' || type === 'click' ? 0 : 1,
    }));
  }
  function apply(result) {
    if (!result) return;
    if (result.kind === 'drag-start') {
      mouse('mousedown', result.origin.x, result.origin.y);
      mouse('mousemove', result.x, result.y);
    } else if (result.kind === 'drag-move') {
      mouse('mousemove', result.x, result.y);
    } else if (result.kind === 'click') {
      mouse('mousedown', result.x, result.y);
      // Go samples LeftButtonDown after SDL drains the queue. A same-turn
      // mouseup is gone before the next emscripten_sleep(16) frame.
      window.setTimeout(() => {
        mouse('mouseup', result.x, result.y);
        mouse('click', result.x, result.y);
      }, 40);
    } else if (result.kind === 'drag-end') {
      mouse('mouseup', result.x, result.y);
    }
  }
  for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) {
    canvas.addEventListener(type, event => {
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
  }
  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse') return;
    if (document.querySelector('[data-dfg-intro]')) return;
    active = true;
    try { canvas.setPointerCapture(event.pointerId); } catch { /* synthetic pointer */ }
    apply(gesture.start(event.clientX, event.clientY));
  });
  canvas.addEventListener('pointermove', event => {
    if (!active || event.pointerType === 'mouse') return;
    apply(gesture.move(event.clientX, event.clientY));
  });
  canvas.addEventListener('pointerup', event => {
    if (!active || event.pointerType === 'mouse') return;
    active = false;
    apply(gesture.end(event.clientX, event.clientY));
  });
  canvas.addEventListener('pointercancel', event => {
    if (!active || event.pointerType === 'mouse') return;
    active = false;
    apply(gesture.cancel());
  });
}

function mount() {
  const layout = LAYOUTS['hypermaze'];
  if (!layout) return;
  const ledger = createKeyLedger();
  const repeater = createRepeater(180, window.setInterval.bind(window), window.clearInterval.bind(window));
  const stepIds = new Set();
  let focused = false;
  const root = document.createElement('div');
  root.id = 'dfg-touch-pad';
  document.body.append(root);
  const coarse = window.matchMedia('(hover: none) and (pointer: coarse)');

  function targetNodes() {
    const nodes = [];
    for (const name of layout.targets || []) {
      if (name === 'window') nodes.push(window);
      if (name === 'canvas') {
        const canvas = document.querySelector('canvas');
        if (canvas) nodes.push(canvas);
      }
    }
    return nodes;
  }

  function send(events) {
    if (document.querySelector('[data-dfg-intro]')) return;
    for (const spec of events) {
      const event = new KeyboardEvent(spec.type, {
        key: spec.key, code: spec.code, bubbles: true, cancelable: true,
      });
      defineKeyCode(event, spec.keyCode);
      for (const node of targetNodes()) node.dispatchEvent(event);
    }
  }

  function focusOnce() {
    if (focused) return;
    focused = true;
    document.querySelector('canvas')?.focus({ preventScroll: true });
    if (typeof window.dfgCanvas?.play === 'function') window.dfgCanvas.play();
  }

  function releaseAll() {
    for (const id of stepIds) repeater.stop(id);
    stepIds.clear();
    send(ledger.releaseFingers());
  }

  function endPointer(event) {
    if (stepIds.has(event.pointerId)) {
      repeater.stop(event.pointerId);
      stepIds.delete(event.pointerId);
      return;
    }
    send(ledger.fingerUp(event.pointerId));
  }

  function onPointerDown(event) {
    event.preventDefault();
    try { event.currentTarget.setPointerCapture(event.pointerId); }
    catch { /* a dispatched test event has no active pointer */ }
    if (document.querySelector('[data-dfg-intro]')) return;
    focusOnce();
    const code = event.currentTarget.dataset.code;
    if ((layout.step || []).includes(code)) {
      stepIds.add(event.pointerId);
      repeater.start(event.pointerId, () => send(ledger.tap(code)));
      return;
    }
    if ((layout.tap || []).includes(code)) {
      const events = ledger.tap(code);
      // Khan samples IsKeyDown only after SDL_PollEvent. A same-turn keyup is
      // polled with the keydown, so the press must outlive emscripten_sleep(16)
      // and stay inside the 100ms shot cooldown.
      if (layout === LAYOUTS['khan-dema']) {
        send(events.filter(spec => spec.type === 'keydown'));
        window.setTimeout(() => send(events.filter(spec => spec.type === 'keyup')), 40);
      } else {
        send(events);
      }
      return;
    }
    send(ledger.fingerDown(event.pointerId, code));
  }

  function render() {
    releaseAll();
    root.replaceChildren();
    document.getElementById('dfg-touch-note')?.remove();
    const mode = padMode(coarse.matches, window.innerWidth, window.innerHeight);
    if (mode === 'portrait') {
      const note = document.createElement('p');
      note.id = 'dfg-touch-note';
      note.textContent = 'Turn the phone sideways to play.';
      document.body.append(note);
      return;
    }
    if (mode !== 'landscape' || layout.go) return;
    const move = document.createElement('div');
    move.className = 'dfg-touch-cluster';
    const act = document.createElement('div');
    act.className = 'dfg-touch-cluster';
    for (const code of Object.keys(layout.names || {})) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.code = code;
      button.textContent = layout.names[code];
      const cell = MOVE_CELL[code];
      if (cell) {
        button.style.gridColumn = String(cell[0]);
        button.style.gridRow = String(cell[1]);
      }
      button.addEventListener('pointerdown', onPointerDown);
      button.addEventListener('pointerup', endPointer);
      button.addEventListener('pointercancel', endPointer);
      (isMoveCode(code) ? move : act).append(button);
    }
    root.append(move, act);
  }

  function codeFromEvent(event) {
    return Object.keys(KEYS).find(name => KEYS[name].code === event.code);
  }

  window.addEventListener('keydown', event => {
    if (!event.isTrusted) return;
    const code = codeFromEvent(event);
    if (code) ledger.trustedDown(code);
  }, true);
  window.addEventListener('keyup', event => {
    if (!event.isTrusted) return;
    const code = codeFromEvent(event);
    if (!code) return;
    const later = ledger.trustedUp(code);
    queueMicrotask(() => send(later));
  }, true);
  window.addEventListener('blur', releaseAll);
  window.addEventListener('pagehide', releaseAll);
  coarse.addEventListener('change', render);
  window.addEventListener('resize', render);
  render();
  if (layout.go) installGo(document.querySelector('canvas'));
}

mount();
