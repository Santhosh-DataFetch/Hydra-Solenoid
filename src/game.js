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

}
