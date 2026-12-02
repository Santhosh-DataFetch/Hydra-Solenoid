import { TIMING_DEFAULTS } from './config.js';

export class Solenoid {
  constructor(def) {
    this.id = def.id;
    this.name = def.name;
    this.shortLabel = def.shortLabel || def.id;
    this.hotkey = String(def.hotkey);
    this.wx = def.wx;
    this.wy = def.wy;
    this.wz = def.wz ?? 0;

    this.cooldownDuration = def.cooldownDuration ?? TIMING_DEFAULTS.SOLENOID_COOLDOWN;
    this.cooldownRemaining = 0;
    this.empLockRemaining = 0;
    this.empLockTotal = 0;

    this.selected = false;
    this.hovered = false;
    this.plungerAnim = 0; // 0 = idle raised, >0 = recoil/compression phase
    this.coilGlow = 0;
    this.empFlash = 0;
    this.activationCount = 0;
  }

  reset() {
    this.cooldownRemaining = 0;
    this.empLockRemaining = 0;
    this.empLockTotal = 0;
    this.plungerAnim = 0;
    this.coilGlow = 0;
    this.empFlash = 0;
    this.activationCount = 0;
  }

  canActivate() {
    if (this.empLockRemaining > 0) {
      return {
        ok: false,
        code: 'EMP_LOCKED',
        reason: `${this.name} is EMP-locked (${this.empLockRemaining.toFixed(1)}s remaining). Use another solenoid.`,
      };
    }
    if (this.cooldownRemaining > 0) {
      return {
        ok: false,
        code: 'COOLDOWN',
        reason: `${this.name} is recharging (${this.cooldownRemaining.toFixed(2)}s).`,
      };
    }
    return { ok: true, code: 'READY', reason: 'Ready to pulse' };
  }

  activate() {
    this.cooldownRemaining = this.cooldownDuration;
    this.plungerAnim = 1.0;
    this.coilGlow = 1.0;
    this.activationCount += 1;
  }

  applyEmpLock(duration) {
    this.empLockRemaining = duration;
    this.empLockTotal = duration;
    this.empFlash = 1.0;
  }

  update(dt) {
    if (this.cooldownRemaining > 0) {
      this.cooldownRemaining = Math.max(0, this.cooldownRemaining - dt);
    }
    if (this.empLockRemaining > 0) {
      this.empLockRemaining = Math.max(0, this.empLockRemaining - dt);
    }
    if (this.plungerAnim > 0) {
      this.plungerAnim = Math.max(0, this.plungerAnim - dt * 2.6);
    }
    if (this.coilGlow > 0) {
      this.coilGlow = Math.max(0, this.coilGlow - dt * 1.6);
    }
    if (this.empFlash > 0) {
      this.empFlash = Math.max(0, this.empFlash - dt * 1.4);
    }
  }
}
