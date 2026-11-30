# Mini Rail v6 — Authentic Milano Hydrography, Line-Extension Fix & Calmer Pacing (Hydrogen Multi-Agent Execution Plan)

## 1. Mission & Overhaul Goals

Build on Mini Rail v5's real-world map architecture to transform **Milano** into an authentic, recognizable cartographic map of Greater Milan & Lombardy, fix the **Freight-to-Passenger line extension** gesture & routing bugs, and recalibrate progression speed and supply-chain rules based on multi-playthrough telemetry:

1. **Authentic Greater Milan & Lombardy Hydrography (`src/milanoMap.js`, `src/renderer.js`, `src/state.js`, `index.html`)**:
   - **Replace the 3 vertical ruler-straight river stripes** with real Lombard geography:
     - **Lago Maggiore** (`NW`) tapering organically into Sesto Calende and feeding a sweeping NW→SE **Fiume Ticino** curve toward Pavia (`MXP` sits west across the Ticino).
     - **Lago di Como / Ramo di Lecco** (`NE` iconic inverted-Y southern Lario basin) feeding a winding NNW→SSE **Fiume Adda** valley toward Lodi (`Bergamo` & `BGY` sit east across the Adda).
     - **Idroscalo** (`East`) sculpted as a tilted NNW–SSE basin immediately east of **Linate (`LIN`)**.
   - **Scenic Urban Waterways (`state.canals` — zero Bridge token cost)**:
     - Move **Fiume Lambro** into `state.canals` as a meandering eastern stream from Brianza past Monza, Sesto, Lambrate, and Linate — eliminating the "three vertical jail bars" look and stopping unfair early Bridge starvation while reserving Bridge tokens for major geographic barriers (**Ticino**, **Adda**, **Lago Maggiore**, **Lago di Como**, **Idroscalo**).
     - Upgrade Milan's **Navigli** into an authentic connected canal network: **Naviglio Grande** branching directly off **Fiume Ticino** into the **Darsena**, **Naviglio Pavese** flowing SSE toward Pavia, **Naviglio Martesana** branching WSW off **Fiume Adda** toward central Milan, and a subtle historic **Cerchia dei Navigli** inner arc cradling **Duomo**.
   - **True Northern Alpine Rim & Topographic Styling**:
     - Push the **Lombard Prealps** (`Varesine`, `Triangolo Lariano`, `Orobie`) up to the northern map rim (`y ∈ [-620..-465]`) between/around Lago Maggiore and Lago di Como so Day-1 central Milan is clean and free of floating grey blobs, and soften `drawMountains` into crisp cartographic elevation ridges.
     - Place **Sesto Steelworks** and **Monza** accurately NE of **Bicocca Pirelli** on the Milan side of the Lambro, with all `25` stations verified `>= 140u` apart natively.
   - **Deep Midnight Slate-Blue Night Water, Cartographic Watermarks & City Picker Card**:
     - Replace pitch-black Night Mode rivers (`#0D1117`) with rich midnight slate-blue water (`#1B2B3E` / `#23364C` bank halo / luminous `#386C98` canals).
     - Render subtle, ultra-low-opacity cartographic watermarks (`LAGO MAGGIORE`, `LAGO DI COMO`, `FIUME TICINO`, `FIUME ADDA`, `NAVIGLIO GRANDE`, `MARTESANA`, `IDROSCALO`, `PREALPI LOMBARDE`) on the map canvas.
     - Redesign `#map-card-milano` inline SVG in `index.html` (and `style.css` Day/Night SVG water tokens) to mirror the exact new Lombardy lakes, curved rivers, Navigli, and ATM/Passante lines.

