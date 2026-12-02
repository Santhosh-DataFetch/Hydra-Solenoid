import { PINLOCK_STATE } from './pinlock.js';
import { EMP_PHASE, FLOODGATE_STATE, TIMING_DEFAULTS } from './config.js';

/**
 * HUD and overlay UI controller.
 * Manages visibility of panels, objective text, rhythm timeline,
 * EMP indicators, floodgate status, and screen overlays.
 */
export class UIController {
  constructor() {
    // Panels
    this.hudTop = document.getElementById('hud-top');
    this.hudLeft = document.getElementById('hud-left');
    this.hudRight = document.getElementById('hud-right');
    this.hudBottom = document.getElementById('hud-bottom');
    this.contextBanner = document.getElementById('context-banner');
    this.contextBannerText = document.getElementById('context-banner-text');

    // HUD elements
    this.levelNameEl = document.getElementById('hud-level-name');
    this.objectiveEl = document.getElementById('hud-objective');
    this.locksCountEl = document.getElementById('hud-locks-count');
    this.integrityPips = document.getElementById('hud-integrity-pips');
    this.empChip = document.getElementById('hud-emp-chip');
    this.empStateEl = document.getElementById('hud-emp-state');
    this.empTargetEl = document.getElementById('hud-emp-target');
    this.empBarEl = document.getElementById('hud-emp-bar');

    // Solenoid panel
    this.solenoidNameEl = document.getElementById('solenoid-name');
    this.solenoidStatusEl = document.getElementById('solenoid-status');
    this.solenoidTimersEl = document.getElementById('solenoid-timers');
    this.solenoidChannelsEl = document.getElementById('solenoid-channels');
    this.solenoidEtaEl = document.getElementById('solenoid-eta');
    this.solenoidHotkeyBadge = document.getElementById('solenoid-hotkey-badge');
    this.activateBtn = document.getElementById('btn-activate-solenoid');

    // Floodgate list
    this.floodgateList = document.getElementById('floodgate-list');

    // Pin-lock panel
    this.pinlockNameEl = document.getElementById('pinlock-name');
    this.pinlockStateTag = document.getElementById('pinlock-state-tag');
    this.pinlockSeqPills = document.getElementById('pinlock-sequence-pills');
    this.pinlockFeedbackEl = document.getElementById('pinlock-feedback');

    // Pulse transit list
    this.pulseTransitList = document.getElementById('pulse-transit-list');

    // Rhythm timeline
    this.rhythmTrack = document.getElementById('rhythm-track');
    this.rhythmPlayhead = document.getElementById('rhythm-playhead');
    this.timingJudgment = document.getElementById('timing-judgment');
    this.timelineHint = document.getElementById('timeline-hint');
    this.solenoidQuickBar = document.getElementById('solenoid-quick-bar');

    // Screens
    this.screens = {
      title: document.getElementById('screen-title'),
      intro: document.getElementById('screen-intro'),
      seqFailed: document.getElementById('screen-seq-failed'),
      complete: document.getElementById('screen-complete'),
      gameover: document.getElementById('screen-gameover'),
      victory: document.getElementById('screen-victory'),
    };

    // Dialogs
    this.dialogPause = document.getElementById('dialog-pause');
    this.dialogControls = document.getElementById('dialog-controls');
    this.dialogRestart = document.getElementById('dialog-restart');

    // SR announcer
    this.srPolite = document.getElementById('sr-polite');
    this.srAssertive = document.getElementById('sr-assertive');

    // Audio controls
    this.btnMute = document.getElementById('btn-mute');
    this.volumeSlider = document.getElementById('volume-slider');

    this._timingTimeout = null;
    this._beatMarkerEls = [];
  }

  announce(msg, assertive = false) {
    const el = assertive ? this.srAssertive : this.srPolite;
    if (!el) return;
    el.textContent = '';
    requestAnimationFrame(() => { el.textContent = msg; });
  }

  showHUD(visible) {
    [this.hudTop, this.hudLeft, this.hudRight, this.hudBottom].forEach((el) => {
      if (el) el.hidden = !visible;
    });
  }

  showScreen(name) {
    for (const [key, el] of Object.entries(this.screens)) {
      if (el) el.hidden = key !== name;
    }
  }

  hideAllScreens() {
    for (const el of Object.values(this.screens)) {
      if (el) el.hidden = true;
    }
  }

  showBanner(text) {
    if (!this.contextBanner) return;
    this.contextBanner.hidden = false;
    if (this.contextBannerText) this.contextBannerText.textContent = text;
  }

  hideBanner() {
    if (this.contextBanner) this.contextBanner.hidden = true;
  }

  updateLevelHeader(levelDef) {
    if (this.levelNameEl) this.levelNameEl.textContent = `${levelDef.sectorTag || levelDef.name}`;
  }

  updateObjective(text) {
    if (this.objectiveEl) this.objectiveEl.textContent = text;
  }

  updateLockCount(done, total) {
    if (this.locksCountEl) this.locksCountEl.textContent = `${done} / ${total}`;
  }

