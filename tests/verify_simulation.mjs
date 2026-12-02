import assert from 'node:assert/strict';
import { LEVELS, validateLevelData } from '../src/levels.js';
import { CanalNetwork } from '../src/network.js';
import { PulseSystem } from '../src/pulse.js';
import { EmpController } from '../src/emp.js';
import { Solenoid } from '../src/solenoid.js';
import { Floodgate } from '../src/floodgate.js';
import { ConfluenceJunction } from '../src/junction.js';
import { PinLock, PINLOCK_STATE } from '../src/pinlock.js';
import { worldToIso, isoToWorld } from '../src/isometric.js';
import { FLOODGATE_STATE, EMP_PHASE } from '../src/config.js';

function buildWorld(levelDef) {
  const solenoids = levelDef.solenoids.map((s) => new Solenoid(s));
  const junctions = levelDef.junctions.map((j) => new ConfluenceJunction(j));
  const pinlocks = levelDef.pinlocks.map((p, i) => {
    const l = new PinLock(p);
    l.state = i === 0 ? PINLOCK_STATE.ARMED : PINLOCK_STATE.SEALED;
    return l;
  });
  const floodgates = levelDef.floodgates.map((fg) => new Floodgate(fg));
  const network = new CanalNetwork(levelDef, solenoids, junctions, pinlocks, floodgates);
  const pulseSystem = new PulseSystem();
  const emp = new EmpController(levelDef.emp);
  return { solenoids, junctions, pinlocks, floodgates, network, pulseSystem, emp };
}

function stepSimulation(world, simState, dt, actions = []) {
  for (const act of actions) {
    if (Math.abs(simState.t - act.at) < dt * 0.5 && !act.done) {
      act.done = true;
      const sol = world.solenoids.find((s) => s.id === act.solId);
      assert(sol, `Solenoid ${act.solId} missing`);
      const can = sol.canActivate();
      assert(can.ok, `Expected ${act.solId} ready at t=${simState.t.toFixed(2)}, got ${can.code}: ${can.reason}`);
      sol.activate();
      simState.lastActivatedId = sol.id;
      world.pulseSystem.dispatchFromSolenoid(sol.id, simState.t, world.network);
    }
  }

  for (const s of world.solenoids) s.update(dt);
  for (const j of world.junctions) j.update(dt);
  for (const fg of world.floodgates) fg.update(dt);
  for (const l of world.pinlocks) l.update(dt);

  world.emp.update(dt, simState.lastActivatedId, {
    onDischarge: (targetId, duration) => {
      if (targetId) {
        const s = world.solenoids.find((x) => x.id === targetId);
        s?.applyEmpLock(duration);
      }
    },
  });

  world.pulseSystem.update(dt, simState.t, world.network, {
    onPinLockArrive: (pulse, lock) => {
      if (lock.state !== PINLOCK_STATE.ARMED && lock.state !== PINLOCK_STATE.IN_PROGRESS) return;
      const res = lock.evaluatePulse(pulse, simState.t, (id) => id);
      if (res.status === 'ENGAGED') {
        for (const fg of world.floodgates) {
          if (fg.unlockOnLockId === lock.id) fg.triggerUnlock();
          if (fg.closeOnLockId === lock.id) fg.triggerClose();
        }
        const next = world.pinlocks.find((p) => p.state === PINLOCK_STATE.SEALED);
        if (next) next.arm();
      }
      if (res.status === 'FAILED') {
        simState.failures.push({ lockId: lock.id, reason: res.reason });
      }
    },
  });

  for (const l of world.pinlocks) {
    const to = l.checkTimeout(simState.t);
    if (to && to.status === 'FAILED') {
      simState.failures.push({ lockId: l.id, reason: to.reason });
    }
  }
}

// 1. Validate isometric math roundtrip
for (const [wx, wy] of [[0, 0], [2.9, 2.4], [6.3, 4.7], [0.5, 0.9]]) {
  const iso = worldToIso(wx, wy, 0);
  const back = isoToWorld(iso.x, iso.y);
  assert(Math.abs(back.wx - wx) < 1e-9 && Math.abs(back.wy - wy) < 1e-9, 'Isometric roundtrip failed');
}

// 2. Validate level topology & phase-by-phase solvability
for (const lvl of LEVELS) {
  const res = validateLevelData(lvl);
  assert.equal(res.valid, true, `Level ${lvl.id} invalid: ${res.errors.join('; ')}`);
}

// 3. Simulate full Level 1 completion
{
  const world = buildWorld(LEVELS[0]);
  const sim = { t: 0, lastActivatedId: null, failures: [] };
  const dt = 0.01;
  // P1: S1->P1 = 1.10s. Fire S1 at t=0.10 (arrives 1.20), S1 at t=1.20 (arrives 2.30, delta=0.00).
  // P1 engages at 2.30, FG_L1_BETA clears in 0.75s -> open by t=3.06.
  // P2: S1->P2 = 1.15s, S2->P2 = 1.50s.
  // Fire S1 at 3.50 (arrives 4.65 -> anchor).
  // Beat 2 (S2, +1.15 -> 5.80): fire S2 at 5.80 - 1.50 = 4.30!
  // Beat 3 (S1, +2.30 -> 6.95): fire S1 at 6.95 - 1.15 = 5.80!
  const actions = [
    { at: 0.10, solId: 'S1' },
    { at: 1.20, solId: 'S1' },
    { at: 3.50, solId: 'S1' },
    { at: 4.30, solId: 'S2' },
    { at: 5.80, solId: 'S1' },
  ];
  for (let i = 0; i < 800; i += 1) {
    sim.t += dt;
    stepSimulation(world, sim, dt, actions);
  }
  assert.equal(sim.failures.length, 0, `Level 1 unexpected failures: ${JSON.stringify(sim.failures)}`);
  assert(world.pinlocks.every((p) => p.state === PINLOCK_STATE.ENGAGED), 'Level 1 did not engage all locks');
}

