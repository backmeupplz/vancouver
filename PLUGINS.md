# Writing a plugin

Everything interactive on top of the city (music, weather, transit, ships, planes, games) is a plugin: an ES
module in `public/plugins/<name>/` whose default export receives the `city` object.

```js
// public/plugins/hello/index.js
export default function hello(city) {
  const { THREE } = city
  const marker = new THREE.Mesh(new THREE.ConeGeometry(4, 12, 4), new THREE.MeshLambertMaterial({ color: 0xff6040 }))
  marker.position.copy(city.world.fromLatLon(49.2827, -123.1207)) // on the ground at that spot
  marker.position.y += 6
  city.scene.add(marker)
  city.requestRender()
  return { dispose() { city.scene.remove(marker); city.requestRender() } }
}
```

Turn it on by adding its path to `public/plugins/index.json` (`{ "path": …, "masks": true }` if it exports `masks`), or try it locally with
`http://localhost:PORT/?plugin=plugins/hello/index.js` (same-origin paths only).

## Rules of the road

- **The page renders on demand.** Nothing is drawn unless something changed. After you change the scene call
  `city.requestRender()`. For animation call `const stop = city.animate()` and `stop()` when you are done (for
  example when your objects are off screen or too small to see); while any plugin animates, every frame is drawn
  and `city.on('frame', (dt, t) => …)` fires each frame.
- **Stay fast.** The target is 60 fps on a mid laptop and a phone. Use one `InstancedMesh` (or one merged
  geometry) per kind of thing, not thousands of meshes. Heavy simulation goes in a Web Worker. Pause work when
  `city.view.zoom` says your things are smaller than a pixel, and when `document.hidden`. Nothing per frame should
  allocate (no closures, arrays or `new Vector3` in a frame handler: reuse scratch objects), and a transparent
  `side: THREE.DoubleSide` material is drawn in two passes, recompiled in between every frame, unless you give it
  `forceSinglePass: true` (the same picture when it is flat or additive).
- **Don't fight the style.** Flat-shaded Lambert materials, the ink outline pass and the shared sun do the look.
  Objects in `city.scene` get outlines and shadows; `city.overlay` is drawn last without them (particles,
  labels, glows).
- **Clean up** in `dispose()`.
- **Credit data** you use (in a comment and, for user-visible data, in your UI).

## The `city` object

