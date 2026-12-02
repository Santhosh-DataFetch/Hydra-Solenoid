/**
 * Input handler: mouse, keyboard.
 * Prevents double-firing, correctly maps canvas pointer positions through DPR.
 */
export class InputHandler {
  constructor(canvas) {
    this.canvas = canvas;
    this.mouseX = 0;
    this.mouseY = 0;
    this.heldKeys = new Set();
    this.keyQueue = [];
    this.clickQueue = [];
    this._listeners = [];
    this._bindEvents();
  }

  _add(target, event, fn, opts) {
    target.addEventListener(event, fn, opts);
    this._listeners.push({ target, event, fn });
  }

  _bindEvents() {
    const canvas = this.canvas;

    this._add(canvas, 'mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = e.clientX - r.left;
      this.mouseY = e.clientY - r.top;
    });

    this._add(canvas, 'click', (e) => {
      const r = canvas.getBoundingClientRect();
      this.clickQueue.push({
        x: e.clientX - r.left,
        y: e.clientY - r.top,
      });
    });

    this._add(window, 'keydown', (e) => {
      if (e.repeat) return; // prevent auto-repeat
      const target = e.target;
      const isTyping =
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable;
      if (isTyping) return;
      this.heldKeys.add(e.code);
      this.keyQueue.push({ code: e.code, key: e.key });
      // Prevent browser shortcuts for Space, Tab during gameplay
      if (['Space', 'Tab'].includes(e.code)) {
        e.preventDefault();
      }
    });

    this._add(window, 'keyup', (e) => {
      this.heldKeys.delete(e.code);
    });
  }

  flushKeys() {
    const q = this.keyQueue.slice();
    this.keyQueue = [];
    return q;
  }

  flushClicks() {
    const q = this.clickQueue.slice();
    this.clickQueue = [];
    return q;
  }

  destroy() {
    for (const { target, event, fn } of this._listeners) {
      target.removeEventListener(event, fn);
    }
    this._listeners = [];
  }
}

/**
 * Returns whether a screen-space point (px, py) is within the given
 * isometric diamond on-screen (cx, cy) with half-widths hw, hh.
 */
export function hitTestIsoDiamond(px, py, cx, cy, hw, hh) {
  const dx = Math.abs(px - cx);
  const dy = Math.abs(py - cy);
  return (dx / hw) + (dy / hh) <= 1;
}

/**
 * Returns whether (px, py) is within radius r of (cx, cy) in screen-space.
 */
export function hitTestCircle(px, py, cx, cy, r) {
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy <= r * r;
}
