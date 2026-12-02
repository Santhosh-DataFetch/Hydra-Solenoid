import { TIMING_DEFAULTS } from './config.js';

export const PINLOCK_STATE = Object.freeze({
  SEALED: 'SEALED',
  ARMED: 'ARMED',
  IN_PROGRESS: 'IN_PROGRESS',
  ENGAGED: 'ENGAGED',
  FAILED: 'FAILED',
});

export class PinLock {
  constructor(def) {
    this.id = def.id;
    this.name = def.name;
    this.wx = def.wx;
    this.wy = def.wy;
    this.wz = def.wz ?? 0;
    this.phaseIndex = def.phaseIndex ?? 0;
    this.sequence = def.sequence.map((step) => ({
      sourceId: step.sourceId,
      offset: step.offset,
      window: step.window ?? 0.35,
      perfectWindow: step.perfectWindow ?? TIMING_DEFAULTS.PERFECT_WINDOW,
      syncLabel: step.syncLabel || null,
    }));

    this.initialArmed = def.phaseIndex === 0;
    this.reset();
  }

  reset() {
    this.state = this.initialArmed ? PINLOCK_STATE.ARMED : PINLOCK_STATE.SEALED;
    this.anchorTime = null;
    this.completedSteps = [];
    this.processedPulseIds = new Set();
    this.pinAnim = this.sequence.map(() => 0);
    this.latchGlow = 0;
    this.engageFlash = 0;
    this.failureReason = '';
    this.lastJudgment = null;
  }

  arm() {
    if (this.state === PINLOCK_STATE.ENGAGED) return;
    this.state = PINLOCK_STATE.ARMED;
    this.anchorTime = null;
    this.completedSteps = [];
    this.processedPulseIds.clear();
    this.pinAnim = this.sequence.map(() => 0);
    this.failureReason = '';
    this.lastJudgment = null;
  }

  rearmAfterFailure() {
    this.state = PINLOCK_STATE.ARMED;
    this.anchorTime = null;
    this.completedSteps = [];
    this.processedPulseIds.clear();
    this.pinAnim = this.sequence.map(() => 0);
    this.failureReason = '';
    this.lastJudgment = null;
  }

  getNextStep() {
    if (this.completedSteps.length >= this.sequence.length) return null;
    return this.sequence[this.completedSteps.length];
  }

  isAcceptingPulses() {
    return this.state === PINLOCK_STATE.ARMED || this.state === PINLOCK_STATE.IN_PROGRESS;
  }

