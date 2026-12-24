// 화면 그리기: 넓은 화면을 그리고, 그 위에 조준경 안쪽만 확대해서 한 번 더 그린다.
import { THREE, canvas, clamp, lerp, rand, plane, box, cyl, put, group, std, dispose } from './kit.js?v=8'
import { build, common, texture, painted } from './worlds.js?v=8'
import { reloadBox } from './actors.js?v=8'

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const LENS = 430, CW = 1400, CH = 2700, UP = 700 // 조준경 그림 크기와 렌즈 위치

// 배경 사진을 만들 때와 똑같은 색 변환을 3D 물체에도 적용한다. 그래야 사진과 같은 카메라로 찍은 것처럼 섞인다.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', 'vec3 CustomToneMapping( vec3 color ) { vec3 a = color * toneMappingExposure; vec3 y = pow( clamp( a * ( 1. + a / 36. ) / ( 1. + a * .9 ), 0., 1. ), vec3( .4545 ) ); y = y * ( .62 + .38 * y * ( 3. - 2. * y ) ); return pow( y, vec3( 2.2 ) ); }')

const VS = 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
/** 화면 색을 그대로 담는 그림판(색 변환까지 끝낸 상태로 저장한다) */
function screenTarget(w, h) { const t = new THREE.WebGLRenderTarget(w, h, { samples: 4 }); t.isXRRenderTarget = true; t.texture.colorSpace = THREE.SRGBColorSpace; t.texture.internalFormat = 'RGBA8'; return t }

