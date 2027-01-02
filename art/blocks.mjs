// node art/blocks.mjs   draws the five blocks of the loading screen and puts them into public/index.html (between the
// "blocks" comments): 2:1 isometry like the city's default view, flat colours lit from the south-west, ink outlines.
// A block is 10 x 10 units: x runs to the lower right, y to the lower left, z up.
import { readFileSync, writeFileSync } from 'node:fs'
const INK = '#14202a', n = (v) => +v.toFixed(1)
const P = (x, y, z = 0) => [Math.round((x - y) * 12), Math.round((x + y) * 6 - z * 14.7)]
const shade = (hex, f) => '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * f))).toString(16).padStart(2, '0')).join('')
const rel = (pts) => pts.map((p, i) => (i ? [p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]] : p)).map(([a, b], i) => `${i ? (i > 1 && a >= 0 ? ' ' : '') : 'M'}${a}${b < 0 ? '' : ' '}${b}${i || pts.length < 2 ? '' : 'l'}`).join('') // whole units and steps from point to point: half the bytes
const d = (pts) => rel(pts) + 'z', line = (pts) => rel(pts.map((p) => P(...p)))
const poly = (pts, fill, more = '') => `<path fill="${fill}"${more} d="${d(pts.map((p) => P(...p)))}"/>`
const flat = (pts, fill) => poly(pts, fill, ' stroke="none"') // paint on the ground: no outline
const rect = (x, y, w, l, fill, z = 0) => flat([[x, y, z], [x + w, y, z], [x + w, y + l, z], [x, y + l, z]], fill)
const ink = (pts, w = 1, c = INK) => `<path fill="none" stroke="${c}" stroke-width="${w}" d="${line(pts)}"/>`
function box(x, y, z, w, l, h, c, { top = shade(c, 1.1), floors = 0, glass = '' } = {}) {
  const X = x + w, Y = y + l, Z = z + h
  let s = poly([[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]], c) + poly([[X, Y, z], [X, y, z], [X, y, Z], [X, Y, Z]], shade(c, 0.72)) + poly([[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], top)
  if (floors) { // window bands, drawn as one path
    let p = ''
    for (let k = z + floors; k < Z - 0.2; k += floors) p += line([[x + 0.25, Y, k], [X - 0.25, Y, k]]) + line([[X, Y - 0.25, k], [X, y + 0.25, k]])
    s += `<path fill="none" stroke="${glass || shade(c, 0.5)}" stroke-width="${glass ? 3 : 1.6}" opacity=".${glass ? 8 : 5}" d="${p}"/>`
  }
  return s
}
const gable = (x, y, w, l, h, r, c, roof) => box(x, y, 0, w, l, h, c) + // the ridge along x
  poly([[x + w, y, h], [x + w, y + l, h], [x + w, y + l / 2, h + r]], shade(c, 0.72)) + poly([[x, y + l, h], [x + w, y + l, h], [x + w, y + l / 2, h + r], [x, y + l / 2, h + r]], roof) + poly([[x, y, h], [x + w, y, h], [x + w, y + l / 2, h + r], [x, y + l / 2, h + r]], shade(roof, 0.8))
const disc = ([x, y], r) => `M${n(x - r)} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0-${2 * r} 0`
const tree = (x, y, r, c) => { const [a, b] = P(x, y, 0.35 + r / 14); return ink([[x, y], [x, y, 0.5]], 2, '#4b3626') + `<path fill="${shade(c, 0.72)}" d="${disc([a, b], r)}"/><path fill="${c}" stroke="none" d="${disc([a - 1, b - 1], n(r * 0.68))}"/>` }
const fir = (x, y, h, c = '#2c6b3a') => { const [a, b] = P(x, y), t = P(x, y, h), w = h * 3.1; return `<path fill="${c}" d="${d([[Math.round(a - w), b - 3], [a, b], t])}"/><path fill="${shade(c, 0.62)}" d="${d([[Math.round(a + w), b - 3], [a, b], t])}"/>` }
const slab = (top, side = '#9a8b74', x = 0, w = 10) => box(x, 0, -1.5, w, 10, 1.5, side, { top })
const sea = (x = 0, w = 10) => box(x, 0, -1.5, w, 10, 1.15, '#1d7fae', { top: '#1778a8' })
const sorted = (list) => list.sort((a, b) => a[0] - b[0]).map((o) => o[1]).join('')

// ---------- the North Shore: a mesh of triangles, as LiDAR gives it ----------
function terrain() {
  const H = [ // heights at the grid's corners, from the back to the front
    [3.4, 5.2, 4.6, 3.6, 3.8, 2.2, 0],
    [5.0, 7.6, 5.4, 4.4, 5.6, 2.6, 0],
    [4.2, 5.6, 4.0, 3.0, 3.6, 1.6, 0],
    [3.8, 6.4, 3.4, 1.4, 1.5, 0.7, 0],
    [4.4, 4.2, 2.0, 0.9, 0.5, 0.2, 0],
    [2.2, 1.9, 0.8, 0.3, 0.1, 0, 0],
    [0, 0, 0, 0, 0, 0, 0]]
  const sun = [-0.35, 0.62, 0.7], k = 9 / 6, tri = []
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
    const c = (a, b) => [a * k, b * k, H[a][b]]
    for (const t of [[c(i, j), c(i + 1, j), c(i, j + 1)], [c(i + 1, j), c(i + 1, j + 1), c(i, j + 1)]]) {
      const [a, b, e] = t, u = b.map((v, q) => v - a[q]), v = e.map((w, q) => w - a[q]), N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...N)
      const lit = Math.round((0.62 + 0.5 * Math.max(0, N.reduce((s, w, q) => s + w * sun[q], 0) / l)) * 14) / 14, z = (a[2] + b[2] + e[2]) / 3
      const col = z > 4.9 ? '#eef4f7' : z > 3.7 ? '#94989b' : z > 2.6 ? '#3f7a46' : z > 0.25 ? '#4f9340' : '#6fb144'
      tri.push([a[0] + a[1] + b[0] + b[1] + e[0] + e[1], poly(t, shade(col, lit))])
    }
  }
  const firs = [[7.3, 3.2, 1.3], [6.6, 4.6, 1.5], [7.8, 1.6, 1.2], [5.4, 6.4, 1.4], [4.2, 7.4, 1.3], [6.4, 6.3, 1.2], [2.2, 8.2, 1.2], [8.3, 4.8, 1.1], [3.2, 8.6, 1.1], [7.5, 6.8, 1.2]].map(([x, y, h]) => [x + y, fir(x, y, h)])
  return slab('#6fb144') + `<g stroke-width=".7">${sorted(tri)}</g>` + sorted([...firs, [16.8, gable(8.2, 7.6, 1, 0.9, 0.5, 0.45, '#e9e2d2', '#b4523c')], [17, gable(6.9, 8.3, 1, 0.9, 0.5, 0.45, '#dfe6ea', '#5b6b7a')], [13, gable(4.4, 8.5, 1, 0.9, 0.5, 0.45, '#f0dcb0', '#7a4a3a')]])
}

