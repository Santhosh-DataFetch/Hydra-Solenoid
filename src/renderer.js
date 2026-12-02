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

  // ─── Solenoid Nodes ─────────────────────────────────────────────────

  drawSolenoid(sol) {
    const ctx = this.ctx;
    const scale = this.camera.scale;
    const sc = this.ws(sol.wx, sol.wy, sol.wz);
    const t = this.wallTime;

    const isEmpLocked = sol.empLockRemaining > 0;
    const isCooldown = sol.cooldownRemaining > 0;

    const baseH = 28 * scale;
    const bodyW = 36 * scale;
    const bodyH = 20 * scale;
    const plungerRecoil = easeOutCubic(sol.plungerAnim) * 10 * scale;
    const idleVibration = Math.sin(t * 3.4 + sol.wx * 2.3) * 0.5 * scale;

    // Shadow
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y + baseH * 0.3, bodyW * 0.7, bodyH * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Base plinth (isometric box)
    const baseC = isEmpLocked ? '#1A112E' : '#152130';
    const baseLeft = isEmpLocked ? '#0E0A1E' : '#0E1824';
    const baseRight = isEmpLocked ? '#1E1538' : '#12202C';
    this.drawIsoBox(ctx, sc.x, sc.y + baseH * 0.6, bodyW * 1.2, bodyH * 0.7, baseH * 0.45,
      baseC, baseLeft, baseRight, 'rgba(22,123,131,0.3)');

    // Copper coil windings
    const coilY = sc.y + idleVibration;
    const coilGlow = sol.coilGlow;
    const coilR = 12 * scale;
    const coilCount = 5;

    for (let i = 0; i < coilCount; i += 1) {
      const fy = coilY - (i * 4.5 * scale);
      const ellW = coilR * (1 - i * 0.06);
      const brightness = isEmpLocked ? 0.25 : (0.6 + coilGlow * 0.4 + Math.sin(t * 2.2 + i) * 0.08);

      ctx.save();
      ctx.globalAlpha = brightness;
      const coilStroke = isEmpLocked ? PALETTE.EMP_VIOLET : PALETTE.COPPER;
      ctx.strokeStyle = coilStroke;
      ctx.lineWidth = 2.4 * scale;
      ctx.beginPath();
      ctx.ellipse(sc.x, fy, ellW, ellW * 0.44, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Coil glow halo
    if (coilGlow > 0.05 || sol.selected) {
      const halpha = sol.selected ? 0.28 : coilGlow * 0.35;
      ctx.save();
      ctx.globalAlpha = halpha;
      const hg = ctx.createRadialGradient(sc.x, coilY, 0, sc.x, coilY, 30 * scale);
      hg.addColorStop(0, PALETTE.COPPER_LIGHT);
      hg.addColorStop(1, 'transparent');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(sc.x, coilY, 30 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Plunger piston
    const plungerY = sc.y - 12 * scale - plungerRecoil;
    ctx.save();
    ctx.fillStyle = isEmpLocked ? PALETTE.EMP_VIOLET : (sol.selected ? PALETTE.PULSE_CYAN : '#8DBAC5');
    ctx.strokeStyle = isEmpLocked ? PALETTE.EMP_CORE : PALETTE.COPPER_LIGHT;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(sc.x - 4 * scale, plungerY - 14 * scale, 8 * scale, 18 * scale);
    ctx.fill();
    ctx.stroke();

    // Plunger head diamond
    ctx.beginPath();
    ctx.moveTo(sc.x, plungerY - 18 * scale);
    ctx.lineTo(sc.x + 7 * scale, plungerY - 12 * scale);
    ctx.lineTo(sc.x, plungerY - 6 * scale);
    ctx.lineTo(sc.x - 7 * scale, plungerY - 12 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // EMP flash overlay
    if (sol.empFlash > 0.05) {
      ctx.save();
      ctx.globalAlpha = sol.empFlash * 0.65;
      const eg = ctx.createRadialGradient(sc.x, sc.y, 0, sc.x, sc.y, 36 * scale);
      eg.addColorStop(0, PALETTE.EMP_CORE);
      eg.addColorStop(0.4, PALETTE.EMP_VIOLET);
      eg.addColorStop(1, 'transparent');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, 36 * scale, 0, Math.PI * 2);
      ctx.fill();
      // Spark arcs
      for (let i = 0; i < 6; i += 1) {
        const a = (Math.PI * 2 * i) / 6 + t * 8;
        const r1 = 14 * scale;
        const r2 = 22 * scale + Math.sin(t * 11 + i) * 4 * scale;
        ctx.strokeStyle = PALETTE.EMP_CORE;
        ctx.lineWidth = 1.2;
        ctx.globalAlpha = sol.empFlash * 0.9;
        ctx.beginPath();
        ctx.moveTo(sc.x + Math.cos(a) * r1, sc.y + Math.sin(a) * r1 * 0.5);
        ctx.lineTo(sc.x + Math.cos(a) * r2, sc.y + Math.sin(a) * r2 * 0.5);
        ctx.stroke();
      }
      ctx.restore();
    }

    // EMP lock timer ring
    if (isEmpLocked) {
      const lockProg = sol.empLockRemaining / Math.max(0.01, sol.empLockTotal);
      ctx.save();
      ctx.strokeStyle = PALETTE.EMP_VIOLET;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y - 8 * scale, 20 * scale, -Math.PI * 0.5, -Math.PI * 0.5 + lockProg * Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Selection ring
    if (sol.selected) {
      ctx.save();
      ctx.strokeStyle = PALETTE.PULSE_CYAN;
      ctx.lineWidth = 2.4;
      ctx.globalAlpha = 0.8 + Math.sin(t * 3.8) * 0.15;
      ctx.beginPath();
      ctx.ellipse(sc.x, sc.y, 26 * scale, 14 * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Hover ring
    if (sol.hovered && !sol.selected) {
      ctx.save();
      ctx.strokeStyle = 'rgba(113,230,224,0.42)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(sc.x, sc.y, 24 * scale, 12 * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Cooldown fill ring
    if (isCooldown && !isEmpLocked) {
      const cdProg = 1 - sol.cooldownRemaining / sol.cooldownDuration;
      ctx.save();
      ctx.strokeStyle = PALETTE.WARNING_AMBER;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y - 8 * scale, 20 * scale, -Math.PI * 0.5, -Math.PI * 0.5 + cdProg * Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Hotkey label
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.font = `bold ${Math.max(10, 11 * scale)}px monospace`;
    ctx.fillStyle = isEmpLocked ? PALETTE.EMP_VIOLET : (sol.selected ? PALETTE.PULSE_CYAN : PALETTE.COPPER_LIGHT);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`[${sol.hotkey}]`, sc.x, sc.y + 24 * scale);

    ctx.font = `${Math.max(8, 9 * scale)}px monospace`;
    ctx.fillStyle = isEmpLocked ? PALETTE.EMP_VIOLET : PALETTE.TEXT_MUTED || '#93aeb5';
    ctx.fillText(sol.shortLabel, sc.x, sc.y + 34 * scale);
    ctx.restore();
  }

  // ─── Junction Nodes ─────────────────────────────────────────────────

  drawJunction(junction) {
    const ctx = this.ctx;
    const scale = this.camera.scale;
    const sc = this.ws(junction.wx, junction.wy, junction.wz);
    const t = this.wallTime;

    const r = 14 * scale;
    const glow = junction.activityGlow;

    // Base hex
    ctx.save();
    ctx.fillStyle = 'rgba(16,59,73,0.8)';
    ctx.strokeStyle = `rgba(22,123,131,${0.5 + glow * 0.5})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
      const mx = sc.x + Math.cos(a) * r;
      const my = sc.y + Math.sin(a) * r * 0.52;
      if (i === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Vane turbine blades
    const vanes = 4;
    for (let v = 0; v < vanes; v += 1) {
      const angle = junction.vaneAngle + (v / vanes) * Math.PI * 2;
      const vr = r * 0.56;
      const x1 = sc.x + Math.cos(angle) * vr * 0.25;
      const y1 = sc.y + Math.sin(angle) * vr * 0.12;
      const x2 = sc.x + Math.cos(angle) * vr;
      const y2 = sc.y + Math.sin(angle) * vr * 0.5;
      ctx.save();
      ctx.strokeStyle = `rgba(184,109,66,${0.5 + glow * 0.45})`;
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    }

    // Activity glow
    if (glow > 0.04) {
      const rg = ctx.createRadialGradient(sc.x, sc.y, 0, sc.x, sc.y, r * 1.8);
      rg.addColorStop(0, `rgba(113,230,224,${glow * 0.5})`);
      rg.addColorStop(1, 'transparent');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, r * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Junction label
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.font = `${Math.max(7, 8 * scale)}px monospace`;
    ctx.fillStyle = PALETTE.DELTA_TEAL;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(junction.name.split(' ')[0].toUpperCase(), sc.x, sc.y + r * 1.9);
    ctx.restore();
  }

  // ─── Pin-Locks ───────────────────────────────────────────────────────

  drawPinLock(lock) {
    const ctx = this.ctx;
    const scale = this.camera.scale;
    const sc = this.ws(lock.wx, lock.wy, lock.wz);
    const t = this.wallTime;

    const isEngaged = lock.state === PINLOCK_STATE.ENGAGED;
    const isFailed = lock.state === PINLOCK_STATE.FAILED;
    const isArmed = lock.state === PINLOCK_STATE.ARMED || lock.state === PINLOCK_STATE.IN_PROGRESS;

    const r = 18 * scale;
    const bodyColor = isEngaged ? '#1A5540' : (isFailed ? '#3D1A18' : '#141E2A');
    const rimColor = isEngaged ? PALETTE.PULSE_CYAN : (isFailed ? PALETTE.WARNING_AMBER : 'rgba(184,109,66,0.7)');
    const latchGlow = lock.latchGlow;
    const engageFlash = lock.engageFlash;

    // Shadow disc
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.ellipse(sc.x, sc.y + r * 0.5, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Body disc
    ctx.save();
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = isEngaged ? 2.5 : 1.8;
    ctx.beginPath();
    ctx.arc(sc.x, sc.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Copper latch rim
    ctx.save();
    ctx.globalAlpha = 0.55 + latchGlow * 0.4;
    ctx.strokeStyle = PALETTE.COPPER_LIGHT;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(sc.x, sc.y, r * 0.7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Pin teeth rows
    const pinCount = lock.sequence.length;
    for (let i = 0; i < pinCount; i += 1) {
      const angle = ((i / pinCount) * Math.PI * 2) - Math.PI * 0.5;
      const engaged = i < lock.completedSteps.length;
      const pinAmt = lock.pinAnim[i] ?? 0;
      const pr = r * (0.4 + pinAmt * 0.28);
      const px = sc.x + Math.cos(angle) * pr;
      const py = sc.y + Math.sin(angle) * pr * 0.52;

      ctx.save();
      ctx.fillStyle = engaged
        ? PALETTE.PULSE_CYAN
        : (i === lock.completedSteps.length && isArmed
          ? `rgba(113,230,224,${0.3 + Math.sin(t * 3.5 + i) * 0.2})`
          : 'rgba(93,114,125,0.55)');
      ctx.beginPath();
      ctx.arc(px, py, 3.5 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Engage flash bloom
    if (engageFlash > 0.04) {
      ctx.save();
      ctx.globalAlpha = engageFlash * 0.65;
      const bg = ctx.createRadialGradient(sc.x, sc.y, 0, sc.x, sc.y, r * 2.5);
      bg.addColorStop(0, PALETTE.PULSE_CYAN);
      bg.addColorStop(0.5, 'rgba(113,230,224,0.3)');
      bg.addColorStop(1, 'transparent');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, r * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Status icon
    if (isEngaged) {
      ctx.save();
      ctx.fillStyle = PALETTE.PULSE_CYAN;
      ctx.font = `bold ${Math.max(12, 14 * scale)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✓', sc.x, sc.y - 1 * scale);
      ctx.restore();
    }

    // Lock name label
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.font = `bold ${Math.max(8, 9 * scale)}px monospace`;
    ctx.fillStyle = isEngaged ? PALETTE.PULSE_CYAN : (isFailed ? PALETTE.WARNING_AMBER : PALETTE.COPPER_LIGHT);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lock.name.split(' ').slice(-1)[0].toUpperCase(), sc.x, sc.y + r + 10 * scale);
    ctx.restore();
  }

  // ─── Particles ──────────────────────────────────────────────────────

  drawParticles(pool) {
    const ctx = this.ctx;
    const scale = this.camera.scale;
    for (let i = 0; i < pool.capacity; i += 1) {
      const p = pool.items[i];
      if (!p.active) continue;
      const t = p.age / p.life;
      const sc = this.ws(p.wx, p.wy, p.wz);
      const alpha = (1 - easeOutCubic(t)) * p.alpha;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      const r = p.size * scale * (1 - t * 0.5);
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // ─── EMP Wave Distortion ─────────────────────────────────────────────

  drawEmpWave(empController, solenoids = [], lastActivatedId = null) {
    if (!empController || !empController.enabled) return;
    const ctx = this.ctx;
    const { cssWidth: W, cssHeight: H } = this.camera;
    const scale = this.camera.scale;
    const targetSol = solenoids.find((s) => s.id === (empController.phase === EMP_PHASE.DISCHARGE ? empController.lastLockedId : lastActivatedId));

    if (empController.phase === EMP_PHASE.WARNING && targetSol) {
      const sc = this.ws(targetSol.wx, targetSol.wy, targetSol.wz || 0);
      const pulse = 0.5 + 0.5 * Math.sin(this.wallTime * 16);
      const r = (24 + pulse * 6) * scale;
      ctx.save();
      ctx.strokeStyle = PALETTE.EMP_VIOLET;
      ctx.lineWidth = 2 * scale;
      ctx.globalAlpha = 0.55 + pulse * 0.35;
      ctx.setLineDash([5 * scale, 4 * scale]);
      ctx.beginPath();
      ctx.ellipse(sc.x, sc.y, r * 1.25, r * 0.65, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = `bold ${Math.max(9, 10 * scale)}px monospace`;
      ctx.fillStyle = PALETTE.EMP_CORE;
      ctx.textAlign = 'center';
      ctx.fillText('⚡ EMP TARGET', sc.x, sc.y - 36 * scale);
      ctx.restore();
      return;
    }

    if (empController.phase !== EMP_PHASE.DISCHARGE) return;
    const prog = empController.waveProgress;
    const origin = targetSol ? this.ws(targetSol.wx, targetSol.wy, 0) : { x: W * 0.5, y: H * 0.42 };

    ctx.save();
    ctx.globalAlpha = (1 - prog) * 0.28;
    ctx.strokeStyle = PALETTE.EMP_VIOLET;
    ctx.lineWidth = 3;
    const wavR = prog * Math.max(W, H) * 0.95;
    ctx.beginPath();
    ctx.arc(origin.x, origin.y, wavR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = (1 - prog) * 0.08;
    ctx.fillStyle = PALETTE.EMP_VIOLET;
    ctx.fill();
    ctx.restore();
  }

  // ─── Screen Flash Overlay ────────────────────────────────────────────

  drawScreenFlash(feedback) {
    if (feedback.flashAlpha < 0.01) return;
    const ctx = this.ctx;
    const { cssWidth: W, cssHeight: H } = this.camera;
    ctx.save();
    ctx.globalAlpha = feedback.flashAlpha;
    ctx.fillStyle = feedback.flashColor;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  // ─── Decor Props ─────────────────────────────────────────────────────

  drawDecorProps(levelDef) {
    if (!levelDef.decorProps) return;
    const ctx = this.ctx;
    const scale = this.camera.scale;
    const t = this.wallTime;

    for (const prop of levelDef.decorProps) {
      const sc = this.ws(prop.wx, prop.wy, 0);

      if (prop.kind === 'tower') {
        this.drawIsoBox(ctx, sc.x, sc.y, 24 * scale, 14 * scale, 32 * scale,
          '#1A2D3D', '#10202E', '#152840', 'rgba(184,109,66,0.3)');
        ctx.save();
        ctx.fillStyle = `rgba(255,173,77,${0.5 + Math.sin(t * 2.6) * 0.4})`;
        ctx.beginPath();
        ctx.arc(sc.x, sc.y - 32 * scale - 8, 3 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (prop.kind === 'valve_console') {
        this.drawIsoBox(ctx, sc.x, sc.y, 20 * scale, 12 * scale, 14 * scale,
          '#1E2D3A', '#14212C', '#192838', 'rgba(184,109,66,0.4)');
        const ledColor = `rgba(113,230,224,${0.6 + Math.sin(t * 1.8) * 0.35})`;
        ctx.save();
        ctx.fillStyle = ledColor;
        ctx.beginPath();
        ctx.arc(sc.x - 3 * scale, sc.y - 6 * scale, 2 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255,173,77,${0.55 + Math.sin(t * 2.2 + 1.2) * 0.4})`;
        ctx.beginPath();
        ctx.arc(sc.x + 3 * scale, sc.y - 6 * scale, 2 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (prop.kind === 'pier_lamp') {
        ctx.save();
        ctx.strokeStyle = 'rgba(184,109,66,0.6)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(sc.x, sc.y);
        ctx.lineTo(sc.x + 2 * scale, sc.y - 20 * scale);
        ctx.stroke();
        const lampAlpha = 0.65 + Math.sin(t * 1.4) * 0.22;
        const lampG = ctx.createRadialGradient(sc.x + 2 * scale, sc.y - 20 * scale, 0, sc.x + 2 * scale, sc.y - 20 * scale, 14 * scale);
        lampG.addColorStop(0, `rgba(217,140,95,${lampAlpha})`);
        lampG.addColorStop(1, 'transparent');
        ctx.fillStyle = lampG;
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.arc(sc.x + 2 * scale, sc.y - 20 * scale, 14 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (prop.kind === 'exit_sluice') {
        this.drawIsoBox(ctx, sc.x, sc.y + 6 * scale, 32 * scale, 18 * scale, 10 * scale,
          '#0A2232', '#061827', '#0C2030', 'rgba(113,230,224,0.35)');
        ctx.save();
        ctx.strokeStyle = `rgba(113,230,224,${0.3 + Math.sin(t * 1.1) * 0.18})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, 24 * scale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // ─── Full Frame Render ────────────────────────────────────────────────

  render(state) {
    const ctx = this.ctx;
    const { cssWidth: W, cssHeight: H } = this.camera;
    if (!state) return;

    const {
      levelDef, solenoids, junctions, pinlocks, floodgates,
      network, pulseSystem, particles, feedback, empController, lastActivatedId,
    } = state;

    ctx.clearRect(0, 0, W, H);

    this.drawBackground(levelDef);
    this.drawGroundGrid(levelDef);
    this.drawCanals(levelDef.edges, network);
    this.drawSiltedWarningIcons(levelDef.edges, network);
    this.drawFloodgates(floodgates, network);
    this.drawDecorProps(levelDef);

    // Depth-sort all entities
    const renderables = [
      ...solenoids.map((s) => ({ depth: getDepthKey(s.wx, s.wy, 0), fn: () => this.drawSolenoid(s) })),
      ...junctions.map((j) => ({ depth: getDepthKey(j.wx, j.wy, 0), fn: () => this.drawJunction(j) })),
      ...pinlocks.map((p) => ({ depth: getDepthKey(p.wx, p.wy, 0), fn: () => this.drawPinLock(p) })),
    ];
    renderables.sort((a, b) => a.depth - b.depth);
    for (const r of renderables) r.fn();

    this.drawPulses(pulseSystem.getActivePulses(), network);
    this.drawRipples(pulseSystem.ripples);
    this.drawParticles(particles);
    this.drawEmpWave(empController, solenoids, lastActivatedId);
    this.drawScreenFlash(feedback);
  }
}