2. **Seamless Freight-to-Passenger Line Extensions & Clean Mixed Routing (`src/input.js`, `src/simulation.js`, `src/renderer.js`)**:
   - **Root Cause #1 Fixed — Narrow Corridor Cone for Pull-Out Shortening (`src/input.js`)**:
     - Previously, T-bar pull-out shortening checked only longitudinal projection `backDist >= 34` with zero perpendicular check — firing across the entire backward half-plane (`±90°`) and wiping out the 2-station `Parco Nord → Bicocca Pirelli` freight starting line mid-drag whenever dragging SW toward `Milano Centrale` or `Porta Garibaldi`!
     - Restrict pull-out shortening to a tight track-aligned corridor (`backDist >= 36 && perpDist <= 20` and not snapping onto another station), and when trimming a 2-station line during an active drag, **keep `mode = 'buildLine'` alive** anchored on the remaining station (`Prev.id`) instead of aborting to `'idle'`.
   - **Root Cause #2 Fixed — T-Bar & Station Hit Priority over Parked Trains (`src/input.js`)**:
     - Check `hitTestTBar` **first** and `hitTestStation` **before** `hitTestTrain` (unless clicking directly on a mid-corridor `traversing` train away from station centers) so a Freight or Passenger consist dwelling at an endpoint never hijacks clicks meant to extend the line.
   - **Clean Factory/Resource Transfers & Day-1 Onboarding Guide (`src/simulation.js`, `src/renderer.js`)**:
     - Prevent Passenger riders (`tok.service === 'express'`) from transferring onto `factory` or `resource` platforms in `handleStationExchange` so commuters never clog Factory cargo queues, and let Passenger trains pass smoothly through intermediate `resource`/`factory` nodes without unnecessary braking.
     - Fix `drawOnboardingGuide` (`src/renderer.js`) to trace `Resource → Factory → Starter Hamlet (townId)` (which actually consumes Goods to grow!) instead of routing to the already-maxed Tier-3 City (`cityId`).

