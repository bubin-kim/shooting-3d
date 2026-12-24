// 스테이지 배경. 카메라가 한자리에 고정돼 있어서 실제 장소의 360도 사진을 그대로 무대로 쓴다.
// 카메라는 (0, 1.6, 0)에서 -z쪽을 본다. 사진: Poly Haven (CC0)
import { THREE, canvas, std, basic, box, cyl, ball, plane, put, many, group, sign, rng, FONT } from './kit.js?v=7'
import { tex, hdr } from './load.js?v=7'

const HALF = Math.PI / 2, LON = 54, UP = 60, DN = 52 // 사진을 잘라 둔 범위(도)
const T = {} // 불러온 질감
const need = (n, o) => tex(`assets/tex/${n}.webp`, o).then((t) => (T[n] = t))
export const common = () => Promise.all([need('wood', { rep: 1 }), need('woodn', { rep: 1, data: true }), need('ply', { rep: 1 }), need('concrete', { rep: 1 }), need('concreten', { rep: 1, data: true }), need('stone', { rep: 1 }), need('stonen', { rep: 1, data: true }), need('paint', { rep: 1 }), need('paintr', { rep: 1, data: true }), need('smoke'), need('flash')])

/** 질감을 되풀이해 붙인다. 원본은 함께 쓰므로 복사해서 쓴다 */
const rep = (n, a, b = a, r = 0) => { const t = T[n].clone(); t.repeat.set(a, b); t.rotation = r; t.userData = {}; t.needsUpdate = true; return t }
export const wood = (a = 1, b = 0.5, color = '#fff', n = 'wood', r = 0) => std(color, 0.85, { map: rep(n, a, b, r), normalMap: rep('woodn', a, b, r) })
export const concrete = (a = 1, b = a, color = '#fff') => std(color, 0.92, { map: rep('concrete', a, b), normalMap: rep('concreten', a, b) })
export const stone = (a = 1, b = a, color = '#fff') => std(color, 0.95, { map: rep('stone', a, b), normalMap: rep('stonen', a, b) })
/** 칠한 쇠: 긁히고 벗겨진 자국 위에 색을 입힌다 */
export const painted = (color, a = 1, b = a, metalness = 0.25) => std(color, 1, { map: rep('paint', a, b), roughnessMap: rep('paintr', a, b), metalness })
export const texture = (n) => T[n]