  evaluatePulse(pulse, simTime, solenoidNameResolver) {
    if (this.processedPulseIds.has(pulse.eventId)) {
      return { ignored: true, reason: 'Duplicate pulse guard' };
    }
    this.processedPulseIds.add(pulse.eventId);

    if (!this.isAcceptingPulses()) {
      return { ignored: true, reason: `Pin-lock ${this.name} is ${this.state}` };
    }

    const idx = this.completedSteps.length;
    const expected = this.sequence[idx];
    if (!expected) {
      return { ignored: true, reason: 'Sequence already complete' };
    }

    const arrivedName = solenoidNameResolver(pulse.sourceId);
    const expectedName = solenoidNameResolver(expected.sourceId);

    if (pulse.sourceId !== expected.sourceId) {
      this.state = PINLOCK_STATE.FAILED;
      this.failureReason = `Wrong solenoid pulse at Pin ${idx + 1}: received ${arrivedName} (${pulse.sourceId}), expected ${expectedName} (${expected.sourceId}).`;
      this.lastJudgment = { label: 'WRONG SOURCE', kind: 'miss', delta: 0 };
      return {
        status: 'FAILED',
        kind: 'WRONG_SOURCE',
        reason: this.failureReason,
        judgment: this.lastJudgment,
      };
    }

    if (idx === 0) {
      this.anchorTime = simTime;
      this.state = PINLOCK_STATE.IN_PROGRESS;
      const stepResult = {
        index: 0,
        sourceId: pulse.sourceId,
        delta: 0,
        judgment: 'PERFECT',
        arrivalTime: simTime,
      };
      this.completedSteps.push(stepResult);
      this.latchGlow = 1.0;
      this.lastJudgment = { label: 'ANCHOR LOCKED', kind: 'perfect', delta: 0 };

      if (this.completedSteps.length >= this.sequence.length) {
        this.state = PINLOCK_STATE.ENGAGED;
        this.engageFlash = 1.0;
        return { status: 'ENGAGED', step: stepResult, judgment: this.lastJudgment };
      }
      return { status: 'STEP_OK', step: stepResult, judgment: this.lastJudgment };
    }

    const targetTime = this.anchorTime + expected.offset;
    const delta = simTime - targetTime;
    const absDelta = Math.abs(delta);

    if (absDelta > expected.window) {
      const earlyOrLate = delta < 0 ? 'EARLY' : 'LATE';
      this.state = PINLOCK_STATE.FAILED;
      this.failureReason = `Pin ${idx + 1} (${expected.sourceId}) arrived ${Math.abs(delta).toFixed(2)}s too ${earlyOrLate.toLowerCase()} (allowed window ±${expected.window.toFixed(2)}s).`;
      this.lastJudgment = {
        label: `TOO ${earlyOrLate} (${delta >= 0 ? '+' : ''}${delta.toFixed(2)}s)`,
        kind: 'miss',
        delta,
      };
      return {
        status: 'FAILED',
        kind: `TOO_${earlyOrLate}`,
        reason: this.failureReason,
        judgment: this.lastJudgment,
      };
    }

    let judgment = 'PERFECT';
    let kind = 'perfect';
    if (absDelta > expected.perfectWindow) {
      judgment = delta < 0 ? 'EARLY' : 'LATE';
      kind = delta < 0 ? 'early' : 'late';
    }

    const stepResult = {
      index: idx,
      sourceId: pulse.sourceId,
      delta,
      judgment,
      arrivalTime: simTime,
    };
    this.completedSteps.push(stepResult);
    this.latchGlow = 1.0;
    this.lastJudgment = {
      label: `${judgment} (${delta >= 0 ? '+' : ''}${delta.toFixed(2)}s)`,
      kind,
      delta,
    };

    if (this.completedSteps.length >= this.sequence.length) {
      this.state = PINLOCK_STATE.ENGAGED;
      this.engageFlash = 1.0;
      return { status: 'ENGAGED', step: stepResult, judgment: this.lastJudgment };
    }

    return { status: 'STEP_OK', step: stepResult, judgment: this.lastJudgment };
  }

  checkTimeout(simTime) {
    if (this.state !== PINLOCK_STATE.IN_PROGRESS || this.anchorTime === null) return null;
    const next = this.getNextStep();
    if (!next) return null;
    const deadline = this.anchorTime + next.offset + next.window;
    if (simTime > deadline) {
      const idx = this.completedSteps.length;
      this.state = PINLOCK_STATE.FAILED;
      this.failureReason = `Cadence window expired for Pin ${idx + 1} (${next.sourceId}) after +${(next.offset + next.window).toFixed(2)}s without arrival.`;
      this.lastJudgment = { label: 'CADENCE TIMEOUT', kind: 'miss', delta: next.window };
      return {
        status: 'FAILED',
        kind: 'TIMEOUT',
        reason: this.failureReason,
        judgment: this.lastJudgment,
      };
    }
    return null;
  }

  update(dt) {
    for (let i = 0; i < this.pinAnim.length; i += 1) {
      const target = i < this.completedSteps.length ? 1 : 0;
      if (this.pinAnim[i] < target) {
        this.pinAnim[i] = Math.min(target, this.pinAnim[i] + dt * 5.0);
      } else if (this.pinAnim[i] > target) {
        this.pinAnim[i] = Math.max(target, this.pinAnim[i] - dt * 5.0);
      }
    }
    if (this.latchGlow > 0) {
      this.latchGlow = Math.max(0, this.latchGlow - dt * 1.4);
    }
    if (this.engageFlash > 0) {
      this.engageFlash = Math.max(0, this.engageFlash - dt * 1.1);
    }
  }
}
