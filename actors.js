// 맞힐 수 있는 것들: 표적, 좀비, 선물, 장전 상자.
// 모두 { obj, hits, update(dt), hit(맞은 정보) } 꼴이고, dead가 참이면 치운다.
import { THREE, canvas, std, basic, box, cyl, ball, cap, plane, put, group, hitbox, rand, pick, clamp, FONT } from './kit.js?v=8'
import { inside, ring, RING, CHEST, HEAD, hurt, ZOMBIE_HP } from './rules.js?v=8'
import { wood, stone, painted, texture } from './worlds.js?v=8'
import { tex } from './load.js?v=8'
import { Body, Fall, motion } from './people.js?v=8'

const HALF = Math.PI / 2, V = (x, y, z) => new THREE.Vector3(x, y, z)
const cache = {}
/** 여러 번 쓰는 재질과 모양은 한 번만 만든다 */
const once = (k, f) => (cache[k] ||= (() => { const x = f(); x.userData.keep = true; if (x.map) x.map.userData.keep = true; return x })())
const M = { get frame() { return once('frame', () => wood(0.3, 1, '#cdb89c')) }, get steel() { return once('steel', () => painted('#6d7176', 1, 1, 0.7)) }, get dark() { return once('dark', () => painted('#2c2e31', 1, 1, 0.5)) }, get black() { return once('black', () => std('#121315', 0.7)) } }
/** 발밑에 지는 옅은 그늘 */
const shade = (parent, w, d = w, a = 0.5) => { const m = put(parent, once('shadeg', () => plane(1, 1).rotateX(-HALF)), once('shade' + a, () => basic('#000', { map: canvas(64, 64, (c) => { const q = c.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(0.5, 'rgba(0,0,0,.45)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 64) }), transparent: true, opacity: a, depthWrite: false, toneMapped: false })), 0, 0.008, 0, { cast: false, recv: false }); m.scale.set(w, 1, d); m.renderOrder = -5; return m }

// ---------- 종이 표적 ----------
const PW = 1, PH = 1.5
const paper = () => once('paper', () => { const t = canvas(1024, 1536, (c, w, h) => {
  const X = (x) => (x / PW + 0.5) * w, Y = (y) => (0.5 - y / PH) * h, S = 4, sw = w / S, sh = h / S, small = document.createElement('canvas'); small.width = sw * 2; small.height = sh * 2
  const d = small.getContext('2d'), im = d.createImageData(sw * 2, sh * 2); for (let j = 0; j < sh * 2; j++) for (let i = 0; i < sw * 2; i++) { const k = (j * sw * 2 + i) * 4; im.data[k + 3] = inside((i / sw / 2 - 0.5) * PW, (0.5 - j / sh / 2) * PH) ? 255 : 0 } d.putImageData(im, 0, 0)
  c.fillStyle = '#dcd9cf'; c.fillRect(0, 0, w, h); d.globalCompositeOperation = 'source-in'; d.fillStyle = '#1b1c1e'; d.fillRect(0, 0, sw * 2, sh * 2); c.imageSmoothingQuality = 'high'; c.drawImage(small, 0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle'
  const rings = (cx, cy, step, from) => { for (let n = from; n <= 10; n++) { const r = (11 - n) * step / PW * w; c.beginPath(); c.arc(X(cx), Y(cy), r, 0, 7); if (n >= 9) { c.fillStyle = '#dcd9cf'; c.fill() } c.strokeStyle = n >= 9 ? '#1b1c1e' : '#c9c6bc'; c.lineWidth = 2.4; c.stroke(); if (n < 10) { c.fillStyle = n >= 9 ? '#1b1c1e' : '#c9c6bc'; c.font = `500 ${step * w * 0.4}px Arial`; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) c.fillText(n, X(cx) + a * (r - step / PW * w / 2), Y(cy) + b * (r - step / PW * w / 2)) } else { c.font = `500 ${step * w * 0.55}px Arial`; c.fillStyle = '#1b1c1e'; c.fillText('X', X(cx), Y(cy) + 2) } } }
  rings(...CHEST, RING, 4); rings(...HEAD, 0.045, 8)
  // 종이 결과 접힌 자국
  c.globalAlpha = 0.07; for (let i = 0; i < 2600; i++) { c.fillStyle = i % 2 ? '#fff' : '#3a3020'; c.fillRect((i * 397) % w, (i * 811) % h, 2 + i % 3, 1 + i % 4) } c.globalAlpha = 0.12; for (const y of [0.333, 0.667]) { c.fillStyle = '#fff'; c.fillRect(0, h * y - 2, w, 2); c.fillStyle = '#000'; c.fillRect(0, h * y, w, 3) } c.globalAlpha = 1; c.fillStyle = '#55524a'; c.font = '500 19px Arial'; c.textAlign = 'left'; c.fillText('25m SILHOUETTE', 26, h - 26)
}); return std('#fff', 0.92, { map: t, side: 2 }) })
export function hole(parent, local, r = 0.009, tear = '#e9e6dc') {
  const a = once('hole' + r, () => new THREE.CircleGeometry(r, 14)), b = once('torn' + r, () => { const g = new THREE.RingGeometry(r * 0.9, r * 1.7, 14), p = g.attributes.position; for (let i = 14; i < p.count; i++) { const k = 0.78 + ((i * 37) % 10) / 22; p.setXY(i, p.getX(i) * k, p.getY(i) * k) } return g }), o = { polygonOffset: true, polygonOffsetFactor: -4 }
  put(parent, a, once('holem', () => basic('#050505', o)), local.x, local.y, local.z + 0.004, { cast: false, recv: false }); if (tear) put(parent, b, once('tornm' + tear, () => std(tear, 0.95, o)), local.x, local.y, local.z + 0.003, { cast: false, rz: rand(6) })
}
export class Paper {
  constructor(g, x, z, o = {}) {
    this.g = g; this.life = o.life || 5; this.need = o.need || 2; this.t = 0; this.x = x; this.move = o.move || 0; this.stay = o.stay; this.onHit = o.onHit
    const obj = this.obj = group(null, x, o.y || 0, z), s = o.s || 1.12; obj.scale.setScalar(s); if (!o.y) shade(obj, 1.5, 1.1, 0.4)
    // 각목으로 짠 받침대
    for (const k of [-1, 1]) { put(obj, box(0.05, 0.62, 0.05), M.frame, k * 0.44, 0.3, -0.05); put(obj, box(0.05, 0.05, 0.8), M.frame, k * 0.44, 0.03, -0.02) } put(obj, box(0.9, 0.05, 0.05), M.frame, 0, 0.12, -0.05)
    this.turn = group(obj, 0, 1.3, 0); this.turn.rotation.y = o.stay ? 0 : HALF
    for (const k of [-1, 1]) put(this.turn, box(0.045, 1.72, 0.03), M.frame, k * 0.42, -0.05, -0.03); put(this.turn, box(0.86, 0.045, 0.03), M.frame, 0, 0.72, -0.045); put(this.turn, box(PW, PH, 0.008), once('card', () => std('#a58a63', 0.95)), 0, 0, -0.008)
    const m = put(this.turn, plane(PW, PH), paper()); m.userData.part = 'paper'; for (const [a, b] of [[-0.42, 0.7], [0.42, 0.7], [-0.42, -0.7], [0.42, -0.7]]) put(this.turn, cyl(0.007, 0.007, 0.004, 10).rotateX(HALF), M.steel, a, b, 0.002, { cast: false }); this.hits = [m]
  }
  local(h) { return this.turn.worldToLocal(h.point.clone()) }
  hit(h) {
    const p = this.local(h), n = ring(p.x, p.y); hole(this.turn, p, 0.014, '#dbe64f'); this.g.sfx('paper'); this.g.fx.smoke(h.point, '#b9b2a2', 2, 0.1, 0.35)
    if (this.onHit) { this.onHit(p, n); return true }
    if (!n) return false
    this.g.gain(n * 10, h.point, n === 10 ? '10점' : n + '점'); this.need--; if (this.need <= 0 && !this.off) this.off = this.t; return true
  }
  update(dt) {
    this.t += dt; if (this.move) this.obj.position.x = this.x + Math.sin(this.t * this.move) * 1.5; if (this.stay) return
    if (!this.off && this.t > this.life) this.off = this.t
    const k = this.off ? clamp((this.t - this.off - 0.2) * 5, 0, 1) : 1 - clamp(this.t * 5, 0, 1); this.turn.rotation.y = k * HALF; if (this.off && this.t - this.off > 0.6) this.dead = true
  }
}

// ---------- 철판 ----------
const leadMark = (parent, p, r) => put(parent, once('lead' + r, () => new THREE.CircleGeometry(r, 18)), once('leadm', () => std('#4b4d50', 0.5, { metalness: 0.6, transparent: true, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -4 })), p.x, p.y, p.z + 0.004, { cast: false })
export class Plate {
  constructor(g, x, y, z, r, o = {}) {
    Object.assign(this, { g, x, t: 0, fall: 0, o }); const top = this.obj = group(null, x, 0, z), obj = this.car = group(top); shade(obj, 0.9, 0.7, 0.4); if (o.move) put(top, box(o.move[0] * 2 + 0.7, 0.03, 0.08), M.steel, 0, 0.016, 0.02) // 움직이는 철판은 레일 위에 선다
    put(obj, box(0.06, y - r * 0.8, 0.05), M.dark, 0, (y - r * 0.8) / 2, -0.05); put(obj, box(0.55, 0.025, 0.42), M.dark, 0, 0.013, 0); put(obj, box(0.12, 0.05, 0.09), M.steel, 0, y - r * 0.92, -0.04)
    this.hinge = group(obj, 0, y - r * 0.9, 0); const m = put(this.hinge, o.square ? box(r * 1.8, r * 2.3, 0.02) : cyl(r, r, 0.02, 48).rotateX(HALF), painted(o.stop ? '#b3261c' : '#e6e4dc', 0.6, 0.6, 0.2), 0, r * 0.9, 0); m.userData.part = 'steel'; this.hits = [m]
  }
  hit(h) { if (this.down) return false; const ok = this.o.onHit(this, h); leadMark(this.hinge, this.hinge.worldToLocal(h.point.clone()), 0.022); if (ok) { this.down = true; this.g.sfx('ding'); this.g.fx.spark(h.point) } return true }
  update(dt) { this.t += dt; if (this.o.move && !this.down) this.car.position.x = Math.sin(this.t * this.o.move[1]) * this.o.move[0]; if (this.o.life) { if (!this.down && this.t > this.o.life) this.down = true; if (this.down && (this.out = (this.out || 0) + dt) > 0.7) this.dead = true }
    if (this.down) { this.v = (this.v || 0) + dt * 14; this.fall = Math.min(1, this.fall + this.v * dt * 3); this.hinge.rotation.x = -this.fall * 1.52 } if (this.gone) this.dead = true }
}
export class Gong {
  constructor(g, x, y, z, r, o) {
    Object.assign(this, { g, o, t: 0, sw: 0, r }); const obj = this.obj = group(null, x, 0, z), f = M.dark; shade(obj, r * 4, r * 2, 0.45)
    for (const s of [-1, 1]) for (const k of [-1, 1]) put(obj, cyl(0.035, 0.035, y + r + 0.62, 10), f, s * (r + 0.32), (y + r + 0.5) / 2, k * 0.28, { rx: k * -0.24 }); put(obj, cyl(0.035, 0.035, r * 2 + 0.9, 10).rotateZ(HALF), f, 0, y + r + 0.5, 0)
    this.arm = group(obj, 0, y + r + 0.45, 0); for (const s of [-1, 1]) put(this.arm, cyl(0.014, 0.014, 0.5, 6), M.steel, s * r * 0.55, -0.32, 0)
    const face = canvas(256, 256, (c, w) => { c.fillStyle = '#e8e6de'; c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, 7); c.fill(); for (const [k, s] of [['#b3261c', 0.74], ['#e8e6de', 0.48], ['#b3261c', 0.24]]) { c.fillStyle = k; c.beginPath(); c.arc(w / 2, w / 2, s * w / 2, 0, 7); c.fill() } c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.6; c.drawImage(texture('paint').image, 0, 0, w, w) })
    const m = put(this.arm, cyl(r, r, 0.03, 48).rotateX(HALF), painted('#d8d6ce'), 0, -r - 0.45, 0); m.userData.part = 'steel'; this.mid = -r - 0.45; put(this.arm, new THREE.CircleGeometry(r * 0.995, 48), std('#fff', 0.6, { map: face, metalness: 0.15 }), 0, this.mid, 0.018, { cast: false }); this.hits = [m]
    // 바람 자루
    put(obj, cyl(0.03, 0.045, 4.4, 10), M.steel, r + 2, 2.2, 0); this.sock = group(obj, r + 2, 4.25, 0); this.seg = []; let k = this.sock; for (let i = 0; i < 5; i++) { const s = group(k, i ? 0.36 : 0.04, 0, 0); put(s, cyl(0.17 - i * 0.022, 0.19 - i * 0.022, 0.36, 18, true).rotateZ(HALF).translate(0.18, 0, 0), std(i % 2 ? '#e9e5da' : '#d2541d', 0.85, { side: 2 })); this.seg.push(s); k = s }
  }
  hit(h) { const p = this.arm.worldToLocal(h.point.clone()), d = Math.hypot(p.x, p.y - this.mid) / this.r; this.sw = 1; leadMark(this.arm, p, 0.05); this.g.sfx('ding'); this.g.fx.spark(h.point, 22, 3); this.o.onHit(this, h, d); return true }
  update(dt, t) { this.t += dt; this.sw *= Math.exp(-dt * 1.6); this.arm.rotation.x = Math.sin(this.t * 9) * this.sw * 0.45; const w = this.g.wind || 0, k = Math.min(1, Math.abs(w) / 5.5); this.sock.rotation.y = w < 0 ? Math.PI : 0; this.seg.forEach((s, i) => { s.rotation.z = -(1 - k) * (i ? 0.16 : 0.85) + Math.sin(t * 6 - i * 1.1) * 0.05 * (0.3 + k); s.rotation.y = Math.sin(t * 4.2 - i) * 0.08 }); if (this.gone) this.dead = true }
}

// ---------- 날아가는 것 ----------
export class Clay {
  constructor(g, p, v, o) { Object.assign(this, { g, v, o }); const obj = this.obj = group(null, ...p); put(obj, new THREE.LatheGeometry([[0, 0.028], [0.075, 0.028], [0.082, 0.02], [0.115, 0.012], [0.12, 0], [0.128, -0.012], [0.122, -0.016]].map((q) => new THREE.Vector2(...q)), 40).scale(1.35, 1.35, 1.35), std('#e2561b', 0.62, { side: 2 })); obj.rotation.x = 0.55; this.hits = [hitbox(obj, ball(0.42, 10), 'clay')] }
  hit(h) { this.dead = this.done = true; this.g.sfx('clay'); const p = this.obj.position; this.g.fx.burst(p, ['#e2561b', '#c4460f', '#1c1512'], 34, 5, { k: 1.4 }); this.g.fx.smoke(p, '#8a5a3c', 4, 0.5, 0.5); this.o.onHit(this, h); return true }
  update(dt) { this.v.y -= 3.6 * dt; this.obj.position.addScaledVector(this.v, dt); this.obj.children[0].rotation.y += dt * 30; if (this.obj.position.y < 0 && this.v.y < 0) { this.dead = true; this.o.onMiss(this) } }
}
/** 울퉁불퉁한 과일 껍질 */
const skin = (r, sx, sy, n, amp, freq) => { const b = new THREE.SphereGeometry(r, n, n * 0.7 | 0).scale(sx, sy, sx), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (Math.sin(x * freq + 1) * Math.sin(y * freq * 1.3) * Math.sin(z * freq * 0.9 + 2)) * amp; p.setXYZ(i, x * k, y * k, z * k) } b.computeVertexNormals(); return b }
const speckle = (a, b, n, o = {}) => canvas(512, 256, (c, w, h) => { c.fillStyle = a; c.fillRect(0, 0, w, h); o.pre?.(c, w, h); for (let i = 0; i < n; i++) { c.globalAlpha = 0.1 + (i % 7) * 0.03; c.fillStyle = b[i % b.length]; const r = 1 + (i * 13) % (o.r || 5); c.beginPath(); c.ellipse((i * 397) % w, (i * 811) % h, r * 1.6, r, i, 0, 7); c.fill() } })
const FRUIT = {
  수박: ['#c2202c', (o) => { put(o, once('wmg', () => skin(0.2, 1, 1.18, 40, 0.012, 14).rotateZ(HALF)), once('wm', () => std('#fff', 0.38, { map: speckle('#54823c', ['#7fa758', '#2d5526'], 900, { r: 4, pre: (c, w, h) => { c.lineJoin = 'round'; for (let i = 0; i < 11; i++) { c.strokeStyle = i % 2 ? '#1d3f1c' : '#234a20'; c.lineWidth = 9 + (i * 5) % 11; c.beginPath(); for (let y = 0; y <= h; y += 5) c.lineTo((i + 0.5) * w / 11 + Math.sin(y * 0.33 + i * 2) * 5 + Math.sin(y * 0.11 + i) * 6, y); c.stroke() } } }) }))) }, 60, 0.3],
  토마토: ['#b3170f', (o) => { put(o, once('tmg', () => skin(0.13, 1.08, 0.86, 32, 0.05, 11)), once('tm', () => std('#fff', 0.2, { map: speckle('#c11d12', ['#e0452a', '#8f0f0a'], 500) }))); for (let i = 0; i < 5; i++) put(o, once('sep', () => new THREE.ConeGeometry(0.014, 0.09, 5).translate(0, 0.045, 0)), once('sepm', () => std('#3c6a2a', 0.8)), 0, 0.105, 0, { rz: 1.25 * Math.cos(i * 1.256), rx: 1.25 * Math.sin(i * 1.256) }) }, 100, 0.22],
  오렌지: ['#e0801a', (o) => { put(o, once('org', () => skin(0.125, 1, 0.95, 60, 0.012, 150)), once('or', () => std('#fff', 0.45, { map: speckle('#df7413', ['#f09a34', '#b9560a'], 1600, { r: 3 }) }))); put(o, once('ors', () => cyl(0.011, 0.014, 0.012, 8)), once('sepm', () => std('#3c6a2a', 0.8)), 0, 0.119, 0) }, 120, 0.21],
  레몬: ['#e3c43a', (o) => put(o, once('lmg', () => { const g = new THREE.LatheGeometry([[0, -0.165], [0.02, -0.155], [0.045, -0.135], [0.085, -0.1], [0.108, -0.05], [0.114, 0], [0.108, 0.05], [0.085, 0.1], [0.045, 0.138], [0.022, 0.152], [0, 0.155]].map((p) => new THREE.Vector2(...p)), 40); return g }), once('lm', () => std('#fff', 0.4, { map: speckle('#dcbc1f', ['#efd95a', '#a8891a'], 1300, { r: 3 }) }))), 140, 0.21],
}
export class Fruit {
  constructor(g, x, vx, vy, o) {
    this.g = g; this.o = o; this.bomb = o.bomb; this.v = V(vx, vy, 0); this.w = rand(-4, 4); const obj = this.obj = group(null, x, 0.8, o.z || -9.6)
    if (this.bomb) { // 다이너마이트 묶음
      const red = once('tnt', () => std('#fff', 0.8, { map: canvas(256, 128, (c) => { c.fillStyle = '#9d241b'; c.fillRect(0, 0, 256, 128); c.fillStyle = '#d9cdb4'; c.fillRect(0, 44, 256, 40); c.fillStyle = '#2a1a14'; c.font = '700 26px Arial'; c.fillText('DANGER  DANGER', 8, 73) }) })), T = once('tape', () => std('#17181a', 0.6))
      for (const [a, b] of [[0, 0], [0.062, 0], [-0.062, 0], [0.031, 0.054], [-0.031, 0.054], [0.031, -0.054], [-0.031, -0.054]]) { put(obj, cyl(0.03, 0.03, 0.34, 16), red, a, 0, b); put(obj, cyl(0.02, 0.026, 0.012, 12), once('tntc', () => std('#cbb58e', 0.9)), a, 0.175, b) } for (const y of [-0.11, 0.11]) put(obj, cyl(0.098, 0.098, 0.03, 24), T, 0, y, 0)
      put(obj, cyl(0.005, 0.005, 0.14, 6), once('fuse', () => std('#4a4238', 1)), 0.01, 0.24, 0, { rz: -0.4 }); this.fuse = put(obj, ball(0.018, 8), once('spark', () => basic('#ffd27a', { toneMapped: false })), 0.04, 0.305, 0, { cast: false }); this.hits = [hitbox(obj, ball(0.26, 10), 'bomb')]
    } else { const f = FRUIT[o.kind || pick(Object.keys(FRUIT))]; this.col = f[0]; this.pts = f[2]; obj.scale.setScalar(1.35); f[1](obj); this.hits = [hitbox(obj, ball(f[3], 10), 'fruit')] }
  }
  hit(h) {
    this.dead = true; const p = this.obj.position, fx = this.g.fx
    if (this.bomb) { this.g.sfx('boom'); boom(fx, p, 0.8); this.o.onBomb(h) } else { this.g.sfx('splat'); fx.burst(p, [this.col, this.col, '#e8d9b0'], 40, 5, { k: 1.5 }); fx.smoke(p, this.col, 5, 0.34, 0.55); this.g.gain(this.pts, p) } return true
  }
  update(dt) { this.v.y -= 6.2 * dt; this.obj.position.addScaledVector(this.v, dt); this.obj.rotation.z += this.w * dt; this.obj.rotation.x += this.w * 0.6 * dt; if (this.fuse) { this.fuse.scale.setScalar(0.6 + Math.random() * 0.9); if (Math.random() < 0.3) this.g.fx.smoke(this.fuse.getWorldPosition(V()), '#8f8c86', 1, 0.09, 0.4) } if (this.obj.position.y < 0.3) this.dead = true }
}
const boom = (fx, p, k = 1) => { fx.smoke(p, '#ffb35a', 5, 1 * k, 0.9, 0.8); fx.smoke(p, '#3a3632', 12, 1.3 * k, 0.75, 1.8); fx.burst(p, ['#ffb03a', '#ff7a1f'], 40, 9 * k, { glow: 1 }); fx.burst(p, ['#2a2622', '#4a4038'], 24, 6 * k, { k: 1.8 }) }

// ---------- 유원지: 낡은 양철 표적 ----------
const tin = (key, col, draw, w, h) => once('tin' + key, () => { const s = new THREE.Shape(); draw(s); const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 20 }); g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, 0); const k = Math.min(w / (b.max.x - b.min.x), h / (b.max.y - b.min.y)); g.scale(k, k, 1); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) * 1.7 + 0.31, p.getY(i) * 1.7 + 0.13); return g })
const FAIR = {
  duck: ['#d9a63a', (s) => { s.moveTo(-1.02, 0.52); s.quadraticCurveTo(-0.72, 0.62, -0.5, 0.5); s.quadraticCurveTo(-0.1, 0.46, 0.2, 0.62); s.quadraticCurveTo(0.24, 0.8, 0.2, 0.92); s.quadraticCurveTo(0.24, 1.26, 0.56, 1.26); s.quadraticCurveTo(0.84, 1.24, 0.86, 1.02); s.lineTo(1.12, 0.94); s.lineTo(0.86, 0.86); s.quadraticCurveTo(0.8, 0.72, 0.74, 0.62); s.quadraticCurveTo(0.92, 0.36, 0.72, 0.12); s.quadraticCurveTo(0.5, -0.1, 0, -0.1); s.quadraticCurveTo(-0.7, -0.08, -0.86, 0.22); s.closePath() }, 0.72, 0.55, 50],
  rabbit: ['#cfc8ba', (s) => { s.moveTo(-0.3, 0); s.quadraticCurveTo(-0.62, 0.3, -0.36, 0.78); s.quadraticCurveTo(-0.46, 1.05, -0.24, 1.2); s.quadraticCurveTo(-0.5, 1.7, -0.36, 2.02); s.quadraticCurveTo(-0.12, 1.96, -0.06, 1.3); s.lineTo(0.06, 1.3); s.quadraticCurveTo(0.12, 1.96, 0.36, 2.02); s.quadraticCurveTo(0.5, 1.7, 0.24, 1.2); s.quadraticCurveTo(0.46, 1.05, 0.36, 0.78); s.quadraticCurveTo(0.62, 0.3, 0.3, 0); s.closePath() }, 0.5, 0.72, 80],
  star: ['#c9952a', (s) => { for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.42 : 1, a = i * Math.PI / 5; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r) } s.closePath() }, 0.42, 0.42, 300],
}
export class Slider {
  constructor(g, kind, y, z, v, x0, o = {}) {
    const [col, draw, w, h, p] = FAIR[kind]; Object.assign(this, { g, kind, v, y, pts: p, t: rand(9), fall: 0, hop: o.hop ?? 0.12, weave: o.weave ? Math.abs(v) * 1.25 : 0 }); this.obj = group(null, x0, y, z); this.p = group(this.obj)
    const m = once('tinm' + kind, () => { const k = painted(col, 1, 1, kind === 'star' ? 0.75 : 0.25); return k }), k = put(this.p, tin(kind, col, draw, w, h), m); if (v < 0) this.p.scale.x = -1
    put(this.p, new THREE.CircleGeometry(0.075, 28), once('dotr', () => painted('#a3281e', 0.3, 0.3, 0.2)), 0, h * 0.36, 0.018, { cast: false }); put(this.p, new THREE.CircleGeometry(0.036, 24), once('dotw', () => painted('#e6e0d0', 0.3, 0.3, 0.2)), 0, h * 0.36, 0.02, { cast: false }); if (kind === 'duck') put(this.p, new THREE.CircleGeometry(0.014, 12), M.black, 0.145, h * 0.8, 0.018, { cast: false }); k.userData.part = kind; this.hits = [k]
  }
  hit(h) { if (this.down) return false; this.down = true; this.g.sfx(this.kind === 'star' ? 'gift' : 'ding'); this.g.fx.spark(h.point, this.kind === 'star' ? 26 : 10); this.g.gain(this.pts, h.point); return true }
  update(dt) { this.t += dt; this.obj.position.x += (this.v + Math.cos(this.t * 2.6) * this.weave) * dt; this.obj.position.y = this.y + (this.kind === 'rabbit' ? Math.abs(Math.sin(this.t * 3.6)) * this.hop : Math.sin(this.t * 2.6) * 0.02); if (this.down) { this.fall += dt * 9; this.p.rotation.x = -Math.min(HALF, this.fall) } if (this.obj.position.x * Math.sign(this.v) > 4.15) this.dead = true }
}
export class Bottle {
  constructor(g, x, y, z) { this.g = g; this.t = 0; const obj = this.obj = group(null, x, y, z), i = (Math.random() * 3) | 0, c = ['#2c5a34', '#5a3216', '#a9c0b8'][i]; put(obj, once('bot', () => new THREE.LatheGeometry([[0, 0.004], [0.032, 0], [0.036, 0.006], [0.037, 0.15], [0.033, 0.175], [0.0155, 0.21], [0.014, 0.262], [0.0165, 0.264], [0.0165, 0.276], [0.013, 0.278], [0.012, 0.21]].map((p) => new THREE.Vector2(p[0] * 2, p[1] * 2)), 36)), once('botm' + i, () => std(c, 0.06, { transparent: true, opacity: i === 2 ? 0.45 : 0.78, side: 2 }))); put(obj, once('lab', () => cyl(0.0755, 0.0755, 0.13, 36, true)), once('labm' + i, () => std('#fff', 0.85, { map: canvas(256, 64, (k) => { k.fillStyle = '#d9cfb8'; k.fillRect(0, 0, 256, 64); k.fillStyle = ['#7a2018', '#2c4a2c', '#23344e'][i]; k.fillRect(0, 7, 256, 4); k.fillRect(0, 53, 256, 4); k.font = '700 24px Georgia'; k.textAlign = 'center'; for (const x of [64, 192]) k.fillText(['LAGER', 'STOUT', 'SODA'][i], x, 40) }) })), 0, 0.17, 0); this.c = c; this.hits = [hitbox(obj, cyl(0.1, 0.1, 0.58, 10), 'bottle', 0, 0.28, 0)] }
  hit(h) { this.dead = true; this.g.sfx('glass'); this.g.fx.burst(h.point, [this.c, '#cfdcd6', this.c, '#fff'], 46, 4.5, { k: 1.2 }); this.g.fx.smoke(h.point, '#9aa8a0', 2, 0.15, 0.3); this.g.gain(100, h.point); return true }
  update(dt) { this.t += dt }
}

