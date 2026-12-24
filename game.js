// 한 판의 진행: 영점 연습 → 3, 2, 1 → 본게임 → 결과. 화면 글씨는 ui로 넘긴다.
import { THREE, rand, pick, dispose } from './kit.js?v=7'
import { GUNS, MAX_LIFE, worth, times, groupOf, zeroBonus, stars, drift } from './rules.js?v=7'
import { Paper, Gift, GIFTS, Zombie, PEOPLE, fetchMen } from './actors.js?v=7'
import { prepare } from './people.js?v=7'
import { fetchWorld } from './worlds.js?v=7'
import { sfx } from './sound.js?v=7'

const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1))
export class Game {
  constructor(view, ui) { this.view = view; this.ui = ui; this.fx = view.fx; this.ents = []; this.state = 'off'; this.sfx = (n) => sfx[n]?.(); this.gun = 'rifle' }
  get shake() { return this.view.shake } set shake(v) { this.view.shake = Math.max(this.view.shake, v) }
  get G() { return GUNS[this.gun] }
  clear() { for (const e of this.ents) this.drop(e); this.ents = [] }
  drop(e) { this.view.s.remove(e.obj); dispose(e.obj) }
  add(e) { this.ents.push(e); this.view.s.add(e.obj); e.obj.updateMatrixWorld(true); return e }
  after(t, f) { this.jobs.push([t, f]) }

  /** quick: 같은 테마를 이어서 할 때. 영점 확인을 건너뛰고 보너스는 그대로 가져간다 */
  async start(st, gun, quick) {
    const key = (this.key = {}), bonus = quick ? this.bonus || 0 : 0; this.quit(); this.st = st; this.gun = gun; this.state = 'load'; this.rounds = st.deal ? st.deal(st) : null; this.relay = !!st.relay
    const envs = this.rounds ? this.rounds.map((r) => r.env) : [st.env]; this.ui.title(st); if (!quick || this.view.name !== envs[0]) this.ui.loading(st)
    try { await Promise.all([this.view.setWorld(envs[0]), ...envs.slice(1).map(fetchWorld), st.people ? prepare(PEOPLE) : null, st.men ? fetchMen() : null]) } catch (e) { if (this.key === key) this.ui.failed(); throw e }
    if (this.key !== key) return
    const w = this.view.w; this.view.setGun(gun, this.G); this.view.scope = true
    Object.assign(this, { score: 0, combo: 0, best: 0, shots: 0, hits: 0, kills: 0, heads: 0, lives: st.lives || 0, time: st.time || 0, clock: 0, ammo: this.G.mag, next: 0, busy: 0, now: 0, jobs: [], slow: 0, wind: 0, range: 0, left: null, total: 0, boss: null, bonus, giftT: rand(7, 10), step: null, hold: false, mul: 1 })
    if (quick) { this.ui.ready(this); return this.count() }
    this.state = 'zero'; this.zero = []; this.paper = this.add(new Paper(this, 0, w.zeroZ, { stay: true, y: (w.zeroY ?? 1.3) - 1.3, onHit: () => {} })); this.ui.zero(this)
  }
  /** 연습 세 발: 총알은 언제나 빨간 점이 가리키는 곳에 맞고, 얼마나 모였는지만 본다 */
  zeroed() { const g = groupOf(this.zero); this.bonus = zeroBonus(g.spread); this.state = 'adjust'; this.ui.zeroed(g, this.bonus); this.after(2.2, () => this.count()) }
  skip() { if (this.state !== 'zero') return; this.bonus = 0; this.count() }
  count() { this.jobs = []; this.clear(); this.state = 'count'; this.view.box.visible = true; this.ammo = this.G.mag; this.ui.count(this); this.ui.intro(this.st); [3, 2, 1].forEach((n, i) => this.after(1.9 + i * 0.7, () => { this.sfx('tick'); this.ui.big(n) })); this.after(4, () => { sfx.tick(1); this.ui.big('시작'); this.state = 'play'; this.score = this.bonus; this.step = this.st.run(this, this.st); this.ui.hud(this) }) }
  /** 종목 룰렛: 화면을 어둡게 하고 다음 장소로 옮긴다. 그동안 시간은 멈춘다 */
  travel(s, sub, go) {
    const key = this.key; this.hold = true; this.jobs = []; this.ui.fade(true)
    this.after(0.4, async () => { this.clear(); this.wind = this.range = 0; this.ui.wind(null); await this.view.setWorld(s.env); if (this.key !== key || this.state !== 'play') return; this.ammo = Math.max(this.ammo, this.G.mag); this.lives = Math.max(this.lives, Math.min(3, this.lives + 1)); this.ui.fade(false, s); this.shout(s.name, sub); this.sfx('gift'); this.ui.hud(this); this.after(0.7, () => { this.hold = false; go() }) })
  }