/** 조준경과 총을 3D로 만들어 한 장으로 찍어 둔다 */
function scopeModel(kind) {
  const s = new THREE.Scene(), g = group(s), rifle = kind === 'rifle', H = Math.PI / 2
  const metal = std('#1d1e21', 1, { metalness: 0.72, roughnessMap: texture('paintr') }), matte = std('#141518', 0.72, { metalness: 0.3 }), rubber = std('#0b0b0d', 0.88), poly = std('#17181b', 0.62, { metalness: 0.05 })
  const lathe = (p, m) => put(g, new THREE.LatheGeometry(p.slice().reverse().map((v) => new THREE.Vector2(...v)), 160).rotateX(H), m)
  const gear = (r0, r1, n, d, m) => { const sh = new THREE.Shape(); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = 6.2832 / n; for (const [k, r] of [[0, r0], [0.18, r1], [0.62, r1], [0.8, r0]]) sh[i || k ? 'lineTo' : 'moveTo'](Math.cos(a + b * k) * r, Math.sin(a + b * k) * r) } const hole = new THREE.Path(); hole.absarc(0, 0, r0 * 0.86, 0, 6.2832, true); sh.holes.push(hole); return new THREE.ExtrudeGeometry(sh, { depth: d, bevelSize: 0.006, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 90 }) }
  const knob = (x, y, rz) => { const k = group(g, x, y, -0.3); k.rotation.z = rz; put(k, cyl(0.25, 0.27, 0.16, 48), metal, 0, 0, 0); const t = gear(0.2, 0.213, 40, 0.2, 0); put(k, t.rotateX(-H), metal, 0, 0.07, 0); put(k, cyl(0.185, 0.2, 0.03, 48), metal, 0, 0.285, 0); put(k, box(0.2, 0.012, 0.03), std('#d8d8d6', 0.6), 0, 0.302, 0) }
  if (rifle) {
    lathe([[0.985, -0.5], [0.985, 0.0], [1.0, 0.05], [1.03, 0.085], [1.075, 0.1], [1.12, 0.09], [1.15, 0.05], [1.155, 0], [1.155, -0.12]], rubber) // 눈 닿는 고무 테
    put(g, gear(1.15, 1.185, 96, 0.12, 0), metal, 0, 0, -0.2); lathe([[1.1, -0.2], [1.215, -0.22], [1.235, -0.25], [1.235, -0.5], [1.2, -0.55]], metal)
    knob(0, 1.2, 0); knob(1.2, 0, -H); const l = group(g, -1.19, 0, -0.3); l.rotation.z = H; put(l, cyl(0.19, 0.2, 0.13, 40), metal, 0, 0.03, 0); put(l, cyl(0.15, 0.15, 0.02, 40), matte, 0, 0.1, 0)
    // 받침과 총몸
    for (const x of [-1, 1]) { put(g, box(0.2, 0.5, 0.26), metal, x * 0.27, -1.36, -0.42, { rz: x * 0.28 }); put(g, cyl(0.045, 0.045, 0.03, 6).rotateX(H), std('#8a8d92', 0.4, { metalness: 0.9 }), x * 0.27, -1.5, -0.27) }
    put(g, box(0.78, 0.16, 0.4), metal, 0, -1.66, -0.42); for (let i = 0; i < 3; i++) put(g, box(0.52, 0.09, 0.09), metal, 0, -1.8, -0.35 - i * 0.16); put(g, box(0.44, 0.14, 0.7), matte, 0, -1.88, -0.5)
    const b = new THREE.Shape(); b.moveTo(-0.36, -6); b.lineTo(-0.36, -2.12); b.quadraticCurveTo(-0.36, -1.92, -0.18, -1.92); b.lineTo(0.18, -1.92); b.quadraticCurveTo(0.36, -1.92, 0.36, -2.12); b.lineTo(0.36, -6); put(g, new THREE.ExtrudeGeometry(b, { depth: 0.3, bevelSize: 0.03, bevelThickness: 0.04, bevelSegments: 4 }), metal, 0, 0, -0.75)
    put(g, cyl(0.21, 0.21, 0.2, 48).rotateX(H), matte, 0, -2.3, -0.38); put(g, cyl(0.15, 0.15, 0.03, 48).rotateX(H), metal, 0, -2.3, -0.27); put(g, box(0.92, 0.09, 0.12), metal, 0, -2.06, -0.42); for (const x of [-1, 1]) put(g, box(0.16, 0.15, 0.1), metal, x * 0.44, -2.06, -0.4, { rz: x * 0.1 })
    put(g, box(0.5, 3.4, 0.2), poly, 0, -4.5, -0.3)
  } else {
    lathe([[0.985, -0.5], [0.985, 0.02], [0.995, 0.05], [1.02, 0.065], [1.07, 0.065], [1.095, 0.045], [1.105, 0.01], [1.105, -0.4]], metal); lathe([[1.09, -0.1], [1.125, -0.12], [1.125, -0.4], [1.09, -0.42]], matte)
    const k = group(g, 1.1, 0.02, -0.2); k.rotation.z = -H; put(k, cyl(0.2, 0.22, 0.12, 40), matte, 0, 0.02, 0); put(k, cyl(0.15, 0.15, 0.05, 40), metal, 0, 0.1, 0); const t = group(g, 0, 1.1, -0.2); put(t, cyl(0.17, 0.19, 0.1, 40), matte, 0, 0.02, 0); put(t, box(0.2, 0.02, 0.035), metal, 0, 0.075, 0)
    put(g, box(0.95, 0.22, 0.4), matte, 0, -1.2, -0.3); for (const x of [-1, 1]) put(g, cyl(0.05, 0.05, 0.02, 24).rotateX(H), std('#7d8086', 0.4, { metalness: 0.9 }), x * 0.36, -1.2, -0.09)
    // 권총 슬라이드 뒷모습
    const b = new THREE.Shape(); b.moveTo(-0.56, -2.35); b.lineTo(-0.56, -1.5); b.quadraticCurveTo(-0.56, -1.3, -0.38, -1.3); b.lineTo(0.38, -1.3); b.quadraticCurveTo(0.56, -1.3, 0.56, -1.5); b.lineTo(0.56, -2.35); put(g, new THREE.ExtrudeGeometry(b, { depth: 0.3, bevelSize: 0.025, bevelThickness: 0.035, bevelSegments: 4 }), metal, 0, 0, -0.6)
    put(g, box(0.44, 0.5, 0.05), matte, 0, -1.88, -0.27); put(g, cyl(0.09, 0.09, 0.04, 30).rotateX(H), metal, 0, -1.78, -0.23); const f = new THREE.Shape(); f.moveTo(-0.46, -7); f.lineTo(-0.46, -2.6); f.quadraticCurveTo(-0.56, -2.42, -0.5, -2.36); f.lineTo(0.5, -2.36); f.quadraticCurveTo(0.56, -2.42, 0.46, -2.6); f.lineTo(0.46, -7); put(g, new THREE.ExtrudeGeometry(f, { depth: 0.3, bevelSize: 0.08, bevelThickness: 0.09, bevelSegments: 5 }), poly, 0, 0, -0.62)
    for (let i = 0; i < 14; i++) put(g, box(0.62, 0.02, 0.03), rubber, 0, -2.9 - i * 0.12, -0.2)
  }
  const k = new THREE.DirectionalLight('#fff', 2.4); k.position.set(-2.4, 3.2, 3); const f = new THREE.DirectionalLight('#a9c4ff', 0.8); f.position.set(3, 1, 1.5); s.add(k, f); return s
}
/** 십자선. 렌즈 지름이 그림 한 변이다 */
const reticle = (kind) => { const t = canvas(1400, 1400, (c, w) => {
  const m = w / 2, L = (a, b, d, e, k, col) => { c.strokeStyle = col; c.lineWidth = k; c.beginPath(); c.moveTo(m + a, m + b); c.lineTo(m + d, m + e); c.stroke() }
  if (kind === 'rifle') {
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { L(x * 300, y * 300, x * m, y * m, 11, '#08080a'); L(x * 46, y * 46, x * 302, y * 302, 2.6, '#0a0a0c'); for (let i = 1; i <= 5; i++) { const k = i * 50, q = i === 5 ? 15 : i % 2 ? 7 : 11; L(x * k - y * q, y * k - x * q, x * k + y * q, y * k + x * q, 2.4, '#0a0a0c') } }
    c.shadowColor = 'rgba(255,40,25,.9)'; c.shadowBlur = 7; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) L(x * 26, y * 26, x * 62, y * 62, 3.4, '#ff2d1f'); c.shadowBlur = 14; c.fillStyle = '#ff2d1f'; c.beginPath(); c.arc(m, m, 9, 0, 7); c.fill()
  } else { const q = c.createRadialGradient(m, m, 0, m, m, 44); q.addColorStop(0, 'rgba(255,40,25,.5)'); q.addColorStop(1, 'rgba(255,40,25,0)'); c.fillStyle = q; c.fillRect(m - 50, m - 50, 100, 100); c.shadowColor = 'rgba(255,40,25,.9)'; c.shadowBlur = 8; c.fillStyle = '#ff3322'; c.beginPath(); c.arc(m, m, 10, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,45,30,.92)'; c.lineWidth = 4; c.beginPath(); c.arc(m, m, 150, 0, 7); c.stroke(); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) L(x * 136, y * 136, x * 172, y * 172, 4.5, 'rgba(255,45,30,.92)') }
}); t.colorSpace = THREE.NoColorSpace; return t }

