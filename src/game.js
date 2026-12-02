import { GAME_STATE } from './state.js';
import { CanalNetwork } from './network.js';
import { PulseSystem } from './pulse.js';
import { EmpController } from './emp.js';
import { LEVELS, validateLevelData } from './levels.js';
import { Solenoid } from './solenoid.js';
import { Floodgate } from './floodgate.js';
import { ConfluenceJunction } from './junction.js';
import { PinLock, PINLOCK_STATE } from './pinlock.js';
import { FLOODGATE_STATE } from './config.js';
import { hitTestCircle } from './input.js';

export class Game {
  constructor(stateMachine, camera, renderer, ui, audio, particles, feedback) {
    this.state = stateMachine;
    this.camera = camera;
    this.renderer = renderer;
    this.ui = ui;
    this.audio = audio;
    this.particles = particles;
    this.feedback = feedback;

    this.simTime = 0;
    this.levelIdx = 0;
    this.levelDef = LEVELS[0];
    this.seals = 5;
    this.maxSeals = 5;

    // Level entities
    this.network = null;
    this.solenoids = [];
    this.junctions = [];
    this.pinlocks = [];
    this.floodgates = [];
    this.pulseSystem = null;
    this.empController = null;

    this.selectedId = null;
    this.lastActivatedId = null;
    this.locksEngaged = 0;
    this.totalLocks = 0;

    // Statistics
    this._activations = 0;
    this._startTime = 0;
    this._bannerTimer = null;
    this._lastGateSignature = '';
  }

  // ─── Level Loading ───────────────────────────────────────────────────

  loadLevel(idx) {
    this.levelIdx = idx;
    this.levelDef = LEVELS[idx];
    const def = this.levelDef;

    const validation = validateLevelData(def);
    if (!validation.valid) {
      console.error('Level validation errors:', validation.errors);
    }

    this.simTime = 0;
    this.maxSeals = def.maxSeals ?? 3;
    this.seals = this.maxSeals;
    this.locksEngaged = 0;
    this._activations = 0;
    this._startTime = Date.now();
    this.selectedId = null;
    this.lastActivatedId = null;
    clearTimeout(this._bannerTimer);

    this.particles.clear();

    // Build entity instances
    this.solenoids = def.solenoids.map((s) => new Solenoid(s));
    this.junctions = def.junctions.map((j) => new ConfluenceJunction(j));
    this.pinlocks = def.pinlocks.map((p, i) => {
      const lock = new PinLock(p);
      lock.state = i === 0 ? PINLOCK_STATE.ARMED : PINLOCK_STATE.SEALED;
      return lock;
    });
    this.floodgates = def.floodgates.map((fg) => new Floodgate(fg));

    // Build graph network
    this.network = new CanalNetwork(def, this.solenoids, this.junctions, this.pinlocks, this.floodgates);
    this.totalLocks = this.pinlocks.length;

    // Pulse & EMP controllers
    this.pulseSystem = new PulseSystem();
    this.empController = new EmpController(def.emp || null);

    // Camera framing
    this.camera.setBoardBoundsFromNodes([...this.solenoids, ...this.junctions, ...this.pinlocks]);
    this.camera.setShake(0, 0);

    // Initial HUD updates
    this.ui.updateLevelHeader(def);
    this.ui.updateLockCount(this.locksEngaged, this.totalLocks);
    this.ui.updateIntegrityPips(this.seals, this.maxSeals);
    this.ui.updateFloodgateList(this.floodgates);
    this._lastGateSignature = this._gateSignature();

    if (this.solenoids.length > 0) this._selectSolenoid(this.solenoids[0].id);
    this._refreshObjectiveAndGuidance();
    this.ui.showHUD(true);
    this._syncHudPanels();
  }

  _gateSignature() {
    return this.floodgates.map((fg) => `${fg.id}:${fg.state}`).join('|');
  }

