import { FLOODGATE_STATE, TIMING_DEFAULTS } from './config.js';

export class Floodgate {
  constructor(def) {
    this.id = def.id;
    this.name = def.name;
    this.edgeId = def.edgeId;
    this.initialState = def.state;
    this.state = def.state;
    this.unlockOnLockId = def.unlockOnLockId || null;
    this.closeOnLockId = def.closeOnLockId || null;
    this.clearingDuration = def.clearingDuration ?? TIMING_DEFAULTS.CLEARING_DURATION;
    this.clearingTimer = 0;

    // 1 = raised/open, 0 = lowered/blocked
    this.openAmount = this.state === FLOODGATE_STATE.OPEN ? 1 : 0;
    this.turbulencePhase = 0;
  }

  reset() {
    this.state = this.initialState;
    this.clearingTimer = 0;
    this.openAmount = this.state === FLOODGATE_STATE.OPEN ? 1 : 0;
  }

  isPassable() {
    return this.state === FLOODGATE_STATE.OPEN;
  }

  isSilted() {
    return this.state === FLOODGATE_STATE.SILTED;
  }

  triggerUnlock() {
    if (this.state === FLOODGATE_STATE.SILTED || this.state === FLOODGATE_STATE.OPEN) return;
    this.state = FLOODGATE_STATE.CLEARING;
    this.clearingTimer = this.clearingDuration;
  }

  triggerClose() {
    if (this.state === FLOODGATE_STATE.SILTED) return;
    this.state = FLOODGATE_STATE.CLOSED;
    this.clearingTimer = 0;
  }

  update(dt) {
    this.turbulencePhase += dt * (this.state === FLOODGATE_STATE.OPEN ? 1.5 : 3.2);

    if (this.state === FLOODGATE_STATE.CLEARING) {
      this.clearingTimer = Math.max(0, this.clearingTimer - dt);
      const progress = 1 - this.clearingTimer / Math.max(0.01, this.clearingDuration);
      this.openAmount = progress;
      if (this.clearingTimer <= 0) {
        this.state = FLOODGATE_STATE.OPEN;
        this.openAmount = 1;
      }
      return;
    }

    const target = this.state === FLOODGATE_STATE.OPEN ? 1 : 0;
    const speed = 3.5;
    if (this.openAmount < target) {
      this.openAmount = Math.min(target, this.openAmount + dt * speed);
    } else if (this.openAmount > target) {
      this.openAmount = Math.max(target, this.openAmount - dt * speed);
    }
  }
}