// 4. Simulate EMP selective targeting (must lock ONLY most recently used solenoid)
{
  const world = buildWorld(LEVELS[1]);
  const emp = world.emp;
  const s1 = world.solenoids.find((s) => s.id === 'S1');
  const s2 = world.solenoids.find((s) => s.id === 'S2');
  const s3 = world.solenoids.find((s) => s.id === 'S3');

  s2.activate();
  let lastId = 'S2';
  const dt = 0.05;
  let discharged = false;
  for (let t = 0; t < 12; t += dt) {
    for (const s of world.solenoids) s.update(dt);
    emp.update(dt, lastId, {
      onDischarge: (targetId, dur) => {
        discharged = true;
        assert.equal(targetId, 'S2', 'EMP must lock ONLY most recently used switch S2');
        world.solenoids.find((s) => s.id === targetId)?.applyEmpLock(dur);
      },
    });
    if (discharged) break;
  }
  assert(discharged, 'EMP did not discharge in test window');
  assert.equal(s2.canActivate().ok, false, 'S2 should be EMP locked');
  assert.equal(s2.canActivate().code, 'EMP_LOCKED');
  assert.equal(s1.canActivate().ok, true, 'S1 must remain usable during S2 EMP lock');
  assert.equal(s3.canActivate().ok, true, 'S3 must remain usable during S2 EMP lock');
}

// 5. Simulate Silted Floodgate routing + full Level 2 completion (disabling EMP mid-phase or timing around it)
{
  const level2 = structuredClone(LEVELS[1]);
  const world = buildWorld(level2);

  // Confirm silted edges are permanently blocked and not passable
  assert.equal(world.network.isEdgeSilted('E_S2_J1'), true);
  assert.equal(world.network.isEdgePassable('E_S2_J1'), false);
  assert.equal(world.network.isEdgeSilted('E_J2_P3'), true);
  assert.equal(world.network.isEdgePassable('E_J2_P3'), false);

  // Check S2 open routes in Phase 1: must detour via J2->J1->P1 (0.60+0.45+0.55 = 1.60s)
  const s2Routes = world.network.computeOpenRoutesFrom('S2');
  assert.equal(s2Routes.length, 1);
  assert.equal(s2Routes[0].targetId, 'P1');
  assert(Math.abs(s2Routes[0].totalDelay - 1.60) < 1e-6);

  // Run full Level 2 playthrough timed around EMP cycle (initialDelay=6.8 + warning=1.2 = discharge at 8.0s):
  // P1: S1->P1 (1.05s), S2->P1 (1.60s).
  // Fire S1 at 0.20 (arr 1.25), S2 at 0.75 (arr 2.35 -> +1.10), S1 at 2.40 (arr 3.45 -> +2.20).
  // P1 engages at 3.45s! Gates unlock by 4.20s.
  // P2: S1->P2 (1.50s), S4->P2 (1.50s), S2->P2 (1.55s).
  // Fire S1 at 4.50 (arr 6.00), S4 at 4.75 (arr 6.25 -> +0.25), S2 at 5.80 (arr 7.35 -> +1.35).
  // Wait! At 5.80 lastActivatedId becomes S2. At 6.80 EMP warns on S2, at 8.00 EMP locks S2 until 10.50!
  // Meanwhile P2 engages at 7.35s, P3 gate unlocks by 8.10s!
  // P3: S3->P3 (1.90s), S4->P3 (1.60s), S1->P3 (1.60s), S2->P3 (1.65s).
  // Fire S3 at 8.50 (arr 10.40), S4 at 9.85 (arr 11.45 -> +1.05), S1 at 10.90 (arr 12.50 -> +2.10),
  // S2 unlocks at 10.50 -> fire S2 at 11.90 (arr 13.55 -> +3.15)!
  const sim = { t: 0, lastActivatedId: null, failures: [] };
  const dt = 0.01;
  const actions = [
    { at: 0.20, solId: 'S1' },
    { at: 0.75, solId: 'S2' },
    { at: 2.40, solId: 'S1' },
    { at: 4.50, solId: 'S1' },
    { at: 4.75, solId: 'S4' },
    { at: 5.80, solId: 'S2' },
    { at: 8.50, solId: 'S3' },
    { at: 9.85, solId: 'S4' },
    { at: 10.90, solId: 'S1' },
    { at: 11.90, solId: 'S2' },
  ];
  for (let i = 0; i < 1500; i += 1) {
    sim.t += dt;
    stepSimulation(world, sim, dt, actions);
  }
  assert.equal(sim.failures.length, 0, `Level 2 unexpected failures: ${JSON.stringify(sim.failures)}`);
  assert(world.pinlocks.every((p) => p.state === PINLOCK_STATE.ENGAGED), 'Level 2 did not engage all locks');
}

console.log("L1-L2 ok");