  _showTimedBanner(text, durationMs = 3400) {
    this.ui.showBanner(text);
    clearTimeout(this._bannerTimer);
    if (durationMs > 0) {
      this._bannerTimer = setTimeout(() => {
        this.ui.hideBanner();
      }, durationMs);
    }
  }

  _refreshObjectiveAndGuidance() {
    const activeLock = this._getActiveLock();
    if (!activeLock) return;
    const nextStep = activeLock.getNextStep();
    const seqNames = activeLock.sequence.map((s) => s.sourceId).join(' → ');

    if (this.levelIdx === 0) {
      if (activeLock.id === 'P1') {
        this.ui.updateObjective(`WEIR ALPHA [${seqNames}] · +1.10s cadence`);
        this._showTimedBanner('Guided: Press [1] or click S1, then press SPACE twice (~1.10s apart) to lock Alpha.', 0);
      } else {
        this.ui.updateObjective(`SLUICE BETA [${seqNames}] · S2 is 0.35s slower`);
        this._showTimedBanner('Gate Beta unlocked! S2 takes 1.50s vs S1 1.15s — fire S2 slightly earlier.', 5500);
      }
    } else {
      const nextSrc = nextStep ? `Next: ${nextStep.sourceId}` : 'Complete';
      const shortLock = activeLock.name.split('—').pop().trim();
      this.ui.updateObjective(`${shortLock} [${seqNames}] · ${nextSrc}`);
      if (activeLock.phaseIndex === 0 && this._activations === 0) {
        if (this.levelIdx === 1) {
          this._showTimedBanner('Silt blocks S2→J1 directly. S2 detours via J2→J1 (1.60s total vs S1 1.05s).', 5500);
        } else if (this.levelIdx === 2) {
          this._showTimedBanner('Sector 03: S3 takes 1.70s via J2→J1 vs S1 0.95s — pre-fire S3 before Beat 2!', 5500);
        } else if (this.levelIdx === 3) {
          this._showTimedBanner('Sector 04: Rapid 7.8s EMP sweeps — alternate coils across all 4 junctions!', 5500);
        } else if (this.levelIdx === 4) {
          this._showTimedBanner('Sector 05 Finale: 5 coils [1]–[5], 3 silted arteries, 7.2s EMP. Check ETAs!', 5500);
        }
      }
    }
  }

  // ─── Main Update Loop ─────────────────────────────────────────────────

  update(dt) {
    if (!this.state.is(GAME_STATE.PLAYING)) return;
    if (dt > 0.1) dt = 0.1;

    this.simTime += dt;
    this.renderer.simTime = this.simTime;
    this.renderer.wallTime = this.simTime;

    // Entity updates
    for (const sol of this.solenoids) sol.update(dt);
    for (const jn of this.junctions) jn.update(dt);
    for (const fg of this.floodgates) fg.update(dt);
    for (const lock of this.pinlocks) lock.update(dt);

    // Refresh floodgate telemetry if any CLEARING gate transitioned to OPEN
    const gateSig = this._gateSignature();
    if (gateSig !== this._lastGateSignature) {
      this._lastGateSignature = gateSig;
      this.ui.updateFloodgateList(this.floodgates);
    }

    // EMP update (deterministic callbacks)
    this.empController.update(dt, this.lastActivatedId, {
      onWarning: (targetId) => {
        const name = this.solenoids.find((s) => s.id === targetId)?.shortLabel || 'LAST COIL';
        this._showTimedBanner(`⚡ EMP WARNING — ${name} targeted unless another coil fires!`, 1400);
        this.audio.playEmpWarning();
        this.ui.announce(`EMP warning targeting ${name}.`, true);
      },
      onDischarge: (targetId, duration) => {
        this._onEmpDischarge(targetId, duration);
      },
    });

    // Pulse propagation BEFORE timeout checks so boundary arrivals count
    this.pulseSystem.update(dt, this.simTime, this.network, {
      onJunctionArrive: (pulse, junction) => {
        this.audio.playJunction();
        this.particles.emitBurst(junction.wx, junction.wy, 0, 8, 'spark', '#71E6E0', 0.85);
      },
      onPinLockArrive: (pulse, lock) => {
        this._onPulseAtPinLock(pulse, lock);
      },
      onBlocked: (edge, fg) => {
        if (!this.state.is(GAME_STATE.PLAYING)) return;
        if (fg.isSilted()) {
          this._showTimedBanner(`Channel ${edge.from}→${edge.to} is SILTED — route around it.`, 2200);
        } else if (fg.state === FLOODGATE_STATE.CLEARING) {
          this._showTimedBanner(`Floodgate ${fg.name} is still clearing — wait a moment.`, 1800);
        }
      },
    });

    // Check pin-lock cadence timeouts
    if (this.state.is(GAME_STATE.PLAYING)) {
      for (const lock of this.pinlocks) {
        const timeoutResult = lock.checkTimeout(this.simTime);
        if (timeoutResult && timeoutResult.status === 'FAILED') {
          this._onSequenceFailed(lock);
          break;
        }
      }
    }

    this.particles.update(dt);
    this.feedback.update(dt);
    const shake = this.feedback.getShakeOffset(this.simTime);
    this.camera.setShake(shake.x, shake.y);

    this._syncHudPanels();
    this.renderFrame();
  }