// ---------- streets, and a bridge over the narrows ----------
function streets() {
  const G = '#5aa04f', lamp = (x, y) => ink([[x, y], [x, y, 1]], 1.3)
  const cable = (y) => { const p = []; for (let x = 3.3; x <= 6.71; x += 0.34) p.push([x, y, 2.3 + 4.1 * ((x - 5) / 1.7) ** 2]); return ink([[0.6, y, 1.5], ...p, [9.4, y, 1.5]], 1.8, '#2f6a50') + `<path fill="none" stroke="#2f6a50" stroke-width=".8" d="${p.map((q) => line([q, [q[0], y, 1.5]])).join('')}"/>` }
  const leg = (x, y) => box(x - 0.16, y - 0.16, -0.35, 0.32, 0.32, 6.8, '#4f9a75')
  const car = (x, y, c, z = 1.5) => box(x, y, z, 0.75, 0.4, 0.3, c) + box(x + 0.15, y + 0.05, z + 0.3, 0.42, 0.3, 0.2, '#cfe3ea')
  const land = (x) => slab('#8ec45a', '#9a8b74', x, 3) + rect(x + 1, 0, 1, 10, '#4a505a') + `<path fill="none" stroke="#f2c94c" stroke-width="1" stroke-dasharray="5 5" d="${line([[x + 1.5, 0], [x + 1.5, 10]])}"/>`
  const deck = box(0, 4.2, 1.1, 10, 1.6, 0.4, '#8b9199', { top: '#4a505a' }) + `<path fill="none" stroke="#fff" stroke-width="1" stroke-dasharray="6 6" d="${line([[0, 5, 1.5], [10, 5, 1.5]])}"/>`
  const pier = (x) => box(x, 4.7, 0, 0.5, 0.6, 1.1, '#a9a69c')
  return land(0) + sea(3, 4) + land(7) +
    [[0.5, 0.7], [2.5, 1.6], [0.5, 2.6], [7.5, 0.8], [9.5, 1.7], [9.5, 3.2], [7.5, 2.4]].map(([x, y], i) => tree(x, y, 6, [G, '#e08a2e', '#c9402f'][i % 3])).join('') + lamp(2.2, 3) + lamp(9.2, 2.4) +
    pier(0.7) + pier(2.3) + pier(7.6) + pier(9.1) + leg(3.3, 4.15) + leg(6.7, 4.15) + cable(4.2) + deck + car(1.2, 4.4, '#f2c230') + car(4.6, 5.3, '#d9503f') + car(7.6, 4.4, '#f4f4f0') + car(5.6, 4.4, '#3f79b5') +
    leg(3.3, 5.85) + leg(6.7, 5.85) + ink([[3.3, 4.15, 6.3], [3.3, 5.85, 6.3]], 3, '#3d7d60') + ink([[6.7, 4.15, 6.3], [6.7, 5.85, 6.3]], 3, '#3d7d60') + cable(5.8) +
    car(1.1, 7.4, '#4aa3a0', 0) + sorted([[7, gable(0, 6.5, 0.9, 1.2, 0.8, 0.5, '#ece4d4', '#a8503c')], [8.5, tree(0.5, 8.6, 7, G)], [9, tree(2.5, 7, 6, '#e08a2e')], [11.4, tree(2.5, 9, 7, '#5aa04f')], [14, gable(7, 6.6, 0.9, 1.1, 0.8, 0.5, '#dfe6ea', '#5b6b7a')], [16, tree(7.5, 8.7, 7, '#c9402f')], [15.8, tree(9.5, 6.8, 6, G)], [18.4, tree(9.5, 8.9, 7, '#e0a52e')]])
}

