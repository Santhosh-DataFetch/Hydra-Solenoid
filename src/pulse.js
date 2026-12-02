export const PULSE_STATE = Object.freeze({
  TRAVELING: 'TRAVELING',
  ARRIVED: 'ARRIVED',
  BLOCKED: 'BLOCKED',
});

/**
 * Central deterministic pulse simulation & event queue.
 */
export class PulseSystem {
  constructor() {
    this.nextSeq = 1;
    this.pulses = [];
    this.ripples = [];
  }

  reset() {
    this.nextSeq = 1;
    this.pulses = [];
    this.ripples = [];
  }

  createPulse({ sourceId, edge, startTime, routeHistory, originTime }) {
    const eventId = `P-${String(this.nextSeq).padStart(4, '0')}`;
    this.nextSeq += 1;
    const pulse = {
      eventId,
      sourceId,
      edgeId: edge.id,
      fromId: edge.from,
      targetId: edge.to,
      startTime,
      originTime: originTime ?? startTime,
      arrivalTime: startTime + edge.delay,
      delay: edge.delay,
      state: PULSE_STATE.TRAVELING,
      routeHistory: [...routeHistory, edge.to],
      processed: false,
      progress: 0,
    };
    this.pulses.push(pulse);
    return pulse;
  }

  dispatchFromSolenoid(solenoidId, simTime, network, callbacks = {}) {
    const outgoing = network.getOutgoingEdges(solenoidId);
    const created = [];

    for (const edge of outgoing) {
      const fg = network.getFloodgateForEdge(edge.id);
      if (fg && !fg.isPassable()) {
        callbacks.onBlocked?.(edge, fg, solenoidId);
        continue;
      }
      const p = this.createPulse({
        sourceId: solenoidId,
        edge,
        startTime: simTime,
        originTime: simTime,
        routeHistory: [solenoidId],
      });
      created.push(p);
    }

    return created;
  }

  getActivePulses() {
    return this.pulses;
  }

  addRipple(wx, wy, color, maxRadius = 0.7) {
    this.ripples.push({
      wx,
      wy,
      color,
      age: 0,
      duration: 0.75,
      maxRadius,
    });
  }

  update(dt, simTime, network, callbacks = {}) {
    for (let i = this.ripples.length - 1; i >= 0; i -= 1) {
      const r = this.ripples[i];
      r.age += dt;
      if (r.age >= r.duration) {
        this.ripples.splice(i, 1);
      }
    }

    // Update travel progress for rendering
    for (const p of this.pulses) {
      if (p.state === PULSE_STATE.TRAVELING) {
        p.progress = Math.max(0, Math.min(1, (simTime - p.startTime) / Math.max(0.001, p.delay)));
      }
    }

    // Collect arrivals deterministically sorted by arrivalTime then eventId
    const ready = this.pulses
      .filter((p) => p.state === PULSE_STATE.TRAVELING && !p.processed && simTime >= p.arrivalTime)
      .sort((a, b) => (a.arrivalTime - b.arrivalTime) || a.eventId.localeCompare(b.eventId));

    for (const pulse of ready) {
      pulse.processed = true;
      pulse.progress = 1;
      pulse.state = PULSE_STATE.ARRIVED;

      const targetInfo = network.nodeById.get(pulse.targetId);
      if (!targetInfo) continue;

      if (targetInfo.kind === 'junction') {
        const junction = targetInfo.entity;
        junction.onPulseArrive(pulse.sourceId);
        this.addRipple(junction.wx, junction.wy, '#71E6E0', 0.55);
        callbacks.onJunctionArrive?.(pulse, junction);

        const outgoing = network.getOutgoingEdges(junction.id);
        for (const nextEdge of outgoing) {
          if (pulse.routeHistory.includes(nextEdge.to)) continue;
          const fg = network.getFloodgateForEdge(nextEdge.id);
          if (fg && !fg.isPassable()) {
            callbacks.onBlocked?.(nextEdge, fg, pulse.sourceId);
            continue;
          }
          // Preserve pulse source identity and originTime
          this.createPulse({
            sourceId: pulse.sourceId,
            edge: nextEdge,
            startTime: pulse.arrivalTime,
            originTime: pulse.originTime,
            routeHistory: pulse.routeHistory,
          });
        }
      } else if (targetInfo.kind === 'pinlock') {
        const pinlock = targetInfo.entity;
        this.addRipple(pinlock.wx, pinlock.wy, '#71E6E0', 0.72);
        callbacks.onPinLockArrive?.(pulse, pinlock);
      }
    }

    // Purge completed pulses
    this.pulses = this.pulses.filter((p) => p.state === PULSE_STATE.TRAVELING);
  }
}