const N = 1200
class FX {
  constructor(s) {
    const g = this.geo = new THREE.BufferGeometry(); this.p = new Float32Array(N * 3); this.c = new Float32Array(N * 3); this.a = new Float32Array(N * 4); this.v = new Float32Array(N * 3); this.l = new Float32Array(N); this.L = new Float32Array(N); this.z = new Float32Array(N); this.w = new Float32Array(N); this.i = 0
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 3)); g.setAttribute('q', new THREE.BufferAttribute(this.a, 4)) // 크기, 투명도, 각도, 종류
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 900 }, t: { value: texture('smoke') } }, vertexShader: 'attribute vec4 q;attribute vec3 color;varying vec3 vC;varying vec4 vQ;uniform float h;void main(){vC=color;vQ=q;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=q.x*h*projectionMatrix[1][1]/max(.1,-p.z);if(q.x<=0.)gl_Position=vec4(9.,9.,9.,1.);}', fragmentShader: 'varying vec3 vC;varying vec4 vQ;uniform sampler2D t;void main(){vec2 d=gl_PointCoord-.5;float c=cos(vQ.z),s=sin(vQ.z);d=vec2(c*d.x-s*d.y,s*d.x+c*d.y);float a;if(vQ.w>.5)a=texture2D(t,d+.5).a;else a=step(max(abs(d.x)*1.3+abs(d.y)*.5,abs(d.y)),.4);if(a<.01)discard;gl_FragColor=vec4(vC,a*vQ.y);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = 6; s.add(this.pts); this.s = s; this.beams = []; this.col = new THREE.Color(); this.light = 1
  }
  one(p, v, size, life, col, o = {}) { const i = this.i = (this.i + 1) % N; this.p.set([p.x, p.y, p.z], i * 3); this.v.set(v, i * 3); this.col.set(col); const k = o.glow ? 2.5 : this.light; this.c.set([this.col.r * k, this.col.g * k, this.col.b * k], i * 3); this.a.set([size, o.a ?? 1, rand(6.3), o.smoke ? 1 : 0], i * 4); this.l[i] = this.L[i] = life; this.z[i] = o.g ?? 9; this.w[i] = o.grow || 0 }
  /** 조각이 튄다 */
  burst(p, cols, n = 20, sp = 3, o = {}) { const far = Math.max(1, -p.z / 18); if (calm) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) { const a = rand(6.3), b = rand(-0.4, 1.3), s = sp * rand(0.25, 1); this.one(p, [Math.cos(a) * Math.cos(b) * s, Math.sin(b) * s + 0.6, Math.sin(a) * Math.cos(b) * s * 0.7], rand(0.015, 0.055) * far * (o.k || 1), rand(0.4, 1), cols[(rand(cols.length)) | 0], o) } }
  smoke(p, col, n = 5, size = 0.35, a = 0.4, up = 0.5) { const far = Math.max(1, -p.z / 16); for (let i = 0; i < n; i++) this.one(p, [rand(-0.5, 0.5) * far, rand(0.1, up) * far, rand(-0.2, 0.5)], rand(0.6, 1) * size * far, rand(0.5, 1.2), col, { smoke: 1, a: a * rand(0.6, 1), g: 0, grow: 1.6 }) }
  spark(p, n = 16, far = 1) { for (let i = 0; i < n; i++) { const a = rand(6.3), s = rand(1.5, 6) * far; this.one(p, [Math.cos(a) * s, Math.sin(a) * s, rand(1, 3)], rand(0.012, 0.028) * far, rand(0.1, 0.32), i % 3 ? '#ffc56a' : '#fff4dc', { glow: 1 }) } this.smoke(p, '#8a8884', 2, 0.16 * far, 0.3) }
  puff(p, kind, dust) { const c = kind === 'dirt' ? dust : { wall: '#8f8f8c', wood: '#8d7252', steel: '#777' }[kind] || '#888'; if (kind === 'steel') return this.spark(p, 12); this.smoke(p, c, kind === 'dirt' ? 6 : 4, kind === 'dirt' ? 0.42 : 0.26, 0.55, kind === 'dirt' ? 1.4 : 0.5); const far = Math.max(1, -p.z / 18); for (let i = 0; i < 9; i++) this.one(p, [rand(-1.2, 1.2) * far, rand(0.8, 3.2) * far, rand(-0.4, 1.2)], rand(0.012, 0.045) * far, rand(0.3, 0.7), c) }
  beam(a, b, col, w, life, op = 0.5) { const d = b.clone().sub(a), l = d.length(), m = new THREE.Mesh(new THREE.CylinderGeometry(w, w * 0.5, l, 6, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize()); this.s.add(m); this.beams.push([m, life, life, op]) }
  update(dt) {
    const { p, v, l, L, a, z, w } = this
    for (let i = 0; i < N; i++) { const q = i * 4; if (l[i] <= 0) { a[q] = 0; continue } l[i] -= dt; const j = i * 3; v[j + 1] -= z[i] * dt; if (!z[i]) { const k = Math.exp(-dt * 2.2); v[j] *= k; v[j + 1] *= k; v[j + 2] *= k; a[q] *= 1 + w[i] * dt; if (l[i] / L[i] < 0.75) a[q + 1] *= Math.exp(-dt * 3.4) } p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt; if (z[i] && p[j + 1] < 0.015) { p[j + 1] = 0.015; v[j] *= 0.5; v[j + 1] *= -0.25; v[j + 2] *= 0.5 } if (l[i] <= 0) a[q] = 0 }
    for (const n of ['position', 'color', 'q']) this.geo.attributes[n].needsUpdate = true
    this.beams = this.beams.filter((b) => { b[1] -= dt; b[0].material.opacity = Math.max(0, b[1] / b[2]) * b[3]; if (b[1] > 0) return true; this.s.remove(b[0]); b[0].geometry.dispose(); b[0].material.dispose() })
  }
}