// ---------- downtown ----------
function towers() {
  const glass = (x, y, w, l, h, c, g) => box(x, y, 0, w, l, h, c, { floors: 0.62, glass: g }) + box(x + w * 0.28, y + l * 0.28, h, w * 0.44, l * 0.44, 0.5, '#c9d2d4')
  const hotel = box(0.5, 5.9, 0, 3.4, 3, 3.6, '#d9cbb2', { floors: 0.6 }) + poly([[0.5, 8.9, 3.6], [3.9, 8.9, 3.6], [2.2, 7.4, 6]], '#63bfa4') + poly([[3.9, 8.9, 3.6], [3.9, 5.9, 3.6], [2.2, 7.4, 6]], '#3f8d79')
  const site = [0, 1, 2, 3].map((k) => box(6, 6, k * 1.1, 2.6, 2.6, 0.25, '#c8c2b6') + (k < 3 ? [[6.1, 8.3], [8.3, 8.3], [8.3, 6.2], [7.2, 8.3], [8.3, 7.2]].map(([x, y]) => box(x, y, k * 1.1 + 0.25, 0.22, 0.22, 0.85, '#b0a999')).join('') : '')).join('')
  const mast = ink([[9.2, 7.4], [9.2, 7.4, 11]], 6) + ink([[9.2, 7.4], [9.2, 7.4, 11]], 3.6, '#f0822d') + box(8.9, 7.1, 10.6, 0.6, 0.6, 0.7, '#f4b13c')
  return slab('#c3c0b7', '#8d8a84') + rect(4.4, 0, 1.2, 10, '#4a505a') + rect(0, 4.4, 10, 1.2, '#4a505a') + `<path fill="none" stroke="#f2c94c" stroke-width="1" stroke-dasharray="5 5" d="${line([[5, 0], [5, 10]]) + line([[0, 5], [10, 5]])}"/>` +
    sorted([[1, glass(0.6, 0.6, 2.2, 2.2, 11.4, '#a9d3da', '#5d98aa')], [4, box(2.9, 1.2, 0, 1.2, 2.8, 4.4, '#a9513d', { floors: 0.62 })], [4.2, tree(0.8, 3.7, 6, '#e08a2e')], [4.5, tree(2, 3.8, 6, '#5aa04f')],
      [7, glass(6, 0.5, 1.9, 1.9, 9.6, '#7fb0cf', '#416f95')], [9.5, glass(7.4, 2.5, 2, 1.6, 7, '#e6ddcb', '#a3937a')], [10, box(5.9, 2.9, 0, 1.3, 1.2, 2.4, '#b9624a', { floors: 0.6 })],
      [9, hotel], [14, site], [16.6, mast], [13.4, tree(3.9, 9.5, 5, '#c9402f')], [10.2, tree(0.6, 9.5, 5, '#5aa04f')], [18, tree(9.5, 9.3, 6, '#5aa04f')], [15.5, tree(6.1, 9.4, 6, '#e0a52e')], [12, box(4.7, 7, 0, 0.45, 0.8, 0.45, '#f4f4f0')], [11.8, box(7.2, 4.6, 0, 0.9, 0.45, 0.45, '#d9503f')]])
}
// its crane's jib, a picture of its own so that it can turn about the mast
const jib = () => { const z = 11.2, [cx, cy] = P(9.2, 7.4, z)
  return `<svg class="jib" style="left:${n((cx - 90 + 124) / 2.48)}%;top:${n((cy - 30 + 200) / 3.46)}%" viewBox="${n(cx - 90)} ${n(cy - 30)} 180 80"><g transform="translate(${cx} ${cy})" fill="none" stroke-linecap="round"><path stroke="${INK}" stroke-width="5.5" d="M-34 0H84"/><path stroke="#f0822d" stroke-width="3" d="M-34 0H84"/><path stroke="${INK}" stroke-width="1.2" d="M0-20L84-2M0-20L-34-2M0 0V-20M62 2V13"/><path fill="#8b9199" stroke="${INK}" stroke-width="1.3" d="M-36-1h15v11h-15z"/><path fill="#c9402f" stroke="${INK}" stroke-width="1.3" d="M53 13h18v5H53z"/></g></svg>` }

