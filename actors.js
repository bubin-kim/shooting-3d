// 맞힐 수 있는 것들: 표적, 좀비, 선물, 장전 상자.
// 모두 { obj, hits, update(dt), hit(맞은 정보) } 꼴이고, dead가 참이면 치운다.
import { THREE, canvas, std, basic, box, cyl, ball, cap, plane, put, group, hitbox, sign, rand, pick, clamp, lerp, mergeGeometries, FONT } from './kit.js?v=2'
import { inside, ring, RING, CHEST, HEAD, hurt, ZOMBIE_HP } from './rules.js?v=2'

const keep = (x) => ((x.userData.keep = true), x)
const HALF = Math.PI / 2
const steel = keep(std('#c9ced6', 0.35, { metalness: 0.7 })), dark = keep(std('#23262c', 0.6, { metalness: 0.3 }))

// ---------- 종이 표적 ----------
const PW = 1, PH = 1.5
let paperTex
const paper = () => (paperTex ||= canvas(512, 768, (c, w, h) => {
  const X = (x) => (x / PW + 0.5) * w, Y = (y) => (0.5 - y / PH) * h, img = c.createImageData(w, h)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = (i / w - 0.5) * PW, y = (0.5 - j / h) * PH, k = (j * w + i) * 4, edge = inside(x, y)
    const near = edge || inside(x * 0.955, y * 0.975 - 0.005)
    if (!near) continue
    const v = edge ? 24 : 238; img.data[k] = v; img.data[k + 1] = v; img.data[k + 2] = v + 3; img.data[k + 3] = 255
  }
  c.putImageData(img, 0, 0); c.textAlign = 'center'; c.textBaseline = 'middle'
  const rings = (cx, cy, step, from) => { for (let n = from; n <= 10; n++) { const r = (11 - n) * step / PW * w; c.beginPath(); c.arc(X(cx), Y(cy), r, 0, 7); c.fillStyle = n >= 7 ? (n % 2 ? '#f4f4f0' : '#fff') : 'rgba(0,0,0,0)'; if (n >= 7) c.fill(); c.strokeStyle = n >= 7 ? '#1a1b20' : '#e9e9ea'; c.lineWidth = 2; c.stroke(); if (n < 10) { c.fillStyle = n >= 7 ? '#1a1b20' : '#fff'; c.font = `bold ${step * w * 0.42}px Arial`; c.fillText(n, X(cx) + r - step / PW * w / 2, Y(cy)); c.fillText(n, X(cx) - r + step / PW * w / 2, Y(cy)) } else { c.fillStyle = '#d8232a'; c.fill() } } }
  rings(...CHEST, RING, 5); rings(...HEAD, 0.045, 8)
}))
let holeMat
export function hole(parent, local, r = 0.016, col = '#0a0a0a') {
  holeMat ||= new Map()
  const k = col + r; if (!holeMat.has(k)) holeMat.set(k, [keep(new THREE.CircleGeometry(r, 12)), keep(basic(col, { polygonOffset: true, polygonOffsetFactor: -4 })), keep(new THREE.RingGeometry(r, r * 1.5, 12)), keep(basic('#d9d9d2', { polygonOffset: true, polygonOffsetFactor: -4 }))])
  const [a, b, c, d] = holeMat.get(k), z = local.z + 0.006
  put(parent, a, b, local.x, local.y, z, { cast: false, recv: false }); put(parent, c, d, local.x, local.y, z, { cast: false, recv: false })
}
export class Paper {
  constructor(g, x, z, o = {}) {
    this.g = g; this.life = o.life || 5; this.need = o.need || 2; this.t = 0; this.x = x; this.move = o.move || 0; this.stay = o.stay; this.onHit = o.onHit
    const obj = this.obj = group(null, x, o.y || 0, z), s = o.s || 1.12
    obj.scale.setScalar(s)
    const w = keep(std('#a9804f', 0.8)); for (const k of [-0.32, 0.32]) put(obj, box(0.05, 1.1, 0.05), w, k, 0.5, -0.09, { rx: -0.12, rz: k * -0.15 }); put(obj, box(1.1, 0.05, 0.05), w, 0, 0.52, -0.06); put(obj, box(0.05, 1.1, 0.05), w, 0, 0.45, -0.34, { rx: 0.35 })
    this.turn = group(obj, 0, 1.2, 0); this.turn.rotation.y = o.stay ? 0 : HALF
    const m = put(this.turn, plane(PW, PH), new THREE.MeshStandardMaterial({ map: paper(), alphaTest: 0.5, roughness: 0.9, side: 2 })); m.userData.part = 'paper'; m.material.map.userData.keep = true; m.material.userData.keep = true
    this.hits = [m]
  }
  local(h) { return this.turn.worldToLocal(h.point.clone()) }
  hit(h) {
    const p = this.local(h), n = ring(p.x, p.y)
    if (!n) return false
    hole(this.turn, p); this.g.sfx('paper')
    if (this.onHit) { this.onHit(p, n); return true }
    this.g.gain(n * 10, h.point, n === 10 ? '명중! 10' : n); this.need--
    if (this.need <= 0 && !this.off) { this.off = this.t }
    return true
  }
  update(dt) {
    this.t += dt
    if (this.move) this.obj.position.x = this.x + Math.sin(this.t * this.move) * 1.5
    if (this.stay) return
    if (!this.off && this.t > this.life) this.off = this.t
    const k = this.off ? clamp((this.t - this.off - 0.15) * 5, 0, 1) : 1 - clamp(this.t * 5, 0, 1)
    this.turn.rotation.y = k * HALF
    if (this.off && this.t - this.off > 0.5) this.dead = true
  }
}