3. **Calmer ~35–40% Pacing, Non-Fatal Cargo Stockpiles & Smooth Camera Framing (`src/state.js`, `src/simulation.js`, `src/mapGen.js`, `src/main.js`)**:
   - **Breathing Room Between Weeks & Spawns**:
     - Lengthen `DAY_SECONDS` from `10.5s` (`73.5s`/week) to **`15.0s` (`105s` = `1m45s`/week at `1×`)**.
     - Slow initial station spawns from `32–34s` to **`46s` (Milano) / `48s` (Random)**, tapering gently to a **`34s` floor** (`Linate` ~3.8m Week 3, `Malpensa` ~8.1m Week 5, `Bergamo + BGY` ~12m Week 7–8), with a **`12s` warmup** on new stations (`26–34s` before an Airport's first Flight Wave).
   - **Balanced Demand & De-Duplicated Venue Waves**:
     - Ease weekly demand scaling from `+8.5%/week` to **`+5.5%/week`**, relax base spawn intervals (`13.0s` City, `14.5s` Hamlet/Town, `14.0s` Resource), slow **Airport Flight Waves** (`24s → 38s`), and slow **Venue Event Waves** (`36s → 52s` with `20.0s` ambient trickle so a Venue no longer out-spawns a Tier-3 City).
   - **Non-Fatal Resource & Factory Stockpiles**:
     - Only **Passenger stations (`settlement`, `venue`, `airport`)** trigger overcrowding Game Over (`OVERFLOW_DURATION: 45.0s`). **Resource sites (`forest`, `mine`) and Factories (`factory`)** cap cleanly at `st.capacity` (`6` / `8`), pausing output when full with a calm amber stockpile-full rim indicator so Freight acts as a rewarding city-growth & score engine rather than an unfair sudden-death trap.
   - **Closer Day-1 Framing & Cinematic Camera Glide**:
     - Frame Day-1 around the active stations' bounding-box midpoint at `~1.12–1.14×` zoom (eliminating vast empty margins on Day 1), remove the duplicate zoom step in `stepSimulation`, and smoothly glide automatic camera zoom/pan (`zoomAlpha = dt * 1.65`) when distant airports (`MXP`, `BGY`) unlock.

### Tech & Deployment Constraints
- **Zero external runtime dependencies & zero build step**: Vanilla HTML5 Canvas, CSS3, static SVG/PNG assets, and ES6 modules (`index.html`, `style.css`, `src/*.js`).
- **Mobile & Touch First**: Verify clean layout and gesture behavior on both Desktop (`1440×900`) and Mobile Portrait (`390×844`).
- **Git & Hosting Policy**: Commit & push directly to `main` on `https://github.com/piezoperny/minirail` (do **not** open pull requests unless explicitly requested). Pushing to `main` automatically deploys live to `https://piezoperny.github.io/minirail/`.

---

## 2. Parallel Execution Topology & Strict File Ownership

Execution is organized into **3 Dependency Waves** with strict single-owner file boundaries so concurrent Hydrogen agents never collide:

```mermaid
flowchart TD
  W1A["Wave 1A: Agent W1-A (Pacing Constants, Night Water Palette & Watermark State)\nOwns: src/state.js"]
  W1B["Wave 1B: Agent W1-B (Authentic Milano Lakes, Curved Rivers, Navigli/Lambro & Prealps)\nOwns: src/milanoMap.js"]
  W2A["Wave 2A: Agent W2-A (Bounding-Box Camera, Calmer Pacing, Non-Fatal Cargo & Clean Transfers)\nOwns: src/mapGen.js, src/simulation.js"]
  W2B["Wave 2B: Agent W2-B (Watermarks, Topographic Relief, Onboarding Guide & Stockpile Rim)\nOwns: src/renderer.js"]
  W2C["Wave 2C: Agent W2-C (Pull-Out Cone Fix, Station Hit Priority & Milano Picker SVG)\nOwns: src/input.js, index.html, style.css"]
  W3["Wave 3: Agent W3 (Smooth Camera Glide, Multi-Playthrough + Gesture QA & Pages Deploy)\nOwns: src/main.js + Verification Suite"]

  W1A --> W2A
  W1B --> W2A
  W1A --> W2B
  W1B --> W2B
  W1A --> W2C
  W2A --> W3
  W2B --> W3
  W2C --> W3
```

| Wave | Agent Role | Exclusive Write Files | Read Dependencies |
| :--- | :--- | :--- | :--- |
| **Wave 1** | **W1-A: Pacing Balance, Water Palettes & State Schema** | `src/state.js` | Existing `src/state.js`, `src/fx.js` |
| **Wave 1** | **W1-B: Authentic Milano & Lombardy Blueprint** | `src/milanoMap.js` | Existing `src/milanoMap.js`, `src/state.js` |
| **Wave 2** | **W2-A: Camera Framing, Calmer Sim & Cargo Rules** | `src/mapGen.js`, `src/simulation.js` | Wave 1 `src/state.js`, `src/milanoMap.js` |
| **Wave 2** | **W2-B: Cartographic Canvas Renderer & Onboarding** | `src/renderer.js` | Wave 1 `src/state.js`, `src/milanoMap.js` |
| **Wave 2** | **W2-C: Line-Extension Input Fix & Milano Card UI** | `src/input.js`, `index.html`, `style.css` | Wave 1 `src/state.js` + locked `simulation.js` exports |
| **Wave 3** | **W3: Camera Glide, End-to-End QA & Deploy** | `src/main.js` *(+ integration polish if needed)* | All repository files |

---

## 3. Shared Data & Function Contracts (Locked in Wave 1)

All Wave 2 and Wave 3 agents MUST program against these exact schemas and constants.

### 3.1 Rebalanced Pacing & Theme Tokens (`src/state.js`)
- **`CONFIG` Updates**:
  ```js
  DAY_SECONDS: 15.0,               // 105s (1m45s) per 7-day week at 1x
  INITIAL_SPAWN_INTERVAL: 48.0,
  OVERFLOW_DURATION: 45.0,
  OVERFLOW_DRAIN_RATE: 1.35,
  AIRPORT_FLIGHT_INTERVAL: 38.0,
  VENUE_EVENT_INTERVAL: 52.0,
  VENUE_AMBIENT_INTERVAL: 20.0,
  ```
- **`MAPS` Spawn Intervals**:
  - `MAPS.milano.spawnInterval = 46.0`
  - `MAPS.random.spawnInterval = 48.0`
  - Keep `MAPS.milano.starterInventory` (`bridge: 3, tunnel: 2, doubleTrack: 1, car: 1, express: 1, freight: 1`).
- **`THEMES.day` & `THEMES.night` Cartographic Water & Relief Palette**:
  - **`THEMES.day`**:
    - `river: '#8FBAD0'`
    - `riverHalo: '#DAE9F0'`
    - `canal: 'rgba(104, 160, 188, 0.62)'`
    - `watermark: 'rgba(54, 78, 96, 0.16)'`
    - `mountainOuter: 'rgba(136, 128, 118, 0.16)'`
    - `mountainInner: 'rgba(116, 108, 98, 0.22)'`
    - `mountainPeak: 'rgba(98, 91, 82, 0.30)'`
    - `mountainRidge: 'rgba(78, 72, 65, 0.46)'`
  - **`THEMES.night`** *(fixes pitch-black `#0D1117` river trenches)*:
    - `river: '#1B2B3E'`
    - `riverHalo: '#23364C'`
    - `canal: 'rgba(62, 118, 166, 0.56)'`
    - `watermark: 'rgba(148, 179, 206, 0.14)'`
    - `mountainOuter: 'rgba(148, 163, 184, 0.06)'`
    - `mountainInner: 'rgba(148, 163, 184, 0.11)'`
    - `mountainPeak: 'rgba(203, 213, 225, 0.16)'`
    - `mountainRidge: 'rgba(226, 232, 240, 0.30)'`
- **State Schema Addition (`createInitialState`)**:
  - Add `watermarks: []` (`Array<{ text: string, x: number, y: number, angle?: number, size?: number, kind?: 'water' | 'terrain' }>`).
- **`resetCameraToFit(state)`**:
  - Match closer Day-1 framing (`halfW = Math.max(355, (maxX - minX) * 0.5 + 135)`, `halfH = Math.max(220, (maxY - minY) * 0.5 + 115)`, desktop max zoom `1.14`, mobile max zoom `1.18`).

### 3.2 Milano Geography, Lakes, Canals, Watermarks & Station Coordinates (`src/milanoMap.js`)
- `MILANO_BOUNDS`: `{ minX: -1000, maxX: 1000, minY: -620, maxY: 540, width: 2000, height: 1160 }`.
- **`state.lakes` (3 Bridge-Requiring Lakes)**:
  1. **`Lago Maggiore`** (`id: 1`, NW Prealpine basin around `(-805, -505)`, tilted NNE→SSW, tapering smoothly into the Ticino outlet at `(-775, -415)`).
  2. **`Lago di Como`** (`id: 2`, NE inverted-Y southern Lario & Ramo di Lecco polygon spanning `x ∈ [355..555], y ∈ [-610..-415]`, feeding the Adda outlet at Lecco `(535, -425)`).
  3. **`Idroscalo`** (`id: 3`, crisp NNW–SSE basin at `(432, 55)`, `rx: 18, ry: 54, rot: -0.16`, immediately east of `Linate`).
- **`state.rivers` (2 Major Bridge-Requiring Rivers — Sweeping Real Curves)**:
  1. **`Ticino`** (`halfWidth: 23`): Catmull-Rom spline emerging from Lago Maggiore `(-785, -430) → (-725, -285) → (-670, -140) → (-605, 10) → (-520, 175) → (-405, 345) → (-275, 535) → (-165, 690)`.
  2. **`Adda`** (`halfWidth: 22`): Catmull-Rom spline emerging from Lago di Como `(535, -425) → (575, -305) → (560, -175) → (595, -40) → (630, 110) → (615, 260) → (665, 425) → (725, 610)`.
- **`state.canals` (5 Scenic Waterways — Decorative, Zero Bridge Cost)**:
  1. **`Naviglio Grande`** (`width: 6.5`): Branches off `Ticino` at `(-605, 10) → (-525, 95) → (-410, 148) → (-245, 142) → (-78, 128)`.
  2. **`Naviglio Pavese`** (`width: 5.8`): Flows SSE from `Darsena (-78, 128) → (-94, 245) → (-122, 375) → (-168, 520)`.
  3. **`Darsena & Cerchia`** (`Darsena` basin at `(-78, 128)`, `width: 11.5`, plus subtle inner `Cerchia` historic canal arc `(-96, 42) → (-102, 96) → (-78, 128) → (-12, 124) → (46, 86) → (58, 24)`, `width: 4.2`).
  4. **`Naviglio Martesana`** (`width: 5.8`): Branches WSW off `Adda` at `(562, -185) → (415, -172) → (255, -148) → (115, -108)`.
  5. **`Lambro`** (`width: 8.5`): Meandering eastern stream `(215, -495) → (255, -355) → (278, -205) → (288, -55) → (296, 95) → (342, 265) → (415, 465) → (485, 620)` — passing cleanly east of `Monza`, `Sesto Steelworks`, `Lambrate`, and `San Donato`, and west of `Linate`.
- **`state.mountains` & `state.hills` (True Northern Rim)**:
  - **Mountains** (along northern Alpine rim `y <= -465`, clear of Day-1 central viewport):
    1. `Prealpi Varesine` around `(-545, -555)`, `rx: 185, ry: 66, angle: -0.06`
    2. `Triangolo Lariano` around `(145, -560)`, `rx: 175, ry: 62, angle: 0.05`
    3. `Prealpi Orobie` around `(735, -535)`, `rx: 170, ry: 64, angle: -0.08`
    4. `Monte Barro / Grigne Spur` around `(-25, -445)`, `rx: 95, ry: 30, angle: 0.04` *(optional northern pass spur south of `Alpine Quarry (-25, -530)` so boring straight north uses 1 Tunnel)*.
  - **Hills**:
    1. `Colli della Brianza` around `(115, -335)`, `rx: 112, ry: 58, angle: -0.14`
    2. `Monte Stella` around `(-285, -95)`, `rx: 78, ry: 52, angle: 0.22`
- **`state.watermarks`**:
  - Curated array of subtle labels (`LAGO MAGGIORE`, `LAGO DI COMO`, `FIUME TICINO`, `FIUME ADDA`, `LAMBRO`, `NAVIGLIO GRANDE`, `MARTESANA`, `IDROSCALO`, `PREALPI LOMBARDE`) positioned cleanly away from station nodes.
- **25 Verified Station Coordinates (`>= 135u` spacing, `Sesto` & `Monza` NE of `Bicocca` west of Lambro)**:
  - **Day-1 Starters (`wave: 0`)**:
    1. `Milano Centrale` (`settlement/city`, `tier: 3`, `MC`, `#E2231A`, `(55, -60)`)
    2. `Porta Garibaldi` (`settlement/hamlet`, `tier: 1`, `(-95, -50)`)
    3. `Parco Nord Timber` (`resource/forest`, `(-75, -220)`)
    4. `Bicocca Pirelli` (`factory`, `(95, -195)`)
  - **Wave 1 (`wave: 1`)**: `Duomo` (`venue/duomo`, `(0, 70)`), `Cadorna` (`(-175, 72)`), `Rogoredo` (`(165, 215)`), `Sesto Steelworks` (`(215, -275)`), **`Linate`** (`airport`, `LIN`, `(355, 55)` — always 5th spawn).
  - **Wave 2 (`wave: 2`)**: `San Siro` (`venue/stadium`, `(-335, 20)`), `Bovisa` (`(-240, -165)`), `Monza` (`(145, -400)`), `Lambrate` (`(205, -65)`), `Ticino Timber` (`(-455, 155)`).
  - **Wave 3 (`wave: 3`)**: **`Malpensa`** (`airport`, `MXP`, `(-835, -185)` — opens Wave 3 across Ticino), `Fiera Milano` (`venue/expo`, `(-420, -155)`), `Rho Industrial` (`(-485, -15)`), `Alpine Quarry` (`resource/mine`, `(-25, -530)`), `Navigli` (`(-140, 215)`).
  - **Wave 4 (`wave: 4`)**: `Politecnico` (`venue/campus`, `(150, 75)`), `Bergamo` (`settlement/city`, `tier: 3`, `BG`, `#2B6CB0`, `(785, -235)`), **`Orio al Serio`** (`airport`, `BGY`, `(850, -80)`), `Adda Quarry` (`resource/mine`, `(445, -285)`), `Busto Arsizio` (`(-515, -295)`), `San Donato` (`(305, 265)`).

---

## 4. Detailed Wave Specifications

### Wave 1A — Agent W1-A (`src/state.js`)
1. Update `CONFIG` pacing, wave, and overflow constants (`DAY_SECONDS: 15.0`, `INITIAL_SPAWN_INTERVAL: 48.0`, `OVERFLOW_DURATION: 45.0`, `OVERFLOW_DRAIN_RATE: 1.35`, `AIRPORT_FLIGHT_INTERVAL: 38.0`, `VENUE_EVENT_INTERVAL: 52.0`, `VENUE_AMBIENT_INTERVAL: 20.0`).
2. Update `MAPS.milano.spawnInterval = 46.0` and `MAPS.random.spawnInterval = 48.0`.
3. Update `THEMES.day` and `THEMES.night` with refined river/halo/canal/mountain colors and `watermark` token (eliminating pitch-black `#0D1117` night rivers in favor of deep slate-blue `#1B2B3E` + `#23364C` halo + `rgba(62, 118, 166, 0.56)` canals).
4. Add `watermarks: []` to `createInitialState` and update `resetCameraToFit` to match the closer `1.14` max zoom framing (`minHalfW = 355`, `minHalfH = 220`).
5. Gate check: `node --check src/state.js`.

### Wave 1B — Agent W1-B (`src/milanoMap.js`)
1. Implement `createLagoMaggiore(rng)`, `createLagoDiComo(rng)` (authentic inverted-Y southern Lario + Lecco branch), and `createIdroscaloLake(rng)`.
2. Rewrite `createMilanoRivers()` with smooth, sweeping Catmull-Rom curves for **Ticino** (flowing SE from Lago Maggiore) and **Adda** (flowing SSE from Lago di Como's Lecco tip).
3. Rewrite `createMilanoCanals()` with **Naviglio Grande** (connected to Ticino → Darsena), **Naviglio Pavese**, **Darsena + Cerchia dei Navigli** inner arc, **Naviglio Martesana** (connected to Adda), and meandering **Fiume Lambro** (`width: 8.5`).
4. Reposition `state.mountains` (`Prealpi Varesine`, `Triangolo Lariano`, `Prealpi Orobie`, northern pass spur) to the northern Alpine rim (`y <= -445`), update `state.hills` (`Colli della Brianza`, `Monte Stella`), populate `state.watermarks`, and update the 25 station coordinates (`Sesto Steelworks` & `Monza` NE of `Bicocca` west of Lambro) with guaranteed `>= 135u` station clearance and zero water/mountain overlap.
5. Gate check: `node --check src/milanoMap.js`.

---

### Wave 2A — Agent W2-A (`src/mapGen.js`, `src/simulation.js`)
1. **Bounding-Box Camera Framing & Map Reset (`src/mapGen.js`)**:
   - Clear `state.watermarks = []` when generating procedural `'random'` maps.
   - Upgrade `updateTargetCameraZoom(state)` to compute `(minX, maxX, minY, maxY)` across `state.stations` and set `targetX = (minX + maxX) * 0.5`, `targetY = (minY + maxY) * 0.5` (with mobile portrait `+20` offset), `halfW = Math.max(355, (maxX - minX) * 0.5 + 135)`, `halfH = Math.max(220, (maxY - minY) * 0.5 + 115)`, and max auto-zoom `1.14` (desktop) / `1.18` (mobile) so Day 1 frames the 4 starter hubs closely instead of showing vast empty margins.
2. **Calmer Pacing, Non-Fatal Cargo Stockpiles & Clean Mixed Routing (`src/simulation.js`)**:
   - **Progressive Spawns**:
     - `state.nextSpawnInterval = Math.max(34, (state.mapId === 'milano' ? 48 : 50) - state.week * 1.4)`.
     - Newly spawned station warmup: `spawned.spawnTimer = Math.max(spawned.spawnTimer || 0, 12.0)`; if `airport`, `spawned.flightTimer = 26 + state.rng() * 8`; if `venue`, `spawned.eventTimer = 34 + state.rng() * 12`.
   - **Demand & Wave Scaling**:
     - `demandRateMult = 1 + (state.week - 1) * 0.055`.
     - Base spawn intervals: `resource`: `14.0s`, `settlement`: `st.tier === 3 ? 13.0 : 14.5` (`14%` airport, `16%` venue weights when active), `venue` ambient trickle: `CONFIG.VENUE_AMBIENT_INTERVAL ?? 20.0`, `airport` flight wave: `CONFIG.AIRPORT_FLIGHT_INTERVAL ?? 38.0`, `venue` event wave: `CONFIG.VENUE_EVENT_INTERVAL ?? 52.0`.
   - **Non-Fatal Cargo Stockpiles**:
     - Cap `resource` output at `st.queue.length < st.capacity` (`6`, pausing `spawnTimer` cleanly at capacity instead of `capacity + 2`).
     - Restrict overcrowding `st.overflowTimer` accumulation and Game Over strictly to **Passenger stations** (`st.kind === 'settlement' || st.kind === 'venue' || st.kind === 'airport'`). Keep `st.overflowTimer = 0` and `st.warningPulseTimer = 0` on `resource` and `factory` nodes.
   - **Clean Mixed-Service Transfers & Stops**:
     - In `handleStationExchange`: never unload a transferring passenger (`tok.service === 'express'`) onto a `factory` or `resource` station (`station.kind === 'factory' || station.kind === 'resource'`).
     - In `shouldBrakeForStop`: ensure Passenger trains do not brake for cargo tokens at intermediate `resource`/`factory` stations, and Freight trains do not brake for passengers at intermediate `settlement`/`venue`/`airport` stations.
   - **Camera Smoothness**:
     - Remove the duplicate `state.camera.zoom += zoomDiff * Math.min(1, dt * 4.5)` block at the top of `stepSimulation` so `stepCamera` in `src/main.js` is the sole smooth interpolator.
3. Gate check: `node --check src/mapGen.js && node --check src/simulation.js`.

---

### Wave 2B — Agent W2-B (`src/renderer.js`)
1. **Subtle Cartographic Watermarks (`drawWatermarks`)**:
   - Draw `state.watermarks` right after `drawCanals` (beneath tracks/stations) using `pal.watermark`, bold tracked uppercase sans-serif (`font-size = wm.size || 9.5`), rotated by `wm.angle || 0`.
2. **Refined Topographic Mountains & Scenic Canals**:
   - Clean up `drawMountains` by removing the noisy radial facet spiderweb lines and rendering crisp, soft cartographic elevation contours (`outerPoly`, `innerPoly`, `peakPoly`) with a clean subtle summit ridgeline spine (`lineWidth: 1.8`).
   - Enhance `drawCanals` with a subtle soft halo pass (`lineWidth: canal.width + 2.5` at `0.22` alpha) before the main canal ribbon so `Navigli`, `Martesana`, `Darsena`, and `Lambro` read gracefully in both Day and Night modes.
3. **Day-1 Onboarding Ghost Guide Fix (`drawOnboardingGuide`)**:
   - Route the animated onboarding line `resSt (resourceId) → facSt (factoryId) → townSt (townId)` (using `ids.townId`, the growing Tier-1 Hamlet `Porta Garibaldi` / `Oakridge`, instead of `ids.cityId`).
4. **Calm Full-Stockpile Rim Indicator (`drawRimProgress`)**:
   - When `st.kind === 'resource' || st.kind === 'factory'` and `st.queue.length >= st.capacity`, draw a subtle steady amber rim ring (`rgba(217, 119, 6, 0.45)` day / `rgba(250, 204, 21, 0.42)` night) indicating stockpile full without triggering red danger rings.
5. Gate check: `node --check src/renderer.js`.

---

### Wave 2C — Agent W2-C (`src/input.js`, `index.html`, `style.css`)
1. **Fix Pull-Out Shortening False Positive (`src/input.js`)**:
   - In `pointermove` (`mode === 'buildLine'`):
     - Compute both longitudinal projection `backDist = ((x - E.x) * vx + (y - E.y) * vy) / len` and perpendicular distance `perpDist = Math.abs((x - E.x) * vy - (y - E.y) * vx) / len` (or min distance to the active corridor polyline between `E` and `Prev` when curved).
     - Only trigger pull-out `trimLineEnd` when `backDist >= 36 && perpDist <= 20` **and** `!hitTestStation(state, x, y, radii.snap)` (direct sweep back onto `Prev` is already handled by `isUnwind`).
     - When `trimLineEnd` trims a **2-station line** down to `0` stations during an active drag, **do NOT reset `mode = 'idle'`** — keep `state.interaction.mode = 'buildLine'`, set `drag.fromStationId = Prev.id`, and `drag.endSide = 'end'` so dragging from `Prev` continues seamlessly!
2. **Fix T-Bar & Station Hit Priority over Parked Trains (`src/input.js`)**:
   - In `pointerdown` (and `pointermove` idle hover):
     1. Check **`hitTestTBar(state, x, y, radii.tbar)`** first — T-bars ALWAYS extend/shorten their line.
     2. Check **`hitTestStation(state, x, y, radii.station)`** and **`hitTestTrain(state, x, y, radii.train)`**: if a station is hit, only let `hitTestTrain` win if `tr.state === 'traversing'` (mid-corridor) AND the cursor is outside the station core (`Math.hypot(x - st.x, y - st.y) > CONFIG.STATION_RADIUS * 0.85`). A train parked `atStation` or `waitingBlock` on a station NEVER blocks starting or extending a line from that station!
3. **Authentic Milano City Picker Card SVG (`index.html`, `style.css`)**:
   - Replace `#map-card-milano svg` (`index.html`) with the authentic Greater Milan vector thumbnail: northern Prealps rim at the top edge, **Lago Maggiore** (`NW`) feeding a curved **Ticino**, **Lago di Como** (`NE` inverted-Y) feeding a curved **Adda**, **Naviglio Grande** (from Ticino to Darsena) + **Naviglio Pavese** + **Martesana** + **Lambro**, **Idroscalo** beside `LIN`, and ATM/Passante lines (`M1`–`M5`, `S`) + `MXP`/`LIN`/`BGY` nodes.
   - Update `.svg-river`, `.svg-lake`, and `.svg-canal` Night Mode rules in `style.css` to match the rich midnight slate-blue water palette (`#243B53` / `#3E76A6`).
4. Gate check: `node --check src/input.js`.

---

### Wave 3 — Agent W3 (`src/main.js` + End-to-End Verification & GitHub Pages Deploy)
1. **Smooth Cinematic Camera Glide (`src/main.js`)**:
   - Update `stepCamera(dt)` so automatic camera framing (`!state.camera.userControlled`) glides gently when new stations/airports spawn (`posAlpha = Math.min(1, dt * 2.4)`, `zoomAlpha = Math.min(1, dt * 1.65)`), while manual pan/zoom updates immediately.
2. **Comprehensive Verification Gates**:
   - **Syntax Check**: `for f in src/*.js; do node --check "$f"; done`.
   - **Freight-to-Passenger Drag Regression Test**: Programmatically & via Playwright pointer events on Milano, connect `Parco Nord Timber → Bicocca Pirelli` on `M2` (dispatching the starter Freight train), wait for the Freight train to park at `Bicocca Pirelli`, then drag from `Bicocca Pirelli` SW to `Porta Garibaldi` and `Milano Centrale` — asserting `M2` extends cleanly to `[3, 4, 2]` without wiping the line or grabbing the parked train!
   - **Multi-Playthrough Pacing & Stockpile Telemetry**: Run automated multi-week playthroughs on both **Milano** and **Random Valley** confirming `105s` weeks, zero `Resource`/`Factory` Game Overs, zero passenger transfers onto Factory queues, `>= 135u` station spacing on Milano, and smooth `LIN → MXP → BGY` progression.
   - **Desktop (`1440×900`) & Mobile (`390×844`) Visual QA**: Inspect Playwright screenshots of the updated **Milano City Picker card** (Day & Night) and **Milano in-game map** (Day & Night, starter + expanded view) to confirm authentic Lombard lakes/rivers/Navigli, legible subtle watermarks, and zero HUD clipping.
3. **Direct Deployment to GitHub (`main` → GitHub Pages)**:
   - Commit & push directly to `main`, verify GitHub Pages build reaches `"built"`, and confirm `https://piezoperny.github.io/minirail/` serves the updated v6 build cleanly.
