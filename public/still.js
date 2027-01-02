// A browser without WebGL gets a picture of the city (art/still.sh renders it with the same code) to drag and zoom like
// a paper map; index.html loads this file instead of main.js. Two sizes: the small one first, the large one once
// somebody zooms in or the screen is big enough to show it. The #X,Y,zoom of a shared link works here too (one that
// shows more than the picture has is the same as none: main.js writes its first view there).
const V = 1, W = 4800, H = 3000, S = 0.2, CX = 12300, CY = 10752 // the picture: its size, and the view it was rendered at (main.js setView)
const TITLE = 'Vancouver rendered still by the same code'
const TEXT = 'Your browser does not have WebGL on, so this map stands still. Open it with WebGL enabled to orbit, tilt, and watch the live three.js city move.'
const ALT = 'A pan-and-zoom daytime or nighttime isometric render of Vancouver built from open data, shown for browsers without WebGL.'
const LABELS = { zoomIn: 'TODO-COPY: zoom in', zoomOut: 'TODO-COPY: zoom out', night: 'TODO-COPY: show the city at night' }
const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`
const SUN = icon('<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>')
const MOON = icon('<path d="M20 14.2A8.3 8.3 0 0 1 9.8 4 8.3 8.3 0 1 0 20 14.2z"/>')

const main = document.querySelector('main'), loading = document.querySelector('#loading'), still = matchMedia('(prefers-reduced-motion: reduce)')
main.tabIndex = 0
main.innerHTML = `<div class="sheet"><div class="day"></div><div class="night"></div></div>
  <section class="note panel"><button type="button" class="note-x" aria-label="Close">×</button><h2>${TITLE}</h2><p>${TEXT}</p></section>
  <div class="zoom panel"><button type="button" data-do="night" aria-label="${LABELS.night}">${MOON}${SUN}</button><button type="button" data-do="out" aria-label="${LABELS.zoomOut}">${icon('<path d="M5 12h14"/>')}</button><button type="button" data-do="in" aria-label="${LABELS.zoomIn}">${icon('<path d="M5 12h14M12 5v14"/>')}</button></div>`
const sheet = main.querySelector('.sheet'), note = main.querySelector('.note'), nightBtn = main.querySelector('[data-do=night]')

// how to get the real thing, in the panel
document.querySelector('#about h2').insertAdjacentHTML('beforebegin', `<h2>Vancouver in code needs WebGL</h2>
  <p>This browser couldn't start 3D graphics (WebGL 2), which the map needs. Usually one of these fixes it:</p>
  <ul>
    <li>Turn on hardware acceleration (Chrome/Edge/Brave: Settings → System; Firefox: Settings → Performance), then restart the browser.</li>
    <li>Update the browser or your graphics drivers, or try a current Chrome, Firefox or Safari.</li>
    <li>Check <a href="https://get.webgl.org/webgl2/" target="_blank" rel="noopener">get.webgl.org/webgl2</a>: if the cube doesn't spin there, WebGL is blocked on this device.</li>
  </ul>`)

// ---------- the pictures ----------
const asked = {}
function picture(part, w) { // the promise of one, decoded and on the map
  return asked[part + w] ||= new Promise((ok) => {
    const p = document.createElement('picture'), img = new Image(W, H)
    p.innerHTML = `<source type="image/avif" srcset="/still/${part}-${w}-v${V}.avif">`
    img.alt = w === 2400 && part === 'day' ? ALT : ''; img.draggable = false; img.decoding = 'async'
    p.append(img); img.src = `/still/${part}-${w}-v${V}.webp`
    const show = () => { sheet.querySelector('.' + part).append(p); p.animate?.([{ opacity: 0 }, { opacity: 1 }], still.matches ? 0 : 300); ok() }
    img.decode().then(show, show)
  })
}
let night = matchMedia('(prefers-color-scheme: dark)').matches, large = false
const part = () => (night ? 'night' : 'day')
function light() { nightBtn.setAttribute('aria-pressed', String(night)); return picture(part(), 2400).then(() => { main.classList.toggle('dark', night); if (large) picture(part(), 4800) }) }
const sharpen = () => { if (!large && goal.k * devicePixelRatio > 2400 / W * 1.15) { large = true; picture(part(), 4800) } }

// ---------- where the map is: k CSS px per picture px, x and y of its corner; `goal` is where it is going ----------
const goal = {}, now = {}
let fit = 0.3, raf = 0
function clamp() {
  goal.k = Math.max(fit, Math.min(1.6, goal.k))
  goal.x = Math.min(0, Math.max(innerWidth - W * goal.k, goal.x)); goal.y = Math.min(0, Math.max(innerHeight - H * goal.k, goal.y))
}
function draw() {
  sheet.style.transform = `translate(${now.x}px, ${now.y}px) scale(${now.k})`
  note.style.transform = main.classList.contains('printed') ? `translate(${now.x + 130 * now.k}px, ${now.y + 1000 * now.k}px) scale(${now.k / fit})` : ''
}
function step() {
  let far = 0
  for (const a of ['k', 'x', 'y']) { const d = goal[a] - now[a]; far = Math.max(far, Math.abs(d) * (a === 'k' ? 1000 : 1)); now[a] += d * 0.22 }
  if (far < 0.3) Object.assign(now, goal)
  draw(); raf = far < 0.3 ? 0 : requestAnimationFrame(step)
}
function go(jump) { clamp(); if (jump || still.matches) { Object.assign(now, goal); draw() } else raf ||= requestAnimationFrame(step) }
function zoom(f, px = innerWidth / 2, py = innerHeight / 2, jump) { // about a point of the screen
  const k = goal.k; goal.k = Math.max(fit, Math.min(1.6, k * f))
  goal.x = px - (px - goal.x) * goal.k / k; goal.y = py - (py - goal.y) * goal.k / k
  go(jump); sharpen()
}
const pan = (x, y, jump) => { goal.x += x; goal.y += y; go(jump) }
function resize() {
  const at = goal.k && { k: goal.k / fit, x: (innerWidth / 2 - goal.x) / goal.k, y: (innerHeight / 2 - goal.y) / goal.k }
  fit = Math.max(innerWidth / W, innerHeight / H) // it always covers the screen
  // the note is printed on the water of English Bay where that leaves it readable and the city in view, else it is a card
  const printed = fit >= 0.29 && innerWidth / fit >= 3000
  main.classList.toggle('printed', printed); note.style.fontSize = printed ? `${fit / 0.3 * 16}px` : ''
  const [X, Y, s] = location.hash.slice(1).split(',').map(Number), px = W / 2 + (X - CX) * S, py = H / 2 + (Y - CY) * S
  const c = at || (s / S > fit * 1.2 && px > 0 && px < W && py > 0 && py < H ? { k: s / S / fit, x: px, y: py } : { k: 1, x: printed ? 0 : 3150, y: 1500 })
  goal.k = c.k * fit; goal.x = innerWidth / 2 - c.x * goal.k; goal.y = innerHeight / 2 - c.y * goal.k
  go(true)
}
resize(); addEventListener('resize', resize)
addEventListener('hashchange', () => { goal.k = 0; resize(); sharpen() })

// ---------- hands on the map: drag, wheel, two fingers, buttons, keys ----------
const held = new Map()
let speed = [0, 0]
const mid = () => { const p = [...held.values()]; return [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length, p[1] ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) : 0] }
sheet.addEventListener('pointerdown', (e) => { if (e.button) return; sheet.setPointerCapture(e.pointerId); held.set(e.pointerId, [e.clientX, e.clientY]); speed = [0, 0]; main.classList.add('held') })
sheet.addEventListener('pointermove', (e) => {
  if (!held.has(e.pointerId)) return
  const a = mid(); held.set(e.pointerId, [e.clientX, e.clientY]); const b = mid()
  speed = [speed[0] * 0.6 + (b[0] - a[0]) * 0.4, speed[1] * 0.6 + (b[1] - a[1]) * 0.4]
  pan(b[0] - a[0], b[1] - a[1], true)
  if (a[2] && b[2]) zoom(b[2] / a[2], b[0], b[1], true)
})
const drop = (e) => { if (held.delete(e.pointerId) && !held.size) { main.classList.remove('held'); if (!still.matches && e.type === 'pointerup') pan(speed[0] * 9, speed[1] * 9) } } // (it glides on a little)
for (const t of ['pointerup', 'pointercancel']) sheet.addEventListener(t, drop)
main.addEventListener('wheel', (e) => { if (e.target.closest('.zoom')) return; e.preventDefault(); zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaMode ? e.deltaY * 33 : e.deltaY)) * (e.ctrlKey ? 0.01 : 0.0022)), e.clientX, e.clientY) }, { passive: false })
const DO = { in: () => zoom(1.6), out: () => zoom(1 / 1.6), night: () => { night = !night; light() } }
main.addEventListener('click', (e) => { DO[e.target.closest('[data-do]')?.dataset.do]?.(); if (e.target.closest('.note-x')) { note.remove(); main.focus() } })
const KEYS = { ArrowLeft: () => pan(140, 0), ArrowRight: () => pan(-140, 0), ArrowUp: () => pan(0, 140), ArrowDown: () => pan(0, -140), '+': DO.in, '=': DO.in, '-': DO.out }
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('#about') || !KEYS[e.key]) return; e.preventDefault(); KEYS[e.key]() })

// ---------- the loading screen goes once the picture is there, as it does for the city ----------
await light()
loaded(1)
loading.classList.add('done'); setTimeout(() => loading.remove(), 800)
if (innerWidth > 700) sharpen() // (phones: when they zoom)