// ---------- 철판 ----------
export class Plate {
  constructor(g, x, y, z, r, o = {}) {
    Object.assign(this, { g, x, t: 0, fall: 0, o }); const obj = this.obj = group(null, x, 0, z), c = o.stop ? '#d8232a' : o.color || '#f3f4f6'
    put(obj, box(0.09, y - r * 0.8, 0.07), dark, 0, (y - r * 0.8) / 2, -0.05); put(obj, box(0.7, 0.06, 0.5), dark, 0, 0.03, 0)
    this.hinge = group(obj, 0, y - r * 0.9, 0)
    const m = put(this.hinge, o.square ? box(r * 1.8, r * 2.3, 0.05) : cyl(r, r, 0.05, 32).rotateX(HALF), std(c, 0.4, { metalness: 0.2 }), 0, r * 0.9, 0); m.userData.part = 'steel'
    this.hits = [m]
  }
  hit(h) { if (this.down) return false; const ok = this.o.onHit(this, h); if (ok) { this.down = true; this.g.sfx('ding'); this.g.fx.spark(h.point) } return true }
  update(dt) { if (this.down) { this.fall = Math.min(1, this.fall + dt * 5); this.hinge.rotation.x = -this.fall * 1.5 } if (this.gone) this.dead = true }
}
export class Gong {
  constructor(g, x, y, z, r, o) {
    Object.assign(this, { g, o, t: 0, sw: 0 }); const obj = this.obj = group(null, x, 0, z), f = keep(std('#e8b22c', 0.6))
    for (const s of [-1, 1]) put(obj, box(0.12, y + r + 0.5, 0.12), f, s * (r + 0.35), (y + r + 0.5) / 2, 0); put(obj, box(r * 2 + 0.95, 0.12, 0.12), f, 0, y + r + 0.5, 0)
    this.arm = group(obj, 0, y + r + 0.45, 0)
    const face = canvas(256, 256, (c, w) => { [['#fff', 1], ['#d8232a', 0.74], ['#fff', 0.48], ['#d8232a', 0.24]].forEach(([k, s]) => { c.fillStyle = k; c.beginPath(); c.arc(w / 2, w / 2, s * w / 2, 0, 7); c.fill() }) })
    const m = put(this.arm, cyl(r, r, 0.06, 32).rotateX(HALF), std('#fff', 0.5), 0, -r - 0.45, 0); m.userData.part = 'steel'
    put(this.arm, new THREE.CircleGeometry(r, 40), std('#fff', 0.5, { map: face }), 0, -r - 0.45, 0.04); this.hits = [m]; this.r = r; this.mid = -r - 0.45
    // 바람 깃발
    put(obj, cyl(0.04, 0.05, 4, 8), keep(std('#eee')), r + 2, 2, 0); this.flag = group(obj, r + 2, 3.6, 0); this.cloth = put(this.flag, plane(1.6, 0.8).translate(0.8, 0, 0), std('#ff5a1f', 0.8, { side: 2 }))
  }
  hit(h) { const p = this.arm.worldToLocal(h.point.clone()), d = Math.hypot(p.x, p.y - this.mid) / this.r; this.sw = 1; this.g.sfx('ding'); this.g.fx.spark(h.point, 26, 3); this.o.onHit(this, h, d); return true }
  update(dt, t) { this.t += dt; this.sw *= Math.exp(-dt * 1.6); this.arm.rotation.x = Math.sin(this.t * 9) * this.sw * 0.5; const w = this.g.wind || 0; this.flag.rotation.y = w < 0 ? Math.PI : 0; this.flag.rotation.z = -(1 - Math.min(1, Math.abs(w) / 5)) * 1.2; this.cloth.rotation.y = Math.sin(t * 8) * 0.25; if (this.gone) this.dead = true }
}

// ---------- 날아가는 것 ----------
export class Clay {
  constructor(g, p, v, o) { Object.assign(this, { g, v, o }); const obj = this.obj = group(null, ...p); put(obj, cyl(0.17, 0.22, 0.08, 22), std('#ff6a1f', 0.6, { emissive: '#7a2200' })); put(obj, cyl(0.11, 0.11, 0.1, 18), std('#ffb02e', 0.6)); obj.rotation.x = 0.5; this.hits = [hitbox(obj, ball(0.42, 10), 'clay')] }
  hit(h) { this.dead = this.done = true; this.g.sfx('clay'); this.g.fx.burst(this.obj.position, ['#ff6a1f', '#ff8a3a', '#3a2418'], 26, 4); this.o.onHit(this, h); return true }
  update(dt) { this.v.y -= 3.6 * dt; this.obj.position.addScaledVector(this.v, dt); this.obj.children[0].rotation.y += dt * 20; if (this.obj.position.y < 0 && this.v.y < 0) { this.dead = true; this.o.onMiss(this) } }
}
const FRUIT = {
  수박: ['#ff3b46', (o) => { put(o, ball(0.42, 24), std('#fff', 0.45, { map: canvas(256, 128, (c, w, h) => { c.fillStyle = '#2f8f3c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#13481d'; c.lineWidth = 9; for (let i = 0; i < 9; i++) { c.beginPath(); for (let y = 0; y <= h; y += 6) c.lineTo(i * w / 8 + Math.sin(y * 0.2 + i) * 5, y); c.stroke() } }) })) }, 60, 0.46],
  토마토: ['#ff2a1f', (o) => { put(o, ball(0.27, 20).scale(1, 0.85, 1), std('#e8281e', 0.3)); for (let i = 0; i < 5; i++) put(o, new THREE.ConeGeometry(0.05, 0.2, 5), std('#3f8f35'), Math.cos(i * 1.256) * 0.08, 0.22, Math.sin(i * 1.256) * 0.08, { rz: -Math.cos(i * 1.256) * 1.2, rx: Math.sin(i * 1.256) * 1.2 }) }, 100, 0.32],
  귤: ['#ff9a1f', (o) => { put(o, ball(0.24, 20).scale(1, 0.9, 1), std('#ff9420', 0.55)); put(o, new THREE.ConeGeometry(0.07, 0.14, 6), std('#3f8f35'), 0.04, 0.24, 0) }, 120, 0.29],
  레몬: ['#ffe23a', (o) => put(o, new THREE.LatheGeometry([[0, -0.3], [0.05, -0.27], [0.17, -0.15], [0.2, 0], [0.17, 0.15], [0.05, 0.27], [0, 0.3]].map((p) => new THREE.Vector2(...p)), 20), std('#ffdf2e', 0.5)), 140, 0.28],
}
export class Fruit {
  constructor(g, x, vx, vy, o) {
    this.g = g; this.o = o; this.bomb = o.bomb; this.v = new THREE.Vector3(vx, vy, 0); this.w = rand(-4, 4); const obj = this.obj = group(null, x, 0.8, o.z || -9.6)
    if (this.bomb) { put(obj, ball(0.32, 20), std('#17181d', 0.35, { metalness: 0.5 })); put(obj, cyl(0.09, 0.09, 0.12, 12), std('#44464e'), 0, 0.33, 0); this.fuse = put(obj, ball(0.07, 8), basic('#ffce3a'), 0.05, 0.47, 0); put(obj, plane(0.3, 0.3), basic('#fff', { map: canvas(64, 64, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(32, 27, 19, 0, 7); c.fill(); c.fillRect(22, 38, 20, 14); c.fillStyle = '#17181d'; c.beginPath(); c.arc(25, 27, 5, 0, 7); c.arc(39, 27, 5, 0, 7); c.fill(); for (const x of [28, 34]) c.fillRect(x, 43, 2, 9) }), transparent: true }), 0, 0, 0.33); this.hits = [hitbox(obj, ball(0.33, 10), 'bomb')] }
    else { const f = FRUIT[o.kind || pick(Object.keys(FRUIT))]; this.col = f[0]; this.pts = f[2]; f[1](obj); this.hits = [hitbox(obj, ball(f[3], 10), 'fruit')] }
  }
  hit(h) { this.dead = true; const p = this.obj.position; if (this.bomb) { this.g.sfx('boom'); this.g.fx.burst(p, ['#ffce3a', '#ff6a1f', '#555', '#222'], 60, 7); this.o.onBomb(h) } else { this.g.sfx('splat'); this.g.fx.burst(p, [this.col, this.col, '#fff3d0'], 34, 5); this.g.gain(this.pts, p) } return true }
  update(dt) { this.v.y -= 6.2 * dt; this.obj.position.addScaledVector(this.v, dt); if (this.fuse) this.fuse.scale.setScalar(1 + Math.random()); else { this.obj.rotation.z += this.w * dt; this.obj.rotation.x += this.w * 0.6 * dt } if (this.obj.position.y < 0.3) this.dead = true }
}

