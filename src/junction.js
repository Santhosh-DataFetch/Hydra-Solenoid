export class ConfluenceJunction {
  constructor(def) {
    this.id = def.id;
    this.name = def.name;
    this.wx = def.wx;
    this.wy = def.wy;
    this.wz = def.wz ?? 0;
    this.vaneAngle = 0;
    this.activityGlow = 0;
    this.lastIncomingSource = null;
    this.routeCount = 0;
  }

  reset() {
    this.vaneAngle = 0;
    this.activityGlow = 0;
    this.lastIncomingSource = null;
    this.routeCount = 0;
  }

  onPulseArrive(sourceId) {
    this.activityGlow = 1.0;
    this.lastIncomingSource = sourceId;
    this.routeCount += 1;
  }

  update(dt) {
    const spinSpeed = 0.8 + this.activityGlow * 5.2;
    this.vaneAngle = (this.vaneAngle + dt * spinSpeed) % (Math.PI * 2);
    if (this.activityGlow > 0) {
      this.activityGlow = Math.max(0, this.activityGlow - dt * 1.9);
    }
  }
}
