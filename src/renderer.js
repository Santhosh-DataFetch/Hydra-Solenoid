import { PALETTE } from './config.js';
import { FLOODGATE_STATE, EMP_PHASE } from './config.js';
import { PINLOCK_STATE } from './pinlock.js';
import { PULSE_STATE } from './pulse.js';
import { getDepthKey } from './isometric.js';
import { clamp, easeOutCubic } from './animation.js';

/**
 * Full Canvas 2D procedural renderer for HYDRA SOLENOID.
 * Uses painter's algorithm with deterministic depth-sort.
 */
export class Renderer {
  constructor(canvas, camera) {
    this.canvas = canvas;
    this.camera = camera;
    this.ctx = canvas.getContext('2d');
    this.simTime = 0;
    this.wallTime = 0;
  }

  resize() {
    const { cssWidth, cssHeight, dpr } = this.camera;
    this.canvas.width = Math.round(cssWidth * dpr);
    this.canvas.height = Math.round(cssHeight * dpr);
    this.canvas.style.width = `${cssWidth}px`;
    this.canvas.style.height = `${cssHeight}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // ─── Core Draw Utilities ────────────────────────────────────────────

  ws(wx, wy, wz = 0) {
    return this.camera.worldToScreen(wx, wy, wz);
  }

  drawIsoTile(ctx, cx, cy, w, h, fill, stroke, shadowAlpha = 0.22) {
    const hw = w * 0.5;
    const hh = h * 0.5;
    // Shadow beneath
    if (shadowAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = shadowAlpha;
      ctx.beginPath();
      ctx.ellipse(cx, cy + hh * 0.65, hw * 0.9, hh * 0.4, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#000000';
      ctx.fill();
      ctx.restore();
    }
    // Diamond face
    ctx.beginPath();
    ctx.moveTo(cx, cy - hh);
    ctx.lineTo(cx + hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx - hw, cy);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  drawIsoBox(ctx, cx, cy, w, h, depth, topColor, leftColor, rightColor, strokeColor) {
    const hw = w * 0.5;
    const hh = h * 0.5;
    // Top face
    ctx.beginPath();
    ctx.moveTo(cx, cy - hh);
    ctx.lineTo(cx + hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx - hw, cy);
    ctx.closePath();
    ctx.fillStyle = topColor;
    ctx.fill();
    if (strokeColor) { ctx.strokeStyle = strokeColor; ctx.lineWidth = 0.9; ctx.stroke(); }

    // Left face
    ctx.beginPath();
    ctx.moveTo(cx - hw, cy);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx, cy + hh + depth);
    ctx.lineTo(cx - hw, cy + depth);
    ctx.closePath();
    ctx.fillStyle = leftColor;
    ctx.fill();
    if (strokeColor) { ctx.strokeStyle = strokeColor; ctx.lineWidth = 0.9; ctx.stroke(); }

    // Right face
    ctx.beginPath();
    ctx.moveTo(cx, cy + hh);
    ctx.lineTo(cx + hw, cy);
    ctx.lineTo(cx + hw, cy + depth);
    ctx.lineTo(cx, cy + hh + depth);
    ctx.closePath();
    ctx.fillStyle = rightColor;
    ctx.fill();
    if (strokeColor) { ctx.strokeStyle = strokeColor; ctx.lineWidth = 0.9; ctx.stroke(); }
  }

  // ─── Background & Ground ────────────────────────────────────────────

  drawBackground(levelDef) {
    const ctx = this.ctx;
    const { cssWidth: W, cssHeight: H } = this.camera;

    // Sky & deep basin gradient
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#040D16');
    sky.addColorStop(0.45, '#071725');
    sky.addColorStop(1, '#0A2231');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Distant abandoned delta waterworks silhouettes disappearing into fog
    ctx.save();
    ctx.fillStyle = 'rgba(10, 30, 44, 0.55)';
    const horizonY = H * 0.24;
    const pillars = [0.08, 0.16, 0.28, 0.72, 0.84, 0.92];
    for (let i = 0; i < pillars.length; i += 1) {
      const px = W * pillars[i];
      const pw = (i % 2 === 0 ? 34 : 52);
      const ph = 70 + (i % 3) * 38;
      ctx.fillRect(px - pw * 0.5, horizonY - ph, pw, ph + H * 0.14);
      // Aqueduct arch span
      if (i < pillars.length - 1 && Math.abs(pillars[i + 1] - pillars[i]) < 0.18) {
        const nx = W * pillars[i + 1];
        ctx.fillRect(px, horizonY - ph * 0.45, nx - px, 14);
      }
    }
    ctx.restore();

    // Atmospheric volumetric fog layers
    const t = this.wallTime;
    for (let i = 0; i < 3; i += 1) {
      const phase = t * 0.03 + i * 1.4;
      ctx.save();
      ctx.globalAlpha = 0.055 + Math.sin(phase) * 0.015;
      const rg = ctx.createRadialGradient(W * 0.5, H * 0.34, 0, W * 0.5, H * 0.34, W * 0.72);
      rg.addColorStop(0, '#1F7F88');
      rg.addColorStop(1, 'transparent');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    // Mist tendrils drifting across lower flooded basins
    for (let i = 0; i < 6; i += 1) {
      const phase = t * 0.018 + i * 2.3;
      const x = W * (0.08 + (i % 3) * 0.42) + Math.sin(phase) * 42;
      const y = H * 0.62 + i * 15;
      ctx.save();
      ctx.globalAlpha = 0.03 + Math.sin(phase * 0.5) * 0.012;
      const mg = ctx.createRadialGradient(x, y, 0, x, y, 180);
      mg.addColorStop(0, '#71E6E0');
      mg.addColorStop(1, 'transparent');
      ctx.fillStyle = mg;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  drawGroundGrid(levelDef) {
    const ctx = this.ctx;
    const scale = this.camera.scale;
    const tileW = 128 * scale;
    const tileH = 64 * scale;

    const allNodes = levelDef
      ? [...(levelDef.solenoids || []), ...(levelDef.junctions || []), ...(levelDef.pinlocks || [])]
      : [];
    const maxX = allNodes.length > 0 ? Math.ceil(Math.max(...allNodes.map((n) => n.wx)) + 0.4) : 6;
    const maxY = allNodes.length > 0 ? Math.ceil(Math.max(...allNodes.map((n) => n.wy)) + 0.4) : 4;

    // Outer deep water basin frame
    const cTop = this.ws(-0.8, -0.8, 0);
    const cRight = this.ws(maxX + 0.8, -0.8, 0);
    const cBottom = this.ws(maxX + 0.8, maxY + 0.8, 0);
    const cLeft = this.ws(-0.8, maxY + 0.8, 0);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cTop.x, cTop.y);
    ctx.lineTo(cRight.x, cRight.y);
    ctx.lineTo(cBottom.x, cBottom.y);
    ctx.lineTo(cLeft.x, cLeft.y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(10, 42, 56, 0.58)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(184, 109, 66, 0.35)';
    ctx.lineWidth = 2 * scale;
    ctx.stroke();
    ctx.restore();

    // Draw industrial stone-and-metal deck foundation tiles
    for (let gy = 0; gy <= maxY; gy += 1) {
      for (let gx = 0; gx <= maxX; gx += 1) {
        const sc = this.ws(gx, gy, 0);
        const isDark = (gx + gy) % 2 === 0;
        const topC = isDark ? 'rgba(15, 31, 46, 0.88)' : 'rgba(19, 38, 55, 0.88)';
        this.drawIsoTile(ctx, sc.x, sc.y, tileW, tileH, topC, 'rgba(22,123,131,0.22)', 0);

        // Rivet corners on platform slabs
        ctx.save();
        ctx.fillStyle = 'rgba(184, 109, 66, 0.25)';
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, 1.4 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  render() {}
}