// ---------- Stanley Park, more or less ----------
function park() {
  const firs = [], S = [[0.8, 0.8, 4.6], [2.2, 0.7, 4], [3.6, 0.9, 3.6], [0.7, 2.3, 4.2], [2, 2, 4.9], [5, 0.8, 3.2], [0.8, 3.8, 3.5], [3.3, 2.3, 3.7], [6.4, 0.9, 2.9], [2.1, 3.5, 3.4], [0.8, 5.2, 3], [7.7, 1, 2.6], [4.7, 2.2, 2.9]]
  for (const [x, y, h] of S) firs.push([x + y, fir(x, y, h, (x * 10) % 3 > 1.4 ? '#2c6b3a' : '#37794a')])
  const C = ['#e08a2e', '#c9402f', '#5aa04f', '#e0b52e', '#6bb04a'], T = [[6.2, 2.4, 8], [7.8, 2.6, 7], [2.2, 5.2, 8], [3.7, 3.9, 9], [5.3, 3.7, 7], [0.9, 6.7, 7], [2.3, 6.9, 7], [7.5, 4.1, 8], [0.9, 8, 6]]
  const light = box(7.7, 7.7, 0, 0.9, 0.9, 2.3, '#f6f4ee') + box(7.68, 7.68, 1, 0.94, 0.94, 0.5, '#d9463a') + box(7.5, 7.5, 2.3, 1.3, 1.3, 0.16, '#d9463a') + box(7.85, 7.85, 2.46, 0.6, 0.6, 0.6, '#ffe08a') + poly([[7.75, 8.55, 3.06], [8.55, 8.55, 3.06], [8.15, 8.15, 3.6]], '#d9463a') + poly([[8.55, 8.55, 3.06], [8.55, 7.75, 3.06], [8.15, 8.15, 3.6]], '#9c2f27')
  return slab('#7cba4b') + rect(9, 0, 1, 10, '#e2d3ad') + rect(0, 9, 10, 1, '#e2d3ad') + rect(8.4, 0, 0.6, 9, '#c9c6bd') + rect(0, 8.4, 9, 0.6, '#c9c6bd') +
    poly([[3.6, 5.6], [5, 5], [6.7, 5.3], [7, 6.5], [5.7, 7.3], [4.1, 7.1]], '#2a8dbb') + sorted([...firs, ...T.map(([x, y, r], i) => [x + y, tree(x, y, r, C[i % 5])]), [15.6, light]])
}