  _syncHudPanels() {
    const activeLock = this._getActiveLock();
    const selectedSol = this.solenoids.find((s) => s.id === this.selectedId);
    const activePulses = this.pulseSystem ? this.pulseSystem.getActivePulses() : [];

    this.ui.updateSolenoidPanel(selectedSol, this.network);
    this.ui.updateEmpChip(this.empController, this.lastActivatedId, this.solenoids);
    this.ui.updatePinLockPanel(activeLock, this.simTime);
    this.ui.updateRhythmTimeline(activeLock, this.simTime, this.solenoids, activePulses, this.network);
    this.ui.updateSolenoidQuickBar(this.solenoids, this.selectedId);
    this.ui.updatePulseTransit(activePulses, this.simTime);
  }

  renderFrame() {
    if (!this.levelDef || !this.network) return;
    this.renderer.render({
      levelDef: this.levelDef,
      solenoids: this.solenoids,
      junctions: this.junctions,
      pinlocks: this.pinlocks,
      floodgates: this.floodgates,
      network: this.network,
      pulseSystem: this.pulseSystem,
      particles: this.particles,
      feedback: this.feedback,
      empController: this.empController,
      lastActivatedId: this.lastActivatedId,
    });
  }

  // ─── Input Handling ───────────────────────────────────────────────────

  handleKeyboard(keys) {
    if (!this.state.is(GAME_STATE.PLAYING)) return;

    for (const { code, key } of keys) {
      if (['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'].includes(code)) {
        const idx = parseInt(key, 10) - 1;
        const sol = this.solenoids[idx];
        if (sol) {
          this._selectSolenoid(sol.id);
          this.audio.playSelect();
        }
        continue;
      }
      if (code === 'Space' || code === 'Enter') {
        this._activateSelected();
        continue;
      }
      if (code === 'Tab') {
        const cur = this.solenoids.findIndex((s) => s.id === this.selectedId);
        const next = (cur + 1) % Math.max(1, this.solenoids.length);
        if (this.solenoids[next]) {
          this._selectSolenoid(this.solenoids[next].id);
          this.audio.playSelect();
        }
        continue;
      }
      if (code === 'Escape') {
        this.pause();
      }
    }
  }

