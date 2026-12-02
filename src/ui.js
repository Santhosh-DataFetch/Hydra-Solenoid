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

  updatePinLockPanel(activeLock, simTime) {
    if (!activeLock) {
      if (this.pinlockNameEl) this.pinlockNameEl.textContent = '—';
      return;
    }

    if (this.pinlockNameEl) this.pinlockNameEl.textContent = activeLock.name;

    const stateMap = {
      [PINLOCK_STATE.ARMED]: 'ARMED',
      [PINLOCK_STATE.IN_PROGRESS]: 'CADENCE ACTIVE',
      [PINLOCK_STATE.ENGAGED]: 'ENGAGED ✓',
      [PINLOCK_STATE.FAILED]: 'FAILED',
      [PINLOCK_STATE.SEALED]: 'SEALED',
    };
    if (this.pinlockStateTag) this.pinlockStateTag.textContent = stateMap[activeLock.state] || activeLock.state;

    // Sequence pills
    if (this.pinlockSeqPills) {
      this.pinlockSeqPills.innerHTML = '';
      for (let i = 0; i < activeLock.sequence.length; i += 1) {
        const step = activeLock.sequence[i];
        const pill = document.createElement('span');
        const done = i < activeLock.completedSteps.length;
        const isNext = i === activeLock.completedSteps.length;
        const failed = activeLock.state === PINLOCK_STATE.FAILED && i === activeLock.completedSteps.length;

        pill.className = `seq-pill${done ? ' locked' : ''}${isNext ? ' next' : ''}${failed ? ' failed' : ''}`;
        pill.textContent = step.sourceId;

        const small = document.createElement('small');
        small.textContent = i === 0 ? 'ANCHOR' : `+${step.offset.toFixed(2)}s`;
        pill.appendChild(small);
        this.pinlockSeqPills.appendChild(pill);
      }
    }

    // Feedback
    if (this.pinlockFeedbackEl) {
      if (activeLock.state === PINLOCK_STATE.FAILED) {
        this.pinlockFeedbackEl.textContent = activeLock.failureReason;
        this.pinlockFeedbackEl.className = 'pinlock-feedback warn';
      } else if (activeLock.state === PINLOCK_STATE.ENGAGED) {
        this.pinlockFeedbackEl.textContent = 'ALL PINS ENGAGED — LOCK SECURED';
        this.pinlockFeedbackEl.className = 'pinlock-feedback ok';
      } else if (activeLock.state === PINLOCK_STATE.IN_PROGRESS && activeLock.anchorTime !== null) {
        const next = activeLock.getNextStep();
        if (next) {
          const eta = (activeLock.anchorTime + next.offset) - simTime;
          this.pinlockFeedbackEl.textContent = `Beat ${activeLock.completedSteps.length + 1} ETA: ${Math.abs(eta).toFixed(2)}s${eta < 0 ? ' PAST — pulse now' : ' — prepare pulse'}`;
          this.pinlockFeedbackEl.className = eta < -next.window ? 'pinlock-feedback warn' : 'pinlock-feedback';
        }
      } else if (activeLock.state === PINLOCK_STATE.SEALED) {
        this.pinlockFeedbackEl.textContent = 'Complete previous lock first.';
        this.pinlockFeedbackEl.className = 'pinlock-feedback';
      } else {
        this.pinlockFeedbackEl.textContent = `Pulse ${activeLock.sequence[0]?.sourceId} to anchor cadence Beat 1.`;
        this.pinlockFeedbackEl.className = 'pinlock-feedback';
      }
    }
  }

  updatePulseTransit(pulses, simTime = 0) {
    if (!this.pulseTransitList) return;
    this.pulseTransitList.innerHTML = '';
    const active = pulses.filter((p) => p.state === 'TRAVELING');
    if (active.length === 0) {
      const li = document.createElement('li');
      li.className = 'empty-transit';
      li.textContent = 'No pulses in canal';
      this.pulseTransitList.appendChild(li);
      return;
    }
    for (const p of active) {
      const li = document.createElement('li');
      li.className = 'transit-item';
      const rem = Math.max(0, p.arrivalTime - simTime);
      li.innerHTML = `
        <span>${p.sourceId} → ${p.targetId}</span>
        <span style="color:#71E6E0">${rem.toFixed(2)}s</span>
      `;
      this.pulseTransitList.appendChild(li);
    }
  }

  updateRhythmTimeline(activeLock, simTime, solenoids, pulses = [], network = null) {
    if (!this.rhythmTrack) return;

    // Clear old dynamic markers (preserve playhead)
    for (const el of this._beatMarkerEls) {
      el.remove();
    }
    this._beatMarkerEls = [];

    if (!activeLock || activeLock.state === PINLOCK_STATE.ENGAGED ||
        activeLock.state === PINLOCK_STATE.SEALED) {
      if (this.rhythmPlayhead) this.rhythmPlayhead.className = 'rhythm-playhead';
      return;
    }

    const span = TIMING_DEFAULTS.TIMELINE_SPAN;
    const anchor = activeLock.anchorTime;
    const now = simTime;
    const startTime = anchor !== null ? anchor : now;

    // Playhead position
    if (anchor !== null) {
      const playheadT = clamp01((now - startTime) / span);
      if (this.rhythmPlayhead) {
        this.rhythmPlayhead.style.left = `${playheadT * 100}%`;
        this.rhythmPlayhead.className = 'rhythm-playhead live';
      }
    } else if (this.rhythmPlayhead) {
      this.rhythmPlayhead.style.left = '6%';
      this.rhythmPlayhead.className = 'rhythm-playhead';
    }

    const anchorPctOffset = anchor === null ? 0.06 : 0;

    // Beat markers
    for (let i = 0; i < activeLock.sequence.length; i += 1) {
      const step = activeLock.sequence[i];
      const beatTime = startTime + (i === 0 ? 0 : step.offset);
      const done = i < activeLock.completedSteps.length;
      const pct = clamp01(anchorPctOffset + (beatTime - startTime) / span) * 100;

      // Timing window zone
      const halfWindow = (step.window / span) * 100;
      const zone = document.createElement('div');
      zone.className = `rhythm-window-zone${i === activeLock.completedSteps.length ? ' active-target' : ''}`;
      zone.style.left = `${Math.max(0, pct - halfWindow)}%`;
      zone.style.width = `${halfWindow * 2}%`;
      this.rhythmTrack.appendChild(zone);
      this._beatMarkerEls.push(zone);

      // Beat marker bar
      const marker = document.createElement('div');
      marker.className = `rhythm-beat-marker${done ? ' done' : ''}`;
      marker.style.left = `${pct}%`;
      this.rhythmTrack.appendChild(marker);
      this._beatMarkerEls.push(marker);

      // Label
      const label = document.createElement('div');
      label.className = 'rhythm-beat-label';
      label.style.left = `${pct}%`;
      label.style.top = '4px';
      label.textContent = `${step.sourceId} ${i === 0 ? '(A)' : `+${step.offset.toFixed(2)}s`}`;
      this.rhythmTrack.appendChild(label);
      this._beatMarkerEls.push(label);
    }

    // Predicted arrival indicators for pulses currently in transit
    if (pulses && pulses.length > 0 && network) {
      const routesBySource = new Map();
      for (const sol of solenoids) {
        const routes = network.computeOpenRoutesFrom(sol.id).filter((r) => r.targetId === activeLock.id);
        if (routes.length > 0) {
          routesBySource.set(sol.id, Math.min(...routes.map((r) => r.totalDelay)));
        }
      }

      for (const p of pulses) {
        if (p.state !== 'TRAVELING') continue;
        const fullDelay = routesBySource.get(p.sourceId);
        if (fullDelay === undefined) continue;
        const estArrival = p.originTime + fullDelay;
        if (estArrival < now - 0.1) continue;
        const pct = clamp01(anchorPctOffset + (estArrival - startTime) / span) * 100;
        const dot = document.createElement('div');
        dot.className = 'rhythm-pulse-dot';
        dot.style.left = `${pct}%`;
        dot.title = `${p.sourceId} ETA ${Math.max(0, estArrival - now).toFixed(2)}s`;
        this.rhythmTrack.appendChild(dot);
        this._beatMarkerEls.push(dot);
      }
    }
  }

  showTimingJudgment(text, kind = 'perfect') {
    if (!this.timingJudgment) return;
    this.timingJudgment.textContent = text;
    this.timingJudgment.className = `timing-judgment ${kind}`;
    clearTimeout(this._timingTimeout);
    this._timingTimeout = setTimeout(() => {
      if (this.timingJudgment) {
        this.timingJudgment.textContent = '';
        this.timingJudgment.className = 'timing-judgment';
      }
    }, 1200);
  }

  updateSolenoidQuickBar(solenoids, selectedId) {
    if (!this.solenoidQuickBar) return;

    // Build buttons only when solenoid layout changes so clicks & focus remain rock-solid
    const key = solenoids.map((s) => s.id).join(',');
    if (this._quickBarKey !== key) {
      this._quickBarKey = key;
      this._quickBarButtons = new Map();
      this.solenoidQuickBar.innerHTML = '';
      for (const sol of solenoids) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'quick-sol-btn';
        btn.dataset.solId = sol.id;
        btn.setAttribute('aria-label', `Select ${sol.name}, hotkey ${sol.hotkey}`);

        const leftGroup = document.createElement('span');
        leftGroup.innerHTML = `<strong>[${sol.hotkey}]</strong> ${sol.shortLabel}`;

        const rightGroup = document.createElement('span');
        btn.appendChild(leftGroup);
        btn.appendChild(rightGroup);
        this.solenoidQuickBar.appendChild(btn);
        this._quickBarButtons.set(sol.id, { btn, rightGroup });
      }
    }

    for (const sol of solenoids) {
      const entry = this._quickBarButtons.get(sol.id);
      if (!entry) continue;
      const { btn, rightGroup } = entry;
      const nextClass = `quick-sol-btn${sol.id === selectedId ? ' selected' : ''}${sol.empLockRemaining > 0 ? ' emp-locked' : ''}`;
      if (btn.className !== nextClass) btn.className = nextClass;

      let statusTxt = 'READY';
      let color = '#71e6e0';
      if (sol.empLockRemaining > 0) {
        statusTxt = `EMP ${sol.empLockRemaining.toFixed(1)}s`;
        color = '#cfb7f7';
      } else if (sol.cooldownRemaining > 0) {
        statusTxt = `CD ${sol.cooldownRemaining.toFixed(2)}s`;
        color = '#ffad4d';
      }
      if (rightGroup.textContent !== statusTxt) rightGroup.textContent = statusTxt;
      if (rightGroup.style.color !== color) rightGroup.style.color = color;
    }
  }

  populateIntroScreen(levelDef) {
    const tagEl = document.getElementById('intro-sector-tag');
    const headingEl = document.getElementById('intro-heading');
    const bodyEl = document.getElementById('intro-body');
    const bulletsEl = document.getElementById('intro-bullets');

    if (tagEl) tagEl.textContent = levelDef.sectorTag || levelDef.name;
    if (headingEl) headingEl.textContent = levelDef.name;
    if (bodyEl) bodyEl.textContent = levelDef.briefing;
    if (bulletsEl) {
      bulletsEl.innerHTML = '';
      for (const b of levelDef.briefingBullets || []) {
        const li = document.createElement('li');
        li.textContent = b;
        bulletsEl.appendChild(li);
      }
    }
  }

  populateCompleteScreen(levelDef, stats, hasNext, nextLevelNumber = 2) {
    const summaryEl = document.getElementById('complete-summary');
    const statsEl = document.getElementById('complete-stats');
    const nextBtn = document.getElementById('btn-next-level');

    if (summaryEl) summaryEl.textContent = `${levelDef.name} cleared. All aqueduct pin-locks have engaged.`;
    if (statsEl) this._renderStatGrid(statsEl, stats);
    if (nextBtn) {
      nextBtn.hidden = false;
      nextBtn.textContent = hasNext ? `PROCEED TO SECTOR 0${nextLevelNumber}` : 'FINAL OPERATION DEBRIEF';
    }
  }

  populateVictoryScreen(stats) {
    const statsEl = document.getElementById('victory-stats');
    if (statsEl) this._renderStatGrid(statsEl, stats);
  }

  populateSeqFailedScreen(reason, sealsRemaining, maxSeals) {
    const reasonEl = document.getElementById('seq-failed-reason');
    const sealsEl = document.getElementById('seq-failed-seals');
    if (reasonEl) reasonEl.textContent = reason;
    if (sealsEl) {
      sealsEl.textContent = `Hydraulic seals remaining: ${sealsRemaining} / ${maxSeals}`;
    }
  }

  _renderStatGrid(el, stats) {
    el.innerHTML = '';
    for (const [label, value] of Object.entries(stats)) {
      const box = document.createElement('div');
      box.className = 'stat-box';
      box.innerHTML = `<div class="stat-label">${label}</div><div class="stat-value">${value}</div>`;
      el.appendChild(box);
    }
  }
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}