// ---------- a marina ----------
function marina() {
  const WOOD = '#c9a877'
  const boat = (x, y, c, sail) => { const z = -0.35, t = -0.02, H = [[x, y], [x + 1.25, y], [x + 1.8, y + 0.32], [x + 1.25, y + 0.64], [x, y + 0.64]] // the bow to +x
    return poly([[...H[4], z], [...H[3], z], [...H[3], t], [...H[4], t]], c) + poly([[...H[3], z], [...H[2], z], [...H[2], t], [...H[3], t]], shade(c, 0.75)) + poly(H.map((p) => [...p, t]), '#f3eee2') +
      (sail ? ink([[x + 0.8, y + 0.32], [x + 0.8, y + 0.32, 3]], 1.4) + poly([[x + 0.72, y + 0.32, 0.45], [x - 0.15, y + 0.32, 0.45], [x + 0.72, y + 0.32, 2.8]], sail) + poly([[x + 0.9, y + 0.32, 0.35], [x + 1.7, y + 0.32, 0.1], [x + 0.9, y + 0.32, 2.3]], '#fff') : box(x + 0.3, y + 0.12, t, 0.6, 0.4, 0.35, '#dbe8ec')) }
  const finger = (x) => box(x, 2, -0.35, 0.5, 6.6, 0.22, WOOD)
  const ferry = box(5.9, 8.2, -0.35, 1.9, 0.8, 0.35, '#2f6fb0') + box(6.1, 8.3, 0, 1.4, 0.6, 0.45, '#f6f4ee', { floors: 0.25, glass: '#4f7f96' }) + box(6, 8.25, 0.45, 1.6, 0.7, 0.12, '#f2c230')
  const B = [[1.5, 3, '#f6f4ee', '#f08a3c'], [1.5, 4.9, '#d9503f', ''], [1.5, 6.6, '#f6f4ee', '#ffffff'], [4.4, 2.8, '#3f79b5', ''], [4.4, 4.4, '#f6f4ee', '#f2c230'], [4.4, 6.2, '#f6f4ee', ''], [7.4, 3, '#f6f4ee', '#d9503f'], [7.4, 5, '#4aa3a0', '#ffffff'], [7.4, 6.9, '#f6f4ee', '']]
  const spark = `<path fill="none" stroke="#8fd0ea" stroke-width="1.2" stroke-linecap="round" d="${[[0.4, 3.4], [3.2, 8.6], [0.5, 7.6], [9.3, 8.4], [6.3, 7.3], [3.5, 3.6]].map(([x, y]) => line([[x, y, -0.35], [x + 0.45, y - 0.45, -0.35]])).join('')}"/>`
  return sea() + spark + box(0, 0, -0.35, 10, 2, 0.35, '#a9a69c', { top: '#cdc8bb' }) + gable(0.6, 0.3, 3, 1.3, 1.3, 0.8, '#b4523c', '#c9d2d4') + gable(4.4, 0.3, 2.4, 1.3, 1.1, 0.7, '#e8c65a', '#7a8791') + tree(7.6, 1, 7, '#c9402f') + tree(8.9, 1, 7, '#5aa04f') +
    sorted([...[1, 3.9, 6.9].map((x) => [x + 4.2, finger(x)]), ...B.map(([x, y, c, s]) => [x + y + 1.2, boat(x, y, c, s)]), [16.5, ferry]])
}

// ---------- into the page ----------
// each: where it stands (the middle one first, two behind, two in front), how deep it starts (the share of its height)
const PITCH = [132, 66], BLOCKS = [[-1, -1, 62, terrain()], [1, -1, 58, streets()], [0, 0, 88, towers() /* + jib */], [-1, 1, 59, park()], [1, 1, 51, marina()]]
const W = 512, H = 400, TOP = 180 // the whole scene; the middle block's back corner is at (W / 2, TOP)
const html = BLOCKS.map(([i, j, depth, raw], k) => {
  let art = raw // neighbours of one colour become one path
  for (let was; was !== art;) { was = art; art = art.replace(/<path ([^>]*) d="([^"]*)"\/><path \1 d="/g, '<path $1 d="$2') }
  const left = n((W / 2 + i * PITCH[0] - 124) / W * 100), top = n((TOP + j * PITCH[1] - 200) / H * 100)
  return `<div class="blk" style="left:${left}%;top:${top}%;--d:${depth}%"><svg class="ring" viewBox="-124 -200 248 346"><path d="M0 22l120 60L0 142l-120-60z"/></svg><svg class="foam" viewBox="-124 -200 248 346"><path d="M-123 82L0 143.5L123 82"/></svg><div class="cut"><div class="up"><svg viewBox="-124 -200 248 346" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round">${art}</svg>${k === 2 ? jib() : ''}</div></div></div>`
}).join('\n')
const file = new URL('../public/index.html', import.meta.url), page = readFileSync(file, 'utf8')
writeFileSync(file, page.replace(/(<!-- blocks[^>]*-->)[\s\S]*?(<!-- \/blocks -->)/, (_, a, b) => `${a}\n${html}\n${b}`))
console.log(`${html.length} bytes of blocks`)
