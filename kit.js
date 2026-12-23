// 여러 파일이 함께 쓰는 작은 도구들
import * as THREE from 'three'
import { mergeGeometries } from './vendor/BufferGeometryUtils.js'
export { THREE, mergeGeometries }

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const lerp = (a, b, k) => a + (b - a) * k
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a))
export const pick = (a) => a[(Math.random() * a.length) | 0]
export const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647
export const FONT = "Jua,'Apple SD Gothic Neo','Malgun Gothic',sans-serif"

export function canvas(w, h, draw, rep) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]) }
  return t
}
/** 얼룩덜룩한 바닥, 벽 무늬 */
export const grain = (base, spots, { n = 2600, size = 512, max = 5, rep = [8, 8], seed = 7, a = 1, extra } = {}) => canvas(size, size, (g, w, h) => {
  const r = rng(seed)
  g.fillStyle = base; g.fillRect(0, 0, w, h)
  for (let i = 0; i < n; i++) { g.globalAlpha = (0.12 + r() * 0.4) * a; g.fillStyle = spots[(r() * spots.length) | 0]; g.beginPath(); g.ellipse(r() * w, r() * h, r() * max + 0.6, r() * max + 0.6, r() * 3, 0, 7); g.fill() }
  g.globalAlpha = 1; extra?.(g, w, h, r)
}, rep)

export const std = (color, roughness = 0.8, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o })
export const basic = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o })
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d)
export const cyl = (a, b, h, n = 16, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open)
export const ball = (r, n = 18) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7))
export const cap = (r, l, n = 10) => new THREE.CapsuleGeometry(r, l, 4, n)
export const plane = (w, h) => new THREE.PlaneGeometry(w, h)

/** 메시 하나를 만들어 붙인다 */
export function put(parent, geo, mat, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(x, y, z); m.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0)
  if (o.s) m.scale.setScalar(o.s)
  m.castShadow = o.cast ?? true; m.receiveShadow = o.recv ?? true
  parent.add(m)
  return m
}
/** 같은 모양 여러 개. list는 [x, y, z, 크기, 회전y, 색?] */
export function many(parent, geo, mat, list, o = {}) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), d = new THREE.Object3D(), c = new THREE.Color()
  list.forEach(([x, y, z, s = 1, ry = 0, col], i) => { d.position.set(x, y, z); d.rotation.set(0, ry, o.tilt ? (i * 7 % 5 - 2) * o.tilt : 0); Array.isArray(s) ? d.scale.set(...s) : d.scale.setScalar(s); d.updateMatrix(); m.setMatrixAt(i, d.matrix); if (col) m.setColorAt(i, c.set(col)) })
  m.castShadow = o.cast ?? true; m.receiveShadow = o.recv ?? true; m.frustumCulled = false
  parent.add(m)
  return m
}
export const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g }
/** 글씨가 적힌 판 */
export const sign = (text, { w = 512, h = 256, bg = '#fff', fg = '#111', size = 120, line } = {}) => canvas(w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h)
  if (line) { g.strokeStyle = line; g.lineWidth = h * 0.05; g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1) }
  g.fillStyle = fg; g.font = `${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'
  const rows = text.split('\n'); rows.forEach((t, i) => g.fillText(t, w / 2, h / 2 + (i - (rows.length - 1) / 2) * size * 1.05 + size * 0.04))
})
/** 안 보이지만 맞는 덩어리 */
const ghost = new THREE.MeshBasicMaterial({ visible: false })
export const hitbox = (parent, geo, part, x = 0, y = 0, z = 0) => { const m = put(parent, geo, ghost, x, y, z, { cast: false, recv: false }); m.userData.part = part; return m }
export function dispose(root) {
  root.traverse((m) => { if (!m.isMesh && !m.isPoints) return; if (!m.geometry.userData.keep) m.geometry.dispose(); for (const k of [m.material].flat()) if (k && !k.userData.keep) { k.map?.dispose(); k.dispose() } })
}