| | |
|---|---|
| `city.version` | API version (1) |
| `city.THREE` | the three.js module the page uses (r170) |
| `city.scene` | the world; x east, y up, z south, 1 unit = 1 metre |
| `city.overlay` | drawn after everything, no outlines or shadows |
| `city.camera` | orthographic camera looking north, 30° down; `camera.zoom` is CSS px per drawing px |
| `city.renderer`, `city.canvas`, `city.controls` | three.js renderer, its canvas, the MapControls |
| `city.world.fromLatLon(lat, lon)` | `THREE.Vector3` on the ground at that point |
| `city.world.toLatLon(x, z)` | `{ lat, lon }` |
| `city.world.heightAt(x, z)` | ground height in metres (real elevation, from the finest loaded tile; 0 where nothing is loaded yet) |
| `city.world.offRoad(x, z, margin = 0.6, maxD = 8)` | for street furniture: the nearest `{ x, z }` at least `margin` m off the carriageways and cycle tracks the map draws (detail tiles), within `maxD` m; `null` where `(x, z)` is clear already or no detail tile is loaded there |
| `city.world.eachTile(fn)` | `fn(tile)` for every loaded map tile now and later (`{ level, i, j, ox, oy, size, graph, terrain, footprints, overhangs, water, trees }`, see below); returns an unsubscribe |
| `city.world.suppressBuildings(ring)` | `[[lat, lon], …]`: the generic building there is removed because your plugin draws its own (the tiles under it are built again). Rings known up front go in an exported `masks` array of the module instead: the host sends them to the tile workers while the first tiles load, so nothing is built twice |
| `city.view.zoom`, `.center`, `.metresPerPixel`, `.bounds` | what is on screen (`bounds`: `{x0, z0, x1, z1}`) |
| `city.view.useCamera(camera, opts)` | draw the map through your own camera, e.g. a `PerspectiveCamera` for a game (see below) |
| `city.view.release()` | back to the map camera, exactly where it was |
| `city.view.camera` | the camera the map is drawn with now: `city.camera`, or yours |
| `city.light.sun`, `city.light.hemi` | the `DirectionalLight` (casts the shadows) and `HemisphereLight` |
| `city.light.setSunDirection(v)` | move the sun (a `Vector3` pointing towards it); shadows follow |
| `city.light.night` | 0 (day) to 1 (night): lights a share of the windows, the street lamps and the shop windows' spill on the sidewalks |
| `city.light.late` | 0 (evening) to 1 (the small hours): fewer windows lit, offices first (set by the weather plugin from the hour) |
| `city.surface.wet`, `.snow`, `.sky` | weather on the map's ground, roads and roofs: `wet` (0–1) darkens them and makes paving mirror `sky` (a `THREE.Color`) at grazing angles; `snow` (0–1) whitens flat ground and roofs, the roads less (set by the weather plugin) |
| `city.surface.seaHole` | a `Vector4` (x, sea level, z, radius): the map's sea is left out within radius of (x, z), up to 3 m above sea level, where a plugin draws its own water (the sail plugin's waves); radius 0 (the default) turns it off |
| `city.sea.level`, `city.sea.surfaceAt` | the sea: `level` is how many metres the water stands above the map's baked sea (0 to 0.7, the real 0 to 5 m drawn at 14%: the lowest tide is the level sea at `SEA0`; set by the weather plugin's tides, `'tide'` is emitted with it when it changes). The map's water lies flat at that level, the shore it has left is wet sand, the docks, berthed boats and ships ride it and the low sand of the beaches goes under (`core/util.js` `SEA0`, `SEA_RISE`, `seaSurface`); **anything of yours that floats sits at `city.sea.at(x, z)`**, the still water's height there (`city.world.heightAt` stays the baked ground and sea). `surfaceAt` is `null`, or while a plugin draws its own water (the sail plugin's waves) a function `(x, z)` → the height of that surface there now |
| `city.post.uniforms.tint` / `.desat` | grade of the final image: multiply (`Vector3`, 1 = none) and desaturate (0–1) |
| `city.post.lookFor(elevation)` | the camera's look for the sun this many degrees up (`core/look.js`: exposure, white balance, contrast, saturation, the ACES tone curve and, on High at night, the bloom), after the grade above; the weather plugin calls it |
| `city.tiles` | the tile streamer (advanced); `city.tiles.logsNear(x, z, r, out = [])` → the beaches' driftwood logs within `r` metres, `[{ x, y, z, angle, length, dia }]` (world coordinates; `y` the sand under its middle, `angle` from east towards north) |
| `city.on(event, fn)` | `'frame'` `(dt, t)`, `'view'` `(view)`, `'quality'` `(tier)`, `'tile:load'` / `'tile:unload'` `(tile)`, `'weather'` `(weather)`, `'player'` `(player)`; returns an unsubscribe function |
| `city.requestRender()`, `city.animate()` | see above |
| `city.ui.addButton({ label, title, icon, onClick, panel, dock })` | a toolbar button at the top right; with `panel: true`, `.panel` is a popover element you fill (a bottom sheet on phones); `.set({ icon, label })` relabels it. On phones the dock at the bottom keeps only the buttons with `dock: true` (the games: Explore, Sail) and a ⋯ button; the rest are tiles in its sheet |
| `city.ui.hud` | the row at the top right of a game's screen (wide screens; on phones its children keep their own places): append your game's row of buttons (Back to map, sound) to it rather than to `body`, and anything another plugin adds while a game is on (the chat button) lines up to their left instead of landing on your panels. Put your panels below 56 px |
| `city.ui.inMenu(el, home)` | on phones, move your on-screen element `el` into the ⋯ sheet (back where it was on a wide screen); its own CSS and `hidden` still apply there, and it is listed only while `home` (default: its parent) is on screen, so a game's secondary toggles (sound, lane assist) show only in that game. The sheet also holds the music, graphics quality, a frame rate switch, About and the credits |
| `city.ui.sheet(el, close)`, `.closeAll()`, `.onCloseAll(fn)`, `.compact` | your own panel behaving like the toolbar's (close button, drag down to close on phones; only one open at a time); `compact` is true in the phone layout (`html.compact` in CSS) |
| `city.ui.toast(text, ms)` | a short message. One at a time: it waits for the one on screen (which makes way once it has been read), and the same text isn't queued twice |
| `city.ui.hold()` → `release()` | keep toasts waiting while something of yours asks for attention (a how-to card); call `release()` when it is gone |
| `city.ui.clearToasts()` | drop the toast on screen and those waiting (your game ended: its hints are stale) |
| `city.ui.toasts` | the column toasts show in; put your own pops in it and they never land on a toast (the progress plugin does) |
| `city.ui.addStart({ icon, label, sub, onClick, order })` | an entry on the first visit's start card (Drive, Sail, Walk, Today). The card is gone for good once it is closed or used, or a game has started (`localStorage['vancouver.started']`) |
| `city.ui.credit(text, href)` | a line in the credits strip at the bottom of the page (on phones: in the ⋯ sheet, with a short © OpenStreetMap link left on screen); a link with `href`; `.set(text, href)`, `.remove()` |
| `city.traffic` | the simulated cars, from the life plugin (see below); `undefined` without it |
| `city.quality.tier` | graphics quality (`core/quality.js`): `name` `'high'` or `'low'` and its knobs, e.g. `life` and `weather` (the share of agents / particles to draw) and `detail`; `city.on('quality', tier)` fires when it changes (the viewer's About → Graphics, or Auto dropping to low on a slow GPU). Scale your counts by it |

| `city.loading` | the loading chip ("Loading 9/12 chunks · 75%", every mode). `state()` → `{ got, want, busy }`: tiles (fetched, decoded, uploaded: done when drawn) plus what plugins report. `track(key, got, want)`: call as your own streamed work (fetches, builds) progresses; `want` 0 or `got >= want` clears the key (a key not renewed in 20 s lapses). |

`window.city` is the same object, handy from the browser console.

## Map tiles

The map streams in as you look around: 4096 m tiles (`level 1`) for the overview and 1024 m tiles (`level 0`) up
close. New tiles are built and uploaded to the GPU a few MB per frame, so streaming never stalls a frame;
`'tile:load'` fires once a tile is complete. Each tile carries its road graph so traffic, people and games can move on real streets:

- `tile.graph.pieces`: `{ kind, lanes, oneway, drive, band, crossing, turns, w, a, b, pts, z }` (`band`: the road has sidewalks drawn) per road piece between junctions. `kind`
  indexes `motorway, trunk, primary, secondary, tertiary, residential, service, living, pedestrian, footway,
  cycleway, path, steps, track, rail, lightrail, runway, taxiway`; `a`/`b` are OpenStreetMap node ids (they match
  across tiles); `pts` is a flat `Float32Array` of world x, north pairs; `z` is the deck height on bridges (detail
  and overview tiles), else `null` (use `heightAt`). `oneway` pieces run from `a` to `b`. `w` is the carriageway
  width in metres. `crossing`: a footway or cycleway that crosses a street (it lies on the street). `turns`: OSM turn
  lanes or `null`, `{ f, b }` with a bitmask per lane, left to right, for the way `a` → `b` (`f`) and back (`b`;
  empty arrays where not mapped): 1 left, 2 slight left, 4 through, 8 slight right, 16 right, 32 u-turn, 64 merge
  (0: not given).
- `tile.graph.pois`: `{ kind, id, x, y }` points (detail tiles): `kind` 0 traffic signals, 1 crossing, 2 stop sign,
  3 street lamp, 4 bench, 5 bus stop, 6 give way, 7 painted crossing (bars), 8 painted crossing (two lines); `id` is the OSM node id (signals on a junction share the id of
  the graph pieces' end there).
- `tile.terrain`: `{ n, h, size }`, an `n`×`n` height grid over the tile, row 0 north.
- `tile.overhangs` (detail tiles, or `null`): the parts of buildings left out of `footprints` because they start
  more than 2.5 m up (the storeys over a lane or an arcade, a skybridge): `{ pts, start, lo }`, rings as in
  `footprints`, `lo[r]` the height (world y) of ring `r`'s underside. A wall to a camera up there, a ceiling to one below.
- `tile.footprints` (detail tiles): building outlines for collisions, `{ pts, start }`: ring `r` is the world x,
  north pairs `pts[start[r]] … pts[start[r + 1] - 1]`. Parts that start more than 2.5 m up (you can drive under
  them) and buildings a plugin replaced with `suppressBuildings` are left out. The cars parked in parking lots are
  rings here too (4 corners each), so a player's vehicle bumps into them; the ones along the kerbs are not.
- `tile.water` (detail tiles with water): `{ n, mask }`, an `n`×`n` `Uint8Array`, 1 where the cell is water; cell
  `(i, j)` counts east and north from the tile's south-west corner (`ox`, `oy`), `size / n` metres each.
- `tile.trees` (tiles with trees, else `null`): `{ pos, size }`, `Float32Array`s with 3 and 2 numbers a tree: its foot
  relative to the tile's corner (`x - ox`, ground height, `-(north - oy)`) and its crown's width and height. The trunk
  of a tree `w` metres wide is about `0.03 w` in radius (the drive plugin bumps into it). Tiles already loaded when
  you call `eachTile` come as the streamer's own objects, whose `trees` is the billboard mesh: read its geometry's
  `iPos` and `iSize` attributes the same way.

Detail tiles overlap their parent overview tile, so a plugin that wants each road once should use level 0 tiles
(and level 1 only where no level 0 tile is loaded).

## Your own camera

A game can take over the view: `city.view.useCamera(camera, opts)` stops the MapControls and draws the map, the
trees and `city.overlay` through `camera` (orthographic or perspective) until `city.view.release()`, which puts
the map camera back exactly where it was. `opts` is read every frame, so keep moving it rather than calling again:

- `opts.focus` (`Vector3`, required): the ground point the map streams around, usually a little ahead of the player.
- `opts.radius` (metres, default 900): tiles load within this square around the focus; 1100 or less loads the
  detail tiles (and their `graph`, `footprints`, `water`), more shows the overview tiles. Past it a perspective camera
  sees the overview tiles out to the quality tier's `overview` (4 km on High, 1.8 km on Low; streamed after the detail
  tiles, left out where those show) and the whole map's base layer beyond, as far as its `far` plane.
- `opts.shadowRadius` (metres, default 300): the sharp sun shadows cover this square around the focus. With a
  perspective camera the square follows the camera instead, reaching from just behind it to 1.5× the radius ahead,
  and is redrawn each time the camera has moved on a fifth of it, so give moving things a blob shadow instead of
  `castShadow`.

You own the camera: set its pose, `fov`, `aspect` (on resize), `near` and `far` every frame as you need. With a
perspective camera the ink outlines are found from depth properly linearised and fade out over `scene.fog` (a
`THREE.Fog` you set on `city.scene` is used by the map and the trees alike). While your camera is active,
`city.view.zoom` is the map zoom that shows the focus at the same scale, `center` is the focus and `bounds` the
streamed square, and `'view'` fires as the focus moves. A perspective camera also gets what street level needs:
trees within ~190 m are real 3D trees (the billboards beyond stand upright, pictures of the same forms turned and lit
the same way, fading in over the last ~30 m), and those trees and the building faces between the camera and `city.player` (see below) dissolve so the player stays in view, fog fades into the sky texture you set
as `scene.background` rather than one flat colour, detail tiles stay up while new ones arrive past the fog, and
when frames keep coming late the view is drawn at a lower resolution (down to the quality tier's `minRes`, frames while
tiles upload not counted; `release()` restores it). Wherever a scene pixel is over 2/3 CSS px (pixel ratio x resolution
under 1.5) FXAA smooths its edges and ink lines, on the map too (`view.setAA('auto' | 'fxaa' | 'msaa' | 'off')`
in `main.js` picks it, for quality tiers). Nothing changes for the map view when no plugin has a
camera. The drive plugin is the example: it dives from the map into a chase camera behind a van (or a walker) and back.

`core/play.js` has what such a game needs, shared by the drive and sail plugins: `mapPicker` (a click or tap on the
map to the ground under it), `mapCameraPose`, `poseOf` and `dive` (the dive from the map into your chase camera and
back), `streetSky` (the weather's sky gradient and fog at street level), `touchButtons`, `typing`, `buzz` and
`MOVE_KEYS`, and one shared `AudioContext` (`audioContext()`, with `tone()` and `noise()`): hang your own gain off it.

## Shared code

Plugins may import from `core/` (relative paths, e.g. `'../../core/util.js'`):

- `core/util.js` (no three.js, no DOM): `clamp`, `smooth`, `wrap`, `EASE`, `mulberry32` (seeded random),
  `vancouver(ms)` (the wall clock in Vancouver), `getJSON`, `esc` (for `innerHTML`), `inPoly`, `circleBox`,
  `sampleGrid` and `NOISE_GLSL` (hash and value noise for shaders).
- `core/kit.js`: the low-poly model kit (see the player, below); `k.geometry(true)` with `kitMaterial(THREE)` for
  plain vertex-coloured models.
- `core/play.js`: for a plugin with its own camera (above).
- `core/streets.js`: OpenStreetMap street names (and named places, bollards) per 4 km cell, loaded lazily and
  shared: `nearestStreet(x, north, r, ok?, onLoad?)` (`ok(dx, dy)` keeps only segments running that way; `onLoad`
  is called when a missing cell comes in), `cellsNear`, `abbr` ("West 4th Avenue" → "W 4th Ave").

## Shared between plugins

- **Tide** (`plugins/weather`, `tides.js`): `city.tide = { height, level, rate, rising, next, live, source }`: `height` in metres above chart datum at Vancouver (CHS station 07735; 0 the lowest tides, 5 the highest), `level` what it makes of `city.sea.level`, `rate` in metres an hour (positive: the flood), `rising` (bool) and `next` (`{ high, t, height }`: the next high or low water, `t` in ms), all three `null` when the viewer set the tide by hand, `live` (the real tide now, not a picked time or height), `source` `'chs'` (the Hydrographic Service's predictions plus the gauge's current surge) or `'harmonic'` (the built-in approximation, offline). `city.on('tide', level)` fires when the sea moves (about once a minute at mid tide). Fishing, beach finds: read `city.tide.height` and `rising`.
- **Weather** (`plugins/weather`): `city.weather = { kind, intensity, isNight, hour, live, wind, atmosphere }`, re-emitted
  as `'weather'` on change. `wind` is `[x, z]` m/s (towards); `atmosphere = { horizon, zenith, fogNear, fogFar }` (hex
  colours, metres) is the street-level look a plugin with a perspective camera applies as its sky gradient and
  `THREE.Fog` (`core/play.js` `streetSky` does it, bringing the far end in to the quality tier's `view`: 24 km on High
  in clear air, where the mountains stand in the haze, 2.4 km on Low; fog and rain close in to a few hundred metres;
  `fogNear` can be below zero: three.js fades fog in with a smoothstep, so that veils the middle
  distance in fog and rain). Under such a camera the weather plugin draws, by itself: a sky dome in `city.scene`
  (inside the camera's far plane, only where nothing else is; its horizon follows `scene.fog.color`; it fades in as
  the camera's `fov` passes 14°–40°, so a dive from the map looks like the map first) with the sun or moon and
  stars, drifting clouds or a low deck, and lightning bolts; rain and snow as a world-space volume around the camera
  with ripples that stay where they landed (a pool recycled around `city.player`, on the ground, the deck or `city.sea.surfaceAt`); the scene lit up in lightning. The map view keeps its screen-space layer.
  Both views get wet or snowy ground through `city.surface`.
- **Traffic** (`plugins/life`): `city.traffic.nearby(x, z, r)` → `[{ id, x, y, z, heading, length, width, speed }]`
  (forward = `(sin heading, 0, cos heading)`), `city.traffic.setObstacle(id, obj | null)` (a player's vehicle or walker
  `{ x, z, heading, length, width, speed, y }` that cars brake for; see Traffic below), `city.traffic.bump(id, impulse, shove)` (a car was hit; `shove`: metres it is knocked aside),
  `city.traffic.people(x, z, r, out)` and `city.traffic.poles(x, z, r, out)` (the people and the traffic signal poles
  there), `city.traffic.knock(id, dx, dz, speed)` (a person was bumped into: they stumble, or fall over and get up).
- **The player** (`plugins/drive`, `plugins/sail`): while the user drives, walks, hikes, drives a bus or sails, `city.player = { mode: 'car' |
  'foot' | 'bus' | 'boat', x, y, z, heading, speed, colour, vehicle: 'van' | 'bus' | 'boat' | 'taxi', tunnel: true while in a tunnel }` (a Rush Fare cab is mode `'car'`) (updated every frame, read it when you
  need it), else `null`; `'player'` is emitted on enter, leave and car ⇄ foot. `city.models.van(colour)`,
  `city.models.person(colour)`, `city.models.bus()` (a 12 m city bus, its middle at the origin) and `city.models.boat(colour)` return the same low-poly models (forward −z, origin on the
  ground or the waterline; `update(dt, speed)` runs the walk cycle or bobs the boat), so other players look alike.
  They are built with `core/kit.js`, a small kit for flat-shaded low-poly models (bevelled profiles, boxes,
  rods, wheels merged into one geometry with vertex colours) and their shared look (`shaded(material)`: a little
  darker towards the ground, a cool rim light); the life plugin's street-level cars, people and signals use it too.
  The drive plugin publishes its van and walker with `setObstacle('player-van' | 'player-walker', …)` and collides
  with `city.traffic.nearby` and, when present, `city.multiplayer.nearby(x, z, r)` (same shape).
- **Ships** (`plugins/ships`): `city.ships.nearby(x, z, r)`, the vessels within `r` metres of their hull, in the
  shape of `city.traffic.nearby` (anchored ones with speed 0). The sail plugin bumps into them.
- **The sea while sailing** (`plugins/sail/water.js`): the sail plugin swaps the flat sea within a kilometre of the boat
  for a wave surface driven by the wind (`city.surface.seaHole`); `city.player.y` rides the waves. Its grid size follows
  `city.quality.tier` (`'low'`, and phones: a coarser grid); a tier can set its own as `tier.sea = { n, glints }` (grid
  vertices a side, sun glints on or off).
- **Bridge piers** (`plugins/landmarks`): `city.landmarks.piers`, a flat array of boxes standing in the water,
  `x, z, half length, half width, rot` each (the long axis is `(cos rot, −sin rot)` in x / z).
- **A game on screen**: a plugin that takes over the screen with its own camera and controls adds the classes
  `dlv-on` (and `dlv-touchy` with on-screen touch controls) to `document.body`: the toolbar steps aside and the chat
  button, the music player and toasts make room for the controls. On phones a floating ⋯ (the sheet, see `inMenu`)
  sits at the top right, 84 px in from the edge: keep your Back to map button in the 78 px to its right.

## Progress: cash, XP, levels, collectibles, dailies, leaderboards

`plugins/progress` ties the modes together and publishes `city.progress`. It can be switched off, so always call it
as `city.progress?.…` (it is there before any game can start: plugins load in `index.json` order, and it never
throws). Everything is kept in `localStorage` (`progress.v1`); no accounts. **This contract is stable.**

- `city.progress.award(kind, amount = 0, meta = {})` → `{ cash, xp, level }`. The player earned something: `amount`
  dollars of cash (0–5000 a call, clamped) and as much XP (or `meta.xp`). `kind` is a short lowercase name of what was
  done; each call also counts as the stats `kind` (+1) and `kind.cash` (+amount), which the daily challenges read.
  Use these kinds where they fit (anything else works too and just pays): `delivery` (one parcel dropped off),
  `fare` (one Rush Fare passenger dropped off), `bus` (one bus stop served), `sail` (a sight collected, a buoy race
  finished), `hike` (a trail or summit finished), `fish` (a fish landed), `crab` (a trap hauled and sorted), `stunt` (a jump, drift, near miss, combo: small amounts), `pet` (a dog petted on foot).
  `meta`: `{ xp, label, score, board, quiet }`. `label` is the toast text (default: none for under $20, else
  `+$amount`); `quiet: true` never toasts (use it for a stream of small awards; awards that do toast add up in one pop while it is on screen);
  `score` (with optional `board`, default `kind`) also reports a finished run, see `score()`.
  Award when the thing happens, not per frame: at most a few calls a second.
- `city.progress.run(board)` → a ticket `{ board, n, live }`. Call it **when a scored run starts** (delivery: first pickup,
  taxi: "Go!", bus: shift start, sail/dock: `startRace`, a per-day board like `d-dash`: "Go"). The live server starts its own
  clock for that board and answers `{t:'ticket', board, n}` (`n` fills in a moment later, `live` is false offline). One
  ticket per board; a new `run` replaces it; single use.
- `city.progress.ghost(board)` → Promise of `{ name, v, pts: [[x, z, heading], …] }` (a sample a second, multiplayer world
  x, z and heading) for today's best run of a per-day board, or `null` (none, offline).
- `city.progress.score(board, value, { ticket, ghost })` → `true` when it is the player's best. A finished run's score for the
  leaderboard `board` (`[a-z][a-z0-9-]{0,15}`; in use: `delivery` cash in one shift, `taxi` fares in one Rush Fare run,
  `bus` a bus shift's score, `sail` a race's points, `hike` metres climbed in one hike, `fish` the biggest fish in mm; new ones just appear in the
  panel). An integer 0–10 000 000, **higher is better** (for a time, pass points that fall with the seconds). Call it
  once, when the run ends. The best is kept locally. With a ticket (`run()` before it, or `opts.ticket`) the run is sent to the live
  server with its `n`; without one (offline, or `run()` was never called) it stays local, except `fish`, which needs none. The server
  checks the ticket (below). `ghost` (per-day boards only, `d-*`): `[[x, z, heading], …]` one sample a second, at most 241; it is
  uploaded only when the board then shows this run as the day's best. The Top tab shows Today / All-time for `d-*` boards, the
  player's own row, and unverified rows (old pages, no ticket) dimmed below the verified ones.
  Give your results card the attribute `data-results`: the first score posted under a generated name ("Heron 44")
  adds one line there offering to choose a username (`city.multiplayer.profile()`; `.chosen` says whether one is set).
  The username prompt never opens by itself during play: the chat, the progress panel and that line offer it.
- `city.progress.stat(name, delta = 1)` → the new lifetime total. A counter of your own (`'taxi.combo'`,
  `'sail.gybes'`); totals show in the panel when a daily challenge or unlock uses them. Distances are counted for you
  from `city.player` (`km.car`, `km.bus`, `km.foot`, `km.boat`, and `climb` in metres on foot): don't report those.
- `city.progress.unlocked(id)` → boolean. Ids are `slot:name`: `van:<name>` (van colours), `horn:<name>`,
  `boat:<name>` (hull colours), `shirt:<name>` / `pants:<name>` / `cap:<name>` (the courier's clothes on foot), `rod:<name>`, `lure:<name>`, `trap:<name>` (fishing gear, `plugins/fish/rules.js`), `cab:<index>` (Rush Fare cabs, the index into `CABS`; the garage's Start button asks). Unknown ids are unlocked
  (`true`), so gating by an id the progress plugin doesn't know never locks anyone out; the basic modes are never
  gated.
- `city.progress.choice(slot)` → what the player picked for `'van' | 'horn' | 'boat' | 'shirt' | 'pants' | 'cap' | 'rod' | 'lure' | 'trap'` in the panel: `{ id, name,
  value }` (`value`: a CSS colour for `van` / `boat` / `shirt` / `pants` / `cap`, the horn's oscillator frequencies in Hz for `horn`), or `null` for the default. Read it
  when the game starts (and on `'progress:choice'`).
- `city.progress.level`, `.xp`, `.cash`, `.stats` (read-only snapshot values).
- Events on `city.on`: `'progress:award'` `({ kind, amount, xp, meta })`, `'progress:level'` `(level)`,
  `'progress:unlock'` `({ id, name })`, `'progress:collect'` `({ id, name, area })`, `'progress:choice'` `(slot)`.

Collectibles (the hidden maple leaves all over the map) are picked up by `city.player` coming within a few metres,
in any mode: games need to do nothing for them. Runs and scores go to the live server as `{t:'run', board}` →
`{t:'ticket', board, n}` and `{t:'score', board, v, n}` through `city.multiplayer.send`, and come back from `GET /live/boards`
(`{day, boards: {board: [{name, chosen, v, ok}]}, all: {…}}`: `boards` is today's for `daily` and `d-*`, all-time for the rest;
`all` every all-time board; `ok: false` = unverified) (server/src/world.rs, `RULES`). The server drops, silently, a score that is
over the board's max, has no ticket (or a spent, stale, wrong-`n` one; a missing ticket is accepted as unverified until the
server runs with `REQUIRE_TICKETS=1`), came sooner than the board's minimum after its ticket, or is more than the board pays
for that long: `delivery` 120 s, max 1500, ≤ 8/s; `taxi` 45 s, 5000, ≤ 6/s + 50; `bus` 120 s, 1000; `sail` 60 s, 2000; `dock` 20 s,
2000; `hike` 60 s, 1200, ≤ 1.2/s; `d-dash` (v = 600000 − ms) 40 s, ≤ 602000 − 1000·elapsed; `fish` max 4000, `daily` max
3 999 999 with v % 10⁶ ≤ 20 000: no ticket. Other boards: max 100 000, unverified. A new scored board = a `RULES` row. Ghosts:
`POST /live/ghost?board=d-dash` (header `x-token`, binary body, see `ghost_ok`; only the day's verified top score's owner, one a
30 s per address) and `GET /live/ghost?board=` (`x-name` percent-encoded, `x-v`; 404 when none). Check: `node tools/boards_check.mjs`.

## Fishing

`plugins/fish` (fishing and crabbing on foot at any water's edge, trolling under sail) publishes `city.fishing =
{ busy, active, spots }`: `busy` while the walker has a rod or a trap rope in hand (the drive plugin holds the walker
still: its one hook), `active` while a line is out (also from the boat), `spots` the named places (`{ id, name, kind,
water, x, z }`). It reads `city.player`, `tile.water`, `city.weather` and `city.progress`, and the tide from `city.tide`
when a plugin publishes one: `{ height (metres above chart datum), rate (metres an hour, + rising) }` (`level` is read
as `height`; without it a four-constituent stand-in in `rules.js`). Its rules (`rules.js`: what bites by water, season,
tide, hour, weather, lure and cast; the reel fight; the crab trap and gauge) have no three.js or DOM:
`node tools/fish_check.mjs` runs them, checks every spot is at the water's edge and walkable, and plays a catch and a haul.

## Traffic

The life plugin publishes `city.traffic` when it starts and emits `'traffic:ready'` with it, so a game can bump
into the simulated cars and have them brake for the player. Check it exists (or listen for the event): without
the life plugin there is none. Positions are three.js world coordinates; `heading` is the yaw, the forward vector
being `(sin(heading), 0, cos(heading))`.

- `city.traffic.nearby(x, z, r)`: the cars within `r` metres, `[{ id, x, y, z, heading, length, width, speed }]`
  (metres, m/s), where they were last drawn. Cheap enough to call every frame; empty while traffic is hidden (zoomed
  out, switched off, tab hidden).
- `city.traffic.setObstacle(id, { x, z, heading, length, width, speed, y })`: something the player drives or
  walks. Cars treat it as a car they must never drive into: they follow it in the lane it is in (every lane or
  junction path that passes within 1.5 m of its outline), pass it by changing lanes and don't enter a junction it
  blocks; people step around it, and wait at the kerb while a vehicle (anything 2 m long or more) stands on the
  crossing ahead of them or will pass over it within four seconds at its speed. `y` (optional, its height) limits it to lanes at that level, so a van on a
  bridge deck leaves the street below alone. Call it as often as you like (it reaches the simulation at most 10
  times a second); `setObstacle(id, null)` removes it. Within 250 m of an obstacle no car appears or vanishes: cars
  come and go out of sight (one reaching a dead end in sight waits there).
- `city.traffic.bump(id, impulse, shove = 0)`: the player hit car `id`; it stops for a few seconds, then drives on. With
  `shove` it is knocked that many metres to its right (negative: left) and eases back into its lane (the taxi game's cabs).
- `city.traffic.people(x, z, r, out = [])`: the people on foot within `r` metres (walking, waiting, on benches; not the
  cyclists), `[{ id, x, y, z, heading }]` (they face `(sin heading, 0, cos heading)`). Empty while people are hidden
  (zoomed out, switched off). The array `out` is cleared and filled with objects that are reused on the next call, so
  asking every frame makes no garbage: read them right away. The page copies people out of the simulation only while
  someone has asked in the last two seconds.
- `city.traffic.dogs(x, z, r, out = [])`: the dogs within `r` metres, `[{ id, x, y, z, heading }]`, reused like
  `people()`: `x, y, z` is where the dog itself stands (on its lead, a metre ahead of its walker), `id` its walker's
  id in `people()` (so the walker can be found, or stopped with `knock`). Their walker may be walking, waiting or sitting on a bench; empty while
  people are hidden.
- `city.traffic.benches(x, z, r, out = [])`: the benches within `r` metres, `[{ id, x, y, z, heading }]`, reused the
  same way: `x, y, z` the middle of the bench on the ground (the seat is 0.45 m up), `heading` the way someone sitting
  on it faces (`(sin heading, 0, cos heading)`, towards the path). Two seats, 0.45 m either side of the middle along
  the bench (`(cos heading, 0, -sin heading)`); a seat is taken when `people(x, z, 0.4)` at it returns someone. `id`
  is an index that changes when the street network around the player is rebuilt: look benches up by position.
- `city.traffic.poles(x, z, r, out = [])`: the traffic signal poles within `r` metres, `[{ x, y, z, r }]` (`y` the foot,
  `r` the pole's radius), reused the same way.
- `city.traffic.knock(id, dx, dz, speed)`: the player bumped into person `id`, pushing towards `(dx, dz)` at `speed` m/s:
  under 1 m/s a pat (they stop for two seconds and turn to it, and their dog wags its tail: petting it), a stumble at a walk, faster a fall onto their back (facing what hit them); they get up after a few seconds and walk
  on. People also hop out of the way of an obstacle coming at them faster than 3 m/s, when they can.
