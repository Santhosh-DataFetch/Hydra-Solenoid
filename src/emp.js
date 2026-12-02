import { EMP_PHASE } from './config.js';

/**
 * Deterministic periodic EMP interference controller.
 * On discharge, locks ONLY the most recently activated solenoid switch.
 */
export class EmpController {
  constructor(cfg = null) {
    this.configure(cfg);
  }

  configure(cfg) {
    this.enabled = Boolean(cfg && cfg.enabled);
    this.cycleInterval = cfg?.cycleInterval ?? 10.0;
    this.warningDuration = cfg?.warningDuration ?? 1.2;
    this.dischargeDuration = cfg?.dischargeDuration ?? 0.6;
    this.lockDuration = cfg?.lockDuration ?? 2.5;
    this.initialDelay = cfg?.initialDelay ?? 6.5;
    this.reset();
  }

  reset() {
    this.phase = EMP_PHASE.IDLE;
    this.phaseTimer = this.initialDelay;
    this.phaseDuration = this.initialDelay;
    this.waveProgress = 0;
    this.lastLockedId = null;
    this.dischargeCount = 0;
  }

  getIdleDuration() {
    return Math.max(2.5, this.cycleInterval - this.warningDuration - this.dischargeDuration);
  }

  getProgressNormalized() {
    if (!this.enabled || this.phaseDuration <= 0) return 0;
    return 1 - Math.max(0, Math.min(1, this.phaseTimer / this.phaseDuration));
  }

  update(dt, lastActivatedSolenoidId, callbacks = {}) {
    if (!this.enabled) return;

    this.phaseTimer -= dt;

    if (this.phase === EMP_PHASE.DISCHARGE) {
      this.waveProgress = Math.min(1, 1 - this.phaseTimer / Math.max(0.01, this.dischargeDuration));
    } else {
      this.waveProgress = 0;
    }

    if (this.phaseTimer > 0) return;

    if (this.phase === EMP_PHASE.IDLE) {
      this.phase = EMP_PHASE.WARNING;
      this.phaseDuration = this.warningDuration;
      this.phaseTimer = this.warningDuration;
      callbacks.onWarning?.(lastActivatedSolenoidId);
    } else if (this.phase === EMP_PHASE.WARNING) {
      this.phase = EMP_PHASE.DISCHARGE;
      this.phaseDuration = this.dischargeDuration;
      this.phaseTimer = this.dischargeDuration;
      this.waveProgress = 0;
      this.dischargeCount += 1;
      this.lastLockedId = lastActivatedSolenoidId || null;
      callbacks.onDischarge?.(this.lastLockedId, this.lockDuration);
    } else if (this.phase === EMP_PHASE.DISCHARGE) {
      this.phase = EMP_PHASE.RECOVERY;
      this.phaseDuration = 0.6;
      this.phaseTimer = 0.6;
      this.waveProgress = 0;
    } else if (this.phase === EMP_PHASE.RECOVERY) {
      this.phase = EMP_PHASE.IDLE;
      const idleDur = this.getIdleDuration();
      this.phaseDuration = idleDur;
      this.phaseTimer = idleDur;
    }
  }
}
