// 화면 그리기: 넓은 화면을 그리고, 그 위에 조준경 안쪽만 확대해서 한 번 더 그린다.
import { THREE, canvas, basic, clamp, lerp, rand, plane, dispose } from './kit.js?v=3'
import { build } from './worlds.js?v=3'
import { reloadBox } from './actors.js?v=3'

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const LENS = 430, CW = 1400, CH = 2700

/** 조준경 몸통과 십자선 그림 */
function body(kind) {
  return canvas(CW, CH, (c) => {
    const x = CW / 2, y = CW / 2, R = LENS, rifle = kind === 'rifle', out = R * (rifle ? 1.25 : 1.13)
    const metal = (a, b, stops) => { const q = c.createLinearGradient(a, 0, b, 0); stops.forEach(([k, v]) => q.addColorStop(k, v)); return q }
    const dark = [[0, '#050608'], [0.16, '#2b2f38'], [0.3, '#121419'], [0.7, '#0c0d11'], [0.88, '#3a404c'], [1, '#050608']]
    const rr = (a, b, w, h, r) => { c.beginPath(); c.roundRect(a, b, w, h, r); c.fill() }
    // 받침
    c.fillStyle = metal(x - 95, x + 95, dark); rr(x - 74, y + out - 34, 148, CH - y - out + 60, 10)
    c.fillStyle = metal(x - 190, x + 190, dark); rr(x - 150, y + out + 150, 300, CH, 26)
    c.fillStyle = 'rgba(255,255,255,.07)'; for (let i = 0; i < 6; i++) c.fillRect(x - 130, y + out + 186 + i * 30, 260, 8); c.fillRect(x - 104, y + out + 420, 8, CH); c.fillRect(x + 96, y + out + 420, 8, CH)
    if (rifle) { // 조절 나사
      c.fillStyle = metal(x - 92, x + 92, dark); rr(x - 86, y - out - 92, 172, 130, 14); c.fillStyle = 'rgba(160,180,220,.16)'; for (let i = 0; i < 12; i++) c.fillRect(x - 78 + i * 14, y - out - 84, 4, 58)
      const q = c.createLinearGradient(0, y - 90, 0, y + 90); dark.forEach(([k, v]) => q.addColorStop(k, v)); c.fillStyle = q; rr(x + out - 36, y - 82, 122, 164, 14); c.fillStyle = 'rgba(160,180,220,.16)'; for (let i = 0; i < 11; i++) c.fillRect(x + out + 26, y - 74 + i * 14, 50, 4)
    } else { c.fillStyle = metal(x - 60, x + 60, dark); rr(x - 52, y - out - 26, 104, 60, 12) }
    // 몸통 고리
    c.save(); c.beginPath(); c.arc(x, y, out, 0, 7); c.arc(x, y, R, 0, 7, true); c.clip()
    const q = c.createConicGradient(-0.6, x, y); [[0, '#3d4350'], [0.09, '#0d0f14'], [0.25, '#1b1e26'], [0.36, '#06070a'], [0.5, '#30353f'], [0.6, '#0b0c10'], [0.8, '#12141a'], [0.92, '#4a5160'], [1, '#3d4350']].forEach(([k, v]) => q.addColorStop(k, v)); c.fillStyle = q; c.fillRect(0, 0, CW, CH)
    if (rifle) for (let i = 0; i < 150; i++) { const a = i / 150 * Math.PI * 2; c.strokeStyle = i % 2 ? 'rgba(0,0,0,.6)' : 'rgba(150,170,210,.14)'; c.lineWidth = 6; c.beginPath(); c.moveTo(x + Math.cos(a) * (out - 6), y + Math.sin(a) * (out - 6)); c.lineTo(x + Math.cos(a) * (out - 38), y + Math.sin(a) * (out - 38)); c.stroke() }
    const ringL = (r, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke() }
    ringL(out - 3, 7, 'rgba(130,150,190,.28)'); if (rifle) { ringL(R + 58, 5, 'rgba(0,0,0,.8)'); ringL(R + 50, 3, 'rgba(140,160,200,.3)') }
    ringL(R + 13, 26, '#08090d'); c.restore()
    // 파란 렌즈 테두리
    c.strokeStyle = '#2f62ff'; c.lineWidth = 7; c.shadowColor = '#3f7dff'; c.shadowBlur = 22; for (const [a, b] of [[3.3, 4.5], [4.9, 6.1], [0.3, 1.3], [1.9, 2.9]]) { c.beginPath(); c.arc(x, y, R + 10, a, b); c.stroke() } c.shadowBlur = 0
    // 십자선
    const line = (a, b, d, e, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x + a, y + b); c.lineTo(x + d, y + e); c.stroke() }
    if (rifle) {
      for (const [ux, uy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { line(ux * 170, uy * 170, ux * R, uy * R, 9, 'rgba(8,8,10,.92)'); line(ux * 12, uy * 12, ux * 172, uy * 172, 3.4, '#ff2a22'); for (let i = 1; i <= 4; i++) { const k = i * 36, t = i % 2 ? 8 : 13; line(ux * k - uy * t, uy * k - ux * t, ux * k + uy * t, uy * k + ux * t, 3, '#ff2a22') } }
      c.fillStyle = '#ff2a22'; c.beginPath(); c.arc(x, y, 4.6, 0, 7); c.fill()
    } else {
      c.shadowColor = '#ff3a2a'; c.shadowBlur = 16; c.strokeStyle = '#ff3a2e'; c.lineWidth = 6; c.beginPath(); c.arc(x, y, 120, 0, 7); c.stroke(); for (const [ux, uy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) line(ux * 100, uy * 100, ux * 152, uy * 152, 7, '#ff3a2e'); c.fillStyle = '#ff3a2e'; c.beginPath(); c.arc(x, y, 11, 0, 7); c.fill(); c.shadowBlur = 0
    }
  })
}

const N = 1400
class FX {
  constructor(s) {
    const g = this.geo = new THREE.BufferGeometry(); this.p = new Float32Array(N * 3); this.c = new Float32Array(N * 3); this.k = new Float32Array(N); this.v = new Float32Array(N * 3); this.l = new Float32Array(N); this.m = new Float32Array(N); this.i = 0
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 3)); g.setAttribute('size', new THREE.BufferAttribute(this.k, 1))
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 900 } }, vertexShader: 'attribute float size;attribute vec3 color;varying vec3 vC;uniform float h;void main(){vC=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=size*h*projectionMatrix[1][1]/max(.1,-p.z);if(size<=0.)gl_Position=vec4(9.,9.,9.,1.);}', fragmentShader: 'varying vec3 vC;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(vC*(1.15-d),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; s.add(this.pts); this.s = s; this.beams = []; this.col = new THREE.Color()
  }
  one(x, y, z, vx, vy, vz, size, life, col) { const i = this.i = (this.i + 1) % N; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.col.set(col); this.c.set([this.col.r, this.col.g, this.col.b], i * 3); this.k[i] = size; this.l[i] = life; this.m[i] = size }
  burst(p, cols, n = 20, sp = 3, big) { const far = Math.max(1, -p.z / 16); if (calm) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) { const a = rand(6.3), b = rand(-0.4, 1.3), s = sp * rand(0.25, 1); this.one(p.x, p.y, p.z, Math.cos(a) * Math.cos(b) * s, Math.sin(b) * s + 0.6, Math.sin(a) * Math.cos(b) * s * 0.7, rand(0.05, big ? 0.12 : 0.17) * far, rand(0.35, 0.95), cols[(rand(cols.length)) | 0]) } }
  spark(p, n = 16, far = 1) { for (let i = 0; i < n; i++) { const a = rand(6.3), s = rand(1.5, 5) * far; this.one(p.x, p.y, p.z + 0.1, Math.cos(a) * s, Math.sin(a) * s, rand(1, 3), rand(0.025, 0.06) * far, rand(0.15, 0.4), i % 3 ? '#ffd35a' : '#fff') } }
  puff(p, kind) { const far = Math.max(1, -p.z / 12); if (kind === 'steel' || kind === 'wall') this.spark(p, 6, far * 0.8); const c = { dirt: ['#a08a66', '#7d6a4a', '#c2ad86'], wall: ['#b9bcc0', '#8b8f94'], wood: ['#c39a62', '#8a6238'], steel: ['#ddd'] }[kind] || ['#aaa']; for (let i = 0; i < 9; i++) this.one(p.x, p.y, p.z + 0.05, rand(-1, 1) * far, rand(0.6, 2.6) * far, rand(-0.5, 1), rand(0.05, 0.15) * far, rand(0.25, 0.6), c[i % c.length]) }
  beam(a, b, col, w, life) { const d = b.clone().sub(a), l = d.length(), m = new THREE.Mesh(new THREE.CylinderGeometry(w, w * 0.4, l, 6, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize()); this.s.add(m); this.beams.push([m, life, life]) }
  update(dt) {
    const { p, v, l, k, m } = this
    for (let i = 0; i < N; i++) { if (l[i] <= 0) { k[i] = 0; continue } l[i] -= dt; const j = i * 3; v[j + 1] -= 9 * dt; p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt; if (p[j + 1] < 0.02) { p[j + 1] = 0.02; v[j] *= 0.6; v[j + 1] *= -0.3; v[j + 2] *= 0.6 } k[i] = m[i] * Math.min(1, l[i] * 4) }
    for (const n of ['position', 'color', 'size']) this.geo.attributes[n].needsUpdate = true
    this.beams = this.beams.filter((b) => { b[1] -= dt; b[0].material.opacity = Math.max(0, b[1] / b[2]) * 0.85; if (b[1] > 0) return true; this.s.remove(b[0]); b[0].geometry.dispose(); b[0].material.dispose() })
  }
}