const at = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)) }
/** 사진을 눈앞에 둥글게 두른다 */
function backdrop(g, map) {
  const N = 40, P = [], U = [], I = [], R = 300
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const u = i / N, v = j / N; P.push(...at(-LON + 2 * LON * u, -DN + (UP + DN) * v).multiplyScalar(R).toArray()); U.push(u, v) }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; I.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1) }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); q.setIndex(I)
  const m = put(g, q, basic('#fff', { map, toneMapped: false, fog: false, depthTest: false, depthWrite: false, side: 2 }), 0, 1.6, 0, { cast: false, recv: false }); m.renderOrder = -10; m.frustumCulled = false
}
const solid = (m, kind = 'dirt') => { m.userData.solid = kind; return m }
/** 바람에 천천히 흐르는 안개 */
function mist(g, n, color, opacity, zs, h = 0.5) {
  const r = rng(n * 7 + 1), L = Array.from({ length: n }, (_, i) => {
    const z = zs[0] + (zs[1] - zs[0]) * (i / Math.max(1, n - 1)), s = -z * (0.55 + r() * 0.3), q = plane(s * 1.5, s * 0.42, 1, 14), y = h + r() * 0.5, P = q.attributes.position, C = []
    for (let k = 0; k < P.count; k++) { const a = Math.min(1, Math.max(0, (P.getY(k) + y) / (s * 0.12))); C.push(1, 1, 1, a * a * (3 - 2 * a)) } q.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)) // 땅에 닿는 곳은 옅게: 잘린 선이 보이지 않는다
    const m = put(g, q, basic(color, { map: T.smoke, transparent: true, opacity: opacity * (0.7 + r() * 0.6), depthWrite: false, fog: false, vertexColors: true }), (r() - 0.5) * -z * 1.5, y, z, { cast: false, recv: false }); m.userData.v = 0.1 + r() * 0.18; m.userData.w = -z; return m
  })
  return (t, dt) => { for (const m of L) { m.position.x += m.userData.v * dt; if (m.position.x > m.userData.w) m.position.x = -m.userData.w } }
}
/** 거리 표지: 흰 칠한 나무판 */
const post = (g, x, z, text) => { put(g, box(0.09, 1, 0.09), wood(0.2, 0.5), x, 0.5, z); const m = std('#fff', 0.8, { map: canvas(256, 160, (c, w, h) => { c.fillStyle = '#e4e2da'; c.fillRect(0, 0, w, h); c.globalAlpha = 0.18; c.drawImage(T.wood.image, 0, 0, w, h); c.globalAlpha = 1; c.fillStyle = '#17181a'; c.font = `600 104px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + 5) }) }); put(g, box(0.62, 0.39, 0.03), m, x, 0.98, z + 0.06) }
const barrel = (g, x, z, color, y = 0) => { const m = painted(color, 2, 1, 0.45), o = group(g, x, y, z); solid(put(o, cyl(0.29, 0.29, 0.88, 32), m, 0, 0.44, 0), 'steel'); for (const k of [0.02, 0.3, 0.58, 0.86]) put(o, new THREE.TorusGeometry(0.292, 0.013, 8, 36).rotateX(HALF), m, 0, k, 0); put(o, cyl(0.03, 0.03, 0.02, 12), std('#777', 0.5, { metalness: 0.7 }), 0.15, 0.89, 0.05); return o }
const crate = (g, x, z, s = [1.1, 0.7, 0.7], ry = 0, y = 0) => { const o = group(g, x, y, z); o.rotation.y = ry; const w = wood(0.9, 0.5), d = wood(0.5, 0.1, '#c9bda8'); solid(put(o, box(s[0], s[1], s[2]), w, 0, s[1] / 2, 0), 'wood'); for (const a of [-1, 1]) { put(o, box(0.09, s[1], 0.03), d, a * (s[0] / 2 - 0.05), s[1] / 2, s[2] / 2 + 0.012); put(o, box(s[0], 0.08, 0.03), d, 0, a > 0 ? s[1] - 0.04 : 0.04, s[2] / 2 + 0.014) } return o }

/** 믹스 모드: 과일이 튀어나오고 유리병이 놓이는 나무 상자 둘 */
const stock = (g) => { crate(g, -3.9, -9.9, [1.6, 0.7, 0.7], 0.08); crate(g, 3.9, -9.9, [1.6, 0.7, 0.7], -0.08) }

/**
 * sun: [방향, 높이, 세기, 색], env: 주변 빛 세기, sh: 그림자 진하기, dust: 땅에 맞았을 때 먼지 색,
 * gain: 조준경이 어둠을 밝히는 정도, wall: 빗나간 총알이 부딪히는 벽까지 거리
 */
const W = {
  range: { sun: [-20, 72, 2.4, '#fff4e0'], env: 1.45, fill: 1.5, sh: 0.5, dust: '#6f6a48', zeroZ: -10, build(g) { for (const [d, x] of [[10, -4.3], [15, 5.6], [20, -7.4]]) post(g, x, -d, d + 'm') } },
  steel: { sun: [-104, 16, 2.6, '#ffdcb0'], env: 1.5, sh: 0.5, dust: '#b79f7c', zeroZ: -10, build(g) {
    barrel(g, -5.2, -11, '#2f5d8a'); barrel(g, -5.9, -11.5, '#8a2f26'); barrel(g, 5.6, -12, '#3f5a3a')
    for (const s of [-1, 1]) { const o = group(g, s * 4.9, 0, -13); solid(put(o, box(1.5, 1.9, 0.05), wood(0.8, 1, '#fff', 'ply'), 0, 0.98, 0), 'wood'); for (const x of [-0.78, 0.78]) { put(o, box(0.09, 2, 0.09), wood(0.1, 1), x, 1, -0.03); put(o, box(0.09, 0.09, 1), wood(0.1, 0.5), x, 0.05, 0) } }
  } },
  clay: { sun: [63, 14, 2.8, '#ffcf96'], env: 1.4, sh: 0.42, dust: '#6d6a3c', zeroZ: -9, look: 3.5, build(g) { const m = painted('#3f4a35', 1); solid(put(g, box(1.5, 0.62, 1), m, 0, 0.31, -15), 'steel'); put(g, box(1.6, 0.05, 1.1), m, 0, 0.64, -15); for (const s of [-1, 1]) { const o = group(g, s * 10.6, 0, -20); solid(put(o, box(1.6, 2.5, 1.6), wood(1, 1.2), 0, 1.25, 0), 'wood'); put(o, box(1.9, 0.08, 2), painted('#5a5f62', 1), 0, 2.56, 0, { rx: 0.08 }); put(o, box(0.7, 0.5, 0.05), std('#0c0b0a', 1), -s * 0.1, 1.9, 0.8) } } },
  fair: { sun: [-15, 60, 1.5, '#ffd9a6'], env: 1.5, sh: 0.5, dust: '#8a6a4a', zeroZ: -6.2, zeroY: 1.55, look: 2.1, build(g) {
    const w = wood(2.4, 1.2, '#b98f6d'), d = wood(2.4, 0.2, '#8c6547'), red = painted('#7a2e26', 2, 0.5, 0.1)
    solid(put(g, box(8.6, 4.2, 0.12), wood(3, 2, '#8a6b52'), 0, 2.1, -10.5), 'wood'); for (const s of [-1, 1]) solid(put(g, box(0.12, 4.2, 5.4), wood(2, 2, '#94745a'), s * 4.3, 2.1, -7.9), 'wood'); solid(put(g, box(8.6, 0.08, 5.4), wood(3, 2, '#7d614b'), 0, 4.16, -7.9, { cast: false }), 'wood')
    for (const [y, z] of [[0.78, -7.35], [1.7, -8.55], [2.6, -9.65]]) { solid(put(g, box(8.5, 0.5, 0.07), red, 0, y - 0.09, z), 'wood'); put(g, box(8.5, 0.05, 0.3), d, 0, y + 0.02, z - 0.18); put(g, box(8.5, 0.03, 0.09), painted('#c8a24a', 3, 0.1, 0.4), 0, y + 0.15, z + 0.012) }
    put(g, box(8.5, 0.05, 0.36), d, 0, 3.3, -10.25)
    solid(put(g, box(8.8, 0.95, 0.5), w, 0, 0.3, -5), 'wood'); put(g, box(9, 0.07, 0.72), wood(3, 0.2, '#c69a72'), 0, 0.8, -5)
    put(g, box(8.8, 0.62, 0.14), wood(3, 0.25, '#6a4530'), 0, 3.92, -5.2)
    put(g, plane(3.4, 0.44), std('#fff', 0.7, { map: canvas(1024, 132, (c, W, H) => { c.fillStyle = '#5a1c17'; c.fillRect(0, 0, W, H); c.strokeStyle = '#c9a357'; c.lineWidth = 5; c.strokeRect(10, 10, W - 20, H - 20); c.fillStyle = '#e3c27c'; c.font = `600 74px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('사 격 장', W / 2, H / 2 + 4); c.globalAlpha = 0.3; c.globalCompositeOperation = 'multiply'; c.drawImage(T.paint.image, 0, 0, W, H * 6) }) }), 0, 3.78, -10.42)
    for (const s of [-1, 1]) put(g, box(0.16, 3.9, 0.16), d, s * 4.35, 1.95, -5.2)
    const b = []; for (let i = 0; i < 15; i++) b.push([-4.2 + i * 0.6, 3.52, -5.05]); many(g, ball(0.045, 12), basic('#fff0cf', { toneMapped: false }), b, { cast: false }); const glow = basic('#ffbf6a', { map: canvas(64, 64, (c) => { const q = c.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,.8)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 64) }), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 }); many(g, plane(0.55, 0.55), glow, b.map(([x, y, z]) => [x, y, z + 0.06]), { cast: false })
    const p = new THREE.PointLight('#ffd9a8', 16, 14, 1.4); p.position.set(0, 3.5, -5.9); g.add(p); const f = put(g, plane(8.6, 6).rotateX(-HALF), wood(3, 2, '#7a604b'), 0, 0.01, -8, { cast: false }); solid(f, 'wood')
  } },
  laser: { sun: [-80, 55, 0.9, '#cfe0ff'], env: 1.1, sh: 0.55, dust: '#6b6f72', zeroZ: -8.6, look: 2.7, gain: 1.25, wall: 13, laser: true, build() {} },
  indoor: { sun: [60, 60, 1.6, '#fff2dc'], env: 1.25, sh: 0.45, dust: '#8a7a68', zeroZ: -7.4, look: 1.95, wall: 16, build(g) { const o = group(g, 0, 0, -9.35); solid(put(o, box(4.3, 3.95, 0.05), wood(1.6, 2.2, '#fff', 'ply'), 0, 2.12, 0), 'wood'); for (const s of [-1, 1]) { put(o, box(0.1, 4.2, 0.1), wood(0.1, 2), s * 2.15, 2.1, -0.05); put(o, box(0.1, 0.1, 1.5), wood(0.1, 0.6), s * 2.15, 0.05, 0); put(o, box(0.08, 1.9, 0.08), wood(0.1, 1), s * 2.15, 0.85, -0.45, { rx: 0.42 }) } } },
  town: { sun: [40, 70, 1.4, '#fff1dc'], env: 1.35, sh: 0.45, dust: '#8d877d', zeroZ: -8, look: 2.1, wall: 30, build(g) { crate(g, -1.95, -7.6, [1, 0.62, 0.6], 0.16); crate(g, -1.9, -7.62, [0.62, 0.4, 0.45], -0.2, 0.62); barrel(g, 2.5, -8.4, '#8a5a24'); crate(g, 0.05, -12.6, [1.3, 0.6, 0.7], -0.06) } },
  farm: { sun: [-82, 16, 2.7, '#ffd9a0'], env: 1.45, sh: 0.4, dust: '#5f6a34', zeroZ: -8, look: 3, build(g) { for (const [x, r] of [[-3.3, 0.1], [0, -0.05], [3.3, -0.12]]) crate(g, x, -9.6, [1.5, 0.75, 0.9], r) } },
  valley: { sun: [-26, 62, 2.6, '#fff3dc'], env: 1.45, sh: 0.45, dust: '#8d7c55', zeroZ: -10, zoom: 2.3, far: true, build() {} },
  grave: { sun: [-32, 58, 1, '#b9ccff'], env: 1.7, sh: 0.55, dust: '#3b3f36', zeroZ: -8, gain: 1.5, night: true, build(g) {
    const r = rng(29), st = stone(0.8, 0.8, '#aab0b4'), top = new THREE.Shape(); top.moveTo(-0.34, 0); top.lineTo(-0.34, 0.72); top.absarc(0, 0.72, 0.34, Math.PI, 0, true); top.lineTo(0.34, 0); const slab = new THREE.ExtrudeGeometry(top, { depth: 0.13, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }), low = new THREE.ExtrudeGeometry(new THREE.Shape([[-0.38, 0], [-0.38, 0.62], [-0.3, 0.7], [0.3, 0.7], [0.38, 0.62], [0.38, 0]].map((v) => new THREE.Vector2(...v))), { depth: 0.16, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 })
    const A = [], B = [], C = []; for (const z of [-7.5, -10.5, -14, -18, -22.5]) for (let i = -4; i <= 4; i++) { const x = i * 2.35 + (r() - 0.5) * 0.8 + (z % 2) * 0.6; if (Math.abs(x) < 1 || r() < 0.12) continue; const s = 0.85 + r() * 0.4, ry = (r() - 0.5) * 0.35, zz = z + (r() - 0.5); (r() > 0.45 ? A : B).push([x, 0.08, zz, s, ry]); C.push([x, 0.05, zz + 0.07, [s, 1, 1], ry]) }
    solid(many(g, slab, st, A, { tilt: 0.045 }), 'wall'); solid(many(g, low, stone(0.7, 0.7, '#8f9698'), B, { tilt: 0.03 }), 'wall'); many(g, box(0.95, 0.12, 0.42), st, C)
    return mist(g, 9, '#8fa3c4', 0.15, [-26, -6.5], 0.25)
  } },
  garage: { sun: [10, 75, 0.9, '#e6f2e8'], env: 1.35, sh: 0.5, dust: '#7d827c', zeroZ: -9, gain: 1.35, night: true, wall: 34, build(g) { barrel(g, -4.4, -9, '#a3322a'); barrel(g, 4.7, -11.5, '#28465e'); barrel(g, 5.3, -12, '#28465e'); crate(g, 4.6, -8.4, [1.1, 0.55, 0.7], -0.35) } },
  market: { sun: [1, 62, 1.3, '#ffcf8c'], env: 2.1, sh: 0.55, dust: '#55575c', zeroZ: -8, gain: 1.15, night: true, build() {} },
  forest: { sun: [30, 45, 1.1, '#d5e6de'], env: 1.15, sh: 0.4, dust: '#39382c', zeroZ: -7.5, gain: 1.45, night: true, fog: ['#5b6662', 6, 27], build(g) {
    // 비탈진 사진 대신 평평한 숲 바닥을 깔고, 멀어질수록 안개로 덮는다
    const t = rep('forest', 9, 9), a = canvas(8, 256, (c) => { const q = c.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#000'); q.addColorStop(0.3, '#fff'); q.addColorStop(1, '#fff'); c.fillStyle = q; c.fillRect(0, 0, 8, 256) }); a.colorSpace = THREE.NoColorSpace
    solid(put(g, plane(70, 34).rotateX(-HALF), std('#a9b0a4', 1, { map: t, alphaMap: a, transparent: true }), 0, 0.004, -13, { cast: false })).renderOrder = -7
    const r = rng(77), bark = std('#8d8d84', 0.95, { map: rep('bark', 1, 5), normalMap: rep('barkn', 1, 5) }), L = []; for (const [x, z, s] of [[-3.4, -8.5, 1], [4.1, -10.5, 1.15], [-6.2, -14, 1.2], [6.8, -15, 1], [1.9, -17.5, 1.05], [-2.6, -19, 1.1], [9, -20, 1.2], [-10, -20, 1.2], [-4.6, -23, 1], [4.4, -22, 1.1]]) L.push([x, 0, z, [s, 1 + r() * 0.2, s], r() * 6])
    // 밑동이 벌어지고 살짝 휜 줄기
    const tree = new THREE.CylinderGeometry(1, 1, 12, 28, 48, true).translate(0, 5.9, 0), q = tree.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i), a = Math.atan2(q.getZ(i), q.getX(i)), R = (0.235 - y * 0.0085 + 0.2 * Math.exp(-Math.max(0, y) * 2.6) * (1 + 0.45 * Math.sin(a * 5 + 1))) * (1 + 0.05 * Math.sin(a * 3 + y * 0.8) + 0.035 * Math.sin(a * 7 - y * 1.7)); q.setXYZ(i, Math.cos(a) * R + Math.sin(y * 0.42) * 0.11 + y * 0.016, y, Math.sin(a) * R + Math.sin(y * 0.33 + 1) * 0.08 - 0.067) } tree.computeVertexNormals()
    solid(many(g, tree, bark, L), 'wood'); const twig = new THREE.CylinderGeometry(0.008, 0.035, 1.5, 7, 4).translate(0, 0.75, 0), B = twig.attributes.position; for (let i = 0; i < B.count; i++) B.setX(i, B.getX(i) + Math.sin(B.getY(i) * 2.6) * 0.07)
    for (const [x, , z] of L) for (let k = 0; k < 4; k++) put(g, twig, bark, x + 0.05, 2.1 + k * 0.8 + r() * 0.5, z, { ry: r() * 6.3, rz: -0.7 - r() * 0.6, s: 0.6 + r() * 0.7 })
    const rock = new THREE.IcosahedronGeometry(0.6, 3), p = rock.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + Math.sin(p.getX(i) * 6 + 1) * 0.12 + Math.sin(p.getZ(i) * 9) * 0.1; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.6, p.getZ(i) * k) } rock.computeVertexNormals(); solid(many(g, rock, stone(1, 1, '#a7aca2'), [[-4.6, 0.1, -9.6, 1.2, 1], [5.2, 0.05, -8.6, 0.9, 2], [2.9, 0.05, -14, 1, 3], [-1.8, 0, -13, 0.7, 4]]), 'wall')
    const m1 = mist(g, 11, '#a9b8b2', 0.34, [-27, -6.5], 0.6), m2 = mist(g, 5, '#a9b8b2', 0.3, [-28, -20], 2); return (t, d) => { m1(t, d); m2(t, d) }
  } },
  bridge: { sun: [0, 80, 1.1, '#e4ecf5'], env: 1.3, sh: 0.4, dust: '#8d9298', zeroZ: -8.5, gain: 1.5, night: true, wall: 60, side: 2.3, build() {} },
  field: { sun: [-70, 13, 2, '#ffb08c'], env: 1.5, sh: 0.5, dust: '#5a4a30', zeroZ: -9, gain: 1.15, night: true, fill: 1.3, build(g) { return mist(g, 6, '#d8b8a6', 0.09, [-30, -10], 0.3) } },
  beach: { sun: [87, 22, 2.2, '#ffd2a0'], env: 1.45, fill: 1, sh: 0.4, dust: '#a89a82', zeroZ: -8.5, build(g) { stock(g) } },
  pit: { sun: [-76, 34, 1.4, '#c3d4ff'], env: 1.6, fill: 1, sh: 0.5, dust: '#5a5d66', zeroZ: -8, gain: 1.45, night: true, build(g) { stock(g); return mist(g, 5, '#8c9cba', 0.08, [-30, -11], 0.3) } },
  road: { sun: [-172, 60, 1.3, '#bcd0ff'], env: 1.5, sh: 0.5, dust: '#5d6166', zeroZ: -8, gain: 1.5, night: true, build(g) { return mist(g, 5, '#93a6c6', 0.09, [-28, -9], 0.3) } },
}
/** 무대에 필요한 사진을 미리 받는다 */
export const fetchWorld = (n) => Promise.all([tex(`assets/pano/${n}.webp`), hdr(`assets/pano/${n}.hdr`), common(), ...(n === 'forest' ? [need('forest', { rep: 1 }), need('bark', { rep: 1 }), need('barkn', { rep: 1, data: true })] : [])])
/** 배경을 만들어 돌려준다. fetchWorld가 끝난 뒤에만 부른다 */
export async function build(name) {
  const [map, light] = await fetchWorld(name), g = new THREE.Group(), o = { ...W[name], group: g, light, map }
  backdrop(g, map)
  // 땅: 눈에 보이지 않지만 그림자를 받고, 땅속에 있는 것을 가린다
  const low = put(g, plane(400, 400).rotateX(-HALF), basic('#000', { colorWrite: false }), 0, -0.012, -150, { cast: false, recv: false }); low.renderOrder = -9
  const sh = solid(put(g, plane(200, 210).rotateX(-HALF), new THREE.ShadowMaterial({ opacity: o.sh, transparent: true, depthWrite: false }), 0, 0, -95, { cast: false })); sh.renderOrder = -6
  const ghost = basic('#000', { visible: false }), far = solid(put(g, plane(400, 400).rotateX(-HALF), ghost, 0, 0, -150, { cast: false, recv: false })); far.visible = true
  if (o.wall) solid(put(g, plane(160, 80), ghost, 0, 20, -o.wall, { cast: false, recv: false }), 'wall')
  if (o.side) for (const s of [-1, 1]) solid(put(g, plane(o.wall, 8), ghost, s * o.side, 4, -o.wall / 2, { ry: -s * HALF, cast: false, recv: false }), 'wall')
  const [az, el, i, c] = o.sun, l = new THREE.DirectionalLight(c, i), z0 = o.far ? -60 : -12, S = o.far ? 60 : 17; l.position.copy(at(az, el)).multiplyScalar(o.far ? 140 : 45).add(new THREE.Vector3(0, 0, z0)); l.target.position.set(0, 0, z0); l.castShadow = true
  l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.025; l.shadow.radius = 3; Object.assign(l.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: o.far ? 300 : 110 }); g.add(l, l.target)
  { const f = new THREE.DirectionalLight(o.night ? '#dfe6ee' : '#fff3e2', o.fill ?? (o.night ? 0.8 : 0.5)); f.position.set(1.5, 3.2, 6); f.target.position.set(0, 1, -9); g.add(f, f.target) } // 쏘는 쪽에서 비추는 약한 빛: 그늘진 앞면이 보이게
  o.update = o.build(g, o) || null
  o.solids = []; g.traverse((m) => { if (m.userData.solid) o.solids.push(m) }); return o
}
/** 강도 소탕에서 표적이 서는 자리 [x, 바닥 높이, z] */
export const SPOTS = [[-1.05, 0, -7.2], [0.55, 0, -7.9], [-2.75, 0, -9.2], [1.75, 0, -9.6], [-0.75, 0, -10.6], [-2.2, 0, -12.8], [1.2, 0, -13.2], [-0.45, 0, -15.5], [3.55, 0, -10.4], [3.2, 2.55, -10.2], [-3.3, 2.5, -10.4], [2.6, 2.7, -13.5]]
