# Mini Rail v5 — Milano (First Real-World Map) Hydrogen Multi-Agent Execution Plan

## 1. Mission & Design Goals

Introduce **Milano** as Mini Rail's **first real-world city map**, built on top of an extensible multi-map architecture with a Mini Metro-style launch City Picker, authentic Greater Milan / Lombardy geography, ATM/Trenord Metro + Passante + Malpensa Express line identities, iconic traffic-generating Milanese venues, industrial factories, and the progressive unveiling of Milano's **3 major airports (`LIN`, `MXP`, `BGY`)**:

1. **Mini Metro-Style Fullscreen Launch City Picker & Map Switcher**:
   - Launch onto a clean, airy **City Picker** (`state.phase === 'menu'`) over the live animated canvas, featuring tactile map cards for **Milano** and **Random Valley** with custom minimalist vector map thumbnails and persisted **Best Score** badges per map (`localStorage`).
   - Add a compact **Map Switcher** button in `#top-hud` so players can switch between **Milano** and **Random Valley** anytime (and support `?map=milano` / `?map=random` URL shortcuts).
   - Keep the architecture cleanly registry-driven (`MAPS`) so future real cities plug in seamlessly.

2. **Greater Milano & Lombardy Geography (Rivers, Canals, Idroscalo & Prealps)**:
   - **Rivers requiring Bridges**:
     - **Fiume Ticino** (west — separating central Milan / Busto Arsizio from **Malpensa `MXP`**).
     - **Fiume Adda** (east — separating Milan / Monza from **Bergamo** and **Orio al Serio `BGY`**).
     - **Fiume Lambro** (inner-east — flowing past Lambrate/Città Studi toward **Linate `LIN`**).
   - **Lake & Scenic Urban Canals**:
     - **Idroscalo** basin nestled immediately east of **Linate (`LIN`)**.
     - **Navigli & Darsena (`state.canals`)**: Slender decorative `Naviglio Grande` & `Naviglio Pavese` waterways meeting at the `Darsena` in SW Milan — giving unmistakable Milanese identity without unfairly burning Bridge tokens inside central Milan.
   - **Mountains & Hills**:
     - **Lombard Prealps** (polygonal Alpine Mountains along the northern rim above Monza/Bergamo — requiring **Tunnels** to bore through to northern quarries/passes).
     - **Brianza & Monte Stella Hills** (organic contoured foothills).

3. **Authentic Milano Line Identity: Metro (`M1`–`M5`) + Passante (`S`) + `MXP` Express**:
   - Keep Mini Rail's exact clean drawing mechanics while giving Milano **7 authentic ATM/Trenord transit lines** with crisp pill badges:
     - **`M1`** Red (`#E2231A`) · **`M2`** Green (`#00843D`) · **`M3`** Yellow (`#F2A900`) · **`M4`** Blue (`#0033A0`) · **`M5`** Lilac (`#A77BCA`) · **`S`** Passante Teal (`#0097A7`) · **`MXP`** Express Burgundy (`#9F1239`) — with luminous Night Mode counterparts!
   - Position **Bovisa → Porta Garibaldi → Milano Centrale → Rogoredo** along Milano's real NW–SE **Passante Ferroviario** diagonal, with **Duomo** dead center, **Cadorna** to the west, **San Siro** out west (`M5`), **Linate** east (`M4`), and **Malpensa** across the Ticino (`MXP`) so authentic Milanese networks emerge naturally!

4. **Milano's 3 Airports Unlocking Slowly Over Time (`LIN` → `MXP` → `BGY`)**:
   - Dedicated **`kind: 'airport'`** nodes (`capacity: 12`) rendered as bold minimalist **Airplane silhouette** pads (hover/zoom shows `Linate · LIN`, `Malpensa · MXP`, `Orio al Serio · BGY`):
     - **Linate (`LIN`)**: Unlocks early (late Week 1 / Week 2) just east of Milano across the Lambro by Idroscalo.
     - **Malpensa (`MXP`)**: Unlocks mid-game (Week 3–4) far NW across the Ticino river.
     - **Orio al Serio (`BGY`)**: Unlocks late-game (Week 5) far NE across the Adda river next to Bergamo.
   - **Mechanics (Pure Mini Metro Icon Matching)**:
     - **Universal Airplane Token (`kind: 'airport'`, `service: 'express'`)**: Settlements spawn chubby Airplane-icon travelers wanting **any connected Airport**.
     - **Flight Arrival Waves**: Each active Airport periodically triggers a **"Flight Landed"** pulse (`~24s` interval, sky-blue radar ring + subtle boarding chime + world toast `Flight Landed · LIN`), releasing `2` arriving passengers headed into Milano's Cities/Venues — naturally requiring players to connect all 3 airports as they open so terminals don't overflow!
     - **Optional Air-Cargo Export**: Freight trains can also deliver manufactured **Goods** to any Airport for **`+3` bonus score** (`+3 Air Cargo!`), while BFS still prioritizes growing `tier < 3` settlements when equidistant.

