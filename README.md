<div align="center">

# ⚡ HYDRA SOLENOID `(G1273)`

### *Delta Noir Isometric Pulse-Routing Strategy Game*

[![Play Live](https://img.shields.io/badge/Play%20Live-hydra--solenoid.vercel.app-71E6E0?style=for-the-badge&logo=vercel&logoColor=091522&labelColor=091522)](https://hydra-solenoid.vercel.app)
[![Engine](https://img.shields.io/badge/Engine-HTML5%20Canvas%202D-71E6E0?style=for-the-badge&logo=html5&logoColor=091522&labelColor=091522)](src/renderer.js)
[![Modules](https://img.shields.io/badge/JavaScript-Vanilla%20ES%20Modules-FFAD4D?style=for-the-badge&logo=javascript&logoColor=091522&labelColor=091522)](src/main.js)
[![Audio](https://img.shields.io/badge/Audio-Procedural%20Web%20Audio-9A75D4?style=for-the-badge&labelColor=091522)](src/audio.js)
[![Sectors](https://img.shields.io/badge/Campaign-5%20Playable%20Sectors-B86D42?style=for-the-badge&labelColor=091522)](src/levels.js)
[![Assets](https://img.shields.io/badge/Artwork-100%25%20Procedural-167B83?style=for-the-badge&labelColor=091522)](ASSET_CREDITS.md)
[![Dependencies](https://img.shields.io/badge/Dependencies-Zero-E8F3F4?style=for-the-badge&labelColor=091522)](README.md)

### 🌐 [Launch HYDRA SOLENOID Live → `https://hydra-solenoid.vercel.app`](https://hydra-solenoid.vercel.app)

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
- [Play Online or Run Locally](#-play-online-or-run-locally)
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

## ⚙️ Simulation & Systems Architecture

All simulation clocks run on deterministic simulation time (`simTime`), decoupled from frame rate (`dt` clamped at `0.1s`) with deterministic arrival ordering by `(arrivalTime, eventId)`.

```mermaid
flowchart LR
    Input["InputHandler (Mouse / Keys 1-5, Space, Tab, Esc)"] --> Game["Game Orchestrator"]
    Game --> Solenoid["Solenoid Coils (Cooldown & EMP Lock)"]
    Solenoid -->|dispatchFromSolenoid| Pulse["PulseSystem Event Queue"]
    Network["CanalNetwork & Floodgates (OPEN / CLOSED / SILTED / CLEARING)"] --> Pulse
    Pulse -->|preserves sourceId| Junction["ConfluenceJunctions"]
    Junction --> Pulse
    Pulse -->|arrivalTime <= simTime| PinLock["PinLock Sequence Evaluator (Anchor + Window Check)"]
    EMP["EmpController (IDLE -> WARNING -> DISCHARGE -> RECOVERY)"] -->|locks lastActivatedId only| Solenoid
    Game --> Renderer["Renderer (2:1 Isometric Canvas 2D)"]
    Game --> UI["UIController (HUD + Live Rhythm Timeline)"]
    Game --> Audio["SoundEngine (Web Audio API)"]
```

### Key Engineering Guarantees
- **Exact 2:1 Isometric Projection (`128 × 64`)**: `worldToIso()` and `isoToWorld()` cleanly separate logical grid coordinates from responsive DPR-scaled canvas pixels, while `IsometricCamera` auto-frames the entire board inside the HUD margins.
- **Source Identity Preservation**: Pulses retain their originating solenoid `sourceId` and `originTime` through multi-junction hops, with `routeHistory` cycle prevention and `processedPulseIds` de-duplication on every `PinLock`.
- **Targeted EMP Semantics**: `EmpController` tracks `lastActivatedSolenoidId` and locks **only that single switch** upon discharge while displaying an in-world warning reticle and countdown ring; all remaining switches stay operable.
- **Build-Time & Runtime Level Validation**: `validateLevelData()` simulates every lock phase's floodgate transitions and BFS-verifies that at least one unblocked route exists for every required sequence beat.
- **Accessible Native Modals**: Pause, Controls, and Restart prompts use native `<dialog>.showModal()` with `overscroll-behavior: contain`, `aria-live` status regions, and `prefers-reduced-motion` support.

---

## 🎨 Delta Noir Art Direction & Palette

100% original procedural Canvas 2D illustration—zero pixel art, zero external bitmap packs, and zero flat placeholder blocks.

| Swatch | Token | Hex | Role |
| :---: | :--- | :--- | :--- |
| 🟦 | `ABYSS_NAVY` | `#091522` | Deep architectural sky, HUD backdrops, recessed basins |
| 🌊 | `DEEP_WATER` | `#103B49` | Flooded canal bodies & sluice chambers |
| 💠 | `DELTA_TEAL` | `#167B83` | Flowing aqueduct sheen & confluence housings |
| ⚡ | `PULSE_CYAN` | `#71E6E0` | Magnetic pulse cores, ripple rings, engaged lock glyphs |
| 🟠 | `COPPER` | `#B86D42` | Oxidized solenoid coil windings, panel trim, mechanical latches |
| 🟨 | `WARNING_AMBER` | `#FFAD4D` | Cooldown indicators, EMP warnings, desync alerts |
| 🟣 | `EMP_VIOLET` | `#9A75D4` | Targeted EMP reticles, discharge waves, switch lockouts |
| 🟤 | `SILT_BROWN` | `#66513C` | Permanently obstructed sediment-choked floodgates |

---

## 🔊 Procedural Audio Synthesis

[`SoundEngine`](src/audio.js) synthesizes all audio live via the **Web Audio API** without external `.mp3`/`.wav` downloads:
- **Ambient Waterworks Bed**: Bandpass-filtered procedural pink/brown noise river rush layered over a subtle `55 Hz` facility transformer hum.
- **Tactile Cues**: Distinct synthesized envelopes for solenoid plunger strikes, confluence vane chimes, `PERFECT` vs `EARLY`/`LATE` pin catches, lock-engagement chords, EMP warning chirps, EMP bass discharges, blocked-route thuds, and sector victory/breach fanfares.

---

## 🚀 Play Online or Run Locally

- **Play Live in Browser**: **[https://hydra-solenoid.vercel.app](https://hydra-solenoid.vercel.app)**

Because the project uses native browser ES modules (`<script type="module">`), serve it over HTTP when running locally rather than opening `index.html` directly via `file://`:

```bash
git clone https://github.com/Santhosh-DataFetch/Hydra-Solenoid.git
cd Hydra-Solenoid
python3 -m http.server 8080
```

Then open **`http://localhost:8080/`** in Chromium, Chrome, Firefox, or Edge.

---

## 🧪 Verification & Automated Tests

Run the deterministic simulation and level-validation suite across all 5 levels:

```bash
node tests/verify_simulation.mjs
```

This verifies:
1. Isometric projection round-trip precision (`worldToIso` ⇄ `isoToWorld`).
2. Graph integrity and phase-by-phase path solvability via `validateLevelData()` for **Levels 1–5**.
3. Full end-to-end deterministic playthrough simulations for **all 5 sectors** (`level-1` through `level-5`).
4. Selective EMP targeting (confirming only `lastActivatedSolenoidId` locks while other coils remain active).
5. Silted floodgate blockage and wrong-source sequence rejection.

---

## 📁 Repository Structure

```text
Hydra-Solenoid/
├── index.html                  # Tactical HUD layout, 5-sector selector, screens, & native <dialog>s
├── styles.css                  # Delta Noir UI theme, rhythm timeline styling, & responsive layout
├── README.md                   # Project manual, architecture, sector guide, & verification docs
├── ASSET_CREDITS.md            # Procedural artwork & audio attribution
├── tests/
│   └── verify_simulation.mjs   # Node ES-module verification suite covering Levels 1–5
└── src/
    ├── main.js                 # Bootstrap, ResizeObserver, dialog lifecycle, & RAF loop
    ├── game.js                 # Central Game orchestrator, state transitions, & input dispatch
    ├── config.js               # Palette tokens, 2:1 iso metrics, EMP/floodgate enums, timing defaults
    ├── state.js                # Finite StateMachine (BOOT, TITLE, INTRO, PLAYING, PAUSED, etc.)
    ├── isometric.js            # 2:1 isometric projection math & painter depth keys
    ├── camera.js               # HUD-aware IsometricCamera with DPR scaling & screen shake
    ├── levels.js               # Sectors 01–05 definitions & validateLevelData() solver check
    ├── network.js              # Directed CanalNetwork graph & open-route DFS query engine
    ├── pulse.js                # Deterministic PulseSystem event queue & junction propagation
    ├── emp.js                  # Periodic EmpController targeting last-activated switch
    ├── solenoid.js             # Solenoid entity (cooldown, EMP lockout, coil/plunger animation)
    ├── junction.js             # ConfluenceJunction entity (rotating turbine vanes & glow)
    ├── floodgate.js            # Floodgate entity (OPEN, CLOSED, SILTED, CLEARING states)
    ├── pinlock.js              # PinLock cadence anchor, tolerance window, & duplicate-pulse guard
    ├── particles.js            # Pre-allocated ParticlePool (capacity 260)
    ├── animation.js            # Easing helpers & ScreenFeedback (shake/flash + reduced motion)
    ├── renderer.js             # Full procedural Canvas 2D Delta Noir diorama renderer
    ├── input.js                # Debounced keyboard & DPR-accurate canvas pointer hit-testing
    ├── ui.js                   # HUD updates, sequence pills, & live rhythm timeline arrival dots
    └── audio.js                # Procedural Web Audio synthesizer & ambient delta soundbed
```
