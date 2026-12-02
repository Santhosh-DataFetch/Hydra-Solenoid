/**
 * HYDRA SOLENOID (G1273) — main.js
 * Bootstrap: canvas init, state machine, game loop, HUD/dialog/button wiring.
 */

import { GAME_STATE, StateMachine } from './state.js';
import { IsometricCamera } from './camera.js';
import { Renderer } from './renderer.js';
import { InputHandler } from './input.js';
import { UIController } from './ui.js';
import { SoundEngine } from './audio.js';
import { ParticlePool } from './particles.js';
import { ScreenFeedback } from './animation.js';
import { Game } from './game.js';
import { LEVELS } from './levels.js';
import { PARTICLE_POOL_SIZE } from './config.js';

// ─── Global setup ─────────────────────────────────────────────────────────────

const canvas = document.getElementById('game-canvas');
const stateMachine = new StateMachine(GAME_STATE.BOOT);
const camera = new IsometricCamera();
const renderer = new Renderer(canvas, camera);
const inputHandler = new InputHandler(canvas);
const ui = new UIController();
const audio = new SoundEngine();
const particles = new ParticlePool(PARTICLE_POOL_SIZE);
const feedback = new ScreenFeedback();
const game = new Game(stateMachine, camera, renderer, ui, audio, particles, feedback);

window.__game = game;

let selectedLevelIdx = 0;
let pausedByDialog = false;
let reopenPauseAfterControls = false;

// ─── Resize handling ──────────────────────────────────────────────────────────

function handleResize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  camera.resize(window.innerWidth, window.innerHeight, dpr);
  renderer.resize();
  if (game.solenoids && game.solenoids.length > 0) {
    camera.setBoardBoundsFromNodes([...game.solenoids, ...game.junctions, ...game.pinlocks]);
  }
}

const ro = new ResizeObserver(handleResize);
ro.observe(document.body);
handleResize();

// ─── Audio unlock ─────────────────────────────────────────────────────────────

function unlockAudio() {
  audio.unlock();
}
document.addEventListener('pointerdown', unlockAudio, { once: true });
document.addEventListener('keydown', unlockAudio, { once: true });

// ─── State transitions ────────────────────────────────────────────────────────

