import { FLOODGATE_STATE } from './config.js';

export const LEVELS = [
  {
    id: 'level-1',
    sectorTag: 'SECTOR 01 // GUIDED STARTER',
    name: 'THE QUIET CONFLUENCE',
    briefing:
      'Learn the magnetic pulse conduit system across a calm sector of the braided delta. Fire plungers in rhythm so arriving cyan pulses lock each weir pin inside its cadence window.',
    briefingBullets: [
      'Select a solenoid with click or keys [1]–[2], then pulse with Space or click.',
      'Pulses travel along aqueduct channels—longer channels have longer transit delays.',
      'The first arriving pulse sets Beat 1. Land subsequent pulses within the timing window.',
    ],
    maxSeals: 5,
    emp: {
      enabled: false,
      cycleInterval: 12,
      warningDuration: 1.2,
      dischargeDuration: 0.6,
      lockDuration: 2.5,
    },
    solenoids: [
      { id: 'S1', name: 'NORTH PLUNGER', shortLabel: 'S1', hotkey: '1', wx: 0.8, wy: 1.1, cooldownDuration: 0.45 },
      { id: 'S2', name: 'SOUTH PLUNGER', shortLabel: 'S2', hotkey: '2', wx: 0.8, wy: 3.7, cooldownDuration: 0.45 },
    ],
    junctions: [
      { id: 'J1', name: 'CENTRAL CONFLUENCE', wx: 2.9, wy: 2.4 },
    ],
    pinlocks: [
      {
        id: 'P1',
        name: 'WEIR LOCK ALPHA',
        wx: 4.9,
        wy: 1.3,
        phaseIndex: 0,
        sequence: [
          { sourceId: 'S1', offset: 0.0, window: 0.4, perfectWindow: 0.16 },
          { sourceId: 'S1', offset: 1.1, window: 0.4, perfectWindow: 0.16 },
        ],
      },
      {
        id: 'P2',
        name: 'SLUICE LOCK BETA',
        wx: 4.9,
        wy: 3.5,
        phaseIndex: 1,
        sequence: [
          { sourceId: 'S1', offset: 0.0, window: 0.4, perfectWindow: 0.16 },
          { sourceId: 'S2', offset: 1.15, window: 0.4, perfectWindow: 0.16 },
          { sourceId: 'S1', offset: 2.3, window: 0.4, perfectWindow: 0.16 },
        ],
      },
    ],
    edges: [
      { id: 'E_S1_J1', from: 'S1', to: 'J1', delay: 0.6, label: '0.60s' },
      { id: 'E_S2_J1', from: 'S2', to: 'J1', delay: 0.95, label: '0.95s' },
      { id: 'E_J1_P1', from: 'J1', to: 'P1', delay: 0.5, label: '0.50s' },
      { id: 'E_J1_P2', from: 'J1', to: 'P2', delay: 0.55, label: '0.55s' },
    ],
    floodgates: [
      {
        id: 'FG_L1_ALPHA',
        name: 'ALPHA INTAKE',
        edgeId: 'E_J1_P1',
        state: FLOODGATE_STATE.OPEN,
        closeOnLockId: 'P1',
      },
      {
        id: 'FG_L1_BETA',
        name: 'BETA SPILLWAY',
        edgeId: 'E_J1_P2',
        state: FLOODGATE_STATE.CLOSED,
        unlockOnLockId: 'P1',
      },
    ],
    decorProps: [
      { kind: 'tower', wx: 0.2, wy: 0.1 },
      { kind: 'valve_console', wx: 2.8, wy: 0.7 },
      { kind: 'pier_lamp', wx: 5.4, wy: 2.4 },
      { kind: 'exit_sluice', wx: 5.8, wy: 2.4 },
    ],
  },
  {
    id: 'level-2',
    sectorTag: 'SECTOR 02 // ADVANCED ARRAY',
    name: 'THE BLACKWATER ARRAY',
    briefing:
      'High-pressure multi-node delta chamber. Silted floodgates sever direct trunks, forcing braided detours with staggered transit times while periodic EMP discharges lock your most recently fired switch.',
    briefingBullets: [
      'Silted floodgates (brown sediment) permanently block those channels—route around them.',
      'EMP discharges lock ONLY the most recently activated solenoid for 2.5s. Alternate switches!',
      'Watch Lock 2 (Sync Valve): land S1 and S4 inside the tight 0.55s synchronization window.',
    ],
    maxSeals: 3,
    emp: {
      enabled: true,
      cycleInterval: 10.0,
      warningDuration: 1.2,
      dischargeDuration: 0.6,
      lockDuration: 2.5,
      initialDelay: 6.8,
    },
    solenoids: [
      { id: 'S1', name: 'WEST TURBINE COIL', shortLabel: 'S1', hotkey: '1', wx: 0.5, wy: 0.9, cooldownDuration: 0.5 },
      { id: 'S2', name: 'CENTRAL SLUICE COIL', shortLabel: 'S2', hotkey: '2', wx: 0.5, wy: 2.6, cooldownDuration: 0.5 },
      { id: 'S3', name: 'DELTA BYPASS COIL', shortLabel: 'S3', hotkey: '3', wx: 0.5, wy: 4.3, cooldownDuration: 0.5 },
      { id: 'S4', name: 'AUXILIARY RELAY COIL', shortLabel: 'S4', hotkey: '4', wx: 2.6, wy: 4.7, cooldownDuration: 0.5 },
    ],
    junctions: [
      { id: 'J1', name: 'UPPER MANIFOLD', wx: 2.6, wy: 1.3 },
      { id: 'J2', name: 'BLACKWATER CONFLUENCE', wx: 2.8, wy: 3.1 },
      { id: 'J3', name: 'EASTERN DISTRIBUTOR', wx: 4.7, wy: 2.7 },
    ],
    pinlocks: [
      {
        id: 'P1',
        name: 'NORTH LOCK — INTAKE',
        wx: 6.1,
        wy: 1.1,
        phaseIndex: 0,
        sequence: [
          { sourceId: 'S1', offset: 0.0, window: 0.36, perfectWindow: 0.15 },
          { sourceId: 'S2', offset: 1.1, window: 0.36, perfectWindow: 0.15 },
          { sourceId: 'S1', offset: 2.2, window: 0.36, perfectWindow: 0.15 },
        ],
      },
      {
        id: 'P2',
        name: 'CENTER LOCK — SYNC VALVE',
        wx: 6.3,
        wy: 2.7,
        phaseIndex: 1,
        sequence: [
          { sourceId: 'S1', offset: 0.0, window: 0.34, perfectWindow: 0.14 },
          { sourceId: 'S4', offset: 0.25, window: 0.28, perfectWindow: 0.12, syncLabel: 'SYNC 0.55s' },
          { sourceId: 'S2', offset: 1.35, window: 0.34, perfectWindow: 0.14 },
        ],
      },
      {
        id: 'P3',
        name: 'SOUTH LOCK — CORE GATE',
        wx: 5.9,
        wy: 4.3,
        phaseIndex: 2,
        sequence: [
          { sourceId: 'S3', offset: 0.0, window: 0.35, perfectWindow: 0.14 },
          { sourceId: 'S4', offset: 1.05, window: 0.35, perfectWindow: 0.14 },
          { sourceId: 'S1', offset: 2.1, window: 0.35, perfectWindow: 0.14 },
          { sourceId: 'S2', offset: 3.15, window: 0.35, perfectWindow: 0.14 },
        ],
      },
    ],
    edges: [
      { id: 'E_S1_J1', from: 'S1', to: 'J1', delay: 0.5, label: '0.50s' },
      { id: 'E_S2_J1', from: 'S2', to: 'J1', delay: 0.75, label: '0.75s' },
      { id: 'E_S2_J2', from: 'S2', to: 'J2', delay: 0.6, label: '0.60s' },
      { id: 'E_S3_J2', from: 'S3', to: 'J2', delay: 0.85, label: '0.85s' },
      { id: 'E_S4_J2', from: 'S4', to: 'J2', delay: 0.55, label: '0.55s' },
      { id: 'E_J2_J1', from: 'J2', to: 'J1', delay: 0.45, label: '0.45s' },
      { id: 'E_J1_P1', from: 'J1', to: 'P1', delay: 0.55, label: '0.55s' },
      { id: 'E_J1_J3', from: 'J1', to: 'J3', delay: 0.55, label: '0.55s' },
      { id: 'E_J2_J3', from: 'J2', to: 'J3', delay: 0.5, label: '0.50s' },
      { id: 'E_J2_P3', from: 'J2', to: 'P3', delay: 0.8, label: '0.80s' },
      { id: 'E_J3_P2', from: 'J3', to: 'P2', delay: 0.45, label: '0.45s' },
      { id: 'E_J3_P3', from: 'J3', to: 'P3', delay: 0.55, label: '0.55s' },
    ],
    floodgates: [
      {
        id: 'FG_SILT_A',
        name: 'NORTH TRUNK SLUICE',
        edgeId: 'E_S2_J1',
        state: FLOODGATE_STATE.SILTED,
      },
      {
        id: 'FG_SILT_B',
        name: 'SOUTH DIRECT FLUME',
        edgeId: 'E_J2_P3',
        state: FLOODGATE_STATE.SILTED,
      },
      {
        id: 'FG_BYPASS_N',
        name: 'CROSS-WEIR BYPASS',
        edgeId: 'E_J2_J1',
        state: FLOODGATE_STATE.OPEN,
        closeOnLockId: 'P1',
      },
      {
        id: 'FG_P1_GATE',
        name: 'INTAKE LOCK GATE',
        edgeId: 'E_J1_P1',
        state: FLOODGATE_STATE.OPEN,
        closeOnLockId: 'P1',
      },
      {
        id: 'FG_TRUNK_EAST',
        name: 'EASTERN MANIFOLD VALVE',
        edgeId: 'E_J1_J3',
        state: FLOODGATE_STATE.CLOSED,
        unlockOnLockId: 'P1',
      },
      {
        id: 'FG_MID_EAST',
        name: 'CONFLUENCE FEED VALVE',
        edgeId: 'E_J2_J3',
        state: FLOODGATE_STATE.CLOSED,
        unlockOnLockId: 'P1',
      },
      {
        id: 'FG_P2_GATE',
        name: 'SYNC VALVE GATE',
        edgeId: 'E_J3_P2',
        state: FLOODGATE_STATE.CLOSED,
        unlockOnLockId: 'P1',
        closeOnLockId: 'P2',
      },
      {
        id: 'FG_P3_GATE',
        name: 'CORE GATE SLUICE',
        edgeId: 'E_J3_P3',
        state: FLOODGATE_STATE.CLOSED,
        unlockOnLockId: 'P2',
      },
    ],
    decorProps: [
      { kind: 'tower', wx: -0.1, wy: 0.1 },
      { kind: 'valve_console', wx: 4.5, wy: 0.5 },
      { kind: 'pier_lamp', wx: 1.5, wy: 4.8 },
      { kind: 'pier_lamp', wx: 6.7, wy: 1.8 },
      { kind: 'exit_sluice', wx: 6.9, wy: 3.5 },
    ],
  },
  {
    id: 'level-3',
    sectorTag: 'SECTOR 03 // THE SILTED WEIR',
    name: 'THE SILTED WEIR',
    briefing:
      'Dual-basin spillway choked by downstream silt deposits. Pre-fire slower southern branches so split-channel pulses converge simultaneously inside the eastern distributor.',
    briefingBullets: [
      'S2→J1 and J2→P3 are permanently silted—route through alternate confluences.',
      'EMP discharges every 9.0s, locking only the most recently fired solenoid for 2.5s.',
      'Pre-fire S3 (1.70s–1.90s transit) ahead of S1 (0.95s–1.50s transit) to stay on beat.',
    ],
    maxSeals: 3,
    emp: {
      enabled: true,
      cycleInterval: 9.0,
      warningDuration: 1.2,
      dischargeDuration: 0.6,
      lockDuration: 2.5,
      initialDelay: 5.5,
    },
    solenoids: [
      { id: 'S1', name: 'NORTH INTAKE COIL', shortLabel: 'S1', hotkey: '1', wx: 0.5, wy: 0.8, cooldownDuration: 0.48 },
      { id: 'S2', name: 'MIDLINE WEIR COIL', shortLabel: 'S2', hotkey: '2', wx: 0.5, wy: 2.5, cooldownDuration: 0.48 },
      { id: 'S3', name: 'SOUTH SLUICE COIL', shortLabel: 'S3', hotkey: '3', wx: 0.5, wy: 4.2, cooldownDuration: 0.48 },
      { id: 'S4', name: 'DEEP RELAY COIL', shortLabel: 'S4', hotkey: '4', wx: 2.7, wy: 4.8, cooldownDuration: 0.48 },
    ],
    junctions: [
      { id: 'J1', name: 'NORTHERN HEADER', wx: 2.5, wy: 1.4 },
      { id: 'J2', name: 'SOUTHERN SUMP', wx: 2.9, wy: 3.0 },
      { id: 'J3', name: 'EASTERN DISTRIBUTOR', wx: 4.7, wy: 2.2 },
    ],
    pinlocks: [
      {
        id: 'P1',
        name: 'UPPER SPILL LOCK',
        wx: 6.2,
        wy: 0.9,
        phaseIndex: 0,
        sequence: [
          { sourceId: 'S1', offset: 0.0, window: 0.34, perfectWindow: 0.14 },
          { sourceId: 'S3', offset: 1.0, window: 0.34, perfectWindow: 0.14 },
          { sourceId: 'S4', offset: 1.8, window: 0.34, perfectWindow: 0.14 },
        ],
      },
      {
        id: 'P2',
        name: 'DISTRIBUTOR LOCK',
        wx: 6.3,
        wy: 2.6,
        phaseIndex: 1,
        sequence: [
          { sourceId: 'S3', offset: 0.0, window: 0.32, perfectWindow: 0.13 },
          { sourceId: 'S1', offset: 0.7, window: 0.32, perfectWindow: 0.13 },
          { sourceId: 'S2', offset: 1.55, window: 0.32, perfectWindow: 0.13 },
          { sourceId: 'S4', offset: 2.4, window: 0.32, perfectWindow: 0.13 },
        ],
      },
      {
        id: 'P3',
        name: 'TAILRACE LOCK',
        wx: 6.1,
        wy: 4.2,
        phaseIndex: 2,
        sequence: [
          { sourceId: 'S3', offset: 0.0, window: 0.32, perfectWindow: 0.13 },
          { sourceId: 'S4', offset: 0.25, window: 0.26, perfectWindow: 0.11, syncLabel: 'SYNC 0.25s' },
          { sourceId: 'S2', offset: 1.15, window: 0.32, perfectWindow: 0.13 },
          { sourceId: 'S1', offset: 2.05, window: 0.32, perfectWindow: 0.13 },
        ],
      },
    ],
    edges: [
      { id: 'E_S1_J1', from: 'S1', to: 'J1', delay: 0.45, label: '0.45s' },
      { id: 'E_S2_J1', from: 'S2', to: 'J1', delay: 0.7, label: '0.70s' },
      { id: 'E_S2_J2', from: 'S2', to: 'J2', delay: 0.55, label: '0.55s' },
      { id: 'E_S3_J2', from: 'S3', to: 'J2', delay: 0.75, label: '0.75s' },
      { id: 'E_S4_J2', from: 'S4', to: 'J2', delay: 0.5, label: '0.50s' },
      { id: 'E_J2_J1', from: 'J2', to: 'J1', delay: 0.45, label: '0.45s' },
      { id: 'E_J1_P1', from: 'J1', to: 'P1', delay: 0.5, label: '0.50s' },
      { id: 'E_J1_J3', from: 'J1', to: 'J3', delay: 0.5, label: '0.50s' },
      { id: 'E_J2_J3', from: 'J2', to: 'J3', delay: 0.6, label: '0.60s' },
      { id: 'E_J3_P2', from: 'J3', to: 'P2', delay: 0.45, label: '0.45s' },
      { id: 'E_J2_P3', from: 'J2', to: 'P3', delay: 0.7, label: '0.70s' },
      { id: 'E_J3_P3', from: 'J3', to: 'P3', delay: 0.55, label: '0.55s' },
    ],
    floodgates: [
      { id: 'FG_L3_SILT_A', name: 'UPPER TRUNK SLUICE', edgeId: 'E_S2_J1', state: FLOODGATE_STATE.SILTED },
      { id: 'FG_L3_SILT_B', name: 'SOUTH DIRECT FLUME', edgeId: 'E_J2_P3', state: FLOODGATE_STATE.SILTED },
      { id: 'FG_L3_CROSS', name: 'CROSS-WEIR BYPASS', edgeId: 'E_J2_J1', state: FLOODGATE_STATE.OPEN, closeOnLockId: 'P1' },
      { id: 'FG_L3_P1', name: 'SPILL LOCK VALVE', edgeId: 'E_J1_P1', state: FLOODGATE_STATE.OPEN, closeOnLockId: 'P1' },
      { id: 'FG_L3_J2_J3', name: 'SUMP FEED GATE', edgeId: 'E_J2_J3', state: FLOODGATE_STATE.CLOSED, unlockOnLockId: 'P1' },
      { id: 'FG_L3_P2', name: 'DISTRIBUTOR GATE', edgeId: 'E_J3_P2', state: FLOODGATE_STATE.CLOSED, unlockOnLockId: 'P1', closeOnLockId: 'P2' },
      { id: 'FG_L3_P3', name: 'TAILRACE SLUICE', edgeId: 'E_J3_P3', state: FLOODGATE_STATE.CLOSED, unlockOnLockId: 'P2' },
    ],
    decorProps: [
      { kind: 'tower', wx: -0.1, wy: 0.1 },
      { kind: 'valve_console', wx: 4.5, wy: 0.6 },
      { kind: 'pier_lamp', wx: 1.7, wy: 4.8 },
      { kind: 'exit_sluice', wx: 6.9, wy: 2.7 },
    ],
  },
  {
    id: 'level-4',
    sectorTag: 'SECTOR 04 // MAGNETIC LOCKDOWN',
    name: 'MAGNETIC LOCKDOWN',
    briefing:
      'Unstable transformer banks trigger rapid 7.8s EMP sweeps across a four-junction cascade. Rotate coils continuously so an EMP strike never stalls your upcoming cadence beat.',
    briefingBullets: [
      'EMP sweeps every 7.8s and locks the last fired coil for 2.8s.',
      'Four confluence junctions create asymmetric route delays up to 1.80s.',
      'Plan the 4-coil rotation on South Lock before initiating Beat 1.',
    ],
    maxSeals: 3,
    emp: {
      enabled: true,
      cycleInterval: 7.8,
      warningDuration: 1.15,
      dischargeDuration: 0.6,
      lockDuration: 2.8,
      initialDelay: 4.8,
    },
    solenoids: [
      { id: 'S1', name: 'ALPHA TURBINE COIL', shortLabel: 'S1', hotkey: '1', wx: 0.5, wy: 0.8, cooldownDuration: 0.45 },
      { id: 'S2', name: 'BETA CONDUIT COIL', shortLabel: 'S2', hotkey: '2', wx: 0.5, wy: 2.3, cooldownDuration: 0.45 },
      { id: 'S3', name: 'GAMMA SPILL COIL', shortLabel: 'S3', hotkey: '3', wx: 0.5, wy: 3.8, cooldownDuration: 0.45 },
      { id: 'S4', name: 'DEEP AUXILIARY COIL', shortLabel: 'S4', hotkey: '4', wx: 2.0, wy: 4.9, cooldownDuration: 0.45 },
    ],
    junctions: [
      { id: 'J1', name: 'PRIMARY HEADER', wx: 2.5, wy: 1.1 },
      { id: 'J2', name: 'WEST CONFLUENCE', wx: 2.5, wy: 2.8 },
      { id: 'J3', name: 'CENTER MANIFOLD', wx: 4.2, wy: 1.9 },
      { id: 'J4', name: 'SOUTH CHAMBER', wx: 4.4, wy: 3.9 },
    ],
    pinlocks: [
      {
        id: 'P1',
        name: 'NORTH BREAKER LOCK',
        wx: 6.2,
        wy: 1.1,
        phaseIndex: 0,
        sequence: [
          { sourceId: 'S3', offset: 0.0, window: 0.3, perfectWindow: 0.12 },
          { sourceId: 'S1', offset: 0.6, window: 0.3, perfectWindow: 0.12 },
          { sourceId: 'S2', offset: 1.45, window: 0.3, perfectWindow: 0.12 },
          { sourceId: 'S1', offset: 2.35, window: 0.3, perfectWindow: 0.12 },
        ],
      },
      {
        id: 'P2',
        name: 'MANIFOLD SYNC LOCK',
        wx: 6.4,
        wy: 2.7,
        phaseIndex: 1,
        sequence: [
          { sourceId: 'S3', offset: 0.0, window: 0.3, perfectWindow: 0.12 },
          { sourceId: 'S2', offset: 0.25, window: 0.25, perfectWindow: 0.1, syncLabel: 'SYNC 0.25s' },
          { sourceId: 'S1', offset: 1.1, window: 0.3, perfectWindow: 0.12 },
          { sourceId: 'S2', offset: 2.0, window: 0.3, perfectWindow: 0.12 },
        ],
      },
      {
        id: 'P3',
        name: 'CHAMBER CORE LOCK',
        wx: 6.0,
        wy: 4.4,
        phaseIndex: 2,
        sequence: [
          { sourceId: 'S1', offset: 0.0, window: 0.29, perfectWindow: 0.12 },
          { sourceId: 'S3', offset: 0.85, window: 0.29, perfectWindow: 0.12 },
          { sourceId: 'S2', offset: 1.65, window: 0.29, perfectWindow: 0.12 },
          { sourceId: 'S4', offset: 2.45, window: 0.29, perfectWindow: 0.12 },
        ],
      },
    ],
    edges: [
      { id: 'E_S1_J1', from: 'S1', to: 'J1', delay: 0.45, label: '0.45s' },
      { id: 'E_S2_J1', from: 'S2', to: 'J1', delay: 0.65, label: '0.65s' },
      { id: 'E_S2_J2', from: 'S2', to: 'J2', delay: 0.5, label: '0.50s' },
      { id: 'E_S3_J2', from: 'S3', to: 'J2', delay: 0.7, label: '0.70s' },
      { id: 'E_S4_J4', from: 'S4', to: 'J4', delay: 0.65, label: '0.65s' },
      { id: 'E_J2_J1', from: 'J2', to: 'J1', delay: 0.45, label: '0.45s' },
      { id: 'E_J1_P1', from: 'J1', to: 'P1', delay: 0.45, label: '0.45s' },
      { id: 'E_J1_J3', from: 'J1', to: 'J3', delay: 0.5, label: '0.50s' },
      { id: 'E_J2_J3', from: 'J2', to: 'J3', delay: 0.55, label: '0.55s' },
      { id: 'E_J3_P2', from: 'J3', to: 'P2', delay: 0.45, label: '0.45s' },
      { id: 'E_J3_J4', from: 'J3', to: 'J4', delay: 0.5, label: '0.50s' },
      { id: 'E_J1_J4', from: 'J1', to: 'J4', delay: 0.85, label: '0.85s' },
      { id: 'E_J2_J4', from: 'J2', to: 'J4', delay: 0.5, label: '0.50s' },
      { id: 'E_J4_P3', from: 'J4', to: 'P3', delay: 0.5, label: '0.50s' },
    ],
    floodgates: [
      { id: 'FG_L4_SILT_A', name: 'NORTH DIRECT SLUICE', edgeId: 'E_S2_J1', state: FLOODGATE_STATE.SILTED },
      { id: 'FG_L4_SILT_B', name: 'MANIFOLD DROP GATE', edgeId: 'E_J3_J4', state: FLOODGATE_STATE.SILTED },
      { id: 'FG_L4_BYPASS', name: 'HEADER CROSSOVER', edgeId: 'E_J2_J1', state: FLOODGATE_STATE.OPEN, closeOnLockId: 'P1' },
      { id: 'FG_L4_P1', name: 'NORTH BREAKER GATE', edgeId: 'E_J1_P1', state: FLOODGATE_STATE.OPEN, closeOnLockId: 'P1' },
      { id: 'FG_L4_P2', name: 'MANIFOLD VALVE', edgeId: 'E_J3_P2', state: FLOODGATE_STATE.CLOSED, unlockOnLockId: 'P1', closeOnLockId: 'P2' },
      { id: 'FG_L4_P3', name: 'CHAMBER CORE GATE', edgeId: 'E_J4_P3', state: FLOODGATE_STATE.CLOSED, unlockOnLockId: 'P2' },
    ],
    decorProps: [
      { kind: 'tower', wx: -0.1, wy: 0.1 },
      { kind: 'valve_console', wx: 4.3, wy: 0.5 },
      { kind: 'pier_lamp', wx: 0.8, wy: 4.9 },
      { kind: 'pier_lamp', wx: 6.7, wy: 1.8 },
      { kind: 'exit_sluice', wx: 7.0, wy: 3.6 },
    ],
  },
  {
    id: 'level-5',
    sectorTag: 'SECTOR 05 // HYDRA NEXUS',
    name: 'THE HYDRA NEXUS',
    briefing:
      'Command array of the entire delta complex. Coordinate five magnetic coils across four sequential pin-locks while dodging 7.2s EMP lockouts and three silted arterial channels.',
    briefingBullets: [
      'Five coils ([1]–[5]) route through four confluences into four sequential pin-locks.',
      'Three major arteries are silted—inspect channel ETAs before firing each lock.',
      'Final Nexus Lock demands a 5-coil crescendo bridging fast southern coils and slow northern trunks.',
    ],
    maxSeals: 3,
    emp: {
      enabled: true,
      cycleInterval: 7.2,
      warningDuration: 1.1,
      dischargeDuration: 0.6,
      lockDuration: 2.6,
      initialDelay: 4.5,
    },
    solenoids: [
      { id: 'S1', name: 'APEX TURBINE COIL', shortLabel: 'S1', hotkey: '1', wx: 0.4, wy: 0.7, cooldownDuration: 0.42 },
      { id: 'S2', name: 'UPPER SLUICE COIL', shortLabel: 'S2', hotkey: '2', wx: 0.4, wy: 2.0, cooldownDuration: 0.42 },
      { id: 'S3', name: 'DELTA CORE COIL', shortLabel: 'S3', hotkey: '3', wx: 0.4, wy: 3.4, cooldownDuration: 0.42 },
      { id: 'S4', name: 'LOWER WEIR COIL', shortLabel: 'S4', hotkey: '4', wx: 0.4, wy: 4.7, cooldownDuration: 0.42 },
      { id: 'S5', name: 'BASIN RELAY COIL', shortLabel: 'S5', hotkey: '5', wx: 2.2, wy: 5.2, cooldownDuration: 0.42 },
    ],
    junctions: [
      { id: 'J1', name: 'NORTH HEADER', wx: 2.4, wy: 1.2 },
      { id: 'J2', name: 'WEST CONFLUENCE', wx: 2.4, wy: 3.1 },
      { id: 'J3', name: 'EAST MANIFOLD', wx: 4.3, wy: 1.9 },
      { id: 'J4', name: 'SOUTH BASIN', wx: 4.3, wy: 3.9 },
    ],
    pinlocks: [
      {
        id: 'P1',
        name: 'LOCK I — SPILLWAY',
        wx: 6.2,
        wy: 0.8,
        phaseIndex: 0,
        sequence: [
          { sourceId: 'S1', offset: 0.0, window: 0.3, perfectWindow: 0.12 },
          { sourceId: 'S2', offset: 1.0, window: 0.3, perfectWindow: 0.12 },
          { sourceId: 'S3', offset: 1.9, window: 0.3, perfectWindow: 0.12 },
        ],
      },
      {
        id: 'P2',
        name: 'LOCK II — EQUALIZER',
        wx: 6.3,
        wy: 2.1,
        phaseIndex: 1,
        sequence: [
          { sourceId: 'S3', offset: 0.0, window: 0.28, perfectWindow: 0.11 },
          { sourceId: 'S5', offset: 0.25, window: 0.25, perfectWindow: 0.1, syncLabel: 'SYNC 0.25s' },
          { sourceId: 'S1', offset: 1.05, window: 0.28, perfectWindow: 0.11 },
          { sourceId: 'S4', offset: 1.9, window: 0.28, perfectWindow: 0.11 },
        ],
      },
      {
        id: 'P3',
        name: 'LOCK III — REGULATOR',
        wx: 6.3,
        wy: 3.4,
        phaseIndex: 2,
        sequence: [
          { sourceId: 'S2', offset: 0.0, window: 0.28, perfectWindow: 0.11 },
          { sourceId: 'S4', offset: 0.8, window: 0.28, perfectWindow: 0.11 },
          { sourceId: 'S1', offset: 1.6, window: 0.28, perfectWindow: 0.11 },
          { sourceId: 'S5', offset: 2.45, window: 0.28, perfectWindow: 0.11 },
        ],
      },
      {
        id: 'P4',
        name: 'LOCK IV — HYDRA NEXUS',
        wx: 6.0,
        wy: 4.8,
        phaseIndex: 3,
        sequence: [
          { sourceId: 'S3', offset: 0.0, window: 0.28, perfectWindow: 0.11 },
          { sourceId: 'S2', offset: 0.75, window: 0.28, perfectWindow: 0.11 },
          { sourceId: 'S1', offset: 1.5, window: 0.28, perfectWindow: 0.11 },
          { sourceId: 'S4', offset: 2.25, window: 0.28, perfectWindow: 0.11 },
          { sourceId: 'S5', offset: 3.0, window: 0.28, perfectWindow: 0.11 },
        ],
      },
    ],
    edges: [
      { id: 'E_S1_J1', from: 'S1', to: 'J1', delay: 0.45, label: '0.45s' },
      { id: 'E_S2_J1', from: 'S2', to: 'J1', delay: 0.6, label: '0.60s' },
      { id: 'E_S2_J2', from: 'S2', to: 'J2', delay: 0.5, label: '0.50s' },
      { id: 'E_S3_J2', from: 'S3', to: 'J2', delay: 0.65, label: '0.65s' },
      { id: 'E_S4_J2', from: 'S4', to: 'J2', delay: 0.85, label: '0.85s' },
      { id: 'E_S4_J4', from: 'S4', to: 'J4', delay: 0.55, label: '0.55s' },
      { id: 'E_S5_J4', from: 'S5', to: 'J4', delay: 0.5, label: '0.50s' },
      { id: 'E_J2_J1', from: 'J2', to: 'J1', delay: 0.45, label: '0.45s' },
      { id: 'E_J1_P1', from: 'J1', to: 'P1', delay: 0.45, label: '0.45s' },
      { id: 'E_J1_J3', from: 'J1', to: 'J3', delay: 0.5, label: '0.50s' },
      { id: 'E_J2_J3', from: 'J2', to: 'J3', delay: 0.55, label: '0.55s' },
      { id: 'E_J4_J3', from: 'J4', to: 'J3', delay: 0.55, label: '0.55s' },
      { id: 'E_J2_J4', from: 'J2', to: 'J4', delay: 0.55, label: '0.55s' },
      { id: 'E_J3_P2', from: 'J3', to: 'P2', delay: 0.45, label: '0.45s' },
      { id: 'E_J3_P3', from: 'J3', to: 'P3', delay: 0.5, label: '0.50s' },
      { id: 'E_J3_P4', from: 'J3', to: 'P4', delay: 0.6, label: '0.60s' },
      { id: 'E_J4_P4', from: 'J4', to: 'P4', delay: 0.5, label: '0.50s' },
    ],
    floodgates: [
      { id: 'FG_L5_SILT_1', name: 'NORTH DIRECT SLUICE', edgeId: 'E_S2_J1', state: FLOODGATE_STATE.SILTED },
      { id: 'FG_L5_SILT_2', name: 'WEST LOWER FLUME', edgeId: 'E_S4_J2', state: FLOODGATE_STATE.SILTED },
      { id: 'FG_L5_SILT_3', name: 'BASIN CROSSOVER', edgeId: 'E_J2_J4', state: FLOODGATE_STATE.SILTED },
      { id: 'FG_L5_CROSS', name: 'HEADER BYPASS', edgeId: 'E_J2_J1', state: FLOODGATE_STATE.OPEN, closeOnLockId: 'P1' },
      { id: 'FG_L5_P1', name: 'SPILLWAY GATE', edgeId: 'E_J1_P1', state: FLOODGATE_STATE.OPEN, closeOnLockId: 'P1' },
      { id: 'FG_L5_P2', name: 'EQUALIZER GATE', edgeId: 'E_J3_P2', state: FLOODGATE_STATE.CLOSED, unlockOnLockId: 'P1', closeOnLockId: 'P2' },
      { id: 'FG_L5_P3', name: 'REGULATOR GATE', edgeId: 'E_J3_P3', state: FLOODGATE_STATE.CLOSED, unlockOnLockId: 'P2', closeOnLockId: 'P3' },
      { id: 'FG_L5_J4_J3', name: 'MANIFOLD RISER', edgeId: 'E_J4_J3', state: FLOODGATE_STATE.OPEN, closeOnLockId: 'P3' },
      { id: 'FG_L5_P4_N', name: 'NEXUS NORTH VALVE', edgeId: 'E_J3_P4', state: FLOODGATE_STATE.CLOSED, unlockOnLockId: 'P3' },
      { id: 'FG_L5_P4_S', name: 'NEXUS SOUTH VALVE', edgeId: 'E_J4_P4', state: FLOODGATE_STATE.CLOSED, unlockOnLockId: 'P3' },
    ],
    decorProps: [
      { kind: 'tower', wx: -0.1, wy: 0.0 },
      { kind: 'valve_console', wx: 4.3, wy: 0.4 },
      { kind: 'pier_lamp', wx: 0.8, wy: 5.2 },
      { kind: 'pier_lamp', wx: 6.7, wy: 1.4 },
      { kind: 'exit_sluice', wx: 6.9, wy: 3.9 },
    ],
  },
];

