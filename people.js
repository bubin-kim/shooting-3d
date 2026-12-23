// 사람 모델 불러오기와 뼈 다루기. 모델과 움직임: Microsoft Rocketbox (MIT)
import * as THREE from 'three'
import { clone } from './vendor/SkeletonUtils.js'
import { tex, glb, json } from './load.js?v=5'

const P = 'assets/people/'
/** 재질 이름 → 사진 */
const SKINS = {
  m14: { body: 1, head: 1 }, m09: { body: 1, head: 1, opacity: 1 }, b07: { body: 1, head: 1 }, f13: { body: 1, head: 1, opacity: 1 }, f09: { body: 1, head: 1, opacity: 1 }, m20: { body: 1, head: 1 }, c07: { body: 1, head: 1, helmet: 1 }, g01: { body: 1, head: 1, opacity: 1 },
}
const made = {}
export const person = (k) => (made[k] ||= (async () => {
  const names = Object.keys(SKINS[k]), [g, ...maps] = await Promise.all([glb(P + k + '.glb'), ...names.flatMap((n) => [tex(P + `${k}_${n}.webp`, {}), n === 'body' || n === 'head' ? tex(P + `${k}_${n}n.webp`, { data: true }) : null])])
  const mats = {}; names.forEach((n, i) => { mats[n] = new THREE.MeshStandardMaterial({ map: maps[i * 2], normalMap: maps[i * 2 + 1] || null, roughness: n === 'head' ? 0.62 : 0.86, metalness: 0, ...(n === 'opacity' ? { alphaTest: 0.35, side: 2 } : {}) }); mats[n].userData.keep = true })
  const root = g.scene; root.traverse((m) => { if (m.isMesh) { m.material = mats[m.material.name] || mats.body; m.geometry.userData.keep = true; m.castShadow = m.receiveShadow = true; m.frustumCulled = false } })
  return root
})())
let mv
/** 실제 사람의 걸음을 담은 자료 */
export const moves = () => (mv ||= json(P + 'moves.json').then((d) => {
  const bin = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer, out = {}
  for (const [name, c] of Object.entries(d.clips)) {
    const q = new Int16Array(bin(c.q)), p = new Float32Array(bin(c.p)), B = d.bones.length, n = c.n, t = Float32Array.from({ length: n + 1 }, (_, i) => i / n * c.dur), tr = []
    d.bones.forEach((b, i) => { const v = new Float32Array((n + 1) * 4); for (let f = 0; f <= n; f++) for (let k = 0; k < 4; k++) v[f * 4 + k] = q[((f % n) * B + i) * 4 + k] / 32767; tr.push(new THREE.QuaternionKeyframeTrack(b + '.quaternion', t, v)) })
    const y = new Float32Array((n + 1) * 3); for (let f = 0; f <= n; f++) y[f * 3 + 1] = p[(f % n) * 3 + 1]
    tr.push(new THREE.VectorKeyframeTrack(d.bones[0] + '.position', t, y)); const last = p[(n - 1) * 3 + 2] * n / (n - 1) / 100
    out[name] = { clip: new THREE.AnimationClip(name, c.dur, tr), speed: Math.max(0.05, last / c.dur) }
  }
  return out
}))
let ready = {}, MV = null
/** 한 번 불러온 뒤에는 바로 꺼내 쓴다 */
export async function prepare(list) { const [m, ...a] = await Promise.all([moves(), ...list.map(person)]); MV = m; list.forEach((k, i) => (ready[k] = a[i])) }
export const motion = (n) => MV[n]

const A = new THREE.Vector3(), Bv = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), I = new THREE.Quaternion()
export class Body {
  constructor(k) {
    this.obj = new THREE.Group(); const r = this.root = clone(ready[k]); r.scale.multiplyScalar(0.01); this.obj.add(r); this.b = {}
    r.traverse((x) => { if (x.name.startsWith('Bip01')) this.b[x.name.replace('Bip01_', '')] = x }); this.b.root = this.b.Bip01; this.mix = new THREE.AnimationMixer(r)
  }
  play(name, rate = 1, at = Math.random()) { const m = MV[name], a = this.mix.clipAction(m.clip); a.play(); a.time = at * m.clip.duration; this.act = a; a.timeScale = rate; return m }
  pos(n, v = new THREE.Vector3()) { return v.setFromMatrixPosition(this.b[n].matrixWorld) }
  worldQ(n, q) { return q.setFromRotationMatrix(M.extractRotation(this.b[n].matrixWorld)) }
  /** 뼈를 세상 기준 축으로 돌린다 */
  turn(n, axis, ang) { const b = this.b[n]; b.parent.getWorldQuaternion(Q); Q2.setFromAxisAngle(axis, ang); b.quaternion.premultiply(Q.clone().invert().multiply(Q2).multiply(Q)); b.updateMatrixWorld(true) }
  /** 뼈 n에서 뼈 c로 가는 방향을 dir(세상 기준)로 맞춘다 */
  aim(n, c, dir, w = 1) { const b = this.b[n]; this.pos(n, A); this.pos(c, Bv).sub(A).normalize(); Q2.setFromUnitVectors(Bv, dir); if (w < 1) Q2.slerp(I, 1 - w); b.parent.getWorldQuaternion(Q); b.quaternion.premultiply(Q.clone().invert().multiply(Q2).multiply(Q)); b.updateMatrixWorld(true) }
  setWorldQ(n, q) { const b = this.b[n]; b.parent.getWorldQuaternion(Q).invert(); b.quaternion.copy(Q.multiply(q)); b.updateMatrixWorld(true) }
}
const M = new THREE.Matrix4()

