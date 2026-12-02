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

  // ─── Canal Segments ─────────────────────────────────────────────────

  drawCanals(edges, network) {
    const ctx = this.ctx;
    const scale = this.camera.scale;

    for (const edge of edges) {
      const fromInfo = network.nodeById.get(edge.from);
      const toInfo = network.nodeById.get(edge.to);
      if (!fromInfo || !toInfo) continue;

      const A = fromInfo.entity;
      const B = toInfo.entity;
      const asc = this.ws(A.wx, A.wy, A.wz || 0);
      const bsc = this.ws(B.wx, B.wy, B.wz || 0);

      const fg = network.getFloodgateForEdge(edge.id);
      const isSilted = fg && fg.isSilted();
      const isBlocked = fg && !fg.isPassable();

      const canalW = 13 * scale;
      ctx.save();

      // 1. Stone / oxidized copper canal wall casing (drawn underneath water)
      ctx.strokeStyle = isSilted ? 'rgba(102,81,60,0.75)' : 'rgba(25, 48, 66, 0.95)';
      ctx.lineWidth = canalW + 6 * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(asc.x, asc.y);
      ctx.lineTo(bsc.x, bsc.y);
      ctx.stroke();

      // Copper edge trim
      ctx.strokeStyle = isSilted ? 'rgba(139,112,85,0.45)' : 'rgba(184,109,66,0.34)';
      ctx.lineWidth = canalW + 7.5 * scale;
      ctx.stroke();

      // 2. Water / sediment body
      const gradient = ctx.createLinearGradient(asc.x, asc.y, bsc.x, bsc.y);
      if (isSilted) {
        gradient.addColorStop(0, 'rgba(102,81,60,0.88)');
        gradient.addColorStop(0.5, 'rgba(82,61,40,0.92)');
        gradient.addColorStop(1, 'rgba(102,81,60,0.88)');
      } else if (isBlocked) {
        gradient.addColorStop(0, 'rgba(12,38,49,0.78)');
        gradient.addColorStop(1, 'rgba(12,38,49,0.78)');
      } else {
        const flowPhase = ((this.wallTime * 0.55 + (A.wx + A.wy) * 0.35) % 1);
        gradient.addColorStop(0, 'rgba(16,59,73,0.92)');
        gradient.addColorStop(clamp(flowPhase, 0.12, 0.88), 'rgba(22,123,131,0.86)');
        gradient.addColorStop(1, 'rgba(12,46,60,0.92)');
      }

      ctx.strokeStyle = gradient;
      ctx.lineWidth = canalW;
      ctx.beginPath();
      ctx.moveTo(asc.x, asc.y);
      ctx.lineTo(bsc.x, bsc.y);
      ctx.stroke();

      // 3. Animated water surface sheen & directional flow chevrons (open canals)
      if (!isSilted && !isBlocked) {
        const wt = this.wallTime;
        const rippleAlpha = 0.22 + Math.sin(wt * 1.8 + (A.wx + A.wy)) * 0.08;
        const midX = (asc.x + bsc.x) * 0.5 + Math.sin(wt * 2.2) * 2;
        const midY = (asc.y + bsc.y) * 0.5 + Math.cos(wt * 1.9) * 1.4;
        ctx.globalAlpha = rippleAlpha;
        ctx.strokeStyle = PALETTE.PULSE_CYAN;
        ctx.lineWidth = 1.4 * scale;
        ctx.beginPath();
        ctx.moveTo(asc.x, asc.y);
        ctx.quadraticCurveTo(midX, midY, bsc.x, bsc.y);
        ctx.stroke();

        // Directional flow chevrons along open canal
        const angle = Math.atan2(bsc.y - asc.y, bsc.x - asc.x);
        ctx.globalAlpha = 0.45;
        ctx.strokeStyle = PALETTE.PULSE_CYAN;
        ctx.lineWidth = 1.6 * scale;
        for (let k = 0; k < 2; k += 1) {
          const ft = ((wt * 0.45 + k * 0.5) % 0.72) + 0.14;
          const cx = asc.x + (bsc.x - asc.x) * ft;
          const cy = asc.y + (bsc.y - asc.y) * ft;
          const cs = 4.5 * scale;
          ctx.beginPath();
          ctx.moveTo(cx - Math.cos(angle - 0.6) * cs, cy - Math.sin(angle - 0.6) * cs);
          ctx.lineTo(cx, cy);
          ctx.lineTo(cx - Math.cos(angle + 0.6) * cs, cy - Math.sin(angle + 0.6) * cs);
          ctx.stroke();
        }
      } else if (isSilted) {
        // Diagonal silt striations
        ctx.globalAlpha = 0.42;
        ctx.strokeStyle = PALETTE.SILT_LIGHT;
        ctx.lineWidth = 1.8 * scale;
        ctx.setLineDash([4 * scale, 5 * scale]);
        ctx.beginPath();
        ctx.moveTo(asc.x, asc.y);
        ctx.lineTo(bsc.x, bsc.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.restore();

      // Canal delay badge (shifted toward upstream when a non-silted gate sits on the edge)
      if (edge.label) {
        const hasGate = Boolean(fg && !isSilted);
        const labelT = hasGate ? 0.34 : 0.5;
        const mx = asc.x + (bsc.x - asc.x) * labelT;
        const my = asc.y + (bsc.y - asc.y) * labelT + (isSilted ? 12 * scale : 0);
        ctx.save();
        ctx.globalAlpha = isBlocked ? 0.68 : 0.9;
        ctx.font = `${Math.max(9, 10 * scale)}px monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const tw = ctx.measureText(edge.label).width;
        ctx.fillStyle = 'rgba(9,21,34,0.88)';
        ctx.fillRect(mx - tw * 0.5 - 4, my - 7, tw + 8, 14);
        ctx.fillStyle = isSilted ? PALETTE.SILT_LIGHT : (isBlocked ? '#93aeb5' : PALETTE.PULSE_CYAN);
        ctx.fillText(edge.label, mx, my);
        ctx.restore();
      }
    }
  }

  drawSiltedWarningIcons(edges, network) {
    const ctx = this.ctx;
    const scale = this.camera.scale;
    for (const edge of edges) {
      const fg = network.getFloodgateForEdge(edge.id);
      if (!fg || !fg.isSilted()) continue;

      const A = network.nodeById.get(edge.from)?.entity;
      const B = network.nodeById.get(edge.to)?.entity;
      if (!A || !B) continue;

      const mx = (this.ws(A.wx, A.wy).x + this.ws(B.wx, B.wy).x) * 0.5;
      const my = (this.ws(A.wx, A.wy).y + this.ws(B.wx, B.wy).y) * 0.5;
      const sz = 13 * scale;

      ctx.save();
      ctx.globalAlpha = 0.92;

      // Dark silt badge background
      ctx.fillStyle = 'rgba(9,21,34,0.9)';
      ctx.beginPath();
      ctx.arc(mx, my - 14, sz + 2, 0, Math.PI * 2);
      ctx.fill();

      // Silt bar icon (sediment stripes)
      ctx.fillStyle = PALETTE.SILT_BROWN;
      ctx.beginPath();
      ctx.roundRect(mx - sz * 0.75, my - 14 - sz * 0.5, sz * 1.5, sz * 0.35, 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.SILT_LIGHT;
      ctx.beginPath();
      ctx.roundRect(mx - sz * 0.55, my - 14 - sz * 0.1, sz * 1.1, sz * 0.3, 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.SILT_BROWN;
      ctx.beginPath();
      ctx.roundRect(mx - sz * 0.65, my - 14 + sz * 0.3, sz * 1.3, sz * 0.28, 2);
      ctx.fill();

      // SILTED label
      ctx.font = `bold ${Math.max(8, 7 * scale)}px monospace`;
      ctx.fillStyle = PALETTE.WARNING_AMBER;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SILTED', mx, my);
      ctx.restore();
    }
  }

  // ─── Floodgates ──────────────────────────────────────────────────────

  drawFloodgates(floodgates, network) {
    const ctx = this.ctx;
    const scale = this.camera.scale;

    for (const fg of floodgates) {
      if (fg.isSilted()) continue; // silted drawn with canal icon
      const edge = network.edgeById?.get(fg.edgeId);
      const A = network.nodeById.get(edge?.from)?.entity;
      const B = network.nodeById.get(edge?.to)?.entity;
      if (!A || !B) continue;

      const t = fg.openAmount;
      const asc = this.ws(A.wx, A.wy);
      const bsc = this.ws(B.wx, B.wy);
      // Place floodgate downstream of the delay badge so they never overlap
      const gateT = 0.64;
      const mx = asc.x + (bsc.x - asc.x) * gateT;
      const my = asc.y + (bsc.y - asc.y) * gateT;

      const gateH = 20 * scale * (1 - t * 0.85);
      const gateW = 16 * scale;

      ctx.save();
      const isOpen = fg.state === FLOODGATE_STATE.OPEN;
      ctx.fillStyle = isOpen ? 'rgba(22,123,131,0.72)' : 'rgba(24,38,50,0.92)';
      ctx.strokeStyle = isOpen ? PALETTE.PULSE_CYAN : 'rgba(184,109,66,0.8)';
      ctx.lineWidth = 1.6;
      ctx.fillRect(mx - gateW * 0.5, my - gateH, gateW, gateH);
      ctx.strokeRect(mx - gateW * 0.5, my - gateH, gateW, gateH);

      // Turbulence at base when open or clearing
      if (fg.state === FLOODGATE_STATE.OPEN || fg.state === FLOODGATE_STATE.CLEARING) {
        const bubbleX = mx + Math.sin(fg.turbulencePhase) * 4 * scale;
        ctx.globalAlpha = 0.4;
        ctx.fillStyle = PALETTE.FOAM;
        ctx.beginPath();
        ctx.arc(bubbleX, my + 4, 2.8 * scale, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  // ─── Pulses ─────────────────────────────────────────────────────────

  drawPulses(pulses, network) {
    const ctx = this.ctx;
    const scale = this.camera.scale;

    for (const pulse of pulses) {
      if (pulse.state !== PULSE_STATE.TRAVELING) continue;

      const A = network.nodeById.get(pulse.fromId)?.entity;
      const B = network.nodeById.get(pulse.targetId)?.entity;
      if (!A || !B) continue;

      const asc = this.ws(A.wx, A.wy, A.wz || 0);
      const bsc = this.ws(B.wx, B.wy, B.wz || 0);

      const px = asc.x + (bsc.x - asc.x) * pulse.progress;
      const py = asc.y + (bsc.y - asc.y) * pulse.progress;

      // Trailing glow trail
      const tailSteps = 8;
      for (let i = tailSteps; i >= 0; i -= 1) {
        const trailT = pulse.progress - (i / tailSteps) * 0.18;
        if (trailT < 0) continue;
        const tx = asc.x + (bsc.x - asc.x) * trailT;
        const ty = asc.y + (bsc.y - asc.y) * trailT;
        const alpha = ((tailSteps - i) / tailSteps) * 0.45;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = PALETTE.PULSE_CYAN;
        ctx.beginPath();
        ctx.arc(tx, ty, 3.5 * scale * (i / tailSteps + 0.4), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Core pulse orb
      ctx.save();
      const r = 7 * scale;
      const grd = ctx.createRadialGradient(px, py, 0, px, py, r * 1.6);
      grd.addColorStop(0, '#FFFFFF');
      grd.addColorStop(0.35, PALETTE.PULSE_CYAN);
      grd.addColorStop(1, 'transparent');
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(px, py, r * 1.6, 0, Math.PI * 2);
      ctx.fill();

      // Bright core
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(px, py, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // ─── Ripple Rings ────────────────────────────────────────────────────

  drawRipples(ripples) {
    const ctx = this.ctx;
    const scale = this.camera.scale;

    for (const r of ripples) {
      const t = r.age / r.duration;
      const sc = this.ws(r.wx, r.wy, 0);
      const curR = r.maxRadius * easeOutCubic(t) * 55 * scale;
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.55;
      ctx.strokeStyle = r.color || PALETTE.PULSE_CYAN;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(sc.x, sc.y, curR * 1.1, curR * 0.52, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  render() {}
}