export class View {
  /** 질감을 먼저 받아야 해서 따로 만든다 */
  static async open(el) { await common(); return new View(el) }
  constructor(el) {
    this.el = el; const r = this.r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.dpr = Math.min(devicePixelRatio, 2); r.setPixelRatio(this.dpr); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false
    r.toneMapping = THREE.CustomToneMapping; r.autoClear = false; r.setClearColor('#0a0b0d'); el.append(r.domElement)
    const s = this.s = new THREE.Scene(); this.pm = new THREE.PMREMGenerator(r)
    this.cam = new THREE.PerspectiveCamera(46, 1, 0.08, 900); this.cam.position.set(0, 1.6, 0); this.zcam = new THREE.PerspectiveCamera(); this.zcam.matrixAutoUpdate = false; s.add(this.cam)
    this.flash = new THREE.PointLight('#ffc46a', 0, 12, 1.5); this.flash.position.set(0.2, 1.3, -1.2); s.add(this.flash)
    this.fx = new FX(s); this.box = reloadBox(); this.cam.add(this.box); this.box.visible = false
    // 덧그리는 층
    this.o = new THREE.Scene(); this.oc = new THREE.OrthographicCamera(0, 1, 1, 0, -10, 10); this.rt = screenTarget(64, 64)
    const raw = (fs, uni, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: uni, depthTest: false, depthWrite: false, toneMapped: false, transparent: true, ...o })
    this.film = new THREE.Mesh(plane(1, 1), raw('varying vec2 u;uniform float t;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){vec2 d=u-.5;float v=1.-.26*smoothstep(.36,.80,length(d*vec2(1.05,1.)));float g=1.+(h(floor(gl_FragCoord.xy*.7)+t)-.5)*.055;gl_FragColor=vec4(vec3(v*g),1.);}', { t: { value: 0 } }, { blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor }))
    this.lens = new THREE.Mesh(new THREE.CircleGeometry(1, 128), raw(`varying vec2 u;uniform sampler2D t,c;uniform float gain,fl;uniform vec2 sh;
      void main(){vec2 d=u-.5;float r=length(d)*2.;vec2 b=d*(1.-.035*r*r*r*r);float ca=.0032*r*r*r;
      vec3 k=vec3(texture2D(t,.5+b*(1.+ca)).r,texture2D(t,.5+b).g,texture2D(t,.5+b*(1.-ca)).b);
      k=pow(k,vec3(2.2))*gain;k+=vec3(1.,.72,.4)*fl*(1.-r*.6);
      float e=length(d*2.-sh);k*=1.-.93*smoothstep(.80,1.02,e);
      vec3 blue=vec3(.05,.13,.42);k+=blue*(.34*smoothstep(.90,.985,r)*(.55+.45*sin(atan(d.y,d.x)*2.+1.2)));k+=vec3(.55,.65,.8)*.022*smoothstep(.42,.0,length(d-vec2(-.2,.26)));
      k=pow(clamp(k,0.,1.),vec3(1./2.2));vec4 q=texture2D(c,u);k=mix(k,q.rgb,q.a);gl_FragColor=vec4(k,1.);}`, { t: { value: this.rt.texture }, c: { value: null }, gain: { value: 1 }, fl: { value: 0 }, sh: { value: new THREE.Vector2() } }))
    this.body = new THREE.Mesh(plane(1, 1), raw('varying vec2 u;uniform sampler2D t;uniform float fl;void main(){vec4 c=texture2D(t,u);gl_FragColor=vec4(c.rgb*(1.+fl*1.6),c.a);}', { t: { value: null }, fl: { value: 0 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }))
    this.fire = new THREE.Mesh(plane(1, 1), raw('varying vec2 u;uniform sampler2D t;uniform float a;void main(){gl_FragColor=vec4(texture2D(t,u).rgb*a,1.);}', { t: { value: texture('flash') }, a: { value: 0 } }, { blending: THREE.AdditiveBlending }))
    ;[this.film, this.fire, this.lens, this.body].forEach((m, i) => { m.renderOrder = i; this.o.add(m) })
    this.bodies = { rifle: this.bake('rifle'), pistol: this.bake('pistol') }; this.rets = { rifle: reticle('rifle'), pistol: reticle('pistol') }
    Object.assign(this, { scope: false, gun: 'rifle', zoom: 1.7, rad: 0.35, p: { x: 0, y: 0 }, last: { x: 0, y: 0 }, t: 0, shake: 0, look: 1.6 })
    this.ray = new THREE.Raycaster(); new ResizeObserver(() => this.resize()).observe(el); this.resize()
  }
  bake(kind) {
    const s = scopeModel(kind), r = this.r, t = screenTarget(CW, CH), e = new THREE.Scene(); e.background = new THREE.Color('#0c0d10')
    const card = (w, h, x, y, z, c, i) => { const m = new THREE.Mesh(plane(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m) }
    card(7, 2.2, -2, 8, 5, '#f2f6ff', 7); card(1.2, 9, -9, 1, 5, '#dfe9ff', 3.2); card(1, 8, 9, 0, 6, '#c9d8ff', 1.8); card(20, 8, 0, -7, 6, '#3a342c', 0.8); card(9, 5, 1, 2, 12, '#5a6472', 0.9)
    s.environment = this.pm.fromScene(e, 0.02).texture; s.environmentIntensity = 1
    const c = new THREE.OrthographicCamera(-CW / 2 / LENS, CW / 2 / LENS, UP / LENS, -(CH - UP) / LENS, 0.1, 20); c.position.z = 8; c.updateMatrixWorld()
    t.texture.generateMipmaps = true; t.texture.minFilter = THREE.LinearMipmapLinearFilter; const [q, a] = [r.getClearColor(new THREE.Color()), r.getClearAlpha()]; r.setClearColor('#000', 0); r.setRenderTarget(t); r.clear(); r.render(s, c); r.setRenderTarget(null); r.setClearColor(q, a); dispose(s); return t.texture
  }
  resize() {
    const W = this.W = Math.max(1, this.el.clientWidth), H = this.H = Math.max(1, this.el.clientHeight), a = W / H; this.r.setSize(W, H)
    const ty = Math.min(1, Math.max(0.424, 0.43 / a)); this.cam.fov = Math.atan(ty) * 2 * 180 / Math.PI; this.cam.aspect = a; this.cam.updateProjectionMatrix(); this.ty = ty; this.tx = ty * a
    Object.assign(this.oc, { right: W, top: H }); this.oc.updateProjectionMatrix(); this.film.scale.set(W, H, 1); this.film.position.set(W / 2, H / 2, 0); this.sizeScope()
    // 가까이 두어야 화면이 길쭉해도 땅에 묻히지 않는다
    const D = 1.1, q = D / 3, k = clamp(Math.min(this.tx, ty) * 1.86, 0.6, 1) * q; this.box.scale.setScalar(k); const lift = matchMedia('(pointer:coarse)').matches ? 0.1 : 0.05; this.box.position.set(this.tx * D - 0.42 * k - 0.04 * q, -ty * D + (0.3 + lift) * k + 0.03 * q, -D); this.box.rotation.set(0.2, -0.16, 0)
  }
  sizeScope() { this.R = Math.round(Math.min(this.H, this.W * 1.15) * this.rad); const n = Math.min(1400, Math.round(this.R * 2 * this.dpr)); this.rt.setSize(n, n) }
  setGun(kind, g) { this.gun = kind; this.rad = g.r; this.baseZoom = g.zoom; this.body.material.uniforms.t.value = this.bodies[kind]; this.lens.material.uniforms.c.value = this.rets[kind]; this.zoom = g.zoom * (this.w?.zoom || 1); this.sizeScope() }
  /** 무대를 바꾼다. 받는 동안 다른 무대를 고르면 먼저 것은 버린다 */
  setWorld(name) { if (this.name === name) return this.job; this.name = name; return (this.job = this.load(name)) }
  async load(name) {
    let w; try { w = await build(name) } catch (e) { if (this.name === name) this.name = null; throw e } if (this.name !== name) { dispose(w.group); return null }
    if (this.w) { this.s.remove(this.w.group); dispose(this.w.group); this.w.map.dispose(); this.w.light.dispose(); this.envRT?.dispose() } // 큰 배경 사진은 그래픽 메모리에서 바로 비운다. 다시 오면 저절로 올라간다
    this.w = w; this.s.add(w.group); this.envRT = this.pm.fromEquirectangular(w.light); this.s.environment = this.envRT.texture; this.s.environmentIntensity = w.env; this.s.fog = w.fog ? new THREE.Fog(...w.fog) : null
    this.look = w.look || 1.6; this.zoom = (this.baseZoom || 1.7) * (w.zoom || 1); this.lens.material.uniforms.gain.value = w.gain || 1; this.fx.light = w.night ? 0.32 : 0.85
    this.cam.position.set(0, 1.6, 0); this.cam.lookAt(0, this.look, -10); this.cam.updateMatrixWorld(true); w.group.updateMatrixWorld(true); return w
  }
  cast(p) { this.cam.updateMatrixWorld(); this.ray.setFromCamera(new THREE.Vector2(p.x / this.W * 2 - 1, 1 - p.y / this.H * 2), this.cam); return this.ray }
  screen(v) { const q = v.clone().project(this.cam); return { x: (q.x + 1) / 2 * this.W, y: (1 - q.y) / 2 * this.H, ok: q.z < 1 } }
  bang(laser) { if (laser) return; this.fire.material.uniforms.a.value = 1.1; this.fire.rotation.z = rand(-0.25, 0.25); this.fire.userData.k = rand(0.85, 1.2) * (Math.random() < 0.5 ? -1 : 1); this.flash.intensity = this.w?.night ? 7 : 4 }
  update(dt) {
    this.t += dt; this.shake = Math.max(0, this.shake - dt * 1.4); const k = calm ? 0 : this.shake * this.shake * 0.35
    this.cam.position.set(0, 1.6, 0); this.cam.lookAt(rand(-k, k), this.look + rand(-k, k), -10); this.cam.updateMatrixWorld()
    const u = this.fire.material.uniforms.a; u.value *= Math.exp(-dt * 34); this.flash.intensity *= Math.exp(-dt * 26); this.fx.update(dt); this.w?.update?.(this.t, dt); this.film.material.uniforms.t.value = (this.t * 24 | 0) % 97
    // 빨리 움직이면 렌즈 가장자리에 그늘이 진다
    const s = this.lens.material.uniforms.sh.value, vx = (this.p.x - this.last.x) / this.R, vy = (this.p.y - this.last.y) / this.R; this.last = { ...this.p }; const e = 1 - Math.exp(-dt * 12); s.x += (clamp(-vx * 1.1, -0.2, 0.2) - s.x) * e; s.y += (clamp(vy * 1.1, -0.2, 0.2) - s.y) * e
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
    if (this.scope) {
      zcam.copy(cam, false); zcam.setViewOffset(W, H, p.x - R / M, p.y - R / M, R * 2 / M, R * 2 / M); zcam.matrixWorld.copy(cam.matrixWorld); zcam.matrixWorldInverse.copy(cam.matrixWorldInverse); zcam.matrixWorldAutoUpdate = false
      this.fx.mat.uniforms.h.value = this.rt.height / 2; r.setRenderTarget(this.rt); r.clear(); r.render(s, zcam); r.setRenderTarget(null)
      const y = H - p.y, S = R / LENS, f = this.fire.material.uniforms.a.value; this.lens.position.set(p.x, y, 0); this.lens.scale.setScalar(R * 1.004); this.body.scale.set(CW * S, CH * S, 1); this.body.position.set(p.x, y - (CH / 2 - UP) * S, 0); const k = this.fire.userData.k || 1; this.fire.scale.set(R * 3.3 * k, R * 3.3 * Math.abs(k), 1); this.fire.position.set(p.x, y + R * 0.1, 0); this.lens.material.uniforms.fl.value = f * 0.10; this.body.material.uniforms.fl.value = f * 0.8
    }
    this.lens.visible = this.body.visible = this.fire.visible = this.scope; r.clearDepth(); r.render(this.o, this.oc)
  }
}