5. **Iconic Traffic-Generating Milano Venues (`kind: 'venue'`) — Pure Mini Metro Minimalism**:
   - Four landmark buildings (`capacity: 10`) rendered with crisp, ultra-minimalist geometric glyphs (zero visual clutter):
     - **Duomo** (`venueKind: 'duomo'`) — Geometric 3-spire cathedral glyph (dead center).
     - **San Siro** (`venueKind: 'stadium'`) — Geometric stadium bowl/arch glyph (west).
     - **Fiera Milano** (`venueKind: 'expo'`) — Geometric 4-point Expo star glyph (NW Rho corridor).
     - **Politecnico** (`venueKind: 'campus'`) — Geometric academic shield/cap glyph (east Città Studi).
   - **Mechanics**:
     - Settlements & Airports spawn matching miniature-glyph **Venue travelers** (`kind: 'venue'`, `targetVenueKind`).
     - Each active Venue triggers periodic gentle **Event Waves** (`~36s`, releasing `2` exiting riders with a crisp event ring & world toast: `Match Day · San Siro!`, `Trade Fair · Fiera Milano!`, `Rush Hour · Duomo!`, `Lectures Out · Politecnico!`).

6. **Authentic Milanese Factories & Zero-Confusion Freight Clarity**:
   - Place historic Milanese industrial hubs (**Bicocca Pirelli**, **Sesto Steelworks**, **Rho Industrial**) supplied by **Parco Nord Timber**, **Ticino Timber**, **Alpine Quarry** (Prealps), and **Adda Quarry**.
   - Keep Factories strictly **Freight** (`Raw → Goods → Grow Monza, Rho, Cadorna, Rogoredo, Bovisa, Navigli, Busto Arsizio, San Donato into Cities + optional +3 Air-Cargo Export to LIN/MXP/BGY`) so Passenger vs. Freight stays 100% clear.

7. **Choreographed Slow Reveal with Light Replayability**:
   - **Day 1 Starter Core**: `Milano Centrale (MC)` ↔ `Porta Garibaldi` (pre-connected on `M1` with 1 live Passenger train) + `Parco Nord Timber` + `Bicocca Pirelli` (ready for immediate Freight onboarding).
   - **4 Progressive Waves (20 curated stations)**: Fixed authentic coordinates for all rivers, Prealps, core hubs, venues, and the 3 Airports (`LIN` Wave 1 → `MXP` Wave 3 → `BGY` Wave 4), with light wave-internal shuffling on minor suburbs/resources for fresh replayability.

### Tech & Deployment Constraints
- **Zero external runtime dependencies & zero build step**: Vanilla HTML5 Canvas, CSS3, static SVG/PNG assets, and ES6 modules (`index.html`, `style.css`, `src/*.js`).
- **Mobile & Touch First**: The Launch City Picker, Map Switcher, and 7-line Milano dock MUST work seamlessly across Desktop (`1440×900`), Mobile Portrait (`390×844`), and Mobile Landscape (`844×390`).
- **Git & Hosting Policy**: Commit & push directly to `main` on `https://github.com/piezoperny/minirail` (do **not** open pull requests unless explicitly requested). Pushing to `main` automatically deploys live to `https://piezoperny.github.io/minirail/`.

---

## 2. Parallel Execution Topology & Strict File Ownership

Execution is organized into **3 Dependency Waves** with strict single-owner file boundaries so concurrent Hydrogen agents never collide:

