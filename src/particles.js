import { PARTICLE_POOL_SIZE } from './config.js';

/**
 * Pooled particle manager to avoid per-frame object allocations.
 */
export class ParticlePool {
  constructor(capacity = PARTICLE_POOL_SIZE) {
    this.capacity = capacity;
    this.items = new Array(capacity);
    for (let i = 0; i < capacity; i += 1) {
      this.items[i] = {
        active: false,
        kind: 'mist',
        wx: 0,
        wy: 0,
        wz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 1,
        size: 2,
        color: '#71E6E0',
        alpha: 1,
      };
    }
    this.cursor = 0;
  }

  clear() {
    for (let i = 0; i < this.capacity; i += 1) {
      this.items[i].active = false;
    }
  }

  spawn(opts) {
    let slot = null;
    for (let n = 0; n < this.capacity; n += 1) {
      const idx = (this.cursor + n) % this.capacity;
      if (!this.items[idx].active) {
        slot = this.items[idx];
        this.cursor = (idx + 1) % this.capacity;
        break;
      }
    }
    if (!slot) {
      slot = this.items[this.cursor];
      this.cursor = (this.cursor + 1) % this.capacity;
    }

    slot.active = true;
    slot.kind = opts.kind || 'pulse';
    slot.wx = opts.wx ?? 0;
    slot.wy = opts.wy ?? 0;
    slot.wz = opts.wz ?? 0;
    slot.vx = opts.vx ?? 0;
    slot.vy = opts.vy ?? 0;
    slot.vz = opts.vz ?? 0;
    slot.age = 0;
    slot.life = opts.life ?? 0.6;
    slot.size = opts.size ?? 3;
    slot.color = opts.color || '#71E6E0';
    slot.alpha = opts.alpha ?? 1;
    return slot;
  }

  emitBurst(wx, wy, wz, count, kind, color, speed = 0.8) {
    for (let i = 0; i < count; i += 1) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = speed * (0.4 + Math.random() * 0.8);
      this.spawn({
        kind,
        wx,
        wy,
        wz,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        vz: 14 + Math.random() * 22,
        life: 0.38 + Math.random() * 0.36,
        size: kind === 'spark' ? 2.4 : 3.2,
        color,
        alpha: 0.9,
      });
    }
  }

  update(dt) {
    for (let i = 0; i < this.capacity; i += 1) {
      const p = this.items[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }
      p.wx += p.vx * dt;
      p.wy += p.vy * dt;
      p.wz += p.vz * dt;
      if (p.kind === 'droplet' || p.kind === 'spark') {
        p.vz -= 48 * dt;
        if (p.wz < 0) p.wz = 0;
      }
    }
  }
}
