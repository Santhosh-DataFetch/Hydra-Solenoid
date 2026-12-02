export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function easeOutCubic(t) {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

export function easeInOutSine(t) {
  return -(Math.cos(Math.PI * clamp(t, 0, 1)) - 1) / 2;
}

export class ScreenFeedback {
  constructor() {
    this.shakeIntensity = 0;
    this.flashAlpha = 0;
    this.flashColor = '#9A75D4';
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
  }

  triggerShake(amount = 2.5) {
    if (this.reducedMotion) return;
    this.shakeIntensity = Math.min(4.0, Math.max(this.shakeIntensity, amount));
  }

  triggerFlash(color = '#9A75D4', alpha = 0.14) {
    if (this.reducedMotion) return;
    this.flashColor = color;
    this.flashAlpha = Math.min(0.18, Math.max(this.flashAlpha, alpha));
  }

  update(dt) {
    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 11);
    }
    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 0.55);
    }
  }

  getShakeOffset(time) {
    if (this.shakeIntensity <= 0.02 || this.reducedMotion) {
      return { x: 0, y: 0 };
    }
    return {
      x: Math.sin(time * 52) * this.shakeIntensity,
      y: Math.cos(time * 43) * this.shakeIntensity * 0.7,
    };
  }
}