// ---------- 전자 표적: 불이 켜지는 철제 원판 ----------
export class Disc {
  constructor(g, x, y, z, kind, life, o = {}) {
    Object.assign(this, { g, kind, life, t: 0, x, move: o.move || 0 }); const c = this.c = { go: '#3dff8a', no: '#ff2f22', gold: '#ffb02a' }[kind], obj = this.obj = group(null, x, y, z), r = this.r = kind === 'gold' ? 0.2 : 0.32; obj.lookAt(0, 1.6, 0)
    put(obj, cyl(r + 0.075, r + 0.085, 0.07, 48).rotateX(HALF), once('rub', () => std('#17181a', 0.75)), 0, 0, -0.045); const f = put(obj, cyl(r, r, 0.02, 48).rotateX(HALF), once('dface', () => painted('#3a3d41', 0.6, 0.6, 0.6)), 0, 0, -0.012); f.userData.part = kind
    this.m = basic(c, { toneMapped: false }); put(obj, new THREE.TorusGeometry(r + 0.03, 0.012, 10, 64), this.m, 0, 0, -0.005, { cast: false }); for (let i = 0; i < 8; i++) put(obj, once('screw', () => cyl(0.009, 0.009, 0.01, 6).rotateX(HALF)), M.steel, Math.cos(i * 0.785 + 0.39) * (r + 0.062), Math.sin(i * 0.785 + 0.39) * (r + 0.062), -0.008, { cast: false })
    if (kind === 'no') for (const s of [-1, 1]) put(obj, box(r * 1.15, 0.035, 0.004), this.m, 0, 0, 0.003, { rz: s * 0.785, cast: false }); else put(obj, new THREE.CircleGeometry(r * 0.16, 28), this.m, 0, 0, 0.003, { cast: false })
    this.glow = put(obj, plane(r * 4.6, r * 4.6), basic(c, { map: once('glowt', () => { const t = canvas(128, 128, (k) => { const q = k.createRadialGradient(64, 64, 10, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,.55)'); q.addColorStop(0.45, 'rgba(255,255,255,.28)'); q.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = q; k.fillRect(0, 0, 128, 128) }); return t }), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55, toneMapped: false }), 0, 0, 0.02, { cast: false, recv: false })
    // 야외에서는 삼각 받침 위에, 실내에서는 쇠줄에 매달아 둔다
    if (o.stand) { put(obj, cyl(0.022, 0.022, y - r, 12), M.dark, 0, -(y + r) / 2, -0.06); for (let i = 0; i < 3; i++) put(obj, cyl(0.014, 0.014, 0.55, 8).translate(0, -0.27, 0), M.dark, 0, -y + 0.42, -0.06, { rx: Math.cos(i * 2.09) * 0.7, rz: Math.sin(i * 2.09) * 0.7 }); shade(obj, 0.9, 0.7, 0.35).position.y = -y + 0.01 }
    else { const up = put(obj, cyl(0.006, 0.006, 6, 5), M.steel, 0, 3 + r, -0.05, { cast: false }); up.userData.up = 1 } this.hits = [f]
  }
  hit(h) { this.dead = true; this.g.fx.spark(h.point, 18); if (this.kind === 'no') { this.g.sfx('bad'); this.g.oops(150, h.point, '빨간불') } else { this.g.sfx('ding'); const fast = 1 - this.t / this.life; this.g.gain((this.kind === 'gold' ? 250 : 60) + Math.round(fast * 8) * 10, h.point) } return true }
  update(dt) { this.t += dt; if (this.move) this.obj.position.x = this.x + Math.sin(this.t * 2.6 + this.x) * this.move; const left = 1 - this.t / this.life, k = this.t < 0.1 ? this.t * 10 : left < 0.25 ? (Math.sin(this.t * 34) > 0 ? 1 : 0.35) : 1; this.m.color.set(this.c).multiplyScalar(k); this.glow.material.opacity = 0.55 * k; if (this.t > this.life) { this.dead = true; if (this.kind !== 'no') this.g.combo = 0 } }
}

// ---------- 카드 ----------
const SUIT = [['별', '#9a7414', (c) => { for (let i = 0; i < 10; i++) c.lineTo(50 + Math.sin(i * Math.PI / 5) * (i % 2 ? 14 : 36), 52 - Math.cos(i * Math.PI / 5) * (i % 2 ? 14 : 36)) }], ['하트', '#8f1d1d', (c) => { c.moveTo(50, 84); c.bezierCurveTo(-2, 46, 18, 8, 50, 32); c.bezierCurveTo(82, 8, 102, 46, 50, 84) }], ['달', '#3a3f6b', (c) => { c.arc(50, 50, 35, 0.9, 5.4); c.arc(66, 42, 28, 4.9, 1.4, true) }], ['물방울', '#1f5a86', (c) => { c.moveTo(50, 12); c.bezierCurveTo(62, 36, 80, 48, 80, 62); c.arc(50, 60, 30, 0, Math.PI); c.bezierCurveTo(20, 48, 38, 36, 50, 12) }], ['잎', '#2f5e33', (c) => { c.moveTo(18, 82); c.bezierCurveTo(4, 30, 44, 12, 84, 16); c.bezierCurveTo(88, 58, 66, 92, 18, 82) }], ['세모', '#a8501a', (c) => { c.moveTo(50, 14); c.lineTo(88, 82); c.lineTo(12, 82) }], ['네모', '#1b1c1f', (c) => c.rect(20, 20, 60, 60)], ['동그라미', '#5a2a5a', (c) => { c.arc(50, 50, 35, 0, 7); c.arc(50, 50, 20, 0, 7, true) }]]
export const SUITS = SUIT
export class Card {
  constructor(g, x, y, z, suit, o) {
    Object.assign(this, { g, suit, o, up: 1, want: 1, t: 0, home: [x, y], z, mv: 1 }); const obj = this.obj = group(null, x, y, z), s = o.size, e = once('cardedge', () => std('#cfc8b8', 0.9))
    const side = (i) => once('face' + i, () => std('#fff', 0.88, { map: canvas(512, 512, (c, w) => { const [, col, f] = i >= 0 ? SUIT[i] : []; c.fillStyle = i >= 0 ? '#e6e2d6' : '#b69a72'; c.fillRect(0, 0, w, w); c.globalAlpha = 0.09; for (let k = 0; k < 1500; k++) { c.fillStyle = k % 2 ? '#fff' : '#3a2a18'; c.fillRect((k * 397) % w, (k * 811) % w, 2 + k % 4, 1 + k % 2) } c.globalAlpha = 0.93; if (i >= 0) { c.strokeStyle = '#2a2a2a'; c.lineWidth = 3; c.strokeRect(22, 22, w - 44, w - 44); c.translate(66, 66); c.scale(3.8, 3.8); c.fillStyle = col; c.beginPath(); f(c); c.fill() } else { c.strokeStyle = '#2a211a'; for (const r of [60, 110, 160, 210]) { c.lineWidth = 3; c.beginPath(); c.arc(w / 2, w / 2, r, 0, 7); c.stroke() } c.fillStyle = '#2a211a'; c.beginPath(); c.arc(w / 2, w / 2, 16, 0, 7); c.fill(); c.fillRect(w / 2 - 1.5, 20, 3, w - 40); c.fillRect(20, w / 2 - 1.5, w - 40, 3) } }) }))
    this.m = put(obj, box(s, s, 0.012), [e, e, e, e, side(suit), side(-1)]); this.m.userData.part = 'card'; put(obj, cyl(0.02, 0.02, 0.02, 14).rotateX(HALF), once('pin', () => std('#9c2a20', 0.3)), 0, s * 0.45, 0.016, { cast: false }); this.hits = [this.m]
  }
  /** 다른 자리로 천천히 옮겨 간다 */
  go(to) { this.from = this.home; this.home = to; this.mv = 0; this.side = this.from[0] + this.from[1] * 0.1 < to[0] + to[1] * 0.1 ? 1 : 2 }
  hit(h) { if (this.want || this.done) return false; this.g.sfx('flip'); this.o.onFlip(this, h); return true }
  update(dt) { this.t += dt; if (this.mv < 1) { this.mv = Math.min(1, this.mv + dt * 1.5); const k = this.mv * this.mv * (3 - 2 * this.mv), a = this.from, b = this.home; this.obj.position.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, this.z + Math.sin(this.mv * Math.PI) * 0.35 * this.side) }
    this.up += clamp(this.want - this.up, -dt * 4, dt * 4); this.m.rotation.y = (1 - this.up) * Math.PI; this.m.position.z = 0.02 + Math.sin(this.up * Math.PI) * 0.45; if (this.done) { this.done += dt; if (this.done > 1.2) { this.v = (this.v || 0) + dt * 9; this.obj.position.y -= this.v * dt; this.obj.rotation.x += dt * 3 } if (this.obj.position.y < 0) this.dead = true } }
}

// ---------- 사진 표적: 강도와 시민 ----------
const MEN = { bad0: [0.502, 0.756, 0.117], bad1: [0.493, 0.756, 0.117], bad2: [0.496, 0.756, 0.117], ok0: [0.5, 0.756, 0.117], ok1: [0.5, 0.701, 0.115], ok2: [0.5, 0.756, 0.117], ok3: [0.5, 0.701, 0.115] }
const men = {}
export const fetchMen = () => Promise.all(Object.keys(MEN).map((k) => tex(`assets/tex/man_${k}.webp`).then((t) => (men[k] = t))))
export class Popup {
  constructor(g, [x, y, z], good, life) {
    Object.assign(this, { g, good, life, t: 0 }); const k = pick(Object.keys(MEN).filter((n) => n.startsWith('ok') === !!good)), obj = this.obj = group(null, x, y, z); this.head = MEN[k]; const w = 0.86, h = 1.29, low = y < 0.1; obj.rotation.y = Math.atan2(-x, -z) * 0.7
    if (low) { shade(obj, 1, 0.7, 0.4); put(obj, box(0.5, 0.13, 0.3), M.dark, 0, 0.07, -0.05) } this.arm = group(obj, 0, low ? 0.12 : 0, 0); this.low = low; const y0 = low ? 0.5 : 0
    if (low) for (const s of [-1, 1]) put(this.arm, box(0.035, 0.62, 0.02), M.steel, s * 0.15, 0.3, -0.02); else { put(this.arm, box(w + 0.06, 0.035, 0.035), M.steel, 0, h, -0.02); for (const s of [-1, 1]) put(this.arm, cyl(0.007, 0.007, 3.2, 6), M.black, s * 0.34, h + 1.6, -0.02) } // 위쪽 표적은 줄에 매달려 있다
    const m = put(this.arm, plane(w, h).translate(0, y0 + h / 2, 0), once('man' + k, () => std('#fff', 0.85, { map: men[k] }))); put(this.arm, box(w, h, 0.012).translate(0, y0 + h / 2, -0.009), once('card', () => std('#a58a63', 0.95))); m.userData.part = 'man'; this.hits = [m]; this.pose(0)
  }
  pose(k) { if (this.low) this.arm.rotation.x = -HALF * (1 - k); else this.arm.rotation.y = HALF * (1 - k); this.arm.visible = k > 0.01 }
  hit(h) {
    if (this.down || !h.uv) return false; const u = h.uv.x, v = h.uv.y, [hu, hv, r] = this.head, head = ((u - hu) / (r * 1.02)) ** 2 + ((v - hv - 0.01) / r) ** 2 < 1, body = v < hv - r * 0.72 && Math.abs(u - 0.5) < 0.36
    hole(this.arm, this.arm.worldToLocal(h.point.clone()), 0.012); this.g.sfx('paper'); this.g.fx.smoke(h.point, '#b9b2a2', 2, 0.12, 0.35); if (!head && !body) return false
    this.down = true; this.life = this.t; if (this.good) { this.g.sfx('bad'); this.g.oops(200, h.point, '시민') } else this.g.gain(head ? 150 : 100, h.point, head ? '헤드샷' : ''); return true
  }
  update(dt) { this.t += dt; const u = clamp(this.t * 4.5, 0, 1), k = this.t < this.life ? 1 - (1 - u) ** 3 : 1 - clamp((this.t - this.life - (this.down ? 0.25 : 0)) * 4.5, 0, 1) ** 2; this.pose(k); if (this.t > this.life + 0.6) this.dead = true }
}

// ---------- 선물: 상자를 매단 드론 ----------
export const GIFTS = { ammo: ['탄창 가득', '#d9a02a'], life: ['생명 +1', '#2c7d49'], time: ['시간 +6초', '#3d86c6'], slow: ['느린 화면', '#7a62b8'] }
export class Gift {
  constructor(g, kind) {
    Object.assign(this, { g, kind, t: rand(5) }); const col = GIFTS[kind][1], s = pick([-1, 1]); this.v = -s * rand(0.8, 1.05); const obj = this.obj = group(null, s * 4.8, rand(2.9, 3.6), -11); this.y = obj.position.y; obj.scale.setScalar(1.15)
    const label = once('gift' + kind, () => std('#fff', 0.8, { map: canvas(512, 512, (c, w) => {
      c.fillStyle = '#b18a5c'; c.fillRect(0, 0, w, w); c.globalAlpha = 0.12; for (let i = 0; i < 900; i++) { c.fillStyle = i % 2 ? '#5a3d1e' : '#e3c79c'; c.fillRect(0, (i * 7) % w, w, 1) } c.globalAlpha = 1; c.fillStyle = col; c.fillRect(0, 206, w, 100); c.fillRect(206, 0, 100, w); c.fillStyle = '#ece7da'; c.beginPath(); c.roundRect(116, 116, 280, 280, 14); c.fill(); c.fillStyle = c.strokeStyle = '#1c1c1c'; c.lineCap = 'round'
      if (kind === 'life') { c.fillStyle = col; c.beginPath(); c.roundRect(116, 116, 280, 280, 14); c.fill(); c.fillStyle = '#f2f0e8'; c.fillRect(226, 164, 60, 184); c.fillRect(164, 226, 184, 60) } else if (kind === 'ammo') for (const x of [178, 236, 294]) { c.fillRect(x, 236, 40, 104); c.beginPath(); c.moveTo(x, 228); c.quadraticCurveTo(x + 4, 178, x + 20, 164); c.quadraticCurveTo(x + 36, 178, x + 40, 228); c.fill() } else { c.lineWidth = 16; c.beginPath(); c.arc(256, 256, 88, 0, 7); c.stroke(); c.beginPath(); c.moveTo(256, 200); c.lineTo(256, 258); c.lineTo(296, 282); c.stroke() }
    }) }))
    put(obj, box(0.56, 0.5, 0.5), label, 0, -0.62, 0); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(obj, cyl(0.005, 0.005, 0.36, 4), M.black, a * 0.2, -0.2, b * 0.17, { rz: a * 0.18, rx: b * -0.15, cast: false })
    const shell = once('dshell', () => std('#2a2c2f', 0.45, { metalness: 0.2 })); put(obj, new THREE.SphereGeometry(0.2, 28, 16).scale(1, 0.42, 1.25), shell); put(obj, box(0.16, 0.05, 0.22), M.black, 0, -0.09, 0); put(obj, ball(0.035, 14), once('eye', () => std('#0a0c12', 0.05, { metalness: 0.4 })), 0, -0.07, 0.2); this.rot = []
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { put(obj, box(0.4, 0.03, 0.045), shell, a * 0.27, 0.02, b * 0.24, { ry: -a * b * 0.72 }); put(obj, cyl(0.035, 0.04, 0.08, 16), M.steel, a * 0.42, 0.05, b * 0.38); this.rot.push(put(obj, once('prop', () => new THREE.CircleGeometry(0.21, 40).rotateX(-HALF)), once('propm', () => basic('#9aa0a6', { transparent: true, opacity: 0.2, side: 2, depthWrite: false })), a * 0.42, 0.1, b * 0.38, { cast: false }), put(obj, box(0.4, 0.004, 0.022), M.black, a * 0.42, 0.1, b * 0.38, { cast: false })); put(obj, ball(0.014, 8), basic(b > 0 ? '#ff3a2a' : '#3aff7a', { toneMapped: false }), a * 0.42, -0.005, b * 0.38, { cast: false }) }
    this.hits = [hitbox(obj, box(0.85, 1.15, 0.75), 'gift', 0, -0.38, 0)]; this.gift = true
  }
  hit(h) { this.dead = true; const p = this.obj.position.clone(); p.y -= 0.6; this.g.fx.burst(p, ['#b18a5c', '#8a6a44', '#ece7da', GIFTS[this.kind][1]], 46, 5, { k: 1.8 }); this.g.fx.smoke(p, '#a08a70', 6, 0.5, 0.5); this.g.fx.spark(this.obj.position, 14); this.g.gift(this.kind, p); return true }
  update(dt) { this.t += dt; const o = this.obj; o.position.x += this.v * dt; o.position.y = this.y + Math.sin(this.t * 1.7) * 0.08; o.rotation.z = -this.v * 0.12 + Math.sin(this.t * 2.3) * 0.03; o.rotation.y = Math.sin(this.t * 0.7) * 0.25; this.rot.forEach((r, i) => (r.rotation.y += dt * (i % 4 < 2 ? 47 : -47))); if (Math.abs(o.position.x) > 5.2) this.dead = true }
}

// ---------- 화면 오른쪽 아래의 장전 상자: 군용 탄통 ----------
export function reloadBox() {
  const obj = group(null), o = { cast: false, recv: false }, green = once('can', () => painted('#68724e', 1.1, 0.8, 0.2)), dark = once('can2', () => painted('#525b3c', 1, 0.6, 0.2)), brass = once('brass', () => std('#b99250', 0.27, { metalness: 0.95 })), tip = once('copper', () => std('#9a6a4c', 0.3, { metalness: 0.95 }))
  put(obj, box(0.62, 0.38, 0.3), green, 0, -0.1, 0, o); for (const y of [-0.27, 0.075]) put(obj, box(0.635, 0.02, 0.315), dark, 0, y, 0, o); for (const x of [-0.24, 0.24]) put(obj, box(0.012, 0.34, 0.306), dark, x, -0.1, 0, o)
  // 뒤로 젖힌 뚜껑
  const lid = group(obj, 0, 0.09, -0.16); lid.rotation.x = -1.15; put(lid, box(0.64, 0.035, 0.32), green, 0, 0, -0.16, o); put(lid, new THREE.TorusGeometry(0.1, 0.012, 8, 24, Math.PI).rotateX(-HALF), M.steel, 0, 0.03, -0.1, o)
  put(obj, box(0.11, 0.13, 0.02), M.steel, 0.36, -0.03, 0, { ...o, ry: HALF }); put(obj, box(0.56, 0.02, 0.24), M.black, 0, 0.05, 0, o)
  const face = canvas(1024, 560, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#d8c25a'; c.strokeStyle = '#d8c25a'; c.lineWidth = 12; for (const r of [150, 92]) { c.beginPath(); c.arc(250, h / 2, r, 0, 7); c.stroke() } c.beginPath(); c.arc(250, h / 2, 34, 0, 7); c.fill(); c.font = `700 236px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('장전', 700, h / 2 + 12); c.globalCompositeOperation = 'destination-out'; c.globalAlpha = 0.5; for (let i = 0; i < 90; i++) { c.beginPath(); c.ellipse((i * 397) % w, (i * 211) % h, 3 + i % 13, 2 + i % 5, i, 0, 7); c.fill() } })
  const f = put(obj, plane(0.56, 0.306), basic('#fff', { map: face, transparent: true }), 0, -0.1, 0.1525, o); f.material.userData.keep = true; obj.userData.face = f.material
  const sh = once('shell', () => new THREE.LatheGeometry([[0, 0], [0.03, 0], [0.03, 0.008], [0.026, 0.012], [0.03, 0.018], [0.029, 0.15], [0.02, 0.18], [0.02, 0.205]].map((p) => new THREE.Vector2(...p)), 24)), bl = once('bullet', () => new THREE.LatheGeometry([[0.02, 0], [0.02, 0.03], [0.014, 0.075], [0.005, 0.1], [0, 0.102]].map((p) => new THREE.Vector2(...p)), 20))
  for (let i = 0; i < 16; i++) { const x = -0.245 + (i % 8) * 0.07, z = i < 8 ? 0.055 : -0.045, y = 0.0 + ((i * 7) % 3) * 0.006, r = ((i * 5) % 7 - 3) * 0.012; put(obj, sh, brass, x, y, z, { ...o, rz: r }); put(obj, bl, tip, x - Math.sin(r) * 0.205, y + 0.205, z, { ...o, rz: r }) }
  obj.userData.hit = hitbox(obj, box(0.74, 0.72, 0.36), 'reload', 0, 0.03, 0); return obj
}

// ---------- 좀비 ----------
const WALK = ['m14', 'm09', 'b07', 'f13', 'f09'], X = V(1, 0, 0), Y = V(0, 1, 0)
const KIND = {
  walk: { v: [0.85, 1.15], pts: 100, who: WALK, clip: ['drunk', 'bruised', 'injured'] }, run: { v: [2.5, 3], pts: 150, who: ['m20', 'm09', 'f13'], clip: ['runhurt', 'runhurt', 'run'] }, crawl: { v: [1, 1.35], pts: 150, who: WALK, clip: ['idle'] },
  fat: { v: [0.75, 0.9], pts: 120, s: 1.1, wide: 1.22, who: ['g01'], clip: ['bruised', 'drunk'] }, bomb: { v: [0.95, 1.2], pts: 200, who: ['c07'], clip: ['drunk', 'injured'] }, boss: { v: [0.95, 0.95], pts: 3000, s: 2.15, wide: 1.2, hp: 42, who: ['g01'], clip: ['drunk'] },
}
export const PEOPLE = [...new Set(Object.values(KIND).flatMap((k) => k.who))]
export class Zombie {
  constructor(g, kind, x, z, o = {}) {
    const K = KIND[kind], s = (K.s || 1) * (o.s || rand(0.97, 1.05))
    Object.assign(this, { g, kind, K, s, hp: o.hp || K.hp || ZOMBIE_HP, max: o.hp || K.hp || ZOMBIE_HP, t: rand(9), slowed: 0, die: 0, v: rand(...K.v) * (o.speed || 1), tx: x * 0.22, rise: o.rise ? 0 : 1, zig: kind === 'run' ? rand(0.4, 0.9) : 0, reach: rand(0.35, 1), side: pick([-1, 1]), nod: rand(-0.15, 0.2), tilt: rand(-0.3, 0.3) })
    const b = this.b = new Body(o.who || pick(K.who)), obj = this.obj = b.obj; obj.position.set(x, 0, z); obj.scale.set(s * (K.wide || 1), s, s * (K.wide || 1)); const m = b.play(pick(K.clip)); this.pace = m.speed * s; this.act = b.act
    if (kind === 'crawl') { b.root.rotation.x = 1.44; b.root.position.y = 0.03 }
    this.blob = shade(obj, kind === 'crawl' ? 1.1 : 0.95, kind === 'crawl' ? 1.9 : 0.8, 0.5)
    const h = (r, l, p) => hitbox(obj, once(`zh${r}${l}`, () => (l ? cap(r, l, 8) : ball(r, 10))), p); this.hits = [h(0.145, 0, 'head'), h(0.215, 0.34, 'body'), h(0.17, 0.5, 'body')]
    if (kind === 'bomb') { // 등에 멘 빨간 가스통
      const t = this.tank = group(obj), red = once('tank', () => painted('#b0221a', 1, 1, 0.3)); put(t, once('tk', () => cap(0.13, 0.34, 28)), red); put(t, cyl(0.035, 0.04, 0.07, 16), M.steel, 0, 0.32, 0); put(t, new THREE.TorusGeometry(0.045, 0.01, 8, 20).rotateX(HALF), M.steel, 0, 0.37, 0); put(t, once('tkl', () => cyl(0.1315, 0.1315, 0.12, 28, true)), once('tklm', () => std('#fff', 0.8, { map: canvas(512, 96, (c) => { c.fillStyle = '#e5dfcf'; c.fillRect(0, 0, 512, 96); c.fillStyle = '#1a1a1a'; c.font = `700 58px ${FONT}`; for (const x of [16, 272]) c.fillText('LPG 화기엄금', x, 69, 230) }) }))); for (const y of [-0.12, 0.13]) put(t, once('strap', () => cyl(0.135, 0.135, 0.025, 28, true)), M.black, 0, y, 0); this.hits.push(hitbox(t, once('zt', () => cap(0.16, 0.36, 8)), 'barrel'))
    }
    this.look(); this.act.time = Math.random() * this.act.getClip().duration; this.update(0, 0)
  }
  look() { const p = this.obj.position; this.obj.rotation.y = Math.atan2(-p.x, -p.z) }
  get alive() { return !this.die }
  /** 맞는 덩어리를 뼈 위치에 맞춰 옮긴다 */
  place() {
    const b = this.b, L = (n, v) => this.obj.worldToLocal(b.pos(n, v)), hd = L('Head', P1), nk = L('Neck', P2), pv = L('Pelvis', P3), [h, t, l] = this.hits
    P4.subVectors(hd, nk).normalize(); h.position.copy(hd).addScaledVector(P4, 0.085); t.position.lerpVectors(pv, nk, 0.52); t.quaternion.setFromUnitVectors(Y, P4.subVectors(nk, pv).normalize()); L('L_Calf', P1); L('R_Calf', P5).add(P1).multiplyScalar(0.5); l.position.lerpVectors(pv, P5, 0.85); l.quaternion.setFromUnitVectors(Y, P4.subVectors(pv, P5).normalize())
    if (this.tank) { const sp = L('Spine2', P1); this.tank.position.set(sp.x + 0.2 * this.side, sp.y + 0.02, sp.z - 0.13); this.tank.rotation.set(0.12, 0, -0.16 * this.side) } this.blob.position.set(pv.x, 0.008 - this.obj.position.y / this.s, pv.z)
  }
  hit(h, part) {
    if (this.die) return false
    const g = this.g, p = h.point; if (part === 'barrel') { this.explode(); return true }
    g.sfx(part === 'head' ? 'splat' : 'body'); g.fx.smoke(p, part === 'head' ? '#3a2220' : '#4a4038', part === 'head' ? 6 : 4, 0.22 * this.s, 0.6); g.fx.burst(p, ['#2a1614', '#3a2a22', '#5a5048'], part === 'head' ? 16 : 9, 2.6)
    if (this.kind === 'boss') { this.hp -= part === 'head' ? 2 : 1; g.gain(part === 'head' ? 80 : 40, p, part === 'head' ? '머리' : ''); this.slowed = 0.12; this.jerk = 0.35; if (this.hp <= 0) this.kill('body', p); return true }
    this.hp = hurt(this.hp, part); if (this.hp <= 0) this.kill(part, p); else { this.slowed = 0.6; this.jerk = 1; this.jx = rand(-1, 1); g.gain(20, p, '한 발 더') } return true
  }
  kill(part, p) {
    this.die = 0.0001; const g = this.g, dir = V(this.obj.position.x, 0, this.obj.position.z).normalize(), v = V(0, 0, 0); if (this.rise >= 1) v.copy(dir).multiplyScalar(-this.v * 0.8)
    // 맞은 자리를 뒤로 떠밀며 쓰러뜨린다
    const k = (part === 'barrel' ? 0.09 : part === 'head' ? 0.03 : 0.021) * Math.sqrt(this.s); this.fall = new Fall(this.b, v, (o) => { const hit = (i, a) => { o[i].x -= dir.x * k * a; o[i].z -= dir.z * k * a }; if (part === 'head') { hit(0, 2.1); hit(1, 1) } else if (part === 'barrel') { for (let i = 0; i < 15; i++) { hit(i, rand(0.4, 1.3)); o[i].y -= rand(0.02, 0.07) } } else { hit(1, 1.3); hit(this.side > 0 ? 3 : 4, 2.2); hit(2, 0.5) } }, this.s); this.blob.visible = false; g.killed(this, part, p)
  }
  explode() { const p = this.obj.position.clone(); p.y = 1; this.g.sfx('boom'); boom(this.g.fx, p, 1.25); this.g.shake = 0.55; this.kill('barrel', p); if (this.tank) this.tank.visible = false; for (const z of this.g.ents) if (z instanceof Zombie && z.alive && z !== this && z.obj.position.distanceTo(this.obj.position) < 4.2) { if (z.kind === 'boss') { z.hp -= 6; if (z.hp <= 0) z.kill('body', z.obj.position) } else z.kill('barrel', z.obj.position.clone().setY(1.3)) } }
  update(dt, time) {
    this.t += dt; const o = this.obj, b = this.b
    if (this.die) { this.die += dt; this.fall.update(dt); if (this.die > 3.2) o.position.y -= dt * 0.35; if (this.die > (this.kind === 'boss' ? 5 : 4.4)) this.dead = true; return }
    if (this.rise < 1) { this.rise = Math.min(1, this.rise + dt * 0.62); const e = this.rise; o.position.y = -1.75 * (1 - e) ** 1.4; if (this.t % 0.16 < dt && e < 0.85) this.g.fx.smoke(V(o.position.x + rand(-0.3, 0.3), 0.06, o.position.z + 0.2), this.g.view.w.dust, 2, 0.4, 0.6) } else o.position.y = 0
    this.slowed = Math.max(0, this.slowed - dt); const v = this.rise < 1 ? 0 : this.v * (this.slowed ? 0.12 : 1) * (this.hold ? 0 : 1), p = o.position
    // 플레이어 쪽으로
    const dist = Math.max(0.1, -p.z - 1.6); p.z += v * dt; p.x += (this.tx - p.x) / dist * v * dt + (this.zig ? Math.cos(this.t * 2.4) * this.zig * dt * Math.min(1, dist / 6) : 0); this.look(); if (this.zig) o.rotation.y += Math.cos(this.t * 2.4) * this.zig * 0.2
    this.act.timeScale = this.kind === 'crawl' ? 0.3 : Math.max(0.12, v / this.pace); b.mix.update(dt); o.updateMatrixWorld(true); this.pose(dt); this.place()
    if (p.z > -2.4 && this.kind !== 'boss') { this.dead = true; this.g.bitten(this) }
  }
  /** 걸음 위에 덧입히는 동작: 팔 뻗기, 벌어진 턱, 맞았을 때 움찔 */
  pose() {
    const b = this.b, F = P1.set(-this.obj.position.x, 0, -this.obj.position.z).normalize().clone(), S = V(F.z, 0, -F.x), D = (f, s, u) => V(F.x * f + S.x * s, u, F.z * f + S.z * s).normalize(), t = this.t
    b.turn('MJaw', S, 0.28 + Math.sin(t * 2.3) * 0.08)
    if (this.kind === 'crawl') {
      // 어깨가 목뼈에 달려 있어서 고개를 먼저 든 다음 팔을 맞춘다
      const a = Math.sin(t * this.v * 2.6); b.turn('Neck', S, -0.6); b.turn('Head', S, -0.55 + this.nod * 0.5); b.turn('Head', F, a * 0.12); for (const [n, k] of [['L', 1], ['R', -1]]) { const q = a * k; b.aim(n + '_UpperArm', n + '_Forearm', D(0.72 + q * 0.4, k * 0.5, -0.3 + Math.max(0, q) * 0.4)); b.aim(n + '_Forearm', n + '_Hand', D(0.85 + q * 0.2, -k * 0.12, -0.33 + Math.max(0, q) * 0.45)); b.aim(n + '_Hand', n + '_Finger2', D(1, 0, -0.12)); b.aim(n + '_Thigh', n + '_Calf', D(-0.95, k * (0.2 + Math.max(0, -q) * 0.3), 0.02)); b.aim(n + '_Calf', n + '_Foot', D(-0.98, k * 0.05, 0.03 + Math.max(0, q) * 0.12)); b.aim(n + '_Foot', n + '_Toe0', D(-0.9, 0, -0.35)) }
      return
    }
    b.turn('Head', F, this.tilt); b.turn('Head', S, this.nod)
    const near = clamp((14 + this.obj.position.z * 1) / 9 + 0.35, 0, 1) * this.reach, up = this.rise < 1 ? 1 : 0, w = this.kind === 'run' ? near * 0.55 : up || near * 0.92
    if (w > 0.03) for (const [n, k] of [['L', 1], ['R', -1]]) { const q = Math.sin(t * 1.7 + k) * 0.09, one = k === this.side ? 1 : 0.55; b.aim(n + '_UpperArm', n + '_Forearm', up ? D(0.55, k * 0.25, 0.55 + q) : D(0.86, k * 0.2, -0.2 + q), up ? 1 : w * one); b.aim(n + '_Forearm', n + '_Hand', up ? D(0.7, 0, 0.5) : D(0.97, -k * 0.1, 0.04 + q), up ? 1 : w * one); b.aim(n + '_Hand', n + '_Finger2', D(0.86, 0, -0.42 + q), w * one * 0.8) }
    if (this.jerk > 0) { const k = this.jerk; b.turn('Spine1', S, -0.5 * k); b.turn('Spine1', Y, (this.jx || 0) * 0.6 * k); b.turn('Head', S, -0.35 * k); this.jerk = Math.max(0, k - 0.045) }
  }
}
const P1 = V(0, 0, 0), P2 = V(0, 0, 0), P3 = V(0, 0, 0), P4 = V(0, 0, 0), P5 = V(0, 0, 0)
/** 거인이 던지는 돌덩이. 쏴서 부술 수 있다 */
export class Rock {
  constructor(g, from) { this.g = g; this.t = 0; this.T = 2.3; this.a = from.clone(); this.z = V(rand(-1.2, 1.2), 1.5, -1.2); const obj = this.obj = group(null); obj.position.copy(from); this.m = put(obj, once('rock', () => { const b = new THREE.IcosahedronGeometry(0.3, 4), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + Math.sin(x * 11 + 1) * 0.1 + Math.sin(y * 13 + 2) * 0.09 + Math.sin(z * 9) * 0.1; p.setXYZ(i, x * k, y * k * 0.85, z * k) } b.computeVertexNormals(); return b }), once('rockm', () => stone(1, 1, '#b5aea2'))); this.hits = [hitbox(obj, ball(0.46, 8), 'rock')] }
  hit() { this.dead = true; this.g.sfx('clay'); const p = this.obj.position; this.g.fx.burst(p, ['#6d675e', '#4a453f', '#8d867a'], 40, 5, { k: 2 }); this.g.fx.smoke(p, '#8d867a', 8, 0.6, 0.6); this.g.gain(100, p, '막음'); return true }
  update(dt) { this.t += dt; const k = this.t / this.T, p = this.obj.position; p.lerpVectors(this.a, this.z, k); p.y += Math.sin(k * Math.PI) * 2.2; this.m.rotation.x += dt * 4; this.m.rotation.z += dt * 2.4; if (k >= 1) { this.dead = true; this.g.bitten(this) } }
}