  handleCanvasClick(clicks) {
    if (!this.state.is(GAME_STATE.PLAYING)) return;

    for (const { x, y } of clicks) {
      let hit = null;
      let bestDist = Infinity;
      const hitR = Math.max(24, 28 * this.camera.scale);

      for (const sol of this.solenoids) {
        const sc = this.camera.worldToScreen(sol.wx, sol.wy, sol.wz);
        const dist = Math.hypot(x - sc.x, y - sc.y);
        if (hitTestCircle(x, y, sc.x, sc.y, hitR) && dist < bestDist) {
          hit = sol;
          bestDist = dist;
        }
      }

      if (hit) {
        if (this.selectedId === hit.id) this._activateSelected();
        else {
          this._selectSolenoid(hit.id);
          this.audio.playSelect();
        }
      }
    }
  }

  handleHover(mx, my) {
    const hitR = Math.max(24, 28 * this.camera.scale);
    let anyHovered = false;
    for (const sol of this.solenoids) {
      const sc = this.camera.worldToScreen(sol.wx, sol.wy, sol.wz);
      sol.hovered = hitTestCircle(mx, my, sc.x, sc.y, hitR);
      if (sol.hovered) anyHovered = true;
    }
    this.renderer.canvas.style.cursor = anyHovered ? 'pointer' : 'default';
  }

  handleQuickBarClick(solId) {
    if (!this.state.is(GAME_STATE.PLAYING)) return;
    if (this.selectedId === solId) this._activateSelected();
    else {
      this._selectSolenoid(solId);
      this.audio.playSelect();
    }
  }

  // ─── Selection & Activation ───────────────────────────────────────────

  _selectSolenoid(id) {
    for (const sol of this.solenoids) sol.selected = sol.id === id;
    this.selectedId = id;
  }

  _activateSelected() {
    if (!this.selectedId) return;
    const sol = this.solenoids.find((s) => s.id === this.selectedId);
    if (!sol) return;

    const check = sol.canActivate();
    if (!check.ok) {
      this.feedback.triggerShake(1.8);
      this.audio.playBlocked();
      if (check.code === 'EMP_LOCKED') {
        this._showTimedBanner(`⚡ ${sol.name} EMP-locked (${sol.empLockRemaining.toFixed(1)}s) — use another coil!`, 2000);
        this.ui.announce(`${sol.name} EMP locked. ${sol.empLockRemaining.toFixed(1)}s remaining.`, true);
      } else if (check.code === 'COOLDOWN') {
        this._showTimedBanner(`${sol.name} recharging (${sol.cooldownRemaining.toFixed(2)}s)`, 1000);
      }
      return;
    }

    sol.activate();
    this.lastActivatedId = sol.id;
    this._activations += 1;

    this.pulseSystem.dispatchFromSolenoid(sol.id, this.simTime, this.network, {
      onBlocked: (edge, fg) => {
        if (fg.isSilted()) {
          this._showTimedBanner(`Channel ${edge.from}→${edge.to} is SILTED — using open branch.`, 2200);
        }
      },
    });
    this.pulseSystem.addRipple(sol.wx, sol.wy, '#71E6E0', 0.65);

    this.audio.playSolenoidPulse();
    this.particles.emitBurst(sol.wx, sol.wy, sol.wz || 0, 12, 'droplet', '#71E6E0', 1.25);
    this.feedback.triggerFlash('rgba(113,230,224,0.2)', 0.08);
    if (this.levelIdx === 0 && this._activations === 1) {
      this._showTimedBanner('Pulse dispatched! Fire Beat 2 within the glowing cyan window.', 3500);
    }
  }

  // ─── Pulse at Pin-Lock ────────────────────────────────────────────────

