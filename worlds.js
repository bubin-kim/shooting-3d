// 스테이지 배경. 카메라는 (0, 1.6, 0)에서 -z쪽을 본다.
import { THREE, canvas, grain, std, basic, box, cyl, ball, cap, plane, put, many, group, sign, rng, mergeGeometries, FONT, clamp } from './kit.js?v=3'

const HALF = Math.PI / 2
/** 하늘: 위에서 아래로 색 목록. 그림의 가운데 높이가 지평선 */
function sky(g, stops, o = {}) {
  const t = canvas(2048, 1024, (c, w, h) => {
    const q = c.createLinearGradient(0, 0, 0, h * 0.52), r = rng(o.seed || 5)
    stops.forEach((s, i) => q.addColorStop(i / (stops.length - 1), s)); c.fillStyle = q; c.fillRect(0, 0, w, h)
    if (o.stars) for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(255,255,255,${r() * 0.8})`; c.fillRect(r() * w, r() * h * 0.5, r() * 1.8, r() * 1.8) }
    if (o.moon) {
      const [mx, my, mr, col] = o.moon, m = c.createRadialGradient(mx * w, my * h, mr, mx * w, my * h, mr * 7)
      m.addColorStop(0, col + '88'); m.addColorStop(1, col + '00'); c.fillStyle = m; c.fillRect(0, 0, w, h)
      c.fillStyle = col; c.beginPath(); c.arc(mx * w, my * h, mr, 0, 7); c.fill()
      c.fillStyle = 'rgba(90,90,110,.18)'; for (const [a, b, d] of [[-0.3, -0.2, 0.25], [0.3, 0.25, 0.3], [0.1, -0.5, 0.15], [-0.4, 0.4, 0.16]]) { c.beginPath(); c.arc(mx * w + a * mr, my * h + b * mr, d * mr, 0, 7); c.fill() }
    }
    for (let i = 0; i < (o.clouds || 0); i++) {
      const x = r() * w, y = h * (0.22 + r() * 0.23), s = 16 + r() * 34
      for (let k = 0; k < 16; k++) { const a = x + (r() - 0.5) * s * 7, b = y - r() * s * 0.7, d = s * (0.4 + r() * 0.7), z = c.createRadialGradient(a, b, 0, a, b, d); z.addColorStop(0, (o.cloud || 'rgba(255,255,255,') + '.38)'); z.addColorStop(1, (o.cloud || 'rgba(255,255,255,') + '0)'); c.fillStyle = z; c.fillRect(a - d, b - d, d * 2, d * 2) }
    }
  })
  const m = put(g, new THREE.SphereGeometry(320, 40, 24), basic('#fff', { map: t, side: THREE.BackSide, fog: false }), 0, 0, 0, { cast: false, recv: false })
  m.renderOrder = -5
}
function ground(g, mat, w = 160, d = 160, z = -50) { const m = put(g, plane(w, d).rotateX(-HALF), mat, 0, 0, z, { cast: false }); m.userData.solid = 'dirt'; return m }
const solid = (m, kind = 'dirt') => { m.userData.solid = kind; return m }
/** 풀 포기 */
function tufts(g, n, colors, area, seed = 3, h = 0.16) {
  const r = rng(seed), geo = new THREE.BufferGeometry(), v = []
  for (let i = 0; i < 6; i++) { const a = i * 1.05, x = Math.cos(a) * 0.05, z = Math.sin(a) * 0.05, l = h * (0.6 + (i % 3) * 0.3); v.push(x - 0.013, 0, z, x + 0.013, 0, z, x * 2.4, l, z * 2.4) }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  many(g, geo, std('#fff', 1, { side: 2 }), Array.from({ length: n }, () => [(r() - 0.5) * area[0], 0, area[1] + r() * (area[2] - area[1]), 0.6 + r(), r() * 6, colors[(r() * colors.length) | 0]]), { cast: false })
}
function pines(g, list, col = '#2c5a35') {
  const geo = mergeGeometries([0, 1, 2, 3].map((i) => new THREE.ConeGeometry(1.25 - i * 0.27, 1.7, 9).translate(0, 1.5 + i * 0.95, 0)))
  many(g, geo, std(col, 1), list); many(g, cyl(0.14, 0.2, 1.2, 7).translate(0, 0.5, 0), std('#4a3322', 1), list)
}
function roundTrees(g, list, col = '#4c8a3b') {
  const r = rng(4), geo = mergeGeometries([[0, 2.6, 0, 1.1], [0.7, 2.2, 0.2, 0.8], [-0.7, 2.3, -0.1, 0.85], [0.1, 3.3, 0.1, 0.8], [-0.2, 2.2, 0.7, 0.75]].map(([x, y, z, s]) => { const b = new THREE.IcosahedronGeometry(s, 2), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + Math.sin(p.getX(i) * 7 + p.getY(i) * 9 + p.getZ(i) * 8) * 0.05; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k) } b.computeVertexNormals(); return b.translate(x, y, z) }))
  many(g, geo, std('#fff', 1), list.map((t) => [t[0], t[1], t[2], t[3], t[4] || r() * 6, t[5] || col])); many(g, cyl(0.13, 0.2, 2, 7).translate(0, 1, 0), std('#5a4030', 1), list)
}
/** 앙상한 나무 */
function deadTree(seed) {
  const r = rng(seed), out = []
  const grow = (m, len, rad, n) => {
    out.push(cyl(rad * 0.62, rad, len, 6).translate(0, len / 2, 0).applyMatrix4(m))
    if (!n) return
    for (let i = 0; i < 2 + (r() > 0.6); i++) grow(m.clone().multiply(new THREE.Matrix4().makeTranslation(0, len * (0.75 + r() * 0.25), 0)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((r() - 0.5) * 1.5, r() * 6, (r() - 0.5) * 1.5))), len * (0.6 + r() * 0.2), rad * 0.6, n - 1)
  }
  grow(new THREE.Matrix4(), 1.7, 0.17, 4)
  return mergeGeometries(out)
}
function hills(g, col, z, h, seed, n = 60, w = 260) {
  const r = rng(seed), s = new THREE.Shape(), k = [r() * 9, r() * 9, r() * 9]
  s.moveTo(-w / 2, -4)
  for (let i = 0; i <= n; i++) { const u = i / n; s.lineTo((u - 0.5) * w, h * (0.55 + 0.25 * Math.sin(u * 11 + k[0]) + 0.14 * Math.sin(u * 23 + k[1]) + 0.07 * Math.sin(u * 51 + k[2]))) }
  s.lineTo(w / 2, -4)
  put(g, new THREE.ShapeGeometry(s), basic(col, { fog: false }), 0, 0, z, { cast: false, recv: false })
}
function sun(g, col, i, x, y, z, size = 15, tz = -14) {
  const l = new THREE.DirectionalLight(col, i); l.position.set(x, y, z); l.target.position.set(0, 0, tz); l.castShadow = true
  l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0005; l.shadow.normalBias = 0.03
  Object.assign(l.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 80 })
  g.add(l, l.target); return l
}
const hemi = (g, a, b, i) => g.add(new THREE.HemisphereLight(a, b, i * 1.75))
const lamp = (g, col, i, d, x, y, z) => { const p = new THREE.PointLight(col, i, d, 1.6); p.position.set(x, y, z); g.add(p); return p }
const wood = (base = '#8a6238', rep = [1, 1], n = 6) => canvas(256, 256, (c, w, h) => {
  const r = rng(11); c.fillStyle = base; c.fillRect(0, 0, w, h)
  for (let i = 0; i < n; i++) { const y = i * h / n; c.fillStyle = `rgba(${r() > 0.5 ? '255,220,160' : '40,20,0'},${r() * 0.16})`; c.fillRect(0, y, w, h / n); for (let k = 0; k < 7; k++) { c.strokeStyle = 'rgba(50,25,5,.2)'; c.beginPath(); const u = y + r() * h / n; c.moveTo(0, u); c.bezierCurveTo(w / 3, u + r() * 6 - 3, w / 1.5, u + r() * 6 - 3, w, u); c.stroke() } c.fillStyle = 'rgba(30,14,0,.55)'; c.fillRect(0, y, w, 2) }
}, rep)
const concrete = (c, rep = [6, 6], seed = 4) => grain(c, ['#000', '#fff', '#777'], { n: 1800, max: 9, rep, seed, a: 0.22, extra: (g, w, h, r) => { g.globalAlpha = 0.25; g.strokeStyle = '#000'; for (let i = 0; i < 5; i++) { g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 7; k++) g.lineTo(x += (r() - 0.5) * 70, y += (r() - 0.5) * 70); g.stroke() } g.globalAlpha = 1 } })

const W = {}

// ---------- 표적 모드 ----------
function field(g, evening) {
  sky(g, evening ? ['#2b3f7a', '#6d6fa6', '#e79a78', '#ffd39a'] : ['#2f7fd6', '#7db9ee', '#d8edf9'], { clouds: 11, cloud: evening ? 'rgba(255,205,180,' : undefined })
  hemi(g, evening ? '#ffd9c0' : '#cfe8ff', '#5d7a3a', evening ? 1.1 : 1.5)
  sun(g, evening ? '#ffb978' : '#fff3d8', evening ? 2.6 : 3, evening ? -14 : 9, evening ? 8 : 16, 6, 22, -16)
  hills(g, evening ? '#5b5f7d' : '#7fa7a8', -190, 24, 5); hills(g, evening ? '#46564e' : '#4f8350', -150, 13, 8)
  const lawn = canvas(512, 512, (c, w, h) => { const r = rng(3); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#5fa03a' : '#74b548'; c.fillRect(0, i * h / 8, w, h / 8) } for (let i = 0; i < 9000; i++) { c.fillStyle = r() > 0.5 ? 'rgba(30,70,10,.25)' : 'rgba(200,240,120,.18)'; c.fillRect(r() * w, r() * h, 1.5, 4) } }, [6, 6])
  ground(g, std('#fff', 1, { map: lawn }))
  tufts(g, 2600, ['#6fae42', '#5a9836', '#86c455'], [22, -26, -2.6])
}
W.range = (g) => {
  field(g)
  // 양쪽 관중석과 광고판
  const blue = std('#1f5fc4', 0.6), pale = std('#dfe7ee', 0.6), seats = []
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) { put(g, box(1, 0.5, 34), pale, s * (13.5 + i), 0.5 + i * 0.55, -23); for (let k = 0; k < 42; k++) seats.push([s * (13.4 + i), 0.95 + i * 0.55, -7 - k * 0.8, 1, 0, (k + i) % 9 ? '#2468d2' : '#f2f5f8']) }
    put(g, box(5.6, 0.18, 34), blue, s * 16, 6.2, -23, { rz: s * 0.12 })
    for (let k = 0; k < 5; k++) put(g, cyl(0.09, 0.09, 6, 8), pale, s * 18.4, 3, -7 - k * 8)
    const ad = [['영점사격', '#123b8c', '#fff'], ['숨 고르고', '#f2f5f8', '#d8232a'], ['가운데로', '#d8232a', '#fff'], ['한 발씩', '#123b8c', '#ffd54a']]
    ad.forEach(([t, bg, fg], i) => put(g, box(0.12, 0.9, 7.6), [0, 1, 2, 3, 4, 5].map((f) => f === (s < 0 ? 0 : 1) ? std('#fff', 0.5, { map: sign(t, { w: 1024, h: 128, bg, fg, size: 96 }) }) : pale), s * 11.4, 0.5, -10 - i * 8))
  }
  many(g, box(0.42, 0.42, 0.5), std('#fff', 0.5), seats, { cast: false })
  // 거리 표지
  for (const [d, x] of [[10, -4.6], [15, 5.4], [20, -7], [25, 8]]) { put(g, box(1.1, 0.7, 0.08), std('#fff', 0.6, { map: sign(d + 'm', { bg: '#6b2fb3', fg: '#fff', size: 130 }) }), x, 0.42, -d); put(g, box(1.1, 0.1, 0.4), std('#3d1a6b'), x, 0.05, -d) }
  const berm = put(g, new THREE.CylinderGeometry(4, 4, 60, 24, 1, false, 0, Math.PI).rotateZ(HALF), std('#6f9b4a', 1), 0, -1.2, -36); berm.rotation.x = -HALF; solid(berm)
  pines(g, Array.from({ length: 46 }, (_, i) => [(i - 23) * 3.4 + (i * 37 % 5), 0, -46 - (i * 53 % 17), 1.3 + (i * 29 % 10) / 9, i]), '#2f6b3c')
  return { zeroZ: -12, sound: 'day' }
}
W.steel = (g) => {
  sky(g, ['#3f8fd0', '#a9d0e6', '#f3e2bd'], { clouds: 5 }); hemi(g, '#ffeccc', '#a07a4a', 1.4); sun(g, '#ffe9c0', 3.2, -8, 15, 4)
  ground(g, std('#fff', 1, { map: grain('#c9a873', ['#a88454', '#e2c794', '#8c6b44'], { rep: [16, 16] }) }))
  hills(g, '#c08a5a', -180, 30, 21); hills(g, '#a8703f', -120, 13, 13)
  // 흙 둔덕으로 둘러싼 사로
  const dirt = std('#b98f58', 1, { map: grain('#c09a62', ['#92703f', '#d8b880'], { rep: [10, 3] }) })
  for (const [x, z, r, l] of [[0, -20, 0, 34], [-9.5, -9, HALF, 26], [9.5, -9, HALF, 26]]) solid(put(g, new THREE.CylinderGeometry(3.4, 3.4, l, 22, 1).rotateZ(HALF), dirt, x, -0.6, z, { ry: r }))
  // 타이어 벽
  const tyre = new THREE.TorusGeometry(0.34, 0.15, 8, 18).rotateX(HALF), list = []
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) for (let y = 0; y < 4; y++) list.push([s * 5.8, 0.15 + y * 0.29, -7 - k * 1.05, 1, k, y === 3 ? '#e8e4da' : k % 2 ? '#c8372d' : '#25262a'])
  many(g, tyre, std('#fff', 0.9), list)
  const w = std('#fff', 0.8, { map: wood('#b98a50') })
  for (const s of [-1, 1]) { put(g, box(1.6, 2, 0.1), w, s * 4.7, 1, -12.4); put(g, box(0.1, 2.2, 0.1), std('#7a5a34'), s * 5.4, 1.1, -12.3); put(g, box(0.1, 2.2, 0.1), std('#7a5a34'), s * 4, 1.1, -12.3) }
  for (const [x, z, c] of [[-6.6, -13, '#2d6bb0'], [6.9, -14, '#c8372d'], [6.2, -13.4, '#d9a420']]) { put(g, cyl(0.32, 0.32, 0.95, 20), std(c, 0.5, { metalness: 0.3 }), x, 0.47, z); put(g, new THREE.TorusGeometry(0.325, 0.02, 6, 24).rotateX(HALF), std(c, 0.4), x, 0.62, z) }
  const cac = std('#4f7d46', 0.9)
  for (const [x, z, s] of [[-13, -24, 1.4], [14, -26, 1.7], [-7, -29, 1.2], [10, -30, 1]]) { const c = group(g, x, 2, z); c.scale.setScalar(s); put(c, cap(0.22, 2), cac, 0, 1.1, 0); for (const k of [-1, 1]) { put(c, cap(0.14, 0.4), cac, k * 0.42, 1.1 + k * 0.2, 0, { rz: HALF }); put(c, cap(0.14, 0.7), cac, k * 0.68, 1.55 + k * 0.2, 0) } }
  return { zeroZ: -11, sound: 'day' }
}
W.clay = (g) => {
  field(g, true)
  roundTrees(g, Array.from({ length: 34 }, (_, i) => [(i - 17) * 4.4 + (i * 31 % 4), 0, -42 - (i * 47 % 22), 1.4 + (i * 23 % 10) / 8, i, ['#4b6b3c', '#61793a', '#8a6d35', '#3f5f45'][i % 4]]))
  const w = std('#fff', 0.8, { map: wood('#7b5630') })
  put(g, box(2.4, 1, 1.6), w, 0, 0.35, -15); put(g, box(2.8, 0.14, 2), std('#8d2f24', 0.7), 0, 0.92, -15)
  for (const s of [-1, 1]) { put(g, box(1.7, 2.6, 1.7), w, s * 11, 1.3, -20); put(g, new THREE.ConeGeometry(1.6, 1, 4), std('#8d2f24', 0.7), s * 11, 3.1, -20, { ry: Math.PI / 4 }); put(g, box(0.6, 0.6, 0.1), std('#1b1410'), s * 11 - s * 0.2, 2, -19.1) }
  for (let i = -7; i <= 7; i++) put(g, box(0.09, 1, 0.09), w, i * 2.6, 0.5, -26)
  for (const y of [0.45, 0.85]) put(g, box(37, 0.08, 0.05), w, 0, y, -26)
  return { zeroZ: -11, look: 3.6, sound: 'day' }
}
W.fair = (g) => {
  sky(g, ['#0c0f2e', '#2a2358', '#6a3a78'], { stars: true }); hemi(g, '#ffe8d0', '#a0606c', 1.7)
  sun(g, '#ffd8a8', 1.5, 3, 9, 4, 9, -8); lamp(g, '#ffb35c', 16, 14, -2.6, 3.6, -5.6); lamp(g, '#ff8fb0', 12, 14, 2.6, 3.6, -5.6)
  ground(g, std('#4a2f35', 0.9))
  const stripe = (a, b, n) => canvas(1024, 256, (c, w, h) => { for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? a : b; c.fillRect(i * w / n, 0, w / n + 1, h) } })
  solid(put(g, box(9.4, 5.4, 0.2), std('#fff', 0.85, { map: stripe('#1f7f86', '#2b98a0', 22) }), 0, 2.5, -10.6), 'wood')
  for (const s of [-1, 1]) { solid(put(g, box(0.2, 5.4, 5.6), std('#17626a', 0.85), s * 4.6, 2.5, -8), 'wood'); put(g, cyl(0.13, 0.13, 5, 14), std('#fff', 0.5, { map: canvas(64, 256, (c) => { c.fillStyle = '#fff4e0'; c.fillRect(0, 0, 64, 256); c.fillStyle = '#d3303a'; for (let i = -2; i < 9; i++) { c.beginPath(); c.moveTo(0, i * 40); c.lineTo(64, i * 40 - 34); c.lineTo(64, i * 40 - 14); c.lineTo(0, i * 40 + 20); c.fill() } }) }), s * 4.3, 2.2, -5.3) }
  // 차양
  put(g, box(9.4, 0.1, 2.2), std('#fff', 0.8, { map: stripe('#d3303a', '#fff4e0', 18) }), 0, 4.6, -5.6, { rx: 0.3 })
  const scal = []; for (let i = 0; i < 18; i++) scal.push([-4.43 + i * 0.522, 4.25, -4.55, 1, 0, i % 2 ? '#d3303a' : '#fff4e0'])
  many(g, new THREE.CylinderGeometry(0.26, 0.26, 0.05, 18, 1, false, -HALF, Math.PI).rotateX(HALF), std('#fff', 0.8), scal)
  put(g, box(4.6, 0.86, 0.12), std('#fff', 0.5, { map: sign('두근두근 사격장', { w: 1024, h: 192, bg: '#7a1f3d', fg: '#ffe08a', size: 124, line: '#ffb84a' }), emissive: '#fff', emissiveMap: null, emissiveIntensity: 0.05 }), 0, 4.02, -5.1)
  // 물결 선반 세 줄
  const wave = (col, y, z, h) => { const s = new THREE.Shape(); s.moveTo(-4.5, -h); for (let i = 0; i <= 90; i++) s.lineTo(-4.5 + i * 0.1, Math.abs(Math.sin(i * 0.1 * 3.5)) * 0.16); s.lineTo(4.5, -h); solid(put(g, new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }), std(col, 0.7), 0, y, z), 'wood') }
  wave('#2d6fc4', 0.95, -7.2, 1); wave('#3d8ad8', 1.85, -8.4, 0.75); wave('#5aa8ec', 2.75, -9.5, 0.7)
  put(g, box(9, 0.08, 0.5), std('#e8b04a', 0.5), 0, 3.42, -10.2)
  solid(put(g, box(9.4, 0.9, 0.7), std('#fff', 0.7, { map: wood('#9a5a34') }), 0, 0.3, -5), 'wood'); put(g, box(9.6, 0.08, 0.9), std('#c98a4c', 0.5), 0, 0.78, -5)
  const bulbs = []; for (let i = 0; i < 34; i++) bulbs.push([-4.5 + i * 0.273, 4.55 - Math.abs(Math.sin(i * 0.38)) * 0.1, -4.42])
  const bm = basic('#ffe6a8'); many(g, ball(0.055, 8), bm, bulbs, { cast: false })
  return { zeroZ: -6.4, zeroY: 1.75, look: 2.2, sound: 'day', update: (t) => bm.color.setHSL(0.11, 1, 0.72 + Math.sin(t * 5) * 0.1) }
}
W.laser = (g) => {
  g.add(new THREE.AmbientLight('#4a5cff', 0.9)); lamp(g, '#3df0ff', 16, 22, -5, 5, -8); lamp(g, '#ff2fd0', 16, 22, 5, 1, -10)
  const grid = (col, n = 8) => canvas(512, 512, (c, w, h) => { c.fillStyle = '#070816'; c.fillRect(0, 0, w, h); c.strokeStyle = col; c.shadowColor = col; c.shadowBlur = 14; c.lineWidth = 3; for (let i = 0; i <= n; i++) { const p = i * w / n; c.beginPath(); c.moveTo(p, 0); c.lineTo(p, h); c.moveTo(0, p); c.lineTo(w, p); c.stroke() } })
  const m = (c) => std('#fff', 0.35, { map: grid(c), emissive: '#fff', emissiveMap: grid(c), emissiveIntensity: 0.75, metalness: 0.2 })
  ground(g, m('#2a3cff'), 16, 24, -8).receiveShadow = false
  solid(put(g, plane(16, 9), m('#5b2bff'), 0, 4.5, -15), 'wall'); put(g, plane(16, 24).rotateX(HALF), m('#2a3cff'), 0, 9, -8)
  solid(put(g, plane(24, 9), m('#0fb6d8'), -8, 4.5, -8, { ry: HALF }), 'wall'); solid(put(g, plane(24, 9), m('#d81fa6'), 8, 4.5, -8, { ry: -HALF }), 'wall')
  for (const [x, z, h] of [[-6, -11, 3], [6, -11, 3.6], [-6.8, -7, 1.6], [6.8, -7.5, 1.4]]) { solid(put(g, box(1.4, h, 1.4), std('#10122e', 0.3, { metalness: 0.5 }), x, h / 2, z), 'wall'); const e = new THREE.LineSegments(new THREE.EdgesGeometry(box(1.42, h, 1.42)), new THREE.LineBasicMaterial({ color: x < 0 ? '#3df0ff' : '#ff4fd8' })); e.position.set(x, h / 2, z); g.add(e) }
  return { zeroZ: -10, look: 3, bg: '#05060f', laser: true }
}
W.indoor = (g) => {
  hemi(g, '#e8f0ff', '#8a8378', 1.35); sun(g, '#fff1d8', 1.9, 2, 9, 0, 9, -9)
  const wallM = std('#fff', 0.9, { map: concrete('#8c9096', [3, 2]) })
  ground(g, std('#fff', 0.5, { map: concrete('#6d7075', [5, 8], 9) }), 14, 24, -9)
  solid(put(g, plane(14, 6), std('#fff', 0.95, { map: grain('#3b3f46', ['#24272c', '#50555e'], { rep: [4, 2] }) }), 0, 3, -13), 'wall'); put(g, plane(14, 24).rotateX(HALF), std('#33373d', 0.9), 0, 5.4, -9)
  for (const s of [-1, 1]) { solid(put(g, plane(24, 6), wallM, s * 6, 3, -9, { ry: -s * HALF }), 'wall'); for (let i = 0; i < 9; i++) put(g, box(0.1, 5.4, 0.7), std('#2d5f8f', 0.9), s * 5.92, 2.7, -3.4 - i * 1.15) }
  for (let i = 0; i < 4; i++) { put(g, box(7, 0.08, 0.22), basic('#fff6e0'), 0, 5.2, -3.5 - i * 2.6, { cast: false }); put(g, box(11.8, 0.3, 0.3), std('#25282d', 0.6), 0, 5.25, -4.7 - i * 2.6) }
  put(g, box(11, 0.06, 0.12), std('#d8232a'), 0, 0.03, -4); put(g, box(11, 0.06, 0.12), std('#e8c02a'), 0, 0.03, -7)
  put(g, box(5.4, 4.2, 0.18), std('#fff', 0.7, { map: wood('#5b3c25', [2, 1], 8) }), 0, 2.1, -10.4)
  return { zeroZ: -8.2, look: 2, bg: '#14161a' }
}
/** 창문 구멍이 뚫린 건물 정면. 표적이 창에서 튀어나온다 */
export const WINDOWS = [[-5.1, 0, 1.2, 2.3], [-3.2, 0.95, 1.15, 1.35], [-5.1, 3.5, 1.15, 1.35], [-3.2, 3.5, 1.15, 1.35], [-0.75, 0.95, 1.15, 1.35], [0.95, 0, 1.2, 2.3], [-0.75, 3.2, 1.15, 1.35], [0.95, 3.2, 1.15, 1.35], [3.3, 0.95, 1.15, 1.35], [5.2, 0, 1.2, 2.3], [3.3, 3.7, 1.15, 1.35], [5.2, 3.7, 1.15, 1.35]]
W.town = (g) => {
  sky(g, ['#3a78c2', '#93c1e4', '#f4dfc0'], { clouds: 7 }); hemi(g, '#fff0da', '#8d7455', 1.25); sun(g, '#ffe6b8', 3, -7, 12, 7, 13, -12)
  ground(g, std('#fff', 1, { map: grain('#b59468', ['#8f7048', '#d1b58a', '#6f5636'], { rep: [14, 14] }) }))
  hills(g, '#b98a63', -140, 24, 31)
  const S = [[-6.2, -2.05, 5.7, '#a5523f', '잡화점', '#f6e8c8'], [-1.95, 2.15, 5.3, '#d9b061', '은행', '#2b1c10'], [2.25, 6.4, 5.9, '#4d7c86', '여관', '#f6e8c8']]
  for (const [x0, x1, h, col, name, fg] of S) {
    const s = new THREE.Shape(); s.moveTo(x0, 0); s.lineTo(x1, 0); s.lineTo(x1, h); s.lineTo(x0, h)
    for (const [x, y, w, k] of WINDOWS) if (x > x0 && x < x1) { const p = new THREE.Path(), y0 = Math.max(y, 0.02); p.moveTo(x - w / 2, y0); p.lineTo(x - w / 2, y + k); p.lineTo(x + w / 2, y + k); p.lineTo(x + w / 2, y0); s.holes.push(p) }
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: false }), t = wood(col, [0.3, 0.3], 5)
    solid(put(g, geo, std('#fff', 0.85, { map: t }), 0, 0, -14.2), 'wood')
    put(g, box(x1 - x0 + 0.2, 0.22, 0.5), std('#efe2c6', 0.7), (x0 + x1) / 2, h, -14); put(g, box(x1 - x0, 0.12, 1.4), std('#6b3f26', 0.8), (x0 + x1) / 2, 2.72, -13.5, { rx: 0.18 })
    put(g, box(2.3, 0.52, 0.08), std('#fff', 0.6, { map: sign(name, { w: 512, h: 116, bg: col === '#d9b061' ? '#f6e8c8' : '#2b1c10', fg: fg, size: 88 }) }), (x0 + x1) / 2, h - 0.38, -13.9)
    put(g, box(x1 - x0, 0.12, 1.5), std('#fff', 0.9, { map: wood('#8a6238') }), (x0 + x1) / 2, 0.02, -13.3)
  }
  put(g, plane(14, 6.4), std('#241813', 1), 0, 3.1, -16.4)
  const fr = std('#efe2c6', 0.7)
  for (const [x, y, w, k] of WINDOWS) { put(g, box(w + 0.16, 0.09, 0.14), fr, x, y + k + 0.04, -13.95); for (const s of [-1, 1]) put(g, box(0.09, k, 0.12), fr, x + s * (w / 2 + 0.04), y + k / 2, -13.95); if (y) put(g, box(w + 0.3, 0.1, 0.24), fr, x, y - 0.05, -13.88) }
  for (const [x, z] of [[-6.6, -11.4], [6.7, -11.2], [2.3, -12.4]]) { const b = put(g, cyl(0.33, 0.33, 0.9, 18), std('#fff', 0.8, { map: wood('#7b5030') }), x, 0.45, z); b.geometry.scale(1, 1, 1); for (const y of [0.2, 0.7]) put(g, new THREE.TorusGeometry(0.335, 0.022, 6, 24).rotateX(HALF), std('#3a3a3d', 0.4, { metalness: 0.6 }), x, y, z) }
  for (const s of [-1, 1]) { put(g, box(4, 4.4, 5), std('#fff', 0.9, { map: wood(s < 0 ? '#8a6a50' : '#77806a', [2, 1]) }), s * 9.5, 2.2, -14.5); put(g, box(4.4, 0.25, 5.4), std('#efe2c6', 0.7), s * 9.5, 4.45, -14.5) }
  return { zeroZ: -10, look: 2.5, sound: 'day' }
}
W.farm = (g) => {
  sky(g, ['#3b6cb4', '#8fb4da', '#ffd9a0', '#ffc178'], { clouds: 9, cloud: 'rgba(255,235,215,' }); hemi(g, '#ffe8c8', '#6d7a3a', 1.35); sun(g, '#ffcf8e', 3, 11, 10, 5, 14, -10)
  ground(g, std('#fff', 1, { map: canvas(512, 512, (c, w, h) => { const r = rng(8); c.fillStyle = '#7f9c3f'; c.fillRect(0, 0, w, h); for (let i = 0; i < 10; i++) { c.fillStyle = 'rgba(110,78,40,.55)'; c.fillRect(i * w / 10, 0, w / 24, h) } for (let i = 0; i < 6000; i++) { c.fillStyle = r() > 0.5 ? 'rgba(50,80,20,.3)' : 'rgba(230,220,120,.2)'; c.fillRect(r() * w, r() * h, 2, 4) } }, [8, 8]) }))
  hills(g, '#8aa08a', -170, 20, 3); hills(g, '#7d9a4c', -110, 9, 14); tufts(g, 1600, ['#8fae46', '#a9b955', '#6f9338'], [22, -26, -3], 9)
  // 헛간
  const b = group(g, -9, 0, -24), red = std('#fff', 0.85, { map: wood('#b03a2e', [2, 1], 8) })
  put(b, box(8, 4.6, 7), red, 0, 2.3, 0); const rf = new THREE.Shape(); rf.moveTo(-4.4, 0); rf.lineTo(-2.7, 2.1); rf.lineTo(0, 3.1); rf.lineTo(2.7, 2.1); rf.lineTo(4.4, 0); put(b, new THREE.ExtrudeGeometry(rf, { depth: 7.4, bevelEnabled: false }), std('#5b5f66', 0.7), 0, 4.55, -3.7)
  const wh = std('#fff6e6', 0.7); put(b, box(2.8, 3, 0.1), std('#8f2c22', 0.8), 0, 1.5, 3.55); for (const s of [-1, 1]) { put(b, box(0.14, 3.1, 0.12), wh, s * 1.4, 1.55, 3.6); put(b, box(0.12, 4, 0.1), wh, 0, 1.5, 3.62, { rz: s * 0.75 }) } put(b, box(2.9, 0.14, 0.12), wh, 0, 3.05, 3.6)
  // 볏짚과 상자
  const hay = std('#fff', 1, { map: grain('#d9b04a', ['#b88d2e', '#f0d27a'], { n: 3000, max: 3, rep: [2, 1] }) })
  for (const [x, y, z, r] of [[7, 0.7, -17, 0.3], [9, 0.7, -18, -0.2], [8, 2, -17.6, 0.1]]) put(g, cyl(0.75, 0.75, 1.5, 26).rotateZ(HALF), hay, x, y, z, { ry: r })
  const cr = std('#fff', 0.8, { map: wood('#c08d4c', [1, 1], 4) }); for (const [x, z] of [[-3.3, -9.6], [0, -9.8], [3.3, -9.6]]) solid(put(g, box(1.9, 0.95, 1), cr, x, 0.47, z), 'wood')
  roundTrees(g, [[13, 0, -26, 1.8], [17, 0, -31, 2.2], [3, 0, -38, 1.7], [-18, 0, -34, 2.2], [22, 0, -25, 1.6]], '#5e8a3a')
  for (let i = -9; i <= 9; i++) put(g, box(0.12, 1.2, 0.12), wh, i * 2.2, 0.6, -20); for (const y of [0.5, 0.95]) put(g, box(42, 0.12, 0.06), wh, 0, y, -20)
  return { zeroZ: -8.4, look: 3.1, sound: 'day' }
}
W.valley = (g) => {
  sky(g, ['#2f6fb8', '#8fbfe6', '#e3eef2'], { clouds: 14 }); hemi(g, '#dcecff', '#6b7c58', 1.4); const s = sun(g, '#fff0d4', 2.9, -30, 40, 10, 60, -80); s.shadow.camera.far = 160
  // 눈 덮인 산
  const peak = (col, z, h, seed) => { const r = rng(seed), p = []; for (let i = 0; i < 9; i++) p.push([(i - 4) * 44 + r() * 26, h * (0.55 + r() * 0.5), 30 + r() * 22]); for (const [x, k, w] of p) { put(g, new THREE.ConeGeometry(w, k, 7), std(col, 1, { flatShading: true, fog: false }), x, k / 2 - 4, z, { cast: false, recv: false, ry: r() * 6 }); put(g, new THREE.ConeGeometry(w * 0.34, k * 0.34, 7), std('#f4f8fc', 0.9, { flatShading: true, fog: false }), x, k * 0.83 - 3.6, z, { cast: false, recv: false, ry: 0.2 }) } }
  peak('#7d91a6', -270, 95, 5); peak('#5f7a68', -215, 52, 12)
  ground(g, std('#fff', 1, { map: grain('#86a24e', ['#6d8a3c', '#a5b765', '#8a7a4a'], { rep: [36, 36], n: 3200 }) }), 340, 340, -120)
  tufts(g, 1800, ['#8aa94c', '#a7b85e', '#71903e'], [26, -30, -3], 5, 0.24)
  pines(g, Array.from({ length: 90 }, (_, i) => { const l = i % 2 ? 1 : -1; return [l * (24 + (i * 37 % 60)), 0, -40 - (i * 53 % 130), 1.6 + (i * 29 % 10) / 7, i] }), '#2e5b3b')
  const rk = []; const r = rng(17); for (let i = 0; i < 40; i++) rk.push([(r() - 0.5) * 60, 0, -18 - r() * 130, 0.3 + r() * 1.1, r() * 6]); many(g, new THREE.IcosahedronGeometry(0.8, 0), std('#8b8f8c', 1, { flatShading: true }), rk)
  // 총을 올려 둔 모래주머니
  const bag = std('#fff', 1, { map: grain('#b7a57a', ['#998558', '#cfc096'], { rep: [2, 1] }) }); for (const [x, y] of [[-1.5, 0.12], [-0.75, 0.14], [0.8, 0.12], [1.55, 0.13]]) put(g, cap(0.17, 0.5).rotateZ(HALF), bag, x, y + 0.2, -3.1, { ry: x * 0.1 })
  return { zeroZ: -12, zoom: 2.3, sound: 'day', far: true }
}

// ---------- 좀비 모드 ----------
const night = (g, o = {}) => { hemi(g, o.a || '#8fa6e0', o.b || '#1f2430', o.i ?? 1.15); return sun(g, o.m || '#a9c0ff', o.k ?? 1.5, o.x ?? 8, 13, -4, 16, -12) }
W.grave = (g) => {
  sky(g, ['#060a1a', '#14204a', '#3d4a78', '#6d7396'], { stars: true, moon: [0.795, 0.36, 46, '#fff4d6'], clouds: 6, cloud: 'rgba(120,130,170,' }); night(g, { x: 7 })
  ground(g, std('#fff', 1, { map: grain('#2f3b2c', ['#1d261c', '#46543a', '#3a3226'], { rep: [16, 16] }) })); tufts(g, 1800, ['#3f5238', '#55684a', '#2c3a2a'], [24, -28, -2.6], 6, 0.2)
  hills(g, '#1b2340', -130, 14, 3); hills(g, '#121a30', -90, 8, 9)
  const st = std('#fff', 0.95, { map: concrete('#7d848c', [1, 1]) }), r = rng(29)
  const top = new THREE.Shape(); top.moveTo(-0.4, 0); top.lineTo(-0.4, 0.75); top.absarc(0, 0.75, 0.4, Math.PI, 0, true); top.lineTo(0.4, 0); const slab = new THREE.ExtrudeGeometry(top, { depth: 0.16, bevelEnabled: false })
  const cross = mergeGeometries([box(0.18, 1.5, 0.16).translate(0, 0.75, 0), box(0.8, 0.18, 0.16).translate(0, 1.05, 0)])
  const A = [], Bb = []; for (const z of [-8, -11.5, -15, -19, -23]) for (let i = -4; i <= 4; i++) { const x = i * 2.5 + (r() - 0.5) * 0.9 + (z % 2); if (Math.abs(x) < 1.1) continue; (r() > 0.66 ? Bb : A).push([x, -0.05, z + (r() - 0.5), 0.8 + r() * 0.4, (r() - 0.5) * 0.4]) }
  solid(many(g, slab, st, A, { tilt: 0.05 })); solid(many(g, cross, st, Bb, { tilt: 0.06 }))
  for (const [x, z, s, k] of [[-7.5, -13, 1.7, 5], [8, -16, 2, 8], [-12, -23, 2.1, 21], [12.5, -9, 1.5, 34]]) { const t = put(g, deadTree(k), std('#1d1a1c', 1), x, 0, z); t.scale.setScalar(s) }
  // 납골당
  const c = group(g, 0, 0, -31); put(c, box(6, 4, 4), st, 0, 2, 0); put(c, new THREE.ConeGeometry(4.6, 1.7, 4), st, 0, 4.85, 0, { ry: Math.PI / 4 }); put(c, box(1.7, 2.8, 0.1), std('#0a0c12'), 0, 1.4, 2.02); for (const s of [-2.2, -1.2, 1.2, 2.2]) put(c, cyl(0.17, 0.2, 3.6, 10), st, s, 1.8, 2.3)
  const L = []; for (const s of [-1, 1]) { put(g, cyl(0.05, 0.07, 2.4, 8), std('#17181c', 0.5, { metalness: 0.6 }), s * 3.2, 1.2, -9.5); put(g, box(0.26, 0.36, 0.26), basic('#ffb45a'), s * 3.2, 2.45, -9.5, { cast: false }); L.push(lamp(g, '#ff9d42', 9, 11, s * 3.2, 2.5, -9.2)) }
  return { zeroZ: -9, bg: '#18203c', fog: ['#27304f', 16, 52], torch: true, sound: 'night', update: (t) => L.forEach((l, i) => (l.intensity = 9 + Math.sin(t * 13 + i * 3) * 1.4 + Math.sin(t * 31) * 0.8)) }
}
const car = (g, x, z, col, ry = 0) => {
  const c = group(g, x, 0, z); c.rotation.y = ry; const p = std(col, 0.35, { metalness: 0.4 }), gl = std('#0d1216', 0.1, { metalness: 0.6 }), rub = std('#15151a', 0.9)
  const s = new THREE.Shape(); s.moveTo(-2.1, 0.35); s.lineTo(-2.1, 0.8); s.quadraticCurveTo(-1.6, 0.95, -1.05, 0.97); s.lineTo(-0.55, 1.42); s.lineTo(0.85, 1.42); s.lineTo(1.5, 0.98); s.lineTo(2.08, 0.92); s.lineTo(2.1, 0.35)
  solid(put(c, new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 3 }), p, 0, 0, -0.8), 'steel')
  const w = new THREE.Shape(); w.moveTo(-0.93, 0.98); w.lineTo(-0.5, 1.36); w.lineTo(0.8, 1.36); w.lineTo(1.35, 0.99); put(c, new THREE.ExtrudeGeometry(w, { depth: 1.78, bevelEnabled: false }), gl, 0, 0, -0.89)
  for (const a of [-1.3, 1.3]) for (const b of [-0.82, 0.82]) { put(c, cyl(0.33, 0.33, 0.24, 18).rotateX(HALF), rub, a, 0.33, b); put(c, cyl(0.17, 0.17, 0.26, 10).rotateX(HALF), std('#8b8f96', 0.4, { metalness: 0.7 }), a, 0.33, b) }
  return c
}
W.parking = (g) => {
  hemi(g, '#d2dccc', '#4a4f4c', 0.95); sun(g, '#dfe8d0', 0.7, 2, 9, 2, 14, -12)
  const lane = canvas(512, 1024, (c, w, h) => { c.fillStyle = '#4c5154'; c.fillRect(0, 0, w, h); const r = rng(6); for (let i = 0; i < 2500; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '0,0,0' : '200,210,200'},${r() * 0.12})`; c.beginPath(); c.arc(r() * w, r() * h, r() * 8, 0, 7); c.fill() } c.fillStyle = '#d8d3b8'; for (let i = 0; i < 8; i++) for (const x of [0, w * 0.78]) c.fillRect(x, i * h / 8, w * 0.22, 7); c.fillStyle = '#e4bd2c'; c.fillRect(w * 0.235, 0, 7, h); c.fillRect(w * 0.76, 0, 7, h) })
  ground(g, std('#fff', 0.38, { map: lane, metalness: 0.1 }), 18, 40, -17)
  put(g, plane(18, 40).rotateX(HALF), std('#fff', 0.95, { map: concrete('#5b605f', [4, 8]) }), 0, 4, -17); solid(put(g, plane(18, 4), std('#fff', 0.95, { map: concrete('#666b69', [4, 1]) }), 0, 2, -36), 'wall')
  for (const s of [-1, 1]) solid(put(g, plane(40, 4), std('#fff', 0.95, { map: concrete('#666b69', [8, 1]) }), s * 8.8, 2, -17, { ry: -s * HALF }), 'wall')
  const pil = canvas(128, 512, (c, w, h) => { c.fillStyle = '#8d918c'; c.fillRect(0, 0, w, h); c.fillStyle = '#e4bd2c'; c.fillRect(0, h * 0.7, w, h * 0.3); c.fillStyle = '#17181a'; for (let i = -1; i < 5; i++) { c.beginPath(); c.moveTo(0, h * 0.7 + i * 44); c.lineTo(w, h * 0.7 + i * 44 - 50); c.lineTo(w, h * 0.7 + i * 44 - 28); c.lineTo(0, h * 0.7 + i * 44 + 22); c.fill() } c.fillStyle = '#8d918c'; c.fillRect(0, h * 0.62, w, h * 0.08); c.fillStyle = '#d8232a'; c.font = `90px ${FONT}`; c.textAlign = 'center'; c.fillText('B2', w / 2, h * 0.3) })
  for (const z of [-9, -17, -25]) for (const s of [-1, 1]) solid(put(g, box(0.75, 4, 0.75), std('#fff', 0.9, { map: pil }), s * 4.5, 2, z), 'wall')
  car(g, -6.7, -12.5, '#a93a33', 0.05); car(g, 6.7, -13, '#d8dadb', Math.PI); car(g, -6.8, -20.5, '#2f5a86'); car(g, 6.8, -21, '#33383d', 3.2); car(g, 6.7, -28, '#c79a35'); car(g, -6.7, -28.5, '#4a6b52')
  const L = [], T = []; for (const z of [-5, -12, -20, -28]) { const m = basic('#eaffdc'); T.push(m); put(g, box(2.2, 0.06, 0.16), m, 0, 3.9, z, { cast: false }); L.push(lamp(g, '#dcf5c8', 13, 14, 0, 3.5, z)) }
  for (const z of [-9, -21]) put(g, cyl(0.12, 0.12, 17, 10).rotateZ(HALF), std('#8a3a30', 0.6), 0, 3.7, z)
  return { zeroZ: -10, bg: '#0c0f0f', fog: ['#101413', 12, 44], torch: true, sound: 'night', update: (t) => L.forEach((l, i) => { const f = i === 1 ? (Math.sin(t * 23) + Math.sin(t * 7.3) > 1.1 ? 0.1 : 1) : i === 3 ? (Math.sin(t * 17) > 0.2 ? 1 : 0.3) : 1; l.intensity = 13 * f; T[i].color.set('#eaffdc').multiplyScalar(0.25 + f * 0.75) }) }
}
W.street = (g) => {
  sky(g, ['#070a1c', '#1c1f4a', '#4a2f63'], { stars: true, clouds: 7, cloud: 'rgba(120,90,150,' }); night(g, { a: '#9aa0f0', b: '#241c30', i: 1.15, k: 1.2 })
  ground(g, std('#fff', 0.35, { metalness: 0.15, map: canvas(512, 1024, (c, w, h) => { c.fillStyle = '#23252d'; c.fillRect(0, 0, w, h); const r = rng(2); for (let i = 0; i < 4000; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '0,0,0' : '160,165,190'},${r() * 0.16})`; c.fillRect(r() * w, r() * h, 3, 3) } c.fillStyle = '#c9a531'; for (let i = 0; i < 10; i++) c.fillRect(w / 2 - 5, i * h / 10, 10, h / 18) }) }), 12, 60, -28)
  const L = []
  const shops = [['24시 편의점', '#2de07f'], ['노래방', '#ff4fa0'], ['PC방', '#3fa9ff'], ['치킨', '#ffb52e'], ['오락실', '#b46bff'], ['라면', '#ff5a3c'], ['약국', '#37e0b0'], ['당구장', '#ffd83f']]
  shops.forEach(([t, col], i) => {
    const s = i % 2 ? 1 : -1, z = -7 - (i >> 1) * 7.5, h = 7 + (i * 3) % 5, b = group(g, s * 8.6, 0, z)
    const wall = canvas(256, 256, (c, w) => { c.fillStyle = ['#3a3440', '#343a48', '#41363a', '#2f3a3d'][i % 4]; c.fillRect(0, 0, w, w); for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { c.fillStyle = (x * 3 + y * 5 + i) % 4 ? '#12151c' : '#e8b868'; c.fillRect(22 + x * 78, 20 + y * 78, 54, 44) } })
    solid(put(b, box(5, h - 3, 7), std('#fff', 0.9, { map: wall }), 0, 3 + (h - 3) / 2, 0), 'wall'); solid(put(b, box(4.6, 3, 7), std('#17181e', 0.6), 0, 1.5, 0), 'wall')
    put(b, box(0.06, 1.9, 5.4), basic(new THREE.Color(col).lerp(new THREE.Color('#1a1a22'), 0.72)), -s * 2.32, 1.15, 0, { cast: false })
    const m = basic('#fff', { map: sign(t, { w: 512, h: 128, bg: '#101018', fg: col, size: 92, line: col }) }); put(b, box(0.25, 1.1, 4.6), [0, 1, 2, 3, 4, 5].map((f) => f === (s < 0 ? 0 : 1) ? m : std('#101018')), -s * 2.65, 2.75, 0, { cast: false })
    put(b, plane(1.5, 0.75), basic('#fff', { map: sign(t.slice(-3), { w: 256, h: 128, bg: col, fg: '#14101c', size: 76 }), side: 2 }), -s * 3.2, 4.4, 2.8, { cast: false })
    if (i < 5) L.push(lamp(g, col, 9, 12, s * 5.4, 2.5, z))
  })
  car(g, -4.4, -13, '#7c2f2f', 0.9); car(g, 4.5, -21, '#c2c6cc', 2); for (const [x, z] of [[-3.2, -8.5], [3.6, -10]]) { put(g, new THREE.ConeGeometry(0.2, 0.6, 14), std('#ff6a2b'), x, 0.3, z); put(g, box(0.45, 0.05, 0.45), std('#ff6a2b'), x, 0.03, z) }
  many(g, box(6, 1, 6), std('#0e1022', 1), Array.from({ length: 12 }, (_, i) => [(i - 6) * 7, 0, -62 - (i % 3) * 5, [1, 26 + (i * 17) % 22, 1]]), { cast: false })
  return { zeroZ: -9, bg: '#1a1634', fog: ['#241d42', 16, 60], torch: true, sound: 'night', update: (t) => { L[1].intensity = Math.sin(t * 19) + Math.sin(t * 5) > 1.2 ? 1 : 9 } }
}
W.forest = (g) => {
  sky(g, ['#0a1414', '#1d3230', '#5c7a6c'], { moon: [0.7, 0.33, 34, '#dff5e4'] }); night(g, { a: '#a5d0bc', b: '#2a3a2c', i: 1.2, m: '#bfe6d4', k: 1.3, x: -7 })
  ground(g, std('#fff', 1, { map: grain('#2b2f20', ['#171b12', '#4a4426', '#38402a'], { rep: [16, 16] }) })); tufts(g, 2400, ['#3e5434', '#56683c', '#2b3b28', '#6b5a34'], [24, -28, -2.6], 8, 0.26)
  const r = rng(41), P = [], Tk = []; for (let i = 0; i < 90; i++) { const z = -7 - r() * 38, s = r() > 0.5 ? 1 : -1, x = s * (3.6 + r() * 15); if (i % 3) P.push([x, 0, z, 1.5 + r() * 1.4, r() * 6]); else Tk.push([x * 0.95, 0, z, [1, 1 + r() * 0.5, 1], r() * 6]) }
  pines(g, P, '#1d3a2c'); solid(many(g, cyl(0.2, 0.36, 9, 9).translate(0, 4.5, 0), std('#2a2119', 1), Tk))
  // 오두막과 모닥불
  const h = group(g, 6.4, 0, -17); h.rotation.y = -0.45; const lg = std('#fff', 0.9, { map: wood('#4d3626', [1, 1], 7) }); solid(put(h, box(4.6, 2.7, 4), lg, 0, 1.35, 0), 'wood'); for (const s of [-1, 1]) put(h, box(3.1, 0.16, 4.8), std('#20191a', 0.9), s * 1.25, 3.4, 0, { rz: -s * 0.62 }); put(h, box(1, 2, 0.1), std('#120d0b'), -0.9, 1, 2.02); put(h, box(1, 0.8, 0.08), basic('#ffb04a'), 1, 1.5, 2.03, { cast: false }); lamp(g, '#ff9a3c', 8, 9, 5.6, 1.8, -13.6)
  for (const [x, z, k, s] of [[-4.6, -10, 13, 1.6], [4.4, -8.6, 44, 1.3]]) put(g, deadTree(k), std('#1b1715', 1), x, 0, z).scale.setScalar(s)
  put(g, cyl(0.3, 0.32, 3.4, 12).rotateZ(HALF), std('#33271c', 1), -3.8, 0.28, -7.6, { ry: 0.5 })
  return { zeroZ: -9, bg: '#33463f', fog: ['#3d524a', 7, 34], torch: true, sound: 'night' }
}
W.subway = (g) => {
  hemi(g, '#d5e0e8', '#4c4c48', 0.95); sun(g, '#e8f0ff', 0.8, 1, 9, 3, 14, -12)
  const tile = (a, b, rep = [8, 2]) => canvas(256, 256, (c, w) => { const r = rng(3); for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) { c.fillStyle = r() > 0.9 ? b : a; c.fillRect(x * 64 + (y % 2) * 32 + 1.5, y * 32 + 1.5, 61, 29); c.fillStyle = `rgba(0,0,0,${r() * 0.16})`; c.fillRect(x * 64 + (y % 2) * 32 + 1.5, y * 32 + 1.5, 61, 29) } }, rep)
  ground(g, std('#fff', 0.32, { map: canvas(256, 512, (c, w, h) => { const r = rng(12); for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) { const v = 96 + r() * 22; c.fillStyle = `rgb(${v},${v},${v - 6})`; c.fillRect(x * 32 + 1, y * 32 + 1, 30, 30) } c.fillStyle = '#e0b52a'; c.fillRect(w * 0.12, 0, 15, h) }, [1, 3]) }), 11, 42, -18)
  solid(put(g, plane(42, 4.6), std('#fff', 0.3, { map: tile('#d9ddd6', '#7fa39a') }), 5.4, 2.3, -18, { ry: -HALF }), 'wall'); solid(put(g, plane(11, 4.6), std('#fff', 0.4, { map: tile('#c9cfca', '#7fa39a') }), 0, 2.3, -38), 'wall'); put(g, plane(12, 42).rotateX(HALF), std('#3a3d3f', 0.9), 0, 4.5, -18)
  // 멈춰 선 열차
  const tr = group(g, -5.2, 0, -19), body = std('#c4cad0', 0.35, { metalness: 0.6 }); solid(put(tr, box(2.4, 3.4, 30), body, 0, 1.9, 0), 'steel'); put(tr, box(2.44, 0.34, 30), std('#2f7a4a', 0.5), 0, 1.05, 0); put(tr, box(2.44, 0.12, 30), std('#2f7a4a', 0.5), 0, 3.3, 0)
  for (let i = 0; i < 9; i++) { const z = -13 + i * 3.25; if (i % 3 === 1) { put(tr, box(2.48, 2.5, 1.4), std('#8f979e', 0.4, { metalness: 0.5 }), 0, 1.55, z); put(tr, box(2.5, 0.9, 0.5), basic('#5a4a22'), 0, 2.1, z - 0.32, { cast: false }); put(tr, box(2.5, 0.9, 0.5), basic('#5a4a22'), 0, 2.1, z + 0.32, { cast: false }) } else put(tr, box(2.48, 1, 1.9), basic(i % 2 ? '#8a7234' : '#1a1d20'), 0, 2.1, z, { cast: false }) }
  for (const z of [-8, -15, -22, -29]) { solid(put(g, box(0.6, 4.5, 0.6), std('#fff', 0.3, { map: tile('#dfe3dc', '#c9cfca', [0.4, 2.4]) }), 3.4, 2.25, z), 'wall') }
  put(g, box(3.4, 0.62, 0.1), basic('#fff', { map: sign('◀ 나가는 곳', { w: 768, h: 140, bg: '#14171a', fg: '#ffd23f', size: 96 }) }), 0.6, 3.75, -12, { cast: false }); put(g, box(0.05, 1.1, 2.6), basic('#fff', { map: sign('영점역', { w: 512, h: 216, bg: '#f4f6f4', fg: '#1d5c38', size: 130, line: '#2f7a4a' }) }), 5.34, 2.5, -10.5, { cast: false })
  for (const z of [-11, -18.5]) { put(g, box(0.6, 0.1, 2), std('#8a5a34', 0.6), 4.7, 0.5, z); for (const k of [-0.8, 0.8]) put(g, box(0.5, 0.5, 0.08), std('#2b2d30'), 4.7, 0.25, z + k) }
  const L = [], T = []; for (const z of [-5, -12.5, -20, -28]) { const m = basic('#f2f8ff'); T.push(m); put(g, box(0.18, 0.06, 3), m, 1, 4.42, z, { cast: false }); L.push(lamp(g, '#dbe8ff', 14, 14, 1, 3.9, z)) }
  return { zeroZ: -9.5, bg: '#0a0c0e', fog: ['#0f1316', 14, 44], torch: true, sound: 'night', update: (t) => L.forEach((l, i) => { const f = i === 2 ? (Math.sin(t * 29) * Math.sin(t * 3.1) > 0.35 ? 0.08 : 1) : i === 3 ? 0.35 : 1; l.intensity = 14 * f; T[i].color.set('#f2f8ff').multiplyScalar(0.2 + f * 0.8) }) }
}
W.roof = (g) => {
  sky(g, ['#1a0812', '#5a1524', '#c8452c', '#ff9a4a'], { moon: [0.75, 0.38, 74, '#ffd9b0'], clouds: 12, cloud: 'rgba(60,14,24,' }); hemi(g, '#ffb09a', '#5a3a4a', 1.05); sun(g, '#ff9a5c', 2, 4, 10, -14, 16, -12); lamp(g, '#a9c0ff', 14, 26, 0, 6, 1)
  ground(g, std('#fff', 0.85, { map: concrete('#5e5658', [6, 8]) }), 22, 44, -17)
  const par = std('#fff', 0.9, { map: concrete('#6e6466', [6, 1]) }); solid(put(g, box(22, 1, 0.4), par, 0, 0.5, -34), 'wall'); for (const s of [-1, 1]) solid(put(g, box(0.4, 1, 44), par, s * 9.4, 0.5, -17), 'wall')
  const city = []; const r = rng(51); for (let i = 0; i < 60; i++) city.push([(r() - 0.5) * 190, -14, -58 - r() * 60, [5 + r() * 7, 18 + r() * 34, 6], 0]); many(g, box(1, 1, 1).translate(0, 0.5, 0), std('#fff', 1, { map: canvas(128, 256, (c, w, h) => { c.fillStyle = '#1c0f18'; c.fillRect(0, 0, w, h); const q = rng(4); for (let y = 0; y < 20; y++) for (let x = 0; x < 8; x++) if (q() > 0.72) { c.fillStyle = q() > 0.5 ? '#ffb45a' : '#7a2f2f'; c.fillRect(x * 16 + 4, y * 13 + 3, 8, 6) } }), emissive: '#331018' }), city, { cast: false })
  // 헬기장, 물탱크, 실외기
  put(g, new THREE.RingGeometry(4, 4.5, 48).rotateX(-HALF), std('#e4bd2c', 0.8), 0, 0.02, -17, { cast: false }); for (const [x, w, d] of [[-1.1, 0.5, 4], [1.1, 0.5, 4], [0, 1.8, 0.5]]) put(g, plane(w, d).rotateX(-HALF), std('#f0ece0', 0.8), x, 0.025, -17, { cast: false })
  const tk = group(g, -7, 0, -24); put(tk, cyl(1.5, 1.5, 2.6, 24), std('#fff', 0.8, { map: wood('#7a4a34', [4, 1], 3) }), 0, 3.6, 0); put(tk, new THREE.ConeGeometry(1.75, 1, 24), std('#3a2c30'), 0, 5.4, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) put(tk, cyl(0.09, 0.09, 2.4, 8), std('#2a2428'), a, 1.2, b)
  for (const [x, z] of [[7.4, -13], [7.4, -16], [-7.6, -12]]) { solid(put(g, box(1.6, 1.4, 1.2), std('#8f9296', 0.6, { metalness: 0.4 }), x, 0.7, z), 'steel'); put(g, cyl(0.45, 0.45, 0.04, 20).rotateX(HALF), std('#1c1d20'), x, 0.75, z + 0.61) }
  return { zeroZ: -10, bg: '#4a1a20', fog: ['#5e2426', 24, 90], torch: true, sound: 'night' }
}

/** 배경을 만들어 돌려준다 */
export function build(name) {
  const g = new THREE.Group(), o = W[name](g) || {}
  o.group = g; o.solids = []
  g.traverse((m) => { if (m.userData.solid) o.solids.push(m) })
  return o
}