```mermaid
flowchart TD
  W1A["Wave 1A: Agent W1-A (Map Registry, Milano Palette, High Scores & Event FX)\nOwns: src/state.js, src/fx.js"]
  W1B["Wave 1B: Agent W1-B (Milano Geography, Canals, Venues, Factories & 3 Airports Data)\nOwns: src/milanoMap.js (new)"]
  W2A["Wave 2A: Agent W2-A (Map Dispatch, Airport Flight Waves, Venue Events & Air Cargo)\nOwns: src/mapGen.js, src/simulation.js"]
  W2B["Wave 2B: Agent W2-B (Canals, Minimalist Airport/Venue Glyphs & Matching Tokens)\nOwns: src/renderer.js"]
  W2C["Wave 2C: Agent W2-C (Launch City Picker, Map Switcher, 7-Line Dock & Audio)\nOwns: index.html, style.css, src/input.js, src/ui.js"]
  W3["Wave 3: Agent W3 (Menu/URL Bootstrap, Desktop + Mobile Playwright QA & Deploy)\nOwns: src/main.js + Verification Suite"]

  W1A --> W2A
  W1B --> W2A
  W1A --> W2B
  W1A --> W2C
  W2A --> W3
  W2B --> W3
  W2C --> W3
```

| Wave | Agent Role | Exclusive Write Files | Read Dependencies |
| :--- | :--- | :--- | :--- |
| **Wave 1** | **W1-A: Map Registry, Palettes & Event FX** | `src/state.js`, `src/fx.js` | Existing `state.js`, `fx.js` |
| **Wave 1** | **W1-B: Milano World Blueprint** | `src/milanoMap.js` *(new)* | Existing `state.js`, `mapGen.js` |
| **Wave 2** | **W2-A: World Dispatch & Airport/Venue Simulation** | `src/mapGen.js`, `src/simulation.js` | Wave 1 `state.js`, `fx.js`, `milanoMap.js` |
| **Wave 2** | **W2-B: Minimalist Milano Canvas Renderer** | `src/renderer.js` | Wave 1 `state.js`, `fx.js`, `milanoMap.js` |
| **Wave 2** | **W2-C: City Picker, Map Switcher & 7-Line UI** | `index.html`, `style.css`, `src/input.js`, `src/ui.js` | Wave 1 `state.js` + locked `simulation.js` exports |
| **Wave 3** | **W3: Integrator, Playwright QA & Pages Deploy** | `src/main.js` *(+ integration fixes if needed)* | All repository files |

---

## 3. Shared Data & Function Contracts (Locked in Wave 1)

All Wave 2 agents MUST program against these exact exports and data shapes.

### 3.1 Map Registry, Palettes & High-Score Helpers (`src/state.js`)
- **`MAPS` registry export**:
  ```js
  export const MAPS = {
    milano: {
      id: 'milano',
      name: 'Milano',
      subtitle: 'Metro · Passante · 3 Airports',
      maxLines: 7,
      unlockedLines: 3,
      spawnInterval: 32.0,
      lineCodes: ['M1', 'M2', 'M3', 'M4', 'M5', 'S', 'MXP'],
      lineNames: ['M1 Red', 'M2 Green', 'M3 Yellow', 'M4 Blue', 'M5 Lilac', 'S Passante', 'MXP Express'],
      lineColorsDay: ['#E2231A', '#00843D', '#F2A900', '#0033A0', '#A77BCA', '#0097A7', '#9F1239'],
      lineColorsNight: ['#FF4B42', '#22C55E', '#FACC15', '#3B82F6', '#C084FC', '#22D3EE', '#FB7185'],
      starterInventory: { express: 1, freight: 1, car: 1, bridge: 3, doubleTrack: 1, tunnel: 2, interchange: 0 },
    },
    random: {
      id: 'random',
      name: 'Random Valley',
      subtitle: 'Procedural Rivers & Mountains',
      maxLines: 6,
      unlockedLines: 3,
      spawnInterval: 34.0,
      lineCodes: ['', '', '', '', '', ''],
      lineNames: ['Red', 'Blue', 'Amber', 'Green', 'Plum', 'Teal'],
      lineColorsDay: ['#D94E34', '#2563EB', '#EAB308', '#16A34A', '#9333EA', '#0891B2'],
      lineColorsNight: ['#FF5A3D', '#3B82F6', '#FACC15', '#22C55E', '#A855F7', '#06B6D4'],
      starterInventory: { express: 1, freight: 1, car: 1, bridge: 2, doubleTrack: 1, tunnel: 2, interchange: 0 },
    },
  };
  ```