// ---------- 유원지 ----------
const flat = (draw, w, h) => { const t = canvas(256, Math.round(256 * h / w), (c, W, H) => { c.scale(W / 100, W / 100); draw(c, 100, 100 * h / w) }); t.userData.keep = true; return keep(new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, roughness: 0.6, side: 2 })) }
const fill = (c, col, f) => { c.fillStyle = col; c.beginPath(); f(c); c.fill() }
let FAIR
const fair = () => (FAIR ||= {
  duck: [flat((c) => { for (const [col, k] of [['#fff', 5], ['#ffc52e', 0]]) { fill(c, col, (c) => { c.ellipse(45, 56, 36 + k, 22 + k, 0, 0, 7) }); fill(c, col, (c) => c.arc(70, 28, 17 + k, 0, 7)); fill(c, col, (c) => { c.moveTo(4 - k, 34 - k); c.lineTo(34, 46); c.lineTo(20, 64 + k); c.fill() }) } fill(c, '#ff7a1f', (c) => { c.moveTo(84, 24); c.lineTo(99, 31); c.lineTo(84, 37) }); fill(c, '#1b1b22', (c) => c.arc(75, 24, 3.6, 0, 7)); fill(c, '#e89a14', (c) => c.ellipse(42, 56, 18, 10, -0.2, 0, 7)) }, 0.85, 0.7), 0.85, 0.7, 50],
  rabbit: [flat((c) => { for (const [col, k] of [['#3a2430', 4], ['#f7ecf2', 0]]) { fill(c, col, (c) => c.ellipse(38, 104, 13 - 4 + k + 4, 36 + k, -0.12, 0, 7)); fill(c, col, (c) => { c.ellipse(36, 32, 8 + k, 27 + k, -0.1, 0, 7) }); fill(c, col, (c) => c.ellipse(62, 32, 8 + k, 27 + k, 0.12, 0, 7)); fill(c, col, (c) => c.arc(50, 68, 25 + k, 0, 7)); fill(c, col, (c) => c.ellipse(50, 112, 28 + k, 28 + k, 0, 0, 7)) } fill(c, '#ff9ab8', (c) => c.ellipse(36, 32, 4, 18, -0.1, 0, 7)); fill(c, '#ff9ab8', (c) => c.ellipse(62, 32, 4, 18, 0.12, 0, 7)); fill(c, '#2a1a26', (c) => c.arc(41, 65, 3.6, 0, 7)); fill(c, '#2a1a26', (c) => c.arc(59, 65, 3.6, 0, 7)); fill(c, '#ff6a92', (c) => c.ellipse(50, 75, 4, 3, 0, 0, 7)); fill(c, '#ffc9da', (c) => c.ellipse(50, 114, 15, 17, 0, 0, 7)) }, 0.55, 0.75), 0.55, 0.75, 80],
  star: [flat((c) => { for (const [col, k] of [['#fff', 48], ['#ffb400', 41], ['#ffe25a', 24]]) fill(c, col, (c) => { for (let i = 0; i < 10; i++) c.lineTo(50 + Math.sin(i * Math.PI / 5) * k * (i % 2 ? 0.48 : 1), 52 - Math.cos(i * Math.PI / 5) * k * (i % 2 ? 0.48 : 1)) }) }, 0.5, 0.52), 0.5, 0.52, 300],
})
export class Slider {
  constructor(g, kind, y, z, v, x0) { const [m, w, h, p] = fair()[kind]; Object.assign(this, { g, kind, v, y, pts: p, t: rand(9), fall: 0 }); this.obj = group(null, x0, y, z); this.p = group(this.obj); const k = put(this.p, plane(w, h).translate(0, h / 2, 0), m); if (v < 0) this.p.scale.x = -1; k.userData.part = kind; this.hits = [k] }
  hit(h) { if (this.down) return false; const uv = h.uv; if (uv && Math.hypot((uv.x - 0.5) * 2, (uv.y - 0.5) * 2) > 1.12) return false; this.down = true; this.g.sfx(this.kind === 'star' ? 'gift' : 'ding'); this.g.fx.burst(h.point, ['#ffe25a', '#fff', '#ff8a3a'], this.kind === 'star' ? 50 : 14, 3); this.g.gain(this.pts, h.point); return true }
  update(dt) { this.t += dt; this.obj.position.x += this.v * dt; this.obj.position.y = this.y + Math.abs(Math.sin(this.t * 4)) * (this.kind === 'rabbit' ? 0.22 : 0.05); if (this.down) { this.fall += dt * 6; this.p.rotation.x = -Math.min(HALF, this.fall); if (this.fall > 3) this.dead = true } if (Math.abs(this.obj.position.x) > 4.7) this.dead = true }
}
export class Bottle {
  constructor(g, x, y, z) { this.g = g; this.t = 0; const obj = this.obj = group(null, x, y, z), c = pick(['#2f9e54', '#a85a22', '#2f7fd0', '#d8d8e8']); put(obj, new THREE.LatheGeometry([[0, 0], [0.1, 0], [0.105, 0.03], [0.105, 0.28], [0.045, 0.4], [0.04, 0.52], [0.052, 0.53], [0.05, 0.57], [0, 0.57]].map((p) => new THREE.Vector2(...p)), 18), std(c, 0.12, { transparent: true, opacity: 0.82, metalness: 0.1 })); put(obj, cyl(0.107, 0.107, 0.13, 18, true), std('#fff4dc', 0.8), 0, 0.17, 0); this.c = c; this.hits = [hitbox(obj, cyl(0.12, 0.13, 0.6, 10), 'bottle', 0, 0.3, 0)] }
  hit(h) { this.dead = true; this.g.sfx('glass'); this.g.fx.burst(h.point, [this.c, '#fff', this.c], 34, 4.5); this.g.gain(100, h.point); return true }
  update(dt) { this.t += dt; this.obj.scale.setScalar(Math.min(1, this.t * 6)) }
}

// ---------- 레이저 판 ----------
export class Disc {
  constructor(g, x, y, z, kind, life) {
    Object.assign(this, { g, kind, life, t: 0 }); const c = this.c = { go: '#2ef2ff', no: '#ff2b4a', gold: '#ffd23a' }[kind], obj = this.obj = group(null, x, y, z), r = kind === 'gold' ? 0.26 : 0.42; obj.lookAt(0, 1.6, 0)
    this.m = basic(c); put(obj, new THREE.TorusGeometry(r, 0.045, 10, 44), this.m, 0, 0, 0, { cast: false }); const f = put(obj, new THREE.CircleGeometry(r, 40), basic(c, { transparent: true, opacity: 0.35 }), 0, 0, 0, { cast: false }); f.userData.part = kind
    if (kind === 'no') for (const s of [-1, 1]) put(obj, box(r * 1.3, 0.09, 0.02), this.m, 0, 0, 0.02, { rz: s * 0.785, cast: false }); else put(obj, new THREE.CircleGeometry(r * 0.3, 24), this.m, 0, 0, 0.02, { cast: false })
    this.ring = put(obj, new THREE.RingGeometry(0.96, 1, 44), basic(c, { transparent: true, opacity: 0.8 }), 0, 0, 0.01, { cast: false }); this.r = r; this.hits = [f]
  }
  hit(h) { this.dead = true; this.g.fx.burst(h.point, [this.c, '#fff'], 30, 4, true); if (this.kind === 'no') { this.g.sfx('bad'); this.g.oops(150, h.point, '빨강은 안 돼요') } else { this.g.sfx('pop'); const fast = 1 - this.t / this.life; this.g.gain((this.kind === 'gold' ? 250 : 60) + Math.round(fast * 8) * 10, h.point) } return true }
  update(dt) { this.t += dt; const k = Math.min(1, this.t * 8); this.obj.scale.setScalar(k); this.ring.scale.setScalar(this.r * (1 + 0.9 * (1 - this.t / this.life))); if (this.t > this.life) { this.dead = true; if (this.kind !== 'no') this.g.combo = 0 } }
}