  // ---------- 쏘기 ----------
  fire(p) {
    if (!['zero', 'count', 'play'].includes(this.state) || this.hold || this.now < this.next) return
    const G = this.G, ray = this.view.cast(p), r = ray.ray, box = this.view.box
    if (box.visible && ray.intersectObject(box.userData.hit, false).length) return this.reload()
    if (this.state === 'count') return
    if (this.busy > 0) return
    if (this.ammo <= 0) { this.next = this.now + 0.25; this.sfx('dry'); this.ui.empty(); return }
    this.next = this.now + G.gap; this.ammo--; const laser = this.view.w.laser
    this.sfx(laser ? 'laser' : this.gun); this.view.bang(laser); this.ui.kick(G.kick)
    if (this.wind && this.range) { r.direction.x += drift(this.wind, this.range) / this.range; r.direction.normalize() }
    this.view.s.updateMatrixWorld(); const mesh = []
    for (const e of this.ents) if (!e.dead && !(e instanceof Zombie && !e.alive)) for (const h of e.hits) { h.userData.ent = e; mesh.push(h) }
    ray.far = 400; const list = ray.intersectObjects([...mesh, ...this.view.w.solids], false), seen = new Set(); let count = 0, end = null, pierce = G.pierce, any = false
    for (const h of list) {
      const e = h.object.userData.ent
      if (!e) { end = h.point; if (!any) this.fx.puff(h.point, h.object.userData.solid, this.view.w.dust); break }
      if (seen.has(e)) continue
      // 머리와 몸이 겹치면 머리, 등에 멘 통도 쳐 준다
      let part = h.object.userData.part; if (e instanceof Zombie) { const all = list.filter((q) => q.object.userData.ent === e && q.distance < h.distance + 0.5).map((q) => q.object.userData.part); part = all.includes('head') ? 'head' : all.includes('barrel') ? 'barrel' : 'body' }
      if (e.hit(h, part) === false) continue
      seen.add(e); any = true; end = h.point; if (!e.gift) count++
      if (!(e instanceof Zombie) || pierce-- <= 0) break
    }
    const from = r.origin.clone().addScaledVector(r.direction, 1.4).add(new THREE.Vector3(0.12, -0.2, 0)), to = end || r.origin.clone().addScaledVector(r.direction, 60)
    this.fx.beam(from, to, laser ? '#ff3a28' : '#ffd9a0', laser ? 0.008 : 0.004, laser ? 0.16 : 0.05, laser ? 0.9 : 0.35)
    if (this.state === 'zero') {
      const q = new THREE.Vector3(); plane.constant = -this.paper.obj.position.z; if (r.intersectPlane(plane, q)) { this.zero.push([q.x, q.y]); this.ui.shot(this.zero.length) }
      if (this.zero.length >= 3) { this.state = 'adjust'; this.after(0.55, () => this.zeroed()) } return
    }
    this.shots++; if (any) { this.hits++; this.ui.mark() } else { this.combo = 0; this.drifted(r) }
    this.ui.hud(this)
  }
  reload() { this.next = this.now + 0.2; if (this.busy > 0 || this.ammo >= this.G.mag) { this.sfx('dry'); return } this.busy = this.G.reload; this.view.box.userData.pop = 1; this.sfx('reload'); this.ui.reloading(this.G.reload) }

  /** 장거리에서 빗나가면 얼마나 밀렸는지 알려 준다 */
  drifted(r) {
    const e = this.range && this.ents.find((e) => e.dist && !e.gone); if (!e) return; const k = (e.obj.position.z - r.origin.z) / r.direction.z, x = r.origin.x + r.direction.x * k - e.obj.position.x, y = r.origin.y + r.direction.y * k - (e.obj.position.y + e.arm.position.y + e.mid)
    if (Math.abs(x) < 9 && Math.abs(y) < 9) this.float(new THREE.Vector3(e.obj.position.x, e.arm.position.y + 1, e.obj.position.z), `${Math.abs(x) > 0.3 ? (x > 0 ? '오른쪽 ' : '왼쪽 ') + Math.abs(x).toFixed(1) + 'm' : ''}${Math.abs(y) > e.r ? (y > 0 ? ' 위로 ' : ' 아래로 ') + Math.abs(y).toFixed(1) + 'm' : ''}`, 'dim')
  }