/**
 * Validates level data integrity and guarantees at least one valid, unblocked
 * route exists for every required sequence step in each pin-lock phase.
 */
export function validateLevelData(levelDef) {
  const errors = [];
  const nodeIds = new Set();

  for (const group of [levelDef.solenoids, levelDef.junctions, levelDef.pinlocks]) {
    for (const n of group) {
      if (nodeIds.has(n.id)) errors.push(`Duplicate node ID: ${n.id}`);
      nodeIds.add(n.id);
    }
  }

  const solenoidIds = new Set(levelDef.solenoids.map((s) => s.id));
  const pinlockIds = new Set(levelDef.pinlocks.map((p) => p.id));
  const edgeIds = new Set();
  const pairSet = new Set();

  for (const edge of levelDef.edges) {
    if (edgeIds.has(edge.id)) errors.push(`Duplicate edge ID: ${edge.id}`);
    edgeIds.add(edge.id);

    if (!nodeIds.has(edge.from)) errors.push(`Edge ${edge.id} references unknown source ${edge.from}`);
    if (!nodeIds.has(edge.to)) errors.push(`Edge ${edge.id} references unknown target ${edge.to}`);
    if (edge.from === edge.to) errors.push(`Self-loop on edge ${edge.id}`);

    const pairKey = `${edge.from}->${edge.to}`;
    if (pairSet.has(pairKey)) errors.push(`Duplicate connection ${pairKey}`);
    pairSet.add(pairKey);

    if (typeof edge.delay !== 'number' || edge.delay <= 0) {
      errors.push(`Invalid propagation delay on edge ${edge.id}`);
    }
  }

  for (const fg of levelDef.floodgates || []) {
    if (!edgeIds.has(fg.edgeId)) errors.push(`Floodgate ${fg.id} references missing edge ${fg.edgeId}`);
    if (!Object.values(FLOODGATE_STATE).includes(fg.state)) {
      errors.push(`Floodgate ${fg.id} has invalid state ${fg.state}`);
    }
  }

  if (levelDef.pinlocks.length === 0) {
    errors.push('Level must contain at least one pin-lock target');
  }

  // Simulate phase-by-phase floodgate states to ensure every sequence step has a valid unblocked path
  const gateState = new Map();
  for (const fg of levelDef.floodgates || []) {
    gateState.set(fg.edgeId, fg.state);
  }

  const sortedLocks = [...levelDef.pinlocks].sort((a, b) => (a.phaseIndex ?? 0) - (b.phaseIndex ?? 0));
  for (const lock of sortedLocks) {
    if (!lock.sequence || lock.sequence.length === 0) {
      errors.push(`Pin-lock ${lock.id} has an empty sequence`);
      continue;
    }

    for (let i = 0; i < lock.sequence.length; i += 1) {
      const step = lock.sequence[i];
      if (!solenoidIds.has(step.sourceId)) {
        errors.push(`Pin-lock ${lock.id} step ${i} references invalid solenoid ${step.sourceId}`);
      }
      if (i > 0 && (typeof step.window !== 'number' || step.window <= 0)) {
        errors.push(`Pin-lock ${lock.id} step ${i} has invalid timing window`);
      }

      const pathExists = hasOpenPath(levelDef.edges, gateState, step.sourceId, lock.id, pinlockIds);
      if (!pathExists) {
        errors.push(`No unblocked path from ${step.sourceId} to ${lock.id} during phase ${lock.phaseIndex}`);
      }
    }

    // Advance floodgates triggered on completing this lock
    for (const fg of levelDef.floodgates || []) {
      if (fg.unlockOnLockId === lock.id && gateState.get(fg.edgeId) !== FLOODGATE_STATE.SILTED) {
        gateState.set(fg.edgeId, FLOODGATE_STATE.OPEN);
      }
      if (fg.closeOnLockId === lock.id && gateState.get(fg.edgeId) !== FLOODGATE_STATE.SILTED) {
        gateState.set(fg.edgeId, FLOODGATE_STATE.CLOSED);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

function hasOpenPath(edges, gateState, startId, targetId, pinlockIds) {
  const visited = new Set([startId]);
  const queue = [startId];
  while (queue.length > 0) {
    const curr = queue.shift();
    if (curr === targetId) return true;
    for (const e of edges) {
      if (e.from !== curr) continue;
      const st = gateState.get(e.id);
      if (st && st !== FLOODGATE_STATE.OPEN) continue;
      if (e.to !== targetId && pinlockIds.has(e.to)) continue;
      if (!visited.has(e.to)) {
        visited.add(e.to);
        queue.push(e.to);
      }
    }
  }
  return false;
}
