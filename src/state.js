export const GAME_STATE = Object.freeze({
  BOOT: 'BOOT',
  TITLE: 'TITLE',
  LEVEL_INTRO: 'LEVEL_INTRO',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  SEQUENCE_FAILED: 'SEQUENCE_FAILED',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  GAME_COMPLETE: 'GAME_COMPLETE',
  GAME_OVER: 'GAME_OVER',
});

export class StateMachine {
  constructor(initial = GAME_STATE.BOOT) {
    this.current = initial;
    this.previous = null;
    this.listeners = new Set();
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  transition(next, payload = null) {
    if (this.current === next && !payload) return;
    this.previous = this.current;
    this.current = next;
    for (const fn of this.listeners) {
      fn(next, this.previous, payload);
    }
  }

  is(state) {
    return this.current === state;
  }
}