// ---------- 쓰러지기: 관절을 점으로 보고 끈으로 이어 흉내 낸다 ----------
const PT = ['Head', 'Neck', 'Pelvis', 'L_UpperArm', 'R_UpperArm', 'L_Forearm', 'R_Forearm', 'L_Hand', 'R_Hand', 'L_Thigh', 'R_Thigh', 'L_Calf', 'R_Calf', 'L_Foot', 'R_Foot']
const LINK = [[0, 1], [1, 2], [1, 3], [1, 4], [3, 4], [3, 2], [4, 2], [3, 5], [5, 7], [4, 6], [6, 8], [2, 9], [2, 10], [9, 10], [9, 3], [10, 4], [9, 4], [10, 3], [9, 11], [11, 13], [10, 12], [12, 14], [0, 3], [0, 4], [1, 9], [1, 10]]
const SEG = [['Neck', 1, 0], ['L_UpperArm', 3, 5], ['R_UpperArm', 4, 6], ['L_Forearm', 5, 7], ['R_Forearm', 6, 8], ['L_Thigh', 9, 11], ['R_Thigh', 10, 12], ['L_Calf', 11, 13], ['R_Calf', 12, 14]]
const basis = (p, m = new THREE.Matrix4()) => { const x = new THREE.Vector3().subVectors(p[3], p[4]).add(new THREE.Vector3().subVectors(p[9], p[10])).normalize(), y = new THREE.Vector3().subVectors(p[1], p[2]).normalize(), z = new THREE.Vector3().crossVectors(x, y).normalize(); y.crossVectors(z, x); return new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(x, y, z)) }
export class Fall {
  constructor(body, vel, push, scale = 1) {
    const b = this.body = body; body.obj.updateMatrixWorld(true); this.s = scale; this.p = PT.map((n) => b.pos(n)); this.o = this.p.map((v, i) => v.clone().addScaledVector(vel, -1 / 60)); this.d = LINK.map(([i, j]) => this.p[i].distanceTo(this.p[j]))
    push(this.o); this.q = {}; for (const [n, i, j] of SEG) this.q[n] = [b.worldQ(n, new THREE.Quaternion()), this.p[j].clone().sub(this.p[i]).normalize()]
    this.b0 = basis(this.p).invert(); this.r0 = b.worldQ('Pelvis', new THREE.Quaternion()); this.sp = ['Spine', 'Spine1', 'Spine2'].map((n) => [n, b.worldQ(n, new THREE.Quaternion())]); this.hip = b.pos('Pelvis').sub(this.p[2]); this.t = 0; this.acc = 0; this.rest = 0
  }
  step() {
    const { p, o } = this, h = 1 / 60, v = new THREE.Vector3()
    for (let i = 0; i < p.length; i++) { v.subVectors(p[i], o[i]).multiplyScalar(0.985); o[i].copy(p[i]); p[i].add(v); p[i].y -= 9.8 * h * h }
    for (let k = 0; k < 7; k++) {
      LINK.forEach(([i, j], n) => { v.subVectors(p[j], p[i]); const l = v.length() || 1e-6, c = (l - this.d[n]) / l * 0.5; p[i].addScaledVector(v, c); p[j].addScaledVector(v, -c) })
      // 무릎과 팔꿈치가 거꾸로 접히지 않게 최소 길이를 둔다
      for (const [a, b, r] of [[9, 13, 0.62], [10, 14, 0.62], [3, 7, 0.45], [4, 8, 0.45], [0, 2, 0.8]]) { v.subVectors(p[b], p[a]); const l = v.length() || 1e-6, m = r * this.s * 0.9; if (l < m) { const c = (l - m) / l * 0.5; p[a].addScaledVector(v, c); p[b].addScaledVector(v, -c) } }
      for (let i = 0; i < p.length; i++) { const y = (i === 0 ? 0.11 : i < 3 || (i > 8 && i < 11) ? 0.12 : 0.055) * this.s; if (p[i].y < y) { p[i].y = y; o[i].x += (p[i].x - o[i].x) * 0.35; o[i].z += (p[i].z - o[i].z) * 0.35 } }
    }
  }
  update(dt) {
    this.t += dt; if (this.t > 2.6) return; this.acc += dt; while (this.acc > 1 / 60) { this.acc -= 1 / 60; this.step() }
    const b = this.body, R = basis(this.p).multiply(this.b0), q = new THREE.Quaternion()
    // 몸통을 먼저 놓고 팔다리를 맞춘다
    const root = b.b.root; b.setWorldQ('Pelvis', q.copy(R).multiply(this.r0)); const now = b.pos('Pelvis'), want = this.p[2]; const inv = root.parent.matrixWorld.clone().invert(); root.position.add(want.clone().applyMatrix4(inv).sub(now.applyMatrix4(inv))); root.updateMatrixWorld(true)
    for (const [n, w] of this.sp) b.setWorldQ(n, q.copy(R).multiply(w))
    for (const [n, i, j] of SEG) { const [w, d] = this.q[n], c = this.p[j].clone().sub(this.p[i]).normalize(), d2 = d.clone().applyQuaternion(R); b.setWorldQ(n, q.setFromUnitVectors(d2, c).multiply(R).multiply(w)) }
  }
}