  _onPulseAtPinLock(pulse, lock) {
    if (lock.state === PINLOCK_STATE.ENGAGED) return;
    if (lock.state === PINLOCK_STATE.SEALED) {
      this._showTimedBanner(`${lock.name} is sealed — engage the active lock first.`, 1800);
      return;
    }

    const resolveName = (id) => this.solenoids.find((s) => s.id === id)?.shortLabel || id;
    const result = lock.evaluatePulse(pulse, this.simTime, resolveName);

    if (result.ignored) return;

    if (result.status === 'STEP_OK') {
      const isPerfect = result.judgment?.kind === 'perfect';
      this.audio.playPinStep(isPerfect);
      this.particles.emitBurst(lock.wx, lock.wy, lock.wz || 0, 8, 'spark', '#71E6E0', 0.9);
      this.ui.showTimingJudgment(result.judgment?.label || 'OK', result.judgment?.kind || 'perfect');
      this._refreshObjectiveAndGuidance();
      return;
    }

    if (result.status === 'ENGAGED') {
      this.audio.playPinStep(true);
      this.ui.showTimingJudgment(result.judgment?.label || 'ENGAGED', 'perfect');
      this._onLockEngaged(lock);
      return;
    }

    if (result.status === 'FAILED') {
      this.ui.showTimingJudgment(result.judgment?.label || 'FAILED', 'miss');
      this._onSequenceFailed(lock);
    }
  }

  // ─── Lock Engagement ──────────────────────────────────────────────────

  _onLockEngaged(lock) {
    this.locksEngaged += 1;
    this.audio.playLockEngage();
    this.feedback.triggerFlash('#71E6E0', 0.14);
    this.feedback.triggerShake(1.6);
    this.particles.emitBurst(lock.wx, lock.wy, lock.wz || 0, 22, 'spark', '#71E6E0', 1.6);
    this.ui.announce(`Pin-lock ${lock.name} engaged!`, true);
    this.ui.updateLockCount(this.locksEngaged, this.totalLocks);

    for (const fg of this.floodgates) {
      if (fg.unlockOnLockId === lock.id && fg.state !== FLOODGATE_STATE.OPEN) {
        fg.triggerUnlock();
        this.ui.announce(`Floodgate ${fg.name} opening.`);
      }
      if (fg.closeOnLockId === lock.id && fg.state === FLOODGATE_STATE.OPEN) {
        fg.triggerClose();
      }
    }
    this.ui.updateFloodgateList(this.floodgates);
    this._lastGateSignature = this._gateSignature();

    const nextSealed = this.pinlocks.find((p) => p.state === PINLOCK_STATE.SEALED);
    if (nextSealed) {
      nextSealed.arm();
      this._refreshObjectiveAndGuidance();
    }

    if (this.locksEngaged >= this.totalLocks) {
      this._onLevelComplete();
    }
  }

  // ─── Sequence Failure ─────────────────────────────────────────────────

  _onSequenceFailed(lock) {
    this.seals -= 1;
    this.ui.updateIntegrityPips(this.seals, this.maxSeals);
    this.feedback.triggerFlash('#FFAD4D', 0.16);
    this.feedback.triggerShake(3.2);
    this.audio.playError();
    this.ui.announce(`Sequence failed on ${lock.name}. Seals remaining: ${this.seals}.`, true);

    const failureText = lock.failureReason || 'Cadence broken — sequence reset.';

    // Clear stale in-flight pulses so they do not strike the newly re-armed lock
    this.pulseSystem.pulses = [];
    lock.rearmAfterFailure();

    if (this.seals <= 0) {
      this._onGameOver(failureText);
      return;
    }

    this.ui.populateSeqFailedScreen(failureText, this.seals, this.maxSeals);
    this.ui.showScreen('seqFailed');
    this.state.transition(GAME_STATE.SEQUENCE_FAILED);
  }

  resumeFromSeqFailed() {
    if (!this.state.is(GAME_STATE.SEQUENCE_FAILED)) return;
    this.ui.hideAllScreens();
    this.state.transition(GAME_STATE.PLAYING);
    this._refreshObjectiveAndGuidance();
  }

  // ─── EMP Discharge ────────────────────────────────────────────────────