- **`CONFIG` Additions**:
  - `MAX_LINES: 7` (safe upper bound; always query `getMaxLines(state)` for the active map's count!).
  - `AIRPORT_CAPACITY: 12`, `AIRPORT_FLIGHT_INTERVAL: 24.0`, `AIRPORT_GOODS_SCORE: 3`
  - `VENUE_CAPACITY: 10`, `VENUE_EVENT_INTERVAL: 36.0`
  - `VENUE_META`:
    ```js
    VENUE_META: {
      duomo: { label: 'Monument', eventTitle: 'Rush Hour', colorDay: '#D97706', colorNight: '#FBBF24' },
      stadium: { label: 'Stadium', eventTitle: 'Match Day', colorDay: '#15803D', colorNight: '#4ADE80' },
      expo: { label: 'Trade Fair', eventTitle: 'Trade Fair', colorDay: '#7C3AED', colorNight: '#C084FC' },
      campus: { label: 'University', eventTitle: 'Lectures Out', colorDay: '#0284C7', colorNight: '#38BDF8' },
    }
    ```
- **Theme Additions (`THEMES.day` & `THEMES.night`)**:
  - `canal: 'rgba(130, 174, 194, 0.55)'` (day) / `'rgba(30, 48, 68, 0.72)'` (night)
  - `airportAccent: '#0284C7'` (day) / `'#38BDF8'` (night)
- **Helper Exports (`src/state.js`)**:
  - `getMapConfig(state)` → `MAPS[state?.mapId] || MAPS.milano`
  - `getMaxLines(state)` → `getMapConfig(state).maxLines`
  - `getLineColor(state, lineId)` → returns map-specific Day or Night color!
  - `getLineCode(state, lineId)` → returns `'M1'`, `'S'`, `'MXP'`, etc. on Milano (or `''` on Random).
  - `getLineName(state, lineId)` → returns `'M1 Red'` etc. on Milano (or `'Red'` on Random).
  - `loadHighScores()` / `saveHighScore(mapId, score)` — safe `localStorage` (`minirail-best-scores`) reader/writer returning `{ milano: number, random: number }`.
- **State Additions in `createInitialState(seed, mapId = 'milano')`**:
  - `mapId` (`'milano' | 'random'`)
  - `phase: 'playing'` (caller `main.js` sets `'menu'` when launching into City Picker!)
  - `canals: []` (`Array<{ name, points, width }>`)
  - `lines`: length `getMapConfig({ mapId }).maxLines`, populated with map colors/names/codes.
  - `inventory`: cloned from `mapCfg.starterInventory`.
  - `nextSpawnInterval: mapCfg.spawnInterval`.
  - `bestScore: loadHighScores()[mapId] || 0`.

### 3.2 Event Pulse FX (`src/fx.js`)
Keep existing exports and add:
- `spawnEventWavePulse(state, x, y, color, maxR = 46)` — pushes a crisp expanding radar/event ring to `fx.pulses` (`life: 1.05s`, `kind: 'event'`).

### 3.3 Station & Token Schema Extensions
- **Airport Station (`kind: 'airport'`)**:
  - `subtype: 'airport'`, `airportCode: 'LIN' | 'MXP' | 'BGY'`, `capacity: CONFIG.AIRPORT_CAPACITY` (`12`), `flightTimer: 16..24`.
- **Venue Station (`kind: 'venue'`)**:
  - `subtype: venueKind`, `venueKind: 'duomo' | 'stadium' | 'expo' | 'campus'`, `capacity: CONFIG.VENUE_CAPACITY` (`10`), `eventTimer: 22..36`.
- **Token Extensions**:
  - `kind: 'airport'`, `service: 'express'` — matches any `st.kind === 'airport'`.
  - `kind: 'venue'`, `service: 'express'`, `targetVenueKind: 'duomo' | 'stadium' | 'expo' | 'campus'` — matches `st.kind === 'venue' && st.venueKind === tok.targetVenueKind`.

### 3.4 Milano Blueprint Module (`src/milanoMap.js`)
Export:
- `buildMilanoWorld(state, helpers)` where `helpers = { createStation, createOrganicMountain, createOrganicHill, updateTargetCameraZoom }`:
  - Populates `state.mapArchetype = 'milano'`, `state.rivers` (`Ticino`, `Adda`, `Lambro`), `state.river = state.rivers[0]`, `state.lakes` (`Idroscalo` elongated polygon east of Linate), `state.canals` (`Naviglio Grande`, `Naviglio Pavese`, `Darsena` loop), `state.mountains` (`Lombard Prealps` north-west & north-east massifs), `state.hills` (`Brianza Hills`, `Monte Stella`), starter 4 `state.stations`, `state.onboarding.starterIds`, and 20 choreographed `state.pendingSpawns`.
  - **Coordinates Layout** (centered around `(0, 0)` = **Duomo**, spanning `x ∈ [-980..980]`, `y ∈ [-520..480]`):
    - **Rivers**:
      - `Ticino`: meandering north-to-south around `x ≈ -640` (`halfWidth: 24`) — putting **Malpensa (`MXP`)** at `(-840, -185)` clearly across the Ticino!
      - `Adda`: meandering north-to-south around `x ≈ 610` (`halfWidth: 23`) — putting **Bergamo** `(790, -230)` and **Orio al Serio (`BGY`)** `(855, -75)` clearly across the Adda!
      - `Lambro`: slender meandering north-to-south around `x ≈ 240` (`halfWidth: 16`) — putting **Linate (`LIN`)** at `(365, 55)` across the Lambro right beside **Idroscalo** `(435, 45)`!
    - **Canals (Decorative, no bridge cost)**:
      - `Naviglio Grande` flowing SW from `Darsena (-85, 130)` to `(-580, 260)` and `Naviglio Pavese` flowing south from `(-85, 130)` to `(-130, 560)`.
    - **Mountains & Hills**:
      - `Prealps West` around `(-260, -490)` and `Prealps East` around `(310, -470)` — guarding northern Alpine passes and **Alpine Quarry** `(25, -515)`!
      - `Brianza Foothills` around `(90, -320)` and `Monte Stella` around `(-290, -110)`.
    - **Starter 4 Stations (Day 1 — inside `zoom = 1.0`, zero bridges needed for starter Express line)**:
      1. `Milano Centrale` (`id: 1`, `settlement/city`, `tier: 3`, `MC`, `#E2231A`, `(55, -85)`)
      2. `Porta Garibaldi` (`id: 2`, `settlement/hamlet`, `tier: 1`, `(-125, -45)`) — pre-connected to `Milano Centrale` on `M1`!
      3. `Parco Nord Timber` (`id: 3`, `resource/forest`, `(-55, -245)`)
      4. `Bicocca Pirelli` (`id: 4`, `factory`, `(155, -210)`)
    - **4 Choreographed Expansion Waves (20 stations)** — fixed coordinates for landmarks/airports/major hubs, light within-wave shuffling for minor suburbs/resources (keeping `LIN` at end of Wave 1, `MXP` early in Wave 3, and `BGY` in Wave 4):
      - **Wave 1 (Week 1–2):**
        - `Duomo` (`venue`, `duomo`, `(-10, 45)`)
        - `Cadorna` (`settlement/hamlet`, `(-165, 85)`)
        - `Rogoredo` (`settlement/hamlet`, `(170, 230)`)
        - `Sesto Steelworks` (`factory`, `(295, -260)`)
        - **`Linate`** (`airport`, `airportCode: 'LIN'`, `(365, 55)`) *(always 5th spawn — late Week 1 / Week 2!)*
      - **Wave 2 (Week 2–3):**
        - `San Siro` (`venue`, `stadium`, `(-345, 25)`)
        - `Bovisa` (`settlement/hamlet`, `(-245, -180)`)
        - `Monza` (`settlement/hamlet`, `(160, -355)`)
        - `Lambrate` (`settlement/hamlet`, `(215, -75)`)
        - `Ticino Timber` (`resource/forest`, `(-520, 145)`)
      - **Wave 3 (Week 3–4):**
        - **`Malpensa`** (`airport`, `airportCode: 'MXP'`, `(-840, -185)`) *(always opens Wave 3!)*
        - `Fiera Milano` (`venue`, `expo`, `(-445, -170)`)
        - `Rho Industrial` (`factory`, `(-490, -25)`)
        - `Alpine Quarry` (`resource/mine`, `(25, -515)`)
        - `Navigli` (`settlement/hamlet`, `(-155, 225)`)
      - **Wave 4 (Week 4–5+):**
        - `Politecnico` (`venue`, `campus`, `(155, 75)`)
        - `Bergamo` (`settlement/city`, `tier: 3`, `BG`, `#2B6CB0`, `(790, -230)`)
        - **`Orio al Serio`** (`airport`, `airportCode: 'BGY'`, `(855, -75)`) *(always unlocks alongside Bergamo in Wave 4!)*
        - `Adda Quarry` (`resource/mine`, `(505, -280)`)
        - `Busto Arsizio` (`settlement/hamlet`, `(-525, -275)`)
        - `San Donato` (`settlement/hamlet`, `(325, 275)`)
  - **Spacing Guarantee**: `buildMilanoWorld` MUST assert/nudge coordinates so no two stations are closer than `135u` and no station sits inside a river, lake, or mountain!

---

## 4. Detailed Wave Specifications

### Wave 1A — Agent W1-A (`src/state.js`, `src/fx.js`)
1. Implement `MAPS`, `CONFIG` additions (`MAX_LINES: 7`, `AIRPORT_*`, `VENUE_*`, `VENUE_META`), `THEMES` canal/airport tokens, `getMapConfig`, `getMaxLines`, `getLineColor`, `getLineCode`, `getLineName`, `loadHighScores`, `saveHighScore`, and updated `createInitialState(seed, mapId = 'milano')`.
2. Add `spawnEventWavePulse(state, x, y, color, maxR)` in `src/fx.js`.
3. Gate check: `node --check src/state.js && node --check src/fx.js`.

### Wave 1B — Agent W1-B (`src/milanoMap.js`)
1. Create `src/milanoMap.js` exporting `buildMilanoWorld(state, helpers)` with smooth Catmull-Rom `Ticino`, `Adda`, `Lambro` rivers, elongated `Idroscalo` lake, decorative `Naviglio Grande` + `Naviglio Pavese` + `Darsena` canals, `Lombard Prealps` polygonal mountains, `Brianza` + `Monte Stella` hills, 4 Day-1 starter stations, and 20 choreographed expansion stations with guaranteed `>= 135u` minimum station clearance and zero water/mountain overlap.
2. Gate check: `node --check src/milanoMap.js`.

---

### Wave 2A — Agent W2-A (`src/mapGen.js`, `src/simulation.js`)
1. **Map Dispatch (`src/mapGen.js`)**:
   - Export/pass `createStation`, `createOrganicMountain`, `createOrganicHill` into `buildMilanoWorld` when `state.mapId === 'milano'`.
   - Update `createStation` to initialize `airportCode`, `flightTimer`, `venueKind`, `eventTimer`, and capacities (`12` for `airport`, `10` for `venue`).
   - Keep procedural 4-archetype generation intact for `state.mapId === 'random'` (`state.canals = []`).
2. **Airport & Venue Simulation (`src/simulation.js`)**:
   - Update `tokenMatchesStation`:
     - `'airport'` → `st.kind === 'airport'`
     - `'venue'` → `st.kind === 'venue' && st.venueKind === tok.targetVenueKind`
     - `'goods'` → `st.kind === 'settlement' || st.kind === 'airport'` (in `findBfsFirstLines`, still prefer growing `settlement` with `tier < 3` first among equidistant matches!).
   - Update `handleStationExchange`:
     - Delivering `'goods'` at `st.kind === 'airport'` awards `+CONFIG.AIRPORT_GOODS_SCORE` (`+3`) to `deliveriesTotal`, increments `deliveriesGoods` & `deliveriesCargo`, spawns floating toast `'+3 Air Cargo!'`, and calls `hooks?.onDelivery?.('goods')`.
   - Update `stepDemandAndSpawns`:
     - **Settlements**: Once `>= 1` Airport exists on the map, ~18% of passenger spawns are `kind: 'airport'`; once `>= 1` Venue exists, ~20% of passenger spawns are `kind: 'venue'` stamped with an active venue's `venueKind`.
     - **Airports**: Advance `st.flightTimer -= simDt`; on `<= 0`, reset to `CONFIG.AIRPORT_FLIGHT_INTERVAL * (0.85 + rng() * 0.3)` and release `2` arriving passengers (mix of `'commuter'`/`'local'`/`'venue'`/`'intercity'`) if queue has room (`st.queue.length < st.capacity + 2`), emit `spawnEventWavePulse(state, st.x, st.y, '#0284C7', 50)`, floating toast `Flight Landed · ${st.airportCode}`, and `hooks?.onAirportFlight?.(st)`.
     - **Venues**: Generate steady exiting riders (`baseInterval: 11.5s`) AND advance `st.eventTimer -= simDt`; on `<= 0`, reset to `CONFIG.VENUE_EVENT_INTERVAL * (0.85 + rng() * 0.3)`, release `2` exiting riders, emit `spawnEventWavePulse(state, st.x, st.y, venueColor, 46)`, floating toast `${meta.eventTitle} · ${st.name}!`, and `hooks?.onVenueEvent?.(st)`.
     - Use `getMaxLines(state)` everywhere instead of hardcoded `CONFIG.MAX_LINES` so Milano unlocks up to `7` lines (`M1`–`MXP`) and Random unlocks up to `6`.
     - Persist per-map high score via `saveHighScore(state.mapId, state.deliveriesTotal)` whenever `deliveriesTotal > state.bestScore`.
3. Gate check: `node --check src/mapGen.js && node --check src/simulation.js`.

---

### Wave 2B — Agent W2-B (`src/renderer.js`)
1. **Canals Layer (`drawCanals`)**:
   - Draw `state.canals` right after `drawRivers` as crisp, slender translucent canal ribbons (`lineWidth: canal.width`, `pal.canal`, round caps/joins) so Milan's **Navigli & Darsena** read clearly without competing with major rivers or transit lines.
2. **Ultra-Minimalist Mini Metro Airport & Venue Station Nodes (`drawStations`)**:
   - **`st.kind === 'airport'`**: Bold circular/rounded-square bordered node (`r * 1.12`, `pal.stationFill`, `pal.ink` `3.2px` stroke, thin inner aviation accent ring `pal.airportAccent`) enclosing a clean geometric **Airplane silhouette** rotated `45°` NE!
   - **`st.kind === 'venue'`**: Bold bordered geometric node (`r * 1.08`, `pal.stationFill`, `pal.ink` `3.2px` stroke) enclosing a crisp high-contrast Mini Metro glyph in `VENUE_META[st.venueKind]` color:
     - `'duomo'`: Minimalist 3-spire Gothic cathedral glyph (tall center spire + 2 side spires on flat base).
     - `'stadium'`: Minimalist San Siro stadium bowl + twin curved stands glyph.
     - `'expo'`: Minimalist crisp 4-point Expo star glyph.
     - `'campus'`: Minimalist crisp academic mortarboard / shield glyph.
   - Update `drawHoverLabel` so hovering or high-zooming shows `Linate (LIN) · Airport` (with `+3 Air Cargo` hint) or `San Siro · Stadium` / `Duomo · Monument`.
3. **Matching Chubby Minimalist Queue Icons (`drawTokenIcon`)**:
   - `'airport'`: Plump circular/rounded badge in `pal.airportAccent` with a crisp white miniature Airplane silhouette inside (instantly matches Airport stations!).
   - `'venue'`: Plump rounded silhouette matching `tok.targetVenueKind` (miniature Spire / Stadium / Expo Star / Campus Cap in its `VENUE_META` accent color with crisp `pal.stationFill` outline).
4. Gate check: `node --check src/renderer.js`.

---

### Wave 2C — Agent W2-C (`index.html`, `style.css`, `src/input.js`, `src/ui.js`)
1. **Mini Metro Fullscreen Launch City Picker & Map Switcher (`index.html`, `style.css`, `src/ui.js`)**:
   - Add `#map-selector-modal` overlay (`role="dialog"`) with:
     - Crisp Transit Junction icon + `MINI RAIL` title + subtle tagline (`Regional Rail & Metro Network Builder`).
     - Responsive 2-card grid (side-by-side on desktop, stacked cleanly on mobile portrait):
       - **Milano Card** (`data-map="milano"`): Custom minimalist inline SVG showing Ticino/Adda/Navigli + colored M1/M2/M3/M4/M5 lines + `LIN · MXP · BGY` badge + `BEST: <score>` pill.
       - **Random Valley Card** (`data-map="random"`): Custom minimalist inline SVG showing procedural rivers/mountains + `4 Archetypes` badge + `BEST: <score>` pill.
     - Footer row inside picker with Day/Night toggle and a subtle `Resume Current Map` button when opened mid-game via the HUD switcher!
   - Add a compact **Map Switcher** button (`#btn-maps`) in `#top-hud` (showing `Milano` / `Valley` on desktop, crisp map icon on mobile) and update the `New Map` button in `#gameover-modal` / `#help-modal` to support switching maps cleanly.
2. **Dynamic 7-Line Milano Dock (`src/ui.js`, `style.css`)**:
   - Rebuild `#dock-lines` pills whenever `state.mapId` changes so **Milano** displays `7` color-coded pills labeled with crisp miniature codes (`M1`, `M2`, `M3`, `M4`, `M5`, `S`, `MXP` — showing the active dot/ring cleanly on desktop and mobile!), while **Random Valley** displays its `6` classic color pills.
   - Update `buildDraftPackPool` to respect `getMaxLines(state)` (`Unlock M4 Blue`, `Unlock M5 Lilac`, `Unlock S Passante`, `Unlock MXP Express`!).
   - Display saved `Best: <score>` in `#gameover-modal` and update `#help-modal` with a concise **Airports & Landmarks** bullet.
   - Add pleasant subtle chimes `onAirportFlight` and `onVenueEvent` in `createAudioEngine`.
3. **Input Safety (`src/input.js`)**:
   - Ensure all canvas pointer/wheel/touch/keyboard interactions respect `state.phase === 'playing'` (so interacting with the launch City Picker never pans/zooms or starts tracks underneath) and dynamically check `getMaxLines(state)` if needed.
4. Gate check: `node --check src/input.js && node --check src/ui.js`.

---

### Wave 3 — Agent W3 (`src/main.js` + End-to-End Desktop & Mobile Playwright QA + Deploy)
1. **Menu Launch & `?map=` URL Support (`src/main.js`)**:
   - Parse `?map=milano` / `?map=random` and `?seed=...`.
   - When neither `?map=` nor `?seed=` is explicitly specified in the URL, initialize **Milano** in the background and set `state.phase = 'menu'` so the Mini Metro City Picker opens cleanly on launch; when `?map=` or `?seed=` IS provided, start immediately in `'playing'`.
   - Wire `onSelectMap(mapId, newSeed)` in `setupUI` callbacks to cleanly switch between `'milano'` and `'random'`, reset camera & dock line pills, and start playing immediately.
2. **Comprehensive Playwright Verification (Desktop `1440×900` + Mobile `390×844` touch)**:
   - Run `for f in src/*.js; do node --check "$f"; done`.
   - Verify:
     1. **Launch City Picker**: Opens cleanly on default `/` with **Milano** & **Random Valley** cards + Best Score badges, zero HUD overlap, zero console/page errors; clicking **Milano** enters `'playing'` with `state.mapId === 'milano'`, `7` lines (`M1`–`MXP`), `Ticino`/`Adda`/`Lambro` rivers, `Idroscalo` lake, `Navigli` canals, `Prealps` mountains, and starter `Milano Centrale ↔ Porta Garibaldi`.
     2. **Slow Milano Progression & 3 Airports**: Stepping simulation spawns **Duomo**, **Cadorna**, **Rogoredo**, **Sesto Steelworks**, **Linate (`LIN`)**, **San Siro**, **Malpensa (`MXP`)**, **Fiera Milano**, **Politecnico**, **Bergamo**, and **Orio al Serio (`BGY`)** in authentic order with zero overlapping stations (`minDist >= 130u`).
     3. **Airport Flights, Air Cargo & Venue Events**: Verify `'airport'` passengers route to `LIN`/`MXP`/`BGY`, Flight Landed bursts spawn arriving riders, Freight Goods delivered to an Airport score `+3`, and Venue Event bursts fire cleanly on `Duomo`/`San Siro`/`Fiera Milano`/`Politecnico`.
     4. **Map Switching & High Score Persistence**: Switching to **Random Valley** via `#btn-maps` resets to `6` lines and procedural terrain; best scores persist per map in `localStorage`.
     5. **Mobile Portrait (`390×844`) & Desktop High-DPI Screenshots**: Visually inspect screenshots of the **City Picker**, **Milano Day Mode**, **Milano Night Mode (expanded with LIN/MXP/BGY & Metro/Passante lines)**, and **Milano Mobile Portrait** (verifying 7 line pills fit cleanly inside `390px` viewport without horizontal overflow!).
3. **Direct Deployment to GitHub (`main` → GitHub Pages)**:
   - Commit & push directly to `main`, poll `gh api repos/piezoperny/minirail/pages --jq .status` until `"built"`, and confirm `https://piezoperny.github.io/minirail/` serves the live Milano build cleanly.