export class View {
  constructor(el) {
    this.el = el; const r = this.r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.dpr = Math.min(devicePixelRatio, 2); r.setPixelRatio(this.dpr); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1; r.autoClear = false; el.append(r.domElement)
    const s = this.s = new THREE.Scene(), pm = new THREE.PMREMGenerator(r), e = new THREE.Scene(); e.background = new THREE.Color('#38414f'); const card = (w, h, x, y, z, c, i) => { const m = new THREE.Mesh(plane(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m) }
    card(9, 9, 0, 9, 0, '#fff', 3); card(20, 5, 0, 3, 10, '#dbe6ff', 1.2); card(20, 20, 0, -6, 0, '#5a5044', 0.6); s.environment = pm.fromScene(e, 0.05).texture; s.environmentIntensity = 0.25
    this.cam = new THREE.PerspectiveCamera(46, 1, 0.08, 700); this.cam.position.set(0, 1.6, 0); this.zcam = new THREE.PerspectiveCamera(); this.zcam.matrixAutoUpdate = false; s.add(this.cam)
    this.torch = new THREE.SpotLight('#fff2d8', 0, 70, 0.24, 0.6, 1.1); this.torch.position.set(0.3, 1.5, 0.4); s.add(this.torch, this.torch.target); this.flash = new THREE.PointLight('#ffc46a', 0, 14, 1.4); this.flash.position.set(0.3, 1.3, -1.4); s.add(this.flash)
    this.fx = new FX(s); this.box = reloadBox(); this.cam.add(this.box); this.box.visible = false
    // 덧그리는 층
    this.o = new THREE.Scene(); this.oc = new THREE.OrthographicCamera(0, 1, 1, 0, -10, 10); this.rt = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType, samples: 4 })
    this.lens = new THREE.Mesh(new THREE.CircleGeometry(1, 96), new THREE.ShaderMaterial({ uniforms: { t: { value: this.rt.texture }, k: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D t;uniform float k;void main(){vec2 d=u-.5;float r=length(d)*2.;vec2 q=.5+d*(1.-.03*r*r*r*r);vec3 c=texture2D(t,q).rgb;c*=1.-.82*smoothstep(.8,1.,r);c+=vec3(.10,.2,.5)*smoothstep(.86,1.,r)*.3+vec3(.6,.75,1.)*.05*smoothstep(.34,.0,length(d-vec2(-.24,.27)));gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}', depthTest: false }))
    this.bodies = { rifle: body('rifle'), pistol: body('pistol') }; this.body = new THREE.Mesh(plane(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, toneMapped: false, map: this.bodies.rifle }))
    this.fire = new THREE.Mesh(plane(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, blending: THREE.AdditiveBlending, opacity: 0, map: canvas(256, 256, (c) => { const q = c.createRadialGradient(128, 128, 0, 128, 128, 126); q.addColorStop(0, '#fff'); q.addColorStop(0.2, '#ffe08a'); q.addColorStop(0.5, 'rgba(255,130,30,.5)'); q.addColorStop(1, 'rgba(255,90,10,0)'); c.fillStyle = q; c.beginPath(); for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283, d = i % 2 ? 50 : 126; c.lineTo(128 + Math.cos(a) * d, 128 + Math.sin(a) * d) } c.fill() }) }))
    this.lens.renderOrder = 1; this.fire.renderOrder = 2; this.body.renderOrder = 3; this.o.add(this.lens, this.body, this.fire)
    Object.assign(this, { scope: false, gun: 'rifle', zoom: 2.7, rad: 0.35, p: { x: 0, y: 0 }, t: 0, shake: 0, kick: 0, look: 1.6, need: false })
    this.ray = new THREE.Raycaster(); new ResizeObserver(() => this.resize()).observe(el); this.resize()
  }
  resize() {
    const W = this.W = Math.max(1, this.el.clientWidth), H = this.H = Math.max(1, this.el.clientHeight), a = W / H; this.r.setSize(W, H)
    const ty = Math.min(1, Math.max(0.424, 0.43 / a)); this.cam.fov = Math.atan(ty) * 2 * 180 / Math.PI; this.cam.aspect = a; this.cam.updateProjectionMatrix(); this.ty = ty; this.tx = ty * a
    Object.assign(this.oc, { right: W, top: H }); this.oc.updateProjectionMatrix(); this.sizeScope()
    // 가까이 두어야 화면이 길쭉해도 땅에 묻히지 않는다
    const D = 1.1, q = D / 3, k = clamp(Math.min(this.tx, ty) * 1.86, 0.6, 1) * q; this.box.scale.setScalar(k); const lift = matchMedia('(pointer:coarse)').matches ? 0.1 : 0.05; this.box.position.set(this.tx * D - 0.4 * k - 0.04 * q, -ty * D + (0.3 + lift) * k + 0.03 * q, -D); this.box.rotation.set(0.12, -0.12, 0)
  }
  sizeScope() { this.R = Math.round(Math.min(this.H, this.W * 1.15) * this.rad); const n = Math.min(1400, Math.round(this.R * 2 * this.dpr)); this.rt.setSize(n, n) }
  setGun(kind, g) { this.gun = kind; this.rad = g.r; this.baseZoom = g.zoom; this.body.material.map = this.bodies[kind]; this.zoom = g.zoom * (this.w?.zoom || 1); this.sizeScope() }
  setWorld(name) {
    if (this.name === name) return this.w
    if (this.w) { this.s.remove(this.w.group); dispose(this.w.group) }
    const w = this.w = build(name); this.name = name; this.s.add(w.group); this.s.background = new THREE.Color(w.bg || '#9fc4e0'); this.s.fog = w.fog ? new THREE.Fog(...w.fog) : null; this.torch.intensity = w.torch ? 110 : 0; this.look = w.look || 1.6; this.zoom = (this.baseZoom || 2.7) * (w.zoom || 1)
    this.s.environmentIntensity = w.torch ? 0.2 : 0.35; this.cam.position.set(0, 1.6, 0); this.cam.lookAt(0, this.look, -10); this.cam.updateMatrixWorld(true); w.group.updateMatrixWorld(true)
    return w
  }
  cast(p) { this.cam.updateMatrixWorld(); this.ray.setFromCamera(new THREE.Vector2(p.x / this.W * 2 - 1, 1 - p.y / this.H * 2), this.cam); return this.ray }
  screen(v) { const q = v.clone().project(this.cam); return { x: (q.x + 1) / 2 * this.W, y: (1 - q.y) / 2 * this.H, ok: q.z < 1 } }
  bang(kick) { this.kick = 1; this.fire.material.opacity = 1; this.fire.rotation.z = rand(6); this.flash.intensity = 22; this.kickPx = kick }
  update(dt) {
    this.t += dt; this.shake = Math.max(0, this.shake - dt * 1.4); const k = calm ? 0 : this.shake * this.shake * 0.5
    this.cam.position.set(rand(-k, k), 1.6 + rand(-k, k), 0); this.cam.lookAt(this.cam.position.x * 0.5, this.look, -10); this.cam.updateMatrixWorld()
    this.fire.material.opacity *= Math.exp(-dt * 26); this.flash.intensity *= Math.exp(-dt * 24); this.fx.update(dt); this.w?.update?.(this.t)
    if (this.w?.torch) { const d = this.cast(this.p).ray.direction; this.torch.target.position.copy(this.cam.position).addScaledVector(d, 12); this.torch.target.updateMatrixWorld() }
  }
  /** 느린 기기에서는 선명도를 한 단계씩 낮춘다. 낮춰도 빨라지지 않으면(브라우저가 30장으로 막은 때 등) 되돌리고 그만둔다 */
  pace(ms) {
    if (this.paceOff) return
    this.ms = lerp(this.ms || 16, ms, 0.04); if (this.t < (this.nextPace || 4)) return
    const set = (d) => { this.dpr = d; this.r.setPixelRatio(d); this.resize(); this.nextPace = this.t + 4 }
    if (this.was) { const [d, m] = this.was; this.was = null; if (this.ms > m * 0.85) { set(d); this.paceOff = true; return } }
    if (this.ms < 27 || this.dpr <= 0.8) return
    this.was = [this.dpr, this.ms]; set(Math.max(0.8, this.dpr * 0.75))
  }
  render() {
    const { r, s, cam, zcam, W, H, p, R } = this, M = this.zoom
    r.shadowMap.needsUpdate = true; this.fx.mat.uniforms.h.value = H * this.dpr / 2; r.setRenderTarget(null); r.clear(); r.render(s, cam)
    if (!this.scope) return
    zcam.copy(cam, false); zcam.setViewOffset(W, H, p.x - R / M, p.y - R / M, R * 2 / M, R * 2 / M); zcam.matrixWorld.copy(cam.matrixWorld); zcam.matrixWorldInverse.copy(cam.matrixWorldInverse); zcam.matrixWorldAutoUpdate = false
    this.fx.mat.uniforms.h.value = this.rt.height / 2; r.setRenderTarget(this.rt); r.clear(); r.render(s, zcam)
    const y = H - p.y, S = R / LENS; this.lens.position.set(p.x, y, 0); this.lens.scale.setScalar(R + 1); this.body.scale.set(CW * S, CH * S, 1); this.body.position.set(p.x, y - (CH - CW) / 2 * S, 0); this.fire.scale.setScalar(R * 1.5); this.fire.position.set(p.x + R * 0.1, y + R * 1.05, 0)
    r.setRenderTarget(null); r.clearDepth(); r.render(this.o, this.oc)
  }
}
