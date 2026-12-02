<div align="center">

# ⚡ HYDRA SOLENOID `(G1273)`

### *Delta Noir Isometric Pulse-Routing Strategy Game*

[![Engine](https://img.shields.io/badge/Engine-HTML5%20Canvas%202D-71E6E0?style=for-the-badge&logo=html5&logoColor=091522&labelColor=091522)](src/renderer.js)
[![Modules](https://img.shields.io/badge/JavaScript-Vanilla%20ES%20Modules-FFAD4D?style=for-the-badge&logo=javascript&logoColor=091522&labelColor=091522)](src/main.js)
[![Audio](https://img.shields.io/badge/Audio-Procedural%20Web%20Audio-9A75D4?style=for-the-badge&labelColor=091522)](src/audio.js)
[![Sectors](https://img.shields.io/badge/Campaign-5%20Playable%20Sectors-B86D42?style=for-the-badge&labelColor=091522)](src/levels.js)
[![Assets](https://img.shields.io/badge/Artwork-100%25%20Procedural-167B83?style=for-the-badge&labelColor=091522)](ASSET_CREDITS.md)
[![Dependencies](https://img.shields.io/badge/Dependencies-Zero-E8F3F4?style=for-the-badge&labelColor=091522)](README.md)

*Set inside an enormous abandoned hydraulic research complex built into a braided river delta, **HYDRA SOLENOID** challenges operators to fire magnetic plungers across confluent-canal arrays, compensate for asymmetric transit delays, outmaneuver targeted EMP lockouts, and route around silted floodgates to engage mechanical pin-locks in tight rhythmic cadence.*

</div>

---

## Table of Contents

- [Core Gameplay Loop](#-core-gameplay-loop)
- [Campaign Sectors (Levels 1–5)](#-campaign-sectors-levels-15)
- [Controls & Operator Bindings](#-controls--operator-bindings)
- [Simulation & Systems Architecture](#-simulation--systems-architecture)
- [Delta Noir Art Direction & Palette](#-delta-noir-art-direction--palette)
- [Procedural Audio Synthesis](#-procedural-audio-synthesis)
- [Quick Start & Local Serving](#-quick-start--local-serving)
- [Verification & Automated Tests](#-verification--automated-tests)
- [Repository Structure](#-repository-structure)

---

## ⚡ Core Gameplay Loop

1. **Inspect Open Conduits & ETAs** — Select any solenoid coil (`[1]`–`[5]` or click) to inspect unblocked downstream canal paths and exact transit times in the **Solenoid Control** inspector.
2. **Anchor Beat 1** — Fire the first required solenoid in the active pin-lock sequence. When its cyan pulse arrives at the lock, **Beat 1 anchors the cadence clock** (`anchorTime`).
3. **Compensate for Canal Delays** — Longer channels and silted-gate detours take longer to deliver pulses (`0.90s` to `1.90s`). Pre-fire slower branches early so pulses land inside each beat's tolerance window (`PERFECT`, `EARLY`, or `LATE`) on the **Rhythm Cadence Timeline**.
4. **Counter Targeted EMP Interference** — On Sectors 02–05, periodic EMP cycles warn before discharging and lock **only the most recently activated solenoid switch**—forcing rapid rotation across alternate coils rather than stalling the entire board.
5. **Adapt as Floodgates Shift** — Engaging each pin-lock triggers upstream/downstream sluice valves (`CLEARING` → `OPEN` or `CLOSED`), unlocking deeper locks across the aqueduct network.

---

## 🗺️ Campaign Sectors (Levels 1–5)

| Sector | Name | Coils | Junctions | Pin-Locks | Silted Arteries | EMP Cycle | Tactical Focus |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **01** | **THE QUIET CONFLUENCE** | 2 (`S1`–`S2`) | 1 (`J1`) | 2 | 0 | Off | Guided starter: cadence anchoring & `0.35s` branch offset (`S2` vs `S1`). |
| **02** | **THE BLACKWATER ARRAY** | 4 (`S1`–`S4`) | 3 (`J1`–`J3`) | 3 | 2 | `10.0s` (`2.5s` lock) | Silted trunk detours, `0.25s` sync valve, & EMP target rotation. |
| **03** | **THE SILTED WEIR** | 4 (`S1`–`S4`) | 3 (`J1`–`J3`) | 3 | 2 | `9.0s` (`2.5s` lock) | Pre-firing slow southern branches (`1.70s`–`1.90s`) ahead of northern coils. |
| **04** | **MAGNETIC LOCKDOWN** | 4 (`S1`–`S4`) | 4 (`J1`–`J4`) | 3 | 2 | `7.8s` (`2.8s` lock) | Rapid EMP sweeps across a 4-junction cascade & 4-coil rotation finale. |
| **05** | **THE HYDRA NEXUS** | 5 (`S1`–`S5`) | 4 (`J1`–`J4`) | 4 | 3 | `7.2s` (`2.6s` lock) | Command nexus: 5 coils, 3 silted arteries, & a 5-beat multi-branch crescendo. |

---

## 🎮 Controls & Operator Bindings

| Input | Action |
| :--- | :--- |
| **Click Solenoid / Quick-Bar** | Select solenoid (clicking the already-selected node fires a pulse) |
| **`1` – `5`** | Select solenoid `S1`–`S5` |
| **`Space`** / **`Enter`** | Fire magnetic pulse from the selected solenoid (also re-arms after sequence failure) |
| **`Tab`** | Cycle through active sector solenoids |
| **`R`** | Open restart confirmation dialog |
| **`Esc`** | Pause simulation / close active modal |
| **Volume Slider & Mute Icon** | Adjust master gain (`0–100%`) or mute/unmute synthesized Web Audio |

---

