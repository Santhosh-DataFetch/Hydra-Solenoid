import { worldToIso, isoToWorld } from './isometric.js';

/**
 * Fixed isometric diorama camera that keeps the entire puzzle board framed
 * cleanly between HUD panels across any screen size and devicePixelRatio.
 */
export class IsometricCamera {
  constructor() {
    this.cssWidth = 1280;
    this.cssHeight = 720;
    this.dpr = 1;
    this.scale = 1;
    this.offsetX = 640;
    this.offsetY = 360;
    this.shakeX = 0;
    this.shakeY = 0;
    this.boardBounds = { minX: -300, maxX: 300, minY: -180, maxY: 220 };
  }

  setBoardBoundsFromNodes(nodes, padding = { x: 110, y: 110 }) {
    if (!nodes || nodes.length === 0) return;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const node of nodes) {
      const p = worldToIso(node.wx, node.wy, node.wz || 0);
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }

    this.boardBounds = {
      minX: minX - padding.x,
      maxX: maxX + padding.x,
      minY: minY - padding.y - 30,
      maxY: maxY + padding.y + 20,
    };
    this.recomputeTransform();
  }

  resize(cssWidth, cssHeight, dpr = 1) {
    this.cssWidth = Math.max(320, cssWidth);
    this.cssHeight = Math.max(240, cssHeight);
    this.dpr = Math.min(2.5, Math.max(1, dpr));
    this.recomputeTransform();
  }

  recomputeTransform() {
    const compact = this.cssWidth < 1080;
    const leftPad = compact ? 228 : 270;
    const rightPad = compact ? 228 : 270;
    const topPad = compact ? 132 : 112;
    const bottomPad = 148;

    const availW = Math.max(260, this.cssWidth - leftPad - rightPad);
    const availH = Math.max(200, this.cssHeight - topPad - bottomPad);

    const bw = Math.max(1, this.boardBounds.maxX - this.boardBounds.minX);
    const bh = Math.max(1, this.boardBounds.maxY - this.boardBounds.minY);

    this.scale = Math.min(availW / bw, availH / bh, 1.32);

    const centerIsoX = (this.boardBounds.minX + this.boardBounds.maxX) * 0.5;
    const centerIsoY = (this.boardBounds.minY + this.boardBounds.maxY) * 0.5;

    const targetCenterX = leftPad + availW * 0.5;
    const targetCenterY = topPad + availH * 0.5;

    this.offsetX = targetCenterX - centerIsoX * this.scale;
    this.offsetY = targetCenterY - centerIsoY * this.scale;
  }

  setShake(x, y) {
    this.shakeX = x;
    this.shakeY = y;
  }

  worldToScreen(wx, wy, wz = 0) {
    const iso = worldToIso(wx, wy, wz);
    return {
      x: iso.x * this.scale + this.offsetX + this.shakeX,
      y: iso.y * this.scale + this.offsetY + this.shakeY,
    };
  }

  screenToWorld(sx, sy) {
    const ix = (sx - this.offsetX - this.shakeX) / this.scale;
    const iy = (sy - this.offsetY - this.shakeY) / this.scale;
    return isoToWorld(ix, iy);
  }
}
