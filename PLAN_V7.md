# Mini Rail v7 — Mini Metro Shapes, Strategic Shared-Track Freight & Cohesive Octilinear Milano (Hydrogen Multi-Agent Execution Plan)

## 1. Mission & Overhaul Goals

Elevate **Mini Rail** into a cohesive, deeply strategic transit & freight puzzle across **both Milano and Random Valley**, unifying its visual language around crisp minimalist transit-diagram geometry (inspired by Mini Metro) and giving freight a genuine systemic purpose:

1. **Mini Metro Shape-Based Passenger Logistics (`src/state.js`, `src/milanoMap.js`, `src/mapGen.js`, `src/simulation.js`, `src/renderer.js`)**:
   - **All passenger stations have a geometric shape (`st.shape`)**:
     - **Core shapes** (regular stations): `'circle'`, `'triangle'`, `'square'`.
     - **Rare landmark / hub shapes**: `'pentagon'` (Monument / Duomo), `'star'` (Stadium / San Siro), `'diamond'` (Trade Fair / University / Major Hub), `'cross'` (Airports: `LIN`, `MXP`, `BGY` — crisp `+` cross with subtle aviation accent ring & airport code).
   - **Shape-matching passenger routing**:
     - Every passenger token carries `kind: 'passenger'`, `service: 'express'`, and `targetShape` (never equal to its origin station's shape, always chosen from currently active passenger shapes on the map).
     - Passengers board any express train whose line (or multi-hop BFS transfer path across lines) reaches a station with `st.shape === tok.targetShape`.
     - Starter stations on both maps begin with distinct core shapes (`circle`, `triangle`, `square`) + 1 `factory` so shape-based routing and transfers matter from Day 1.

2. **Reinvented Freight & Factory System — No Forests/Mines, Shape-Coded Crates & Shared-Track Overtaking (`src/state.js`, `src/milanoMap.js`, `src/mapGen.js`, `src/simulation.js`, `src/renderer.js`, `src/ui.js`)**:
   - **Drop Forests & Mines completely**: Remove `kind: 'resource'` (`forest` / `mine`) from both Milano and Random Valley. Replace Milano's former timber/quarry slots with authentic Milan/Lombardy passenger stations (and keep 3–4 well-placed industrial Factories).
   - **Factories produce shape-coded Freight Crates directly**:
     - Factories (`kind: 'factory'`) periodically spawn `kind: 'crate'`, `service: 'freight'`, `targetShape: <active passenger shape>` directly into their output queue (no raw input buffer).
     - Crates are rendered as bold industrial terracotta rounded squares stamped with a crisp white cutout of their `targetShape`, making them immediately readable at a glance.
     - Because crates target specific shapes across the map (including rare shapes and Airports), a lazy 2-station freight loop can no longer clear a Factory.
   - **Dual Pressure + Reward**:
     - **Pressure**: Factories now participate in overcrowding Game Over (`OVERFLOW_DURATION: 45.0s`, `FACTORY_CAPACITY: 8`) just like passenger stations.
     - **Reward**: Delivering a crate awards **`+2` points** (`+3` at Airport `'cross'` stations), relieves a small amount of station overflow pressure, and advances a **Freight Milestone** (`every 8 crates delivered` automatically grants a bonus upgrade rotating through `Double-Track`, `Carriage`, `Freight Train`, and `Interchange`).
   - **Shared-Track Express + Freight Overtaking**:
     - Fast Express trains (`EXPRESS_SPEED: 155`) and slower Freight trains (`FREIGHT_SPEED: 95`) share lines and tracks.
     - On single-track corridors, a slow Freight train holds up trailing Express trains; upgrading bottleneck corridors to **Double-Track** allows Express trains to smoothly overtake Freight trains in the passing lane.
     - Express trains glide past `factory` stations without unnecessary dwelling, while Freight trains pick up crates at `factory` nodes and deliver/transfer them at passenger stations.

3. **Pure Minimalist Color-Only Lines (`src/state.js`, `src/ui.js`, `src/renderer.js`)**:
   - Remove all metro line names and codes (`M1`, `M2`, `M3`, `M4`, `M5`, `S`, `MXP`) so a freight or mixed line is never awkwardly called `M2`.
   - Keep Milano's vibrant 7-color palette (`#E2231A`, `#00843D`, `#F2A900`, `#0033A0`, `#A77BCA`, `#0097A7`, `#9F1239` Day; luminous Night equivalents) and Random Valley's 6-color palette as **pure minimalist circular color swatches** with zero text labels.

4. **Cohesive Octilinear Milano Map — Stylized Rivers, Lakes, Canals & Faceted Geometric Alps (`src/milanoMap.js`, `src/mapGen.js`, `src/renderer.js`, `src/state.js`, `index.html`, `style.css`)**:
   - **Unified Octilinear Schematic Water (Mini Metro style)**:
     - **Rivers** (`Ticino`, `Adda`, and Random Valley rivers): Strictly **octilinear (0° / 45° / 90°)** stylized ribbons with crisp chamfered bends, rendered with a clean **light-blue interior fill** framed by a **distinct darker-blue shoreline outline** on both sides (Day & Night tuned).
     - **Lakes** (`Lago Maggiore`, `Lago di Como`, `Idroscalo`, and Random Valley lakes): Matching **octilinear/faceted geometric polygons** (preserving Lago Maggiore's NNE–SSW basin, Lago di Como's iconic inverted-Y, and Idroscalo's elongated basin) rendered with the exact same water fill + crisp shoreline outline so rivers and lakes fuse seamlessly.
     - **Canals** (`Naviglio Grande`, `Naviglio Pavese`, `Martesana`, `Cerchia`, `Lambro`): Clean octilinear schematic ribbons in the same visual family.
   - **Redesigned Faceted Geometric Alps (`drawMountains`, `src/milanoMap.js`, `src/mapGen.js`)**:
     - Replace the blobby concentric dark-grey polygons and single zigzag ridge line with a **crisp geometric/faceted Alpine band**: angular low-poly faceted mountain peaks with flat-shaded light/shadow facets and subtle alpine ridge chevrons along the northern rim.
     - Position `PREALPI LOMBARDE` and all map watermarks cleanly away from peak lines so text never collides with terrain geometry.
   - Update the Milano preview SVG in `index.html` to reflect the unified octilinear rivers, faceted lakes, and geometric Alps.

5. **Crisp Line-to-Line Crossing Overpass Break (`src/renderer.js`)**:
   - Whenever two non-shared line segments intersect in open space (away from stations), draw a crisp **background-colored (`pal.bg`) overpass casing gap** around the upper line segment right before stroking it, so crossings clearly read as an overpass rather than a flat overlap or interchange.

### Tech & Deployment Constraints
- **Zero external runtime dependencies & zero build step**: Vanilla HTML5 Canvas, CSS3, static SVG/PNG assets, and ES6 modules (`index.html`, `style.css`, `src/*.js`).
- **Mobile & Touch First**: Verify clean layout and gesture behavior on both Desktop (`1440×900`) and Mobile Portrait (`390×844`).
- **Git & Hosting Policy**: Commit & push directly to `main` on `https://github.com/piezoperny/minirail`.

---

## 2. Parallel Execution Topology & Strict File Ownership

Execution is organized into **3 Dependency Waves** with strict single-owner file boundaries so concurrent subagents never collide:

```mermaid
flowchart TD
  W1A["Wave 1A: State Schema, Shape Config, Freight Constants & Color-Only Lines\nOwns: src/state.js"]
  W1B["Wave 1B: Octilinear Milano Water, Faceted Alps & Shape/Factory Map Roster\nOwns: src/milanoMap.js"]
  W2A["Wave 2A: Shape Routing, Direct Factory Crates, Overtaking & Random Valley Octilinear Terrain\nOwns: src/mapGen.js, src/simulation.js"]
  W2B["Wave 2B: Octilinear Water/Alps Renderer, Shape Stations/Crates & Line-Crossing Overpass Halos\nOwns: src/renderer.js"]
  W2C["Wave 2C: Minimalist Color-Only Line Swatches, Freight Milestone UI & Milano SVG Card\nOwns: src/ui.js, index.html, style.css"]
  W3["Wave 3: Integration Polish, Multi-Playthrough Verification & Deploy\nOwns: src/main.js, src/input.js + Verification"]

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
| **Wave 1** | **W1-A: State Schema, Shapes, Freight & Color-Only Lines** | `src/state.js` | Existing `src/state.js` |
| **Wave 1** | **W1-B: Octilinear Milano Hydrography, Faceted Alps & Roster** | `src/milanoMap.js` | Existing `src/milanoMap.js`, `src/state.js` |
| **Wave 2** | **W2-A: Shape Logistics, Direct Freight Crates & Random Valley** | `src/mapGen.js`, `src/simulation.js` | Wave 1 `src/state.js`, `src/milanoMap.js` |
| **Wave 2** | **W2-B: Octilinear Water/Alps, Shapes, Crates & Crossing Halos** | `src/renderer.js` | Wave 1 `src/state.js`, `src/milanoMap.js` |
| **Wave 2** | **W2-C: Minimalist Color Dock UI & Milano Card SVG** | `src/ui.js`, `index.html`, `style.css` | Wave 1 `src/state.js` |
| **Wave 3** | **W3: Integration, E2E Verification & Push** | `src/main.js`, `src/input.js` *(+ integration fixes)* | All repository files |

---

## 3. Shared Data & Function Contracts (Locked in Wave 1)

All Wave 2 and Wave 3 agents MUST program against these exact schemas and constants.

### 3.1 Shapes, Freight & Color-Only Line Config (`src/state.js`)
- **`CONFIG` Additions / Updates**:
  ```js
  STATION_SHAPES: ['circle', 'triangle', 'square', 'pentagon', 'star', 'diamond', 'cross'],
  CORE_SHAPES: ['circle', 'triangle', 'square'],
  RARE_SHAPES: ['pentagon', 'star', 'diamond', 'cross'],
  FACTORY_CAPACITY: 8,
  FACTORY_SPAWN_INTERVAL: 13.5,
  FREIGHT_SPEED: 95,
  FREIGHT_UPGRADE_TARGET: 8,
  FREIGHT_GOODS_SCORE: 2,
  AIRPORT_GOODS_SCORE: 3,
  ```
- **Color-Only Lines (`MAPS.milano` & `MAPS.random`)**:
  - `MAPS.milano.lineCodes = ['', '', '', '', '', '', '']`
  - `MAPS.milano.lineNames = ['', '', '', '', '', '', '']`
  - `MAPS.random.lineCodes = ['', '', '', '', '', '']`
  - `MAPS.random.lineNames = ['', '', '', '', '', '']`
  - Keep `MAPS.milano.lineColorsDay` / `lineColorsNight` and `MAPS.random.lineColorsDay` / `lineColorsNight` vibrant and unchanged.
- **State Fields (`createInitialState`)**:
  - `freightMilestoneProgress: 0` (counts crates delivered toward `CONFIG.FREIGHT_UPGRADE_TARGET`)
  - `freightMilestonesEarned: 0` (rotates bonus upgrade rewards)
  - `onboarding: { freightLineBuilt: false, starterIds: { circleId: 1, triangleId: 2, squareId: 3, factoryId: 4 } }`
- **Theme Water & Faceted Alps Tokens (`THEMES.day` & `THEMES.night`)**:
  - **Day**:
    - `riverFill: '#C5E6F5'`, `riverStroke: '#6CB4D8'` (crisp Mini Metro light-blue fill + distinct outline)
    - `canalFill: '#CBE8F5'`, `canalStroke: '#7ABBD9'`
    - `mountainFacetLight: '#E3DFD6'`, `mountainFacetDark: '#CFC9BC'`, `mountainStroke: '#ACA596'`, `mountainSnow: '#F6F4EE'`
  - **Night**:
    - `riverFill: '#1D334A'`, `riverStroke: '#4A89B8'`
    - `canalFill: '#1B3045'`, `canalStroke: '#3D76A3'`
    - `mountainFacetLight: '#283244'`, `mountainFacetDark: '#1E2635'`, `mountainStroke: '#475569'`, `mountainSnow: '#64748B'`

### 3.2 Station & Token Schemas (`src/milanoMap.js`, `src/mapGen.js`, `src/simulation.js`)
- **Station Object**:
  - `kind`: `'station' | 'factory'` (keep optional `venueKind` / `airportCode` metadata for flavor labels & events, while ALL non-factory stations have a concrete `shape` in `CONFIG.STATION_SHAPES`!)
  - `shape`: `'circle' | 'triangle' | 'square' | 'pentagon' | 'star' | 'diamond' | 'cross'` (for `kind !== 'factory'`; `null` for `factory`)
  - `capacity`: `6` (core shapes), `8` (factory / rare hubs), `10` (venues), `12` (airports)
- **Token Object**:
  - Passenger: `{ id, kind: 'passenger', service: 'express', targetShape, spawnedAt }`
  - Freight Crate: `{ id, kind: 'crate', service: 'freight', targetShape, spawnedAt }`
- **Mountain Facet Schema (`state.mountains`)**:
  - Each mountain massif retains `outerPoly` (for collision & tunnel-crossing detection!) plus `peaks: Array<{ cx, cy, leftPoly, rightPoly, snowPoly }>` (clean angular geometric facets for rendering, zero ugly zigzag ridge lines).
- **Octilinear Water Schema (`state.rivers`, `state.lakes`, `state.canals`)**:
  - `rivers`: `Array<{ name, points, halfWidth }>` where every segment in `points` is octilinear (0° / 45° / 90°).
  - `lakes`: `Array<{ id, name, x, y, rx, ry, points }>` where `points` is a clean octilinear/faceted polygon (all edges aligned to 0° / 45° / 90°).
  - `canals`: `Array<{ name, points, width }>` where segments are octilinear (0° / 45° / 90°).

---

## 4. Detailed Workstream Instructions

### Wave 1A (`src/state.js`)
- Add shape, factory, and freight milestone constants to `CONFIG`.
- Clear `lineCodes` and `lineNames` in `MAPS.milano` and `MAPS.random` to empty strings for pure color-only minimalism.
- Update `THEMES.day` and `THEMES.night` with Mini Metro schematic water tokens (`riverFill`, `riverStroke`, `canalFill`, `canalStroke`) and faceted geometric Alpine tokens (`mountainFacetLight`, `mountainFacetDark`, `mountainStroke`, `mountainSnow`) while preserving legacy keys (`river`, `riverHalo`, `canal`) mapped cleanly so nothing breaks.
- Add `freightMilestoneProgress: 0` and `freightMilestonesEarned: 0` to `createInitialState`, and update `starterIds` to `{ circleId: 1, triangleId: 2, squareId: 3, factoryId: 4 }`.

### Wave 1B (`src/milanoMap.js`)
- **Octilinear Rivers**: Rewrite `Ticino` and `Adda` as clean 0°/45°/90° octilinear polylines (preserving Lombardy geography: Maggiore → Ticino SW/SE keeping `MXP` west; Como → Adda SE keeping `Bergamo` & `BGY` east).
- **Octilinear Lakes**: Rewrite `Lago Maggiore`, `Lago di Como` (iconic inverted-Y!), and `Idroscalo` as clean 0°/45°/90° chamfered geometric polygons.
- **Octilinear Canals**: Rewrite `Naviglio Grande`, `Naviglio Pavese`, `Cerchia`, `Naviglio Martesana`, and `Lambro` as crisp 0°/45°/90° schematic paths.
- **Faceted Geometric Alps**: Replace blobby 12-vertex concentric mountain polygons with clean angular `outerPoly` + structured low-poly `peaks` (`leftPoly`, `rightPoly`, `snowPoly`) arranged along the northern Prealpi rim, and place `PREALPI LOMBARDE` watermark cleanly below/clear of the peaks so text never collides with lines.
- **Station Roster (Shapes + Factories, Zero Forests/Mines)**:
  - **Starters (4)**:
    1. `Milano Centrale` (`kind: 'station'`, `shape: 'square'`, `capacity: 8`)
    2. `Porta Garibaldi` (`kind: 'station'`, `shape: 'circle'`, `capacity: 6`)
    3. `Duomo` (`kind: 'station'`, `shape: 'triangle'`, `capacity: 6`) — or keep `Duomo` as `'pentagon'` in Wave 1 and make starter #3 `Cadorna` (`'triangle'`)! Making starter #3 `Cadorna` (`'triangle'`) and `Duomo` (`'pentagon'`, Wave 1) gives an iconic progression!
    4. `Bicocca Pirelli` (`kind: 'factory'`, `shape: null`, `capacity: 8`)
  - **Waves 1–4**: Replace all 4 `resource` nodes (`Parco Nord Timber`, `Ticino Timber`, `Alpine Quarry`, `Adda Quarry`) with passenger stations (`Sesto Rondò`, `Abbiategrasso`, `Como`, `Treviglio`) and assign Mini Metro shapes across all waves:
    - Core shapes (`circle`, `triangle`, `square`) balanced across quadrants.
    - Rare shapes: `Duomo` (`pentagon`), `San Siro` (`star`), `Fiera Milano` (`diamond`), `Politecnico` (`diamond`), `Bergamo` (`pentagon`), and Airports `Linate`, `Malpensa`, `Orio al Serio` (`cross` with `airportCode`).
    - Factories: `Bicocca Pirelli` (Starter), `Sesto Steelworks` (Wave 1), `Rho Industrial` (Wave 3).

### Wave 2A (`src/mapGen.js`, `src/simulation.js`)
- **`src/mapGen.js`**:
  - Update `createStation` to store `st.shape`, remove `resource` creation logic, and ensure all non-factory stations have a valid `shape`.
  - Update Random Valley `generateArchetypeTerrain` so rivers, lakes, and mountains use the same cohesive **octilinear water** and **faceted geometric peak** builders as Milano.
  - Update Random Valley `generateWorld` starters to 3 core shapes (`circle`, `triangle`, `square`) + 1 `factory`, and expansion waves to balanced core shapes + rare shapes (`pentagon`, `star`, `diamond`, `cross`) + 2–3 factories (zero forests/mines).
- **`src/simulation.js`**:
  - Replace legacy passenger/raw/goods token types with `passenger` (`service: 'express'`, `targetShape`) and `crate` (`service: 'freight'`, `targetShape`).
  - Update `tokenMatchesStation(tok, st)`: matches when `st.kind !== 'factory' && st.shape === tok.targetShape`.
  - Update `stepDemandAndSpawns`:
    - Passenger stations spawn `passenger` tokens targeting an active station shape `!== st.shape` (weighted so rare shapes get meaningful traffic without overwhelming early lines).
    - Airports (`airportCode`) and Venues (`venueKind`) keep their periodic gentle arrival waves, spawning shape-coded `passenger` tokens.
    - Factories spawn `crate` tokens directly every `FACTORY_SPAWN_INTERVAL` targeting an active passenger station shape (preferring shapes not trivially adjacent when possible, or uniformly across active shapes).
    - **Factories now overflow** (`isOverflowStation` includes `'factory'`)!
  - Update `handleStationExchange`:
    - Deliver `crate` at matching shape station: `+2` pts (`+3` at Airport `'cross'`), trim `station.overflowTimer` by `4s`, increment `state.freightMilestoneProgress`, and when `>= CONFIG.FREIGHT_UPGRADE_TARGET`, grant the next bonus upgrade (`doubleTrack`, `car`, `freight`, `interchange`) with toast + audio hook!
    - Prevent `express` passengers from transferring onto `factory` stations; allow `freight` crates to transfer at any shared passenger station or factory!
  - Verify & polish **Express overtaking Freight on Double-Track corridors** in `stepTrains` and `shouldBrakeForStop`:
    - Express trains glide past `factory` stations without stopping.
    - On single-track corridors, faster Express trains slow behind slower Freight trains.
    - On double-track corridors, Express trains smoothly pull into the passing lane and overtake slower Freight trains!
  - Update `initStarterLine` to connect starter `circle` ↔ `square` (with `triangle` nearby) and seed shape-matching starter passengers.

### Wave 2B (`src/renderer.js`)
- **Octilinear Water Rendering (`drawRivers`, `drawLakes`, `drawCanals`)**:
  - Render rivers and lakes in a unified two-pass schematic style matching `image.png`:
    - Pass A (Outer shoreline stroke): stroke all rivers & lakes with `pal.riverStroke` (clean `lineJoin: 'miter'` / `'bevel'` for crisp geometric corners, slightly wider than the inner fill).
    - Pass B (Inner water fill): fill/stroke all rivers & lakes with `pal.riverFill` so rivers seamlessly flow out of lakes with zero seam lines!
    - Render canals in the same crisp octilinear fill + outline style (`pal.canalStroke` / `pal.canalFill`).
- **Faceted Geometric Alps (`drawMountains`)**:
  - Render each mountain's `peaks` as crisp low-poly faceted triangles/quads (`leftPoly` in `pal.mountainFacetLight`, `rightPoly` in `pal.mountainFacetDark`, `snowPoly` cap in `pal.mountainSnow`, subtle `pal.mountainStroke` outline) over a very soft `outerPoly` footprint.
- **Line-to-Line Crossing Overpass Halos (`drawCorridors`)**:
  - Compute open-space intersections between each line's rendered polyline segments and all previously drawn (lower) lines, skipping points within `STATION_RADIUS + 6` of any station and skipping shared corridors.
  - Before stroking an upper line, stroke short `~18px` centered overpass casing segments in `pal.bg` (width `lineWidth + 5.5`, `lineCap: 'butt'`) at every crossing point so upper lines cleanly break over lower lines.
- **Mini Metro Shapes & Shape-Coded Freight Crates (`drawShape`, `drawStations`, `drawQueue`, `drawTrains`)**:
  - Extend `drawShape` to cleanly draw all 7 shapes: `'circle'`, `'triangle'`, `'square'`, `'pentagon'`, `'star'`, `'diamond'`, `'cross'`.
  - Render passenger stations as bold crisp Mini Metro geometric shapes (Airports use `'cross'` with subtle sky-blue inner ring + code; Venues use their rare shape with subtle accent; Interchanges keep their bold outer ring).
  - Render waiting/carried **passengers** as crisp solid ink Mini Metro shapes (`tok.targetShape`).
  - Render waiting/carried **freight crates** as bold terracotta rounded squares with a crisp white cutout of `tok.targetShape` inside!
  - Update `drawOnboardingGuide` to point from `Factory` to a matching shape station (or starter line).

### Wave 2C (`src/ui.js`, `index.html`, `style.css`)
- **Minimalist Color-Only Line Dock (`src/ui.js`, `style.css`)**:
  - Render line buttons as pure circular color swatches (no `M1`/`M2`/`M3` text inside, no metro names in tooltips/ARIA — just clean color dots with active ring & subtle train count badge if desired, or pure Mini Metro dots).
  - Update any HUD/draft/modal copy referencing "Forests/Mines/Raw Materials" to reflect **Factories & Shape-Coded Freight Crates** and **Double-Track Overtaking**.
  - Add a subtle Freight Milestone progress indicator or keep the HUD clean and minimal (toast notifications when a Freight Milestone triggers).
- **Milano Map Card SVG (`index.html`, `style.css`)**:
  - Redesign `#map-card-milano` inline SVG with crisp octilinear rivers (`Ticino`, `Adda`), octilinear lakes (`Maggiore`, `Como`, `Idroscalo`), and faceted geometric northern Alps.

### Wave 3 (`src/main.js`, `src/input.js` + QA & Deploy)
- Verify `src/input.js` works cleanly with `kind: 'station'` & `kind: 'factory'` (no broken references to `resource` or `settlement`).
- Verify `src/main.js` boots both Milano and Random Valley with zero console errors.
- Run automated headless/Node simulation verification (checking station shapes, passenger routing & transfers, factory crate spawning & overflow, freight milestone rewards, express overtaking freight on double-track, octilinear geometry, and zero syntax/runtime errors).
- Commit and push directly to `main`.