// ---------- 카드 ----------
export const SUITS = [['별', '#ffc21f', (c) => { for (let i = 0; i < 10; i++) c.lineTo(50 + Math.sin(i * Math.PI / 5) * (i % 2 ? 17 : 36), 52 - Math.cos(i * Math.PI / 5) * (i % 2 ? 17 : 36)) }], ['하트', '#ff3f5e', (c) => { c.moveTo(50, 84); c.bezierCurveTo(-6, 44, 20, 4, 50, 32); c.bezierCurveTo(80, 4, 106, 44, 50, 84) }], ['달', '#7a5cff', (c) => { c.arc(50, 50, 35, 0.9, 5.4); c.arc(66, 42, 28, 4.9, 1.4, true) }], ['물방울', '#2aa6ff', (c) => { c.moveTo(50, 12); c.bezierCurveTo(62, 36, 80, 48, 80, 62); c.arc(50, 60, 30, 0, Math.PI); c.bezierCurveTo(20, 48, 38, 36, 50, 12) }], ['잎', '#2fb35a', (c) => { c.moveTo(18, 82); c.bezierCurveTo(4, 30, 44, 12, 84, 16); c.bezierCurveTo(88, 58, 66, 92, 18, 82) }], ['세모', '#ff7a1f', (c) => { c.moveTo(50, 14); c.lineTo(88, 82); c.lineTo(12, 82) }], ['네모', '#1f9d9d', (c) => c.rect(20, 20, 60, 60)], ['동그라미', '#e64ab0', (c) => { c.arc(50, 50, 34, 0, 7); c.arc(50, 50, 16, 0, 7, true) }]]
export class Card {
  constructor(g, x, y, z, suit, o) {
    Object.assign(this, { g, suit, o, up: 1, want: 1, t: 0 }); const obj = this.obj = group(null, x, y, z), [, col, f] = SUITS[suit], s = o.size
    const face = canvas(256, 256, (c) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 256, 256); c.strokeStyle = col; c.lineWidth = 10; c.strokeRect(10, 10, 236, 236); c.translate(28, 28); c.scale(2, 2); c.fillStyle = col; c.beginPath(); f(c); c.fill() })
    const back = canvas(256, 256, (c) => { c.fillStyle = '#1d3f8f'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#f2f5f8'; c.lineWidth = 8; c.strokeRect(14, 14, 228, 228); for (const [r, k] of [[74, '#f2f5f8'], [50, '#1d3f8f'], [26, '#d8232a']]) { c.fillStyle = k; c.beginPath(); c.arc(128, 128, r, 0, 7); c.fill() } })
    const e = std('#e8e2d2'); this.m = put(obj, box(s, s, 0.05), [e, e, e, e, std('#fff', 0.6, { map: face }), std('#fff', 0.6, { map: back })]); this.m.userData.part = 'card'; this.hits = [this.m]
  }
  hit(h) { if (this.want || this.done) return false; this.g.sfx('flip'); this.o.onFlip(this, h); return true }
  update(dt) { this.t += dt; this.up += clamp(this.want - this.up, -dt * 5, dt * 5); this.m.rotation.y = (1 - this.up) * Math.PI; if (this.done) { this.done += dt; this.obj.scale.setScalar(Math.max(0.001, 1 - Math.max(0, this.done - 1.3) * 4)); if (this.done > 1.6) this.dead = true } }
}

