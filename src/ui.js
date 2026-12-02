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

}