stateMachine.onChange((to) => {
  switch (to) {
    case GAME_STATE.TITLE:
      ui.hideBanner();
      ui.showHUD(false);
      ui.showScreen('title');
      break;
    case GAME_STATE.LEVEL_INTRO:
      ui.hideBanner();
      ui.showHUD(false);
      ui.populateIntroScreen(LEVELS[selectedLevelIdx]);
      ui.showScreen('intro');
      break;
    case GAME_STATE.PLAYING:
      ui.hideAllScreens();
      ui.showHUD(true);
      break;
    default:
      break;
  }
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

function byId(id) {
  return document.getElementById(id);
}

function wire(id, fn) {
  const el = byId(id);
  if (el) el.addEventListener('click', fn);
}

function selectLevelCard(idx) {
  selectedLevelIdx = idx;
  game.levelIdx = idx;
  game.levelDef = LEVELS[idx];
  const cards = document.querySelectorAll('.level-card');
  cards.forEach((card) => {
    card.classList.toggle('selected', Number(card.dataset.level) === idx);
  });
}

function openIntroForLevel(idx) {
  selectLevelCard(idx);
  stateMachine.transition(GAME_STATE.LEVEL_INTRO);
}

// ─── Title & Intro wiring ─────────────────────────────────────────────────────

document.querySelectorAll('.level-card').forEach((card) => {
  card.addEventListener('click', () => {
    selectLevelCard(Number(card.dataset.level));
  });
});

wire('btn-start-operation', () => {
  openIntroForLevel(selectedLevelIdx);
});

wire('btn-title-controls', () => {
  const dlg = byId('dialog-controls');
  if (dlg && !dlg.open) dlg.showModal();
});

wire('btn-begin-level', () => {
  game.loadLevel(selectedLevelIdx);
  stateMachine.transition(GAME_STATE.PLAYING);
});

wire('btn-intro-back', () => {
  stateMachine.transition(GAME_STATE.TITLE);
});

// ─── HUD wiring ───────────────────────────────────────────────────────────────

wire('btn-activate-solenoid', () => game._activateSelected());
wire('btn-pause', () => game.pause());

wire('btn-help', () => {
  if (stateMachine.is(GAME_STATE.PLAYING)) {
    pausedByDialog = true;
    stateMachine.transition(GAME_STATE.PAUSED);
  }
  const dlg = byId('dialog-controls');
  if (dlg && !dlg.open) dlg.showModal();
});

wire('btn-restart-hud', () => {
  if (stateMachine.is(GAME_STATE.PLAYING)) {
    pausedByDialog = true;
    stateMachine.transition(GAME_STATE.PAUSED);
  }
  const dlg = byId('dialog-restart');
  if (dlg && !dlg.open) dlg.showModal();
});

// Quick-bar delegation (stable buttons)
byId('solenoid-quick-bar')?.addEventListener('click', (e) => {
  const btn = e.target.closest('.quick-sol-btn');
  if (btn) game.handleQuickBarClick(btn.dataset.solId);
});

// Mute & Volume controls
const muteBtn = byId('btn-mute');
const volumeSlider = byId('volume-slider');
const SVG_UNMUTED = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>';
const SVG_MUTED = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.796 8.796 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.99 8.99 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z"/></svg>';

if (muteBtn) {
  muteBtn.addEventListener('click', () => {
    const nextMuted = !audio.muted;
    audio.setMuted(nextMuted);
    muteBtn.setAttribute('aria-pressed', String(nextMuted));
    muteBtn.setAttribute('aria-label', nextMuted ? 'Unmute audio' : 'Toggle audio mute');
    muteBtn.innerHTML = nextMuted ? SVG_MUTED : SVG_UNMUTED;
  });
}

if (volumeSlider) {
  volumeSlider.addEventListener('input', () => {
    audio.setVolume(parseFloat(volumeSlider.value) / 100);
  });
}

// ─── Native <dialog> close event handlers ─────────────────────────────────────

const dialogPause = byId('dialog-pause');
const dialogControls = byId('dialog-controls');
const dialogRestart = byId('dialog-restart');

dialogPause?.addEventListener('close', () => {
  const action = dialogPause.returnValue;
  dialogPause.returnValue = '';
  if (action === 'controls') {
    reopenPauseAfterControls = true;
    if (dialogControls && !dialogControls.open) dialogControls.showModal();
  } else if (action === 'restart') {
    game.restartLevel();
  } else if (action === 'title') {
    stateMachine.transition(GAME_STATE.TITLE);
  } else {
    game.resume();
  }
});

dialogControls?.addEventListener('close', () => {
  if (reopenPauseAfterControls) {
    reopenPauseAfterControls = false;
    if (dialogPause && !dialogPause.open) dialogPause.showModal();
  } else if (pausedByDialog) {
    pausedByDialog = false;
    game.resume();
  }
});

dialogRestart?.addEventListener('close', () => {
  const action = dialogRestart.returnValue;
  dialogRestart.returnValue = '';
  if (action === 'confirm') {
    pausedByDialog = false;
    game.restartLevel();
  } else if (pausedByDialog) {
    pausedByDialog = false;
    game.resume();
  }
});

// ─── End / Recovery Screens ───────────────────────────────────────────────────

wire('btn-retry-lock', () => game.resumeFromSeqFailed());
wire('btn-seq-restart', () => game.restartLevel());

wire('btn-next-level', () => {
  const nextIdx = game.levelIdx + 1;
  if (nextIdx < LEVELS.length) {
    openIntroForLevel(nextIdx);
  } else {
    game.triggerVictory();
  }
});
wire('btn-replay-level', () => game.restartLevel());

wire('btn-gameover-retry', () => game.restartLevel());
wire('btn-gameover-title', () => stateMachine.transition(GAME_STATE.TITLE));

wire('btn-victory-replay', () => openIntroForLevel(0));
wire('btn-victory-title', () => stateMachine.transition(GAME_STATE.TITLE));

// ─── Global Keyboard Shortcuts ────────────────────────────────────────────────

document.addEventListener('keydown', (e) => {
  if (e.repeat) return;

  if (e.code === 'KeyR' && stateMachine.is(GAME_STATE.PLAYING)) {
    pausedByDialog = true;
    stateMachine.transition(GAME_STATE.PAUSED);
    if (dialogRestart && !dialogRestart.open) dialogRestart.showModal();
    return;
  }

  if ((e.code === 'Space' || e.code === 'Enter') && stateMachine.is(GAME_STATE.SEQUENCE_FAILED)) {
    e.preventDefault();
    game.resumeFromSeqFailed();
  }
});

// ─── Bootstrap ────────────────────────────────────────────────────────────────

selectLevelCard(0);
stateMachine.transition(GAME_STATE.TITLE);

// ─── Game Loop ────────────────────────────────────────────────────────────────

let lastTimestamp = null;

function loop(ts) {
  if (lastTimestamp === null) lastTimestamp = ts;
  const dt = Math.min((ts - lastTimestamp) / 1000, 0.1);
  lastTimestamp = ts;

  renderer.wallTime = ts / 1000;

  if (stateMachine.is(GAME_STATE.PLAYING)) {
    const keys = inputHandler.flushKeys();
    game.handleKeyboard(keys);
    const clicks = inputHandler.flushClicks();
    game.handleCanvasClick(clicks);
    game.handleHover(inputHandler.mouseX, inputHandler.mouseY);
    game.update(dt);
  } else if (
    (stateMachine.is(GAME_STATE.PAUSED) ||
      stateMachine.is(GAME_STATE.SEQUENCE_FAILED) ||
      stateMachine.is(GAME_STATE.LEVEL_COMPLETE) ||
      stateMachine.is(GAME_STATE.GAME_OVER)) &&
    game.network
  ) {
    // Discard stale input queued while paused/modal and keep frame drawn cleanly
    inputHandler.flushKeys();
    inputHandler.flushClicks();
    game.renderFrame();
  } else {
    inputHandler.flushKeys();
    inputHandler.flushClicks();
    renderer.ctx.clearRect(0, 0, camera.cssWidth, camera.cssHeight);
    renderer.drawBackground(game.levelDef || LEVELS[0]);
  }

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