  updateIntegrityPips(remaining, total) {
    if (!this.integrityPips) return;
    this.integrityPips.innerHTML = '';
    for (let i = 0; i < total; i += 1) {
      const pip = document.createElement('div');
      pip.className = `seal-pip${i >= remaining ? ' broken' : ''}`;
      pip.setAttribute('aria-label', i < remaining ? 'Seal intact' : 'Seal ruptured');
      this.integrityPips.appendChild(pip);
    }
  }

  updateEmpChip(empController, lastActivatedId, solenoids) {
    if (!this.empChip) return;
    const { phase, phaseTimer, phaseDuration } = empController;

    let stateText = 'DORMANT';
    let chipClass = '';
    let barWidth = 0;

    if (!empController.enabled) {
      this.empChip.className = 'panel telemetry-chip emp-chip';
      this.empStateEl.textContent = 'INACTIVE';
      this.empBarEl.style.width = '0%';
      this.empTargetEl.textContent = '';
      return;
    }

    if (phase === EMP_PHASE.IDLE) {
      stateText = 'CHARGING';
      barWidth = empController.getProgressNormalized() * 100;
    } else if (phase === EMP_PHASE.WARNING) {
      stateText = 'WARNING';
      chipClass = 'warning';
      barWidth = empController.getProgressNormalized() * 100;
    } else if (phase === EMP_PHASE.DISCHARGE) {
      stateText = 'DISCHARGE!';
      chipClass = 'active';
      barWidth = 100;
    } else if (phase === EMP_PHASE.RECOVERY) {
      stateText = 'RECOVERY';
      chipClass = 'active';
      barWidth = (1 - empController.getProgressNormalized()) * 100;
    }

    this.empChip.className = `panel telemetry-chip emp-chip${chipClass ? ' ' + chipClass : ''}`;
    this.empStateEl.textContent = stateText;
    this.empBarEl.style.width = `${barWidth.toFixed(1)}%`;

    const lockedSol = solenoids.find((s) => s.empLockRemaining > 0);
    this.empTargetEl.textContent = lockedSol
      ? `LOCKED: ${lockedSol.shortLabel} (${lockedSol.empLockRemaining.toFixed(1)}s)`
      : (lastActivatedId ? `NEXT TARGET: ${lastActivatedId}` : 'TARGET: NONE');
  }

  updateSolenoidPanel(sol, network) {
    if (!sol) {
      if (this.solenoidNameEl) this.solenoidNameEl.textContent = '—';
      if (this.activateBtn) this.activateBtn.disabled = true;
      return;
    }

    if (this.solenoidNameEl) this.solenoidNameEl.textContent = sol.name;
    if (this.solenoidHotkeyBadge) this.solenoidHotkeyBadge.textContent = `[${sol.hotkey}]`;

    const canAct = sol.canActivate();
    if (this.solenoidStatusEl) {
      this.solenoidStatusEl.textContent = canAct.code;
      this.solenoidStatusEl.className = `status-badge${sol.empLockRemaining > 0 ? ' emp-locked' : (sol.cooldownRemaining > 0 ? ' cooldown' : '')}`;
    }

    if (this.solenoidTimersEl) {
      if (sol.empLockRemaining > 0) {
        this.solenoidTimersEl.textContent = `EMP LOCKED ${sol.empLockRemaining.toFixed(1)}s`;
      } else if (sol.cooldownRemaining > 0) {
        this.solenoidTimersEl.textContent = `RECHARGING ${sol.cooldownRemaining.toFixed(2)}s`;
      } else {
        this.solenoidTimersEl.textContent = 'COIL CHARGED';
      }
    }

    if (this.solenoidChannelsEl && network) {
      const routes = network.computeOpenRoutesFrom(sol.id);
      if (routes.length === 0) {
        this.solenoidChannelsEl.textContent = 'ALL ROUTES BLOCKED';
      } else {
        this.solenoidChannelsEl.textContent = routes.map((r) => `→ ${r.targetId}`).join(', ');
      }
      if (this.solenoidEtaEl) {
        const minDelay = routes.reduce((m, r) => Math.min(m, r.totalDelay), Infinity);
        this.solenoidEtaEl.textContent = isFinite(minDelay)
          ? `${minDelay.toFixed(2)}s`
          : '— (blocked)';
      }
    }

    if (this.activateBtn) {
      this.activateBtn.disabled = !canAct.ok;
    }
  }

  updateFloodgateList(floodgates) {
    if (!this.floodgateList) return;
    this.floodgateList.innerHTML = '';
    for (const fg of floodgates) {
      const li = document.createElement('li');
      li.className = 'floodgate-item';
      const nameSpan = document.createElement('span');
      nameSpan.textContent = fg.name;
      const stateSpan = document.createElement('span');
      stateSpan.className = `gate-pill ${fg.state.toLowerCase()}`;
      stateSpan.textContent = fg.state;
      li.appendChild(nameSpan);
      li.appendChild(stateSpan);
      this.floodgateList.appendChild(li);
    }
  }

}