// ---------- 창문에서 튀어나오는 사람 그림 ----------
const face = (c, skin, f) => { fill(c, skin, (c) => c.ellipse(50, 34, 17, 20, 0, 0, 7)); f(c) }
const eyes = (c, y = 33) => { for (const x of [43, 57]) { fill(c, '#fff', (c) => c.ellipse(x, y, 4.4, 3.4, 0, 0, 7)); fill(c, '#1a1a20', (c) => c.arc(x, y, 2, 0, 7)) } }
const torso = (c, col) => fill(c, col, (c) => { c.moveTo(12, 150); c.lineTo(14, 78); c.quadraticCurveTo(16, 60, 38, 57); c.lineTo(62, 57); c.quadraticCurveTo(84, 60, 86, 78); c.lineTo(88, 150) })
let PEOPLE
const people = () => (PEOPLE ||= {
  bad: [
    flat((c) => { torso(c, '#23262e'); for (let i = 0; i < 4; i++) { c.fillStyle = '#e8e8ea'; c.fillRect(14, 74 + i * 20, 72, 9) } face(c, '#e8b48c', (c) => { fill(c, '#17181d', (c) => c.ellipse(50, 20, 21, 13, 0, Math.PI, 0)); c.fillStyle = '#17181d'; c.fillRect(29, 19, 42, 5); c.fillRect(32, 27, 36, 12); eyes(c); c.strokeStyle = '#5a2a1a'; c.lineWidth = 2; c.beginPath(); c.moveTo(42, 47); c.lineTo(58, 45); c.stroke() }); fill(c, '#c9a05a', (c) => c.arc(78, 122, 19, 0, 7)); c.fillStyle = '#3a2a10'; c.font = 'bold 22px Arial'; c.textAlign = 'center'; c.fillText('$', 78, 130) }, 1, 1.45),
    flat((c) => { torso(c, '#5a2a2a'); face(c, '#d99a72', (c) => { fill(c, '#2b1c14', (c) => c.ellipse(50, 17, 34, 6, 0, 0, 7)); fill(c, '#2b1c14', (c) => c.ellipse(50, 13, 18, 11, 0, 0, 7)); eyes(c, 30); fill(c, '#c8322a', (c) => { c.moveTo(31, 38); c.lineTo(69, 38); c.lineTo(50, 66) }) }); c.fillStyle = '#1c1310'; c.fillRect(14, 118, 72, 9); fill(c, '#d9b04a', (c) => c.rect(44, 115, 12, 14)) }, 1, 1.45),
  ],
  good: [
    flat((c) => { torso(c, '#7a5ca8'); fill(c, '#e6e2e8', (c) => c.arc(50, 24, 23, 0, 7)); fill(c, '#e6e2e8', (c) => c.arc(50, 5, 10, 0, 7)); face(c, '#f2c9a8', (c) => { eyes(c); c.strokeStyle = '#7a5a40'; c.lineWidth = 1.6; for (const x of [43, 57]) { c.beginPath(); c.arc(x, 33, 7, 0, 7); c.stroke() } c.beginPath(); c.arc(50, 43, 6, 0.3, 2.8); c.stroke() }); c.fillStyle = '#f7e8c0'; c.fillRect(32, 84, 36, 66) }, 1, 1.45),
    flat((c) => { torso(c, '#ffcf3a'); face(c, '#f6cda6', (c) => { fill(c, '#5a3a22', (c) => c.ellipse(50, 20, 20, 12, 0, Math.PI, 0)); eyes(c); c.strokeStyle = '#8a3a2a'; c.lineWidth = 2.2; c.beginPath(); c.arc(50, 41, 8, 0.2, 2.9); c.stroke() }); fill(c, '#ff8fb0', (c) => c.ellipse(20, 60, 15, 18, 0, 0, 7)); c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(20, 78); c.lineTo(24, 112); c.stroke(); fill(c, '#3aa0e8', (c) => c.rect(34, 90, 32, 30)) }, 1, 1.45),
    flat((c) => { torso(c, '#f4f6f8'); face(c, '#e8b890', (c) => { c.fillStyle = '#f4f6f8'; c.fillRect(33, 4, 34, 14); fill(c, '#f4f6f8', (c) => c.ellipse(50, 5, 21, 8, 0, 0, 7)); eyes(c); fill(c, '#3a2418', (c) => c.ellipse(50, 41, 9, 2.6, 0, 0, 7)) }); c.fillStyle = '#d8232a'; c.fillRect(38, 58, 24, 8); for (let i = 0; i < 3; i++) for (const x of [42, 58]) fill(c, '#9aa0a8', (c) => c.arc(x, 84 + i * 18, 2.6, 0, 7)) }, 1, 1.45),
  ],
})
export class Popup {
  constructor(g, [x, y, , h], good, life) { Object.assign(this, { g, good, life, t: 0, y }); this.obj = group(null, x, y - 1.7, -14.45); const m = put(this.obj, plane(1, 1.45).translate(0, 0.725, 0), pick(people()[good ? 'good' : 'bad'])); m.userData.part = 'man'; this.hits = [m]; this.lift = h > 2 ? 0.55 : -0.12 }
  hit(h) {
    if (this.down || !h.uv) return false; const x = h.uv.x * 100, y = (1 - h.uv.y) * 145; const head = Math.hypot((x - 50) / 20, (y - 32) / 24) < 1
    if (!head && (y < 56 || x < 12 || x > 88)) return false
    this.down = true; this.life = this.t; hole(this.obj, this.obj.worldToLocal(h.point.clone()), 0.02); this.g.sfx('paper')
    if (this.good) { this.g.sfx('bad'); this.g.oops(200, h.point, '시민이에요!') } else this.g.gain(head ? 150 : 100, h.point, head ? '헤드샷' : ''); return true
  }
  update(dt) { this.t += dt; const k = this.t < this.life ? Math.min(1, this.t * 6) : 1 - Math.min(1, (this.t - this.life - (this.down ? 0.18 : 0)) * 6); this.obj.position.y = this.y - 1.7 + clamp(k, 0, 1) * (1.7 + this.lift); if (this.t > this.life + 0.5) this.dead = true }
}

// ---------- 선물 ----------
export const GIFTS = { ammo: ['탄창 가득', '#ffc21f', '#7a3d00'], life: ['생명 +1', '#ff3f5e', '#fff'], time: ['시간 +6초', '#2aa6ff', '#fff'], slow: ['느리게!', '#8a5cff', '#fff'] }
export class Gift {
  constructor(g, kind) {
    Object.assign(this, { g, kind, t: 0 }); const [, col, fg] = GIFTS[kind], s = pick([-1, 1]); this.v = -s * rand(0.75, 1); const z = -11.5; const obj = this.obj = group(null, s * 4.6, rand(2.7, 3.6), z); this.y = obj.position.y
    const icon = canvas(256, 256, (c) => { c.fillStyle = col; c.fillRect(0, 0, 256, 256); c.fillStyle = fg; c.translate(28, 28); c.scale(2, 2); c.beginPath(); if (kind === 'life') SUITS[1][2](c); else if (kind === 'ammo') { for (const x of [22, 44, 66]) { c.rect(x, 44, 14, 42); c.moveTo(x + 14, 40); c.arc(x + 7, 40, 7, 0, Math.PI, true); c.rect(x, 26 + 14, 14, 3) } } else { c.arc(50, 50, 34, 0, 7) } c.fill(); if (kind === 'time' || kind === 'slow') { c.strokeStyle = col; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(50, 28); c.lineTo(50, 52); c.lineTo(66, 60); c.stroke() } })
    const m = std('#fff', 0.5, { map: icon, emissive: '#fff', emissiveMap: icon, emissiveIntensity: 0.4 }); this.b = put(obj, box(0.72, 0.72, 0.72), m); const rb = std('#fff', 0.4); for (const k of [-1, 1]) put(obj, new THREE.TorusGeometry(0.13, 0.04, 8, 18), rb, k * 0.14, 0.45, 0, { rz: k * 0.5 }); put(obj, box(0.76, 0.1, 0.76), rb, 0, 0.35, 0)
    for (const [x, c] of [[-0.34, '#ff5a7a'], [0, '#ffd23a'], [0.34, '#4ac0ff']]) { put(obj, ball(0.26, 18).scale(1, 1.18, 1), std(c, 0.25, { emissive: c, emissiveIntensity: 0.25 }), x, 1.5 + (x ? 0 : 0.2), 0); put(obj, cyl(0.007, 0.007, 0.95, 4), rb, x * 0.6, 0.85, 0, { rz: -x * 0.6 }) }
    this.hits = [hitbox(obj, box(0.95, 0.95, 0.9), 'gift')]; this.gift = true
  }
  hit(h) { this.dead = true; this.g.fx.burst(this.obj.position, ['#ff5a7a', '#ffd23a', '#4ac0ff', '#fff', GIFTS[this.kind][1]], 70, 6); this.g.gift(this.kind, this.obj.position); return true }
  update(dt) { this.t += dt; this.obj.position.x += this.v * dt; this.obj.position.y = this.y + Math.sin(this.t * 2) * 0.16; this.obj.rotation.y = Math.sin(this.t * 1.7) * 0.35; if (Math.abs(this.obj.position.x) > 5) this.dead = true }
}