  _onEmpDischarge(targetId, duration) {
    this.feedback.triggerFlash('#9A75D4', 0.16);
    this.feedback.triggerShake(2.6);
    this.audio.playEmpDischarge();

    if (!targetId) {
      this._showTimedBanner('⚡ EMP DISCHARGED — No solenoid recently active.', 2000);
      return;
    }

    const sol = this.solenoids.find((s) => s.id === targetId);
    if (sol) {
      sol.applyEmpLock(duration);
      this.particles.emitBurst(sol.wx, sol.wy, sol.wz || 0, 26, 'spark', '#9A75D4', 1.9);
      this._showTimedBanner(`⚡ EMP LOCKED ${sol.name} (${sol.shortLabel}) for ${duration.toFixed(1)}s — use another switch!`, 2600);
      this.ui.announce(`EMP discharged. ${sol.name} locked for ${duration.toFixed(1)} seconds. Other coils remain active.`, true);
    }
  }

  // ─── Level Complete / Game Over / Victory ─────────────────────────────

  _onLevelComplete() {
    clearTimeout(this._bannerTimer);
    this.ui.hideBanner();
    this.state.transition(GAME_STATE.LEVEL_COMPLETE);
    this.audio.playVictory();
    this.feedback.triggerFlash('#71E6E0', 0.16);

    const hasNext = this.levelIdx + 1 < LEVELS.length;
    const stats = this._buildStats();
    this.ui.populateCompleteScreen(this.levelDef, stats, hasNext, this.levelIdx + 2);
    this.ui.showScreen('complete');
  }

  _onGameOver(reason = 'All hydraulic seals ruptured under desynchronized pressure.') {
    clearTimeout(this._bannerTimer);
    this.ui.hideBanner();
    const reasonEl = document.getElementById('gameover-reason');
    if (reasonEl) reasonEl.textContent = reason;
    this.state.transition(GAME_STATE.GAME_OVER);
    this.audio.playDefeat();
    this.ui.showScreen('gameover');
    this.ui.announce('Hydraulic breach — game over.', true);
  }

  triggerVictory() {
    clearTimeout(this._bannerTimer);
    this.ui.hideBanner();
    this.state.transition(GAME_STATE.GAME_COMPLETE);
    this.audio.playVictory();
    const stats = this._buildStats();
    this.ui.populateVictoryScreen(stats);
    this.ui.showScreen('victory');
    this.ui.announce('All aqueduct locks engaged. Victory!', true);
  }

  _buildStats() {
    const elapsed = Math.max(1, Math.round((Date.now() - this._startTime) / 1000));
    return {
      'ELAPSED': `${elapsed}s`,
      'PULSES FIRED': this._activations,
      'LOCKS ENGAGED': `${this.locksEngaged} / ${this.totalLocks}`,
      'SEALS LEFT': `${this.seals} / ${this.maxSeals}`,
      'SECTOR': `0${this.levelIdx + 1}`,
    };
  }

  // ─── Pause / Resume / Restart ─────────────────────────────────────────

  pause() {
    if (!this.state.is(GAME_STATE.PLAYING)) return;
    this.state.transition(GAME_STATE.PAUSED);
    const dlg = document.getElementById('dialog-pause');
    if (dlg && !dlg.open) dlg.showModal();
  }

  resume() {
    if (!this.state.is(GAME_STATE.PAUSED)) return;
    this.state.transition(GAME_STATE.PLAYING);
  }

  restartLevel() {
    clearTimeout(this._bannerTimer);
    this.ui.hideBanner();
    this.loadLevel(this.levelIdx);
    this.ui.hideAllScreens();
    this.state.transition(GAME_STATE.PLAYING);
  }

  // ─── Helpers ─────────────────────────────────────────────────────────

  _getActiveLock() {
    return (
      this.pinlocks.find((p) => p.state === PINLOCK_STATE.IN_PROGRESS) ||
      this.pinlocks.find((p) => p.state === PINLOCK_STATE.ARMED) ||
      this.pinlocks.find((p) => p.state === PINLOCK_STATE.FAILED) ||
      this.pinlocks[0] ||
      null
    );
  }
}