  // ---------- 점수 ----------
  gain(base, point, label = '') { this.combo++; this.best = Math.max(this.best, this.combo); const n = worth(base * this.mul, this.combo); this.score += n; this.float(point, (label ? label + '  ' : '') + '+' + n, n >= 200 ? 'hot' : ''); this.ui.hud(this) }
  raw(n) { this.score += Math.round(n * this.mul / 10) * 10; this.ui.hud(this) }
  oops(n, point, label) { this.combo = 0; this.score = Math.max(0, this.score - n); this.float(point, `${label}  -${n}`, 'bad'); this.ui.hud(this) }
  float(point, text, cls = '') { const s = this.view.screen(point.clone().add(new THREE.Vector3(0, 0.35, 0))); if (s.ok) this.ui.float(s.x, s.y, text, cls) }
  shout(a, b = '') { this.ui.shout(a, b) }
  setWind(w) { this.wind = w; this.ui.wind(w) }
  note() { this.ui.hud(this) }
  gift(kind, p) {
    this.sfx('gift'); this.float(p, GIFTS[kind][0], 'hot')
    if (kind === 'ammo') { this.ammo = this.G.mag + 5; this.busy = 0 } else if (kind === 'life') { if (this.lives < MAX_LIFE) this.lives++; else this.raw(300) } else if (kind === 'time') this.time += 6; else this.slow = 5
    this.ui.gift(kind); this.ui.hud(this)
  }
  killed(z, part, p) { this.kills++; if (part === 'head') this.heads++; if (z.kind === 'boss') { this.raw(z.K.pts); return } this.gain(Math.round(z.K.pts * (part === 'head' ? 1.5 : 1)), p, part === 'head' ? '헤드샷' : part === 'barrel' ? '펑' : '') }
  bitten() { if (this.state !== 'play') return; this.lives--; this.combo = 0; this.sfx('hurt'); this.shake = 0.6; this.ui.hurt(); this.ui.hud(this); if (this.lives <= 0) this.finish(false) }
  finish(clear) {
    if (this.state !== 'play') return
    this.state = 'end'; this.step = null; const r = { clear, score: this.score, acc: this.shots ? this.hits / this.shots : 0, kills: this.kills, heads: this.heads, best: this.best, bonus: this.bonus }; r.stars = stars(this.st, r)
    this.hold = false; this.ui.big(clear ? (this.st.mode === 'z' ? '생존' : '종료') : '전투 불능'); this.sfx(clear ? 'win' : 'lose'); this.after(1.5, () => { this.state = 'over'; this.view.box.visible = false; this.view.scope = false; this.ui.over(r) })
  }
  quit() { this.state = 'off'; this.hold = false; this.ui.fade(false); this.jobs = []; this.step = null; this.clear(); this.view.box.visible = false; this.view.scope = false }

  update(real) {
    this.now += real; this.slow = Math.max(0, this.slow - real); const dt = this.slow ? real * 0.42 : real
    for (const j of this.jobs.slice()) { j[0] -= dt; if (j[0] <= 0) { this.jobs.splice(this.jobs.indexOf(j), 1); j[1]() } }
    if (this.busy > 0) { this.busy -= real; if (this.busy <= 0) { this.ammo = this.G.mag; this.ui.hud(this) } }
    // 장전 상자: 총알이 적으면 깜빡이며 부른다
    const b = this.view.box, low = this.ammo <= this.G.mag * 0.34; b.userData.pop = Math.max(0, (b.userData.pop || 0) - real * 4); b.userData.face.color.setScalar(low ? 0.75 + Math.sin(this.now * 9) * 0.45 : 0.6); b.rotation.z = low ? Math.sin(this.now * 18) * 0.025 : 0
    if (this.state === 'play' && !this.hold) {
      this.clock += dt; if (this.st.time) { const t = Math.ceil(this.time); this.time -= dt; if (Math.ceil(this.time) !== t) { if (t <= 6 && t > 1) this.sfx('tick'); this.ui.hud(this) } if (this.time <= 0) { this.time = 0; this.finish(true) } }
      this.giftT -= dt; if (this.giftT <= 0 && !this.ents.some((e) => e.gift)) { this.giftT = this.st.lives ? rand(11, 16) : rand(16, 22); let k = pick(this.st.gifts); if (this.st.lives && this.lives === 1) k = 'life'; this.add(new Gift(this, k)) }
      this.step?.(dt)
    }
    for (const e of this.ents.slice()) {
      e.update(dt, this.now); if (!e.sink) continue
      // 땅에서 솟았다가 다시 들어가는 표적
      e.up = Math.min(1, Math.max(0, (e.up || 0) + dt * (e.dead ? -5 : 4))); e.obj.position.y = (e.y0 ??= e.obj.position.y) - e.sink * (1 - e.up) ** 2
    }
    this.ents = this.ents.filter((e) => (e.dead && !(e.sink && e.up > 0) ? (this.drop(e), false) : true))
    this.view.update(real)
  }
}