// ---------- 화면 오른쪽 아래의 장전 상자 ----------
export function reloadBox() {
  const obj = group(null), k = keep; const m = k(std('#5b6b3a', 0.6)); m.emissive.set('#26301a'); put(obj, box(0.62, 0.4, 0.3), m, 0, -0.08, 0, { cast: false, recv: false }); put(obj, box(0.66, 0.06, 0.34), m, 0, 0.13, 0, { cast: false, recv: false })
  const face = canvas(512, 320, (c, w, h) => { c.fillStyle = '#f7f1dc'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d8232a'; c.lineWidth = 18; c.strokeRect(9, 9, w - 18, h - 18); c.fillStyle = '#d8232a'; c.beginPath(); c.arc(112, h / 2, 76, 0, 7); c.fill(); c.fillStyle = '#f7f1dc'; c.beginPath(); c.arc(112, h / 2, 50, 0, 7); c.fill(); c.fillStyle = '#d8232a'; c.beginPath(); c.arc(112, h / 2, 24, 0, 7); c.fill(); c.fillStyle = '#1a1b20'; c.font = `150px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('장전', 344, h / 2 + 8) })
  const f = put(obj, plane(0.56, 0.34), basic('#fff', { map: face }), 0, -0.08, 0.156, { cast: false, recv: false }); obj.userData.face = f.material
  const br = k(std('#e8b84a', 0.3, { metalness: 0.6, emissive: '#6a4a10' })), tip = k(std('#c46a3a', 0.35, { metalness: 0.6, emissive: '#4a2210' })); for (let i = 0; i < 5; i++) { put(obj, cyl(0.035, 0.035, 0.14, 12), br, -0.2 + i * 0.1, 0.21, 0.02, { cast: false, recv: false }); put(obj, new THREE.ConeGeometry(0.035, 0.09, 12), tip, -0.2 + i * 0.1, 0.325, 0.02, { cast: false, recv: false }) }
  const h = hitbox(obj, box(0.72, 0.68, 0.3), 'reload', 0, 0.03, 0); obj.userData.hit = h
  return obj
}

// ---------- 좀비 ----------
const SK = ['#93a86d', '#86a180', '#a5ad8b', '#9aa3a0', '#a8a06c']
const G = {} // 한 번만 만드는 모양
function shapes() {
  if (G.head) return G
  const k = (n, g) => (G[n] = keep(g))
  const hd = ball(0.155, 26), p = hd.attributes.position // 턱이 좁고 뺨이 꺼진 머리
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.155, z = p.getZ(i), n = y < 0 ? 1 + y * 0.28 : 1; p.setXYZ(i, p.getX(i) * n * 0.95, p.getY(i) * 1.2, z * (y < -0.2 && z > 0 ? 1.04 : 1)) } hd.computeVertexNormals(); k('head', hd)
  k('jaw', box(0.13, 0.05, 0.09)); k('nose', new THREE.ConeGeometry(0.025, 0.07, 5)); k('ear', ball(0.035, 8)); k('eye', ball(0.024, 10)); k('neck', cyl(0.055, 0.075, 0.16, 10))
  const t = new THREE.LatheGeometry([[0, 0], [0.155, 0], [0.165, 0.1], [0.175, 0.25], [0.205, 0.42], [0.19, 0.52], [0.1, 0.6], [0, 0.61]].map((v) => new THREE.Vector2(...v)), 18).scale(1.12, 1, 0.72); k('torso', t)
  k('hem', new THREE.LatheGeometry([[0.158, 0.05], [0.185, -0.13]].map((v) => new THREE.Vector2(...v)), 14).scale(1.12, 1, 0.8)); { const q = G.hem.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) < 0) q.setY(i, -0.13 + ((i * 37) % 7) * 0.016) }
  k('pelvis', ball(0.165, 12).scale(1.05, 0.7, 0.75)); k('upper', cap(0.055, 0.22).translate(0, -0.15, 0)); k('sleeve', cyl(0.085, 0.092, 0.2, 10).translate(0, -0.09, 0)); k('fore', cap(0.042, 0.22).translate(0, -0.13, 0)); k('palm', box(0.075, 0.09, 0.035).translate(0, -0.05, 0)); k('finger', cap(0.011, 0.07, 5).translate(0, -0.045, 0))
  k('thigh', cap(0.085, 0.3).translate(0, -0.2, 0)); k('shin', cap(0.062, 0.3).translate(0, -0.19, 0)); k('shoe', box(0.12, 0.08, 0.26)); k('hair', new THREE.SphereGeometry(0.168, 16, 8, 0, 7, 0, 1.25)); k('rib', new THREE.TorusGeometry(0.09, 0.012, 5, 12, Math.PI))
  k('hHead', ball(0.2, 10)); k('hBody', cap(0.25, 0.42, 8)); k('hLeg', cap(0.17, 0.5, 8)); k('barrel', cyl(0.2, 0.2, 0.55, 18)); k('hood', new THREE.SphereGeometry(0.2, 16, 12, Math.PI * 0.78, Math.PI * 1.44))
  return G
}
const cache = {}
const once = (k, f) => (cache[k] ||= keep(f()))
const faceMat = (skin, n) => once('f' + skin + n, () => {
  const t = canvas(512, 256, (c, w, h) => {
    c.fillStyle = skin; c.fillRect(0, 0, w, h)
    for (let i = 0; i < 260; i++) { c.fillStyle = ['rgba(50,70,40,.13)', 'rgba(90,40,50,.12)', 'rgba(220,230,190,.1)'][i % 3]; c.beginPath(); c.ellipse((i * 97) % w, (i * 61) % h, 3 + i % 11, 2 + i % 7, i, 0, 7); c.fill() }
    const x = w / 4, e = h * 0.45 // 앞을 보는 쪽
    for (const s of [-1, 1]) { const q = c.createRadialGradient(x + s * 23, e, 2, x + s * 23, e, 22); q.addColorStop(0, 'rgba(18,14,14,.98)'); q.addColorStop(0.55, 'rgba(38,24,28,.8)'); q.addColorStop(1, 'rgba(38,24,28,0)'); c.fillStyle = q; c.fillRect(x - 60, e - 30, 120, 60); c.fillStyle = 'rgba(40,46,28,.4)'; c.beginPath(); c.ellipse(x + s * 36, e + 42, 11, 24, s * 0.25, 0, 7); c.fill(); c.strokeStyle = 'rgba(30,26,20,.75)'; c.lineWidth = 6; c.beginPath(); c.moveTo(x + s * 8, e - 14); c.lineTo(x + s * 36, e - 24 + n * 3); c.stroke() }
    c.fillStyle = '#1d0f12'; c.beginPath(); c.ellipse(x, e + 58, 25, n === 1 ? 17 : 12, 0, 0, 7); c.fill(); c.fillStyle = '#d9cf9e'; for (let i = -3; i <= 3; i++) if ((i + n) % 4) { c.fillRect(x + i * 6.6 - 2.6, e + 47 + Math.abs(i), 5, 7); c.fillRect(x + i * 6.6 - 2.6, e + 63 - Math.abs(i), 5, 6) }
    c.strokeStyle = 'rgba(70,24,34,.8)'; c.lineWidth = 3; const sx = x + (n % 2 ? 40 : -44); c.beginPath(); c.moveTo(sx, e - 44); c.lineTo(sx + 6, e + 6); c.stroke(); for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(sx - 5, e - 38 + i * 9); c.lineTo(sx + 12, e - 40 + i * 9); c.stroke() }
  }); t.userData.keep = true; return std('#fff', 0.75, { map: t })
})
const shirtMat = (col, skin, n) => once('s' + col + skin + n, () => {
  const t = canvas(256, 256, (c, w, h) => {
    c.fillStyle = col; c.fillRect(0, 0, w, h)
    if (n === 1) { c.fillStyle = 'rgba(255,255,255,.35)'; for (let y = 0; y < 8; y++) c.fillRect(0, y * 32, w, 10) } else if (n === 2) { c.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 8; i++) { c.fillRect(i * 32, 0, 12, h); c.fillRect(0, i * 32, w, 12) } }
    for (let i = 0; i < 9; i++) { const x = (i * 71 + n * 30) % w, y = (i * 53) % h; c.fillStyle = 'rgba(30,24,14,.4)'; c.beginPath(); c.ellipse(x, y, 12 + i * 2, 8 + i, i, 0, 7); c.fill() }
    for (const [x, y] of [[62, 130], [150, 70], [220, 170]]) { c.fillStyle = '#1b1712'; c.beginPath(); for (let i = 0; i < 9; i++) c.lineTo(x + Math.cos(i * 0.7) * (i % 2 ? 22 : 11), y + Math.sin(i * 0.7) * (i % 2 ? 17 : 8)); c.fill(); c.fillStyle = skin; c.beginPath(); c.ellipse(x, y, 10, 7, 0, 0, 7); c.fill() }
  }); t.userData.keep = true; return std('#fff', 0.95, { map: t, side: 2 })
})
const mat = (c, r = 0.85) => once('m' + c, () => std(c, r)), glow = (c) => once('g' + c, () => basic(c))
const KIND = {
  walk: { v: [0.95, 1.3], pts: 100 }, run: { v: [2.5, 3], pts: 150, lean: 0.35 }, crawl: { v: [1.05, 1.4], pts: 150 }, fat: { v: [0.8, 0.95], pts: 120, s: 1.16, wide: 1.5 }, bomb: { v: [1, 1.25], pts: 200 },
  boss: { v: [0.9, 0.9], pts: 3000, s: 2.5, wide: 1.35, hp: 42 },
}
export class Zombie {
  constructor(g, kind, x, z, o = {}) {
    const S = shapes(), K = KIND[kind], skin = kind === 'boss' ? '#8d7aa6' : pick(SK), pat = (Math.random() * 3) | 0
    Object.assign(this, { g, kind, K, hp: K.hp || ZOMBIE_HP, max: K.hp || ZOMBIE_HP, t: rand(9), ph: rand(6), slowed: 0, die: 0, v: rand(...K.v) * (o.speed || 1), x0: x, tx: x * 0.22, rise: o.rise ? 0 : 1, zig: kind === 'run' ? rand(0.6, 1.2) : 0 })
    const obj = this.obj = group(null, x, 0, z), s = (K.s || 1) * (o.s || rand(0.96, 1.06)), sk = mat(skin), pants = mat(pick(['#2f3a4a', '#4a4238', '#333336', '#3a4636']))
    obj.scale.setScalar(s)
    const B = this.b = group(obj, 0, 0.88, 0), wide = K.wide || 1; put(B, S.pelvis, pants, 0, 0, 0).scale.set(wide, 1, wide)
    const T = this.torso = group(B, 0, 0.04, 0), sh = shirtMat(kind === 'boss' ? '#3a2a2e' : pick(['#8a3f38', '#40618a', '#7c7f86', '#5a6b45', '#a5843f', '#6a4a72', '#d8d3c4']), skin, pat)
    for (const n of ['torso', 'hem']) put(T, S[n], sh).scale.set(wide, 1, wide * (wide > 1 ? 1.15 : 1))
    const N = group(T, 0, 0.6, 0.02); put(N, S.neck, sk, 0, 0.03, 0); const H = this.head = group(N, 0, 0.24, 0.03)
    put(H, S.head, faceMat(skin, pat)); put(H, S.nose, sk, 0, -0.012, 0.155, { rx: 0.35 }); for (const k of [-1, 1]) { put(H, S.ear, sk, k * 0.148, 0, 0); put(H, S.eye, glow(kind === 'run' || kind === 'boss' ? '#ff4a2a' : '#f4ffb0'), k * 0.05, 0.028, 0.133) }
    if (kind === 'run') put(H, S.hood, sh, 0, 0.02, -0.02); else if (Math.random() < 0.72 && kind !== 'boss') put(H, S.hair, mat(pick(['#1e1a18', '#3a2a1c', '#6b6257'])), 0, 0.03, -0.018, { rx: -0.3 })
    this.arms = [-1, 1].map((k) => { const A = group(T, k * 0.235 * wide, 0.49, 0); put(A, S.upper, sk).scale.set(wide, 1, wide); put(A, S.sleeve, sh).scale.set(wide, 1, wide); const F = group(A, 0, -0.29, 0); put(F, S.fore, sk).scale.set(wide, 1, wide); const h = group(F, 0, -0.27, 0); put(h, S.palm, sk); for (let i = -1; i <= 1; i++) put(h, S.finger, sk, i * 0.026, -0.085, 0, { rx: -0.35 }); A.rotation.z = k * 0.1; return [A, F, h, k] })
    this.legs = [-1, 1].map((k) => { const A = group(B, k * 0.095 * wide, -0.03, 0); put(A, S.thigh, pants).scale.set(wide, 1, wide); const F = group(A, 0, -0.42, 0); put(F, S.shin, pants); put(F, S.shoe, mat('#1f1b19'), 0, -0.41, 0.05); return [A, F, k] })
    if (kind === 'bomb') { const b = this.barrel = put(T, S.barrel, mat('#c8281e', 0.4), 0, 0.3, -0.27); b.userData.part = 'barrel'; for (const y of [-0.2, 0.2]) put(T, once('tr', () => new THREE.TorusGeometry(0.2, 0.018, 6, 24).rotateX(HALF)), mat('#e8c02a'), 0, 0.3 + y, -0.27); put(H, S.hair, mat('#e8c02a', 0.4), 0, 0.045, 0, { rx: -0.1 }).scale.setScalar(1.08) }
    if (kind === 'boss') { for (let i = 0; i < 7; i++) put(T, once('sp', () => new THREE.ConeGeometry(0.05, 0.26, 6)), mat('#d8cba8'), (i - 3) * 0.085, 0.56 - Math.abs(i - 3) * 0.03, -0.12, { rx: -0.6, rz: -(i - 3) * 0.18 }); this.core = put(T, once('co', () => ball(0.09, 14)), glow('#7dff4a'), 0, 0.33, 0.16); for (let i = 0; i < 3; i++) put(T, S.rib, mat('#d8cba8'), 0, 0.22 + i * 0.08, 0.13, { rx: HALF }) }
    this.hits = [hitbox(H, S.hHead, 'head', 0, 0.01, 0), hitbox(T, S.hBody, 'body', 0, 0.26, 0), hitbox(B, S.hLeg, 'body', 0, -0.4, 0)]; if (wide > 1) this.hits[1].scale.set(wide * 0.85, 1, wide * 0.85)
    if (kind === 'bomb') { const h = hitbox(T, once('hb', () => cyl(0.24, 0.24, 0.6, 8)), 'barrel', 0, 0.3, -0.27); this.hits.push(h) }
    if (kind === 'crawl') { B.position.y = 0.3; B.rotation.x = 1.28; H.rotation.x = -1.05; for (const l of this.legs) l[0].rotation.x = -0.05 }
    this.look(); this.update(0, 0)
  }
  look() { const p = this.obj.position; this.obj.rotation.y = Math.atan2(-p.x, -p.z) }
  get alive() { return !this.die }
  hit(h, part) {
    if (this.die) return false
    const g = this.g, p = h.point; if (part === 'barrel') { this.explode(); return true }
    g.sfx(part === 'head' ? 'splat' : 'body'); g.fx.burst(p, ['#7fe03a', '#4f9a24', '#b8ff6a'], part === 'head' ? 34 : 16, part === 'head' ? 4.5 : 2.6)
    if (this.kind === 'boss') { this.hp -= part === 'head' ? 2 : 1; g.gain(part === 'head' ? 80 : 40, p, part === 'head' ? '약점!' : ''); this.slowed = 0.12; if (this.hp <= 0) this.kill('body', p); return true }
    this.hp = hurt(this.hp, part)
    if (this.hp <= 0) this.kill(part, p); else { this.slowed = 0.55; g.gain(20, p, '한 발 더!') }
    return true
  }
  kill(part, p) {
    this.die = 0.0001; this.how = part; this.spin = rand(-0.5, 0.5); const g = this.g
    if (part === 'head') { this.head.visible = false; g.fx.burst(this.head.getWorldPosition(new THREE.Vector3()), ['#7fe03a', '#4f9a24', '#93a86d', '#e8e2c0'], 46, 5) }
    g.killed(this, part, p)
  }
  explode() { const p = this.obj.position.clone(); p.y = 1; this.g.sfx('boom'); this.g.fx.burst(p, ['#ffce3a', '#ff6a1f', '#ff3b1f', '#444'], 90, 9); this.g.shake = 0.5; this.kill('barrel', p); this.obj.visible = false; for (const z of this.g.ents) if (z instanceof Zombie && z.alive && z !== this && z.obj.position.distanceTo(this.obj.position) < 4.2) { if (z.kind === 'boss') { z.hp -= 6; if (z.hp <= 0) z.kill('body', z.obj.position) } else z.kill('barrel', z.obj.position.clone().setY(1.3)) } }
  update(dt, time) {
    this.t += dt; const o = this.obj
    if (this.die) { this.die += dt; const k = Math.min(1, this.die * (this.kind === 'boss' ? 0.9 : 2.2)), e = k * k * (3 - 2 * k); if (this.kind === 'crawl') this.b.rotation.x = 1.28 + e * 0.25; else { o.rotation.x = 0; this.b.rotation.x = -e * 1.5; this.b.position.y = lerp(0.88, 0.17, e); this.b.rotation.z = this.spin * e; for (const [A, F] of this.legs) { A.rotation.x = lerp(A.rotation.x, 0.1, k); F.rotation.x = lerp(F.rotation.x, 0.25, k) } for (const [A] of this.arms) A.rotation.x = lerp(A.rotation.x, -2.6, k * 0.3) } if (this.die > 1.6) o.position.y -= dt * 0.7; if (this.die > (this.kind === 'boss' ? 4 : 2.6)) this.dead = true; return }
    if (this.rise < 1) { this.rise = Math.min(1, this.rise + dt * 0.75); o.position.y = -1.7 * (1 - this.rise); if (this.t % 0.12 < dt) this.g.fx.burst(new THREE.Vector3(o.position.x, 0.05, o.position.z), ['#3a3226', '#5a4c36'], 3, 1.6) }
    this.slowed = Math.max(0, this.slowed - dt); const v = this.rise < 1 ? 0 : this.v * (this.slowed ? 0.12 : 1) * (this.hold ? 0 : 1), p = o.position
    // 플레이어 쪽으로
    const dist = Math.max(0.1, -p.z - 1.6); p.z += v * dt; p.x += (this.tx - p.x) / dist * v * dt + (this.zig ? Math.cos(this.t * 2.4) * this.zig * dt * Math.min(1, dist / 6) : 0); this.look()
    this.ph += dt * (this.kind === 'run' ? 8.5 : this.kind === 'crawl' ? 4.2 : 3.6) * (v / (this.v || 1) * 0.94 + 0.06); const a = Math.sin(this.ph), c = Math.cos(this.ph), hurtK = this.slowed * 1.4, run = this.kind === 'run'
    if (this.kind === 'crawl') { this.b.rotation.z = a * 0.14; for (const [A, F, , k] of this.arms) { A.rotation.x = -2.3 + a * k * 0.65; F.rotation.x = -0.35 - Math.max(0, a * k) * 0.7 } for (const [A, F, k] of this.legs) { A.rotation.x = a * k * 0.22; F.rotation.x = 0.2 } this.b.position.y = 0.3 + Math.abs(a) * 0.04 } else {
      this.b.position.y = 0.88 - Math.abs(a) * 0.035; this.b.rotation.y = a * 0.12; this.torso.rotation.set((this.K.lean || 0.12) + Math.abs(c) * 0.05 - hurtK, -a * 0.1, Math.sin(this.ph * 0.5) * (run ? 0.03 : 0.1)); this.head.rotation.set(-0.08 + hurtK * 0.5, Math.sin(this.t * 1.3) * 0.18, Math.sin(this.t * 0.9 + 1) * 0.22)
      const amp = run ? 0.85 : 0.42; for (const [A, F, k] of this.legs) { const s = a * k; A.rotation.x = -s * amp; F.rotation.x = Math.max(0, c * k) * (run ? 1.3 : 0.6) + 0.1 }
      for (const [A, F, h, k] of this.arms) { if (run) { A.rotation.x = a * k * 0.9 - 0.4; F.rotation.x = -1.2 } else { A.rotation.x = -1.25 + Math.sin(this.t * 1.6 + k) * 0.16 - this.torso.rotation.x + (k > 0 ? 0.25 : 0); F.rotation.x = -0.22 + Math.sin(this.t * 2 + k * 2) * 0.12 } h.rotation.x = 0.5 }
    }
    if (this.core) this.core.scale.setScalar(1 + Math.sin(this.t * 6) * 0.2)
    if (p.z > -2.5 && this.kind !== 'boss') { this.dead = true; this.g.bitten(this) }
  }
}
/** 보스가 던지는 덩어리. 쏴서 떨어뜨릴 수 있다 */
export class Slime {
  constructor(g, from) { this.g = g; this.t = 0; this.T = 2.3; this.a = from.clone(); this.z = new THREE.Vector3(rand(-1.2, 1.2), 1.5, -1.2); const obj = this.obj = group(null); obj.position.copy(from); this.m = put(obj, once('sl', () => new THREE.IcosahedronGeometry(0.34, 2)), once('slm', () => std('#8dff3a', 0.2, { emissive: '#3f9a12', emissiveIntensity: 0.8 }))); this.hits = [hitbox(obj, ball(0.5, 8), 'slime')] }
  hit() { this.dead = true; this.g.sfx('splat'); this.g.fx.burst(this.obj.position, ['#8dff3a', '#4fae1a'], 36, 5); this.g.gain(100, this.obj.position, '막았다!'); return true }
  update(dt) { this.t += dt; const k = this.t / this.T, p = this.obj.position; p.lerpVectors(this.a, this.z, k); p.y += Math.sin(k * Math.PI) * 2.2; this.m.rotation.x += dt * 5; this.m.scale.set(1 + Math.sin(this.t * 12) * 0.12, 1 - Math.sin(this.t * 12) * 0.12, 1); if (k >= 1) { this.dead = true; this.g.bitten(this) } }
}
