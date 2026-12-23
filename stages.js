// 스테이지 목록. run(g)이 진행을 맡고, update(dt)를 돌려준다.
import { rand, pick, clamp, THREE } from './kit.js?v=3'
import { Paper, Plate, Gong, Clay, Fruit, Slider, Bottle, Disc, Card, Popup, Zombie, Slime, SUITS } from './actors.js?v=3'
import { WINDOWS } from './worlds.js?v=3'
import { worth } from './rules.js?v=3'

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]] } return a }
/** 일정 간격으로 부른다. gap은 함수도 된다 */
const every = (gap, f, first = 0) => { let t = first; return (dt) => { t -= dt; if (t <= 0) { f(); t = typeof gap === 'function' ? gap() : gap } } }
const T = ['ammo', 'time', 'slow'], Z = ['ammo', 'slow', 'ammo', 'life']

const TARGET = [
  { id: 't1', name: '표적지 사격', env: 'range', time: 45, gifts: T, about: '가운데 10점을 노리세요', tip: '표적마다 두 발. 가운데일수록 점수가 커요.', par: [1200, 2800, 4500],
    run(g) { const spots = [-3.4, -1.7, 0, 1.7, 3.4]; let n = 0
      return every(() => Math.max(1.25, 2.3 - n * 0.05), () => { const live = g.ents.filter((e) => e instanceof Paper), free = spots.filter((x) => !live.some((e) => Math.abs(e.x - x) < 1.2)); if (live.length > 3 || !free.length) return; n++; const z = -pick(n < 6 ? [9, 11, 13] : [10, 14, 18, 21]); g.add(new Paper(g, pick(free) * (-z / 11), z, { life: Math.max(3.2, 5.4 - n * 0.09), move: n > 7 && n % 3 === 0 ? 1.5 : 0 })) }) } },
  { id: 't2', name: '스틸 챌린지', env: 'steel', time: 60, gifts: ['ammo', 'time'], about: '철판을 다 눕히고 빨간 판', tip: '흰 철판 다섯 장 먼저, 빨간 판은 맨 마지막.', par: [3500, 8000, 13000],
    run(g) { let round = 0, plates, stop, t0, wait = 0.1
      const layouts = [(i) => [(i - 2) * 1.25, 1.3, -9, 0.27], (i) => [(i - 2) * 1.4, 0.9 + (i % 2) * 0.9, -10 - (i % 2) * 2, 0.25], (i) => [(i - 2) * 1.15, 1 + Math.abs(i - 2) * 0.45, -11, 0.21], (i) => [rand(-0.35, 0.35) + (i - 2) * 1.4, rand(0.8, 2.2), rand(-14, -9), 0.23]]
      const deal = () => { const f = layouts[Math.min(round, 3)]; round++; t0 = g.clock; const hit = (p, h) => { g.gain(100, h.point); return true }
        plates = [0, 1, 2, 3, 4].map((i) => { const [x, y, z, r] = f(i); return g.add(new Plate(g, x, y, z, r * (z < -11 ? 1.2 : 1), { square: (i + round) % 3 === 0, onHit: hit })) })
        stop = g.add(new Plate(g, pick([-1, 1]) * 3.55, 0.75, -8.8, 0.24, { stop: true, onHit: (p, h) => { if (plates.some((q) => !q.down)) { g.sfx('bad'); g.float(h.point, '아직이에요', 'bad'); return false } const s = g.clock - t0, b = Math.max(100, Math.round((1000 - s * 90) / 10) * 10); g.raw(b); g.shout(`${s.toFixed(1)}초`, `빠르기 보너스 +${b}`); wait = 1; return true } })); g.shout(`${round}번째 세트`) }
      return (dt) => { if (!wait) return; wait -= dt; if (wait <= 0) { wait = 0; g.ents.forEach((e) => { if (e instanceof Plate) e.gone = true }); deal() } } } },
  { id: 't3', name: '클레이 사격', env: 'clay', gifts: ['ammo', 'slow'], about: '날아가는 접시 20장', tip: '접시가 날아갈 앞쪽을 미리 겨누세요.', par: [700, 1500, 2400], total: 20,
    run(g) { let out = 0, done = 0, hits = 0; const o = { onHit: (c, h) => { done++; hits++; g.gain(100, c.obj.position); g.left = 20 - done }, onMiss: () => { done++; g.combo = 0; g.left = 20 - done } }; g.left = 20
      const one = (s, k) => { out++; g.sfx('launch'); const side = Math.abs(s) > 0.5; g.add(new Clay(g, side ? [s * 10.6, 2, -19.4] : [0, 1, -15.6], new THREE.Vector3(side ? -s * rand(5.2, 6.6) : k * rand(1, 2.6), side ? rand(4.4, 5.4) : rand(6.4, 7.4), side ? rand(-0.5, 0.8) : rand(-3.4, -2)), o)) }
      let wait = 0.8
      return (dt) => { if (g.ents.some((e) => e instanceof Clay)) return; if (done >= 20) return g.finish(true); wait -= dt; if (wait > 0) return; wait = 0.8; const n = 20 - out; if (n <= 0) return; const s = out < 6 ? [0] : out < 12 ? [pick([-1, 1])] : [-1, 1]; if (s.length === 2 || (out > 3 && out < 6 && n > 1)) { one(-1); if (n > 1) one(1) } else one(s[0], pick([-1, 1])) } } },
  { id: 't4', name: '유원지 사격장', env: 'fair', time: 50, gifts: T, about: '오리, 토끼, 유리병', tip: '금색 별은 300점. 놓치지 마세요.', par: [1500, 3400, 5500],
    run(g) { const row = (y, z, kind, v, gap, dir) => every(gap, () => g.add(new Slider(g, Math.random() < 0.07 ? 'star' : kind, y, z, v * dir, -dir * 4.5)), 0)
      const a = row(0.93, -7.45, 'duck', 1.1, 1.35, 1), b = row(1.82, -8.65, 'rabbit', 1.7, 1.5, -1), c = row(2.72, -9.75, 'duck', 1.5, 1.4, 1), slots = [-3, -1.8, -0.6, 0.6, 1.8, 3]
      const d = every(1.7, () => { const f = slots.filter((x) => !g.ents.some((e) => e instanceof Bottle && Math.abs(e.obj.position.x - x) < 0.3)); if (f.length > 2) g.add(new Bottle(g, pick(f), 3.46, -10.2)) }, 0.2)
      return (dt) => { a(dt); b(dt); c(dt); d(dt) } } },
  { id: 't5', name: '레이저 룸', env: 'laser', time: 45, gifts: T, about: '켜지는 순간 쏘기', tip: '파란 판만 쏘세요. 빨간 X는 감점.', par: [1600, 3700, 6000],
    run(g) { let n = 0; return every(() => Math.max(0.52, 1.05 - n * 0.013), () => { n++; const live = g.ents.filter((e) => e instanceof Disc); let x, y, z, k = 0; do { x = rand(-3.6, 3.6); y = rand(1, 4.9); z = rand(-13, -8.5) } while (live.some((e) => Math.hypot(e.obj.position.x - x, e.obj.position.y - y) < 1.25) && k++ < 14); const r = Math.random(); g.add(new Disc(g, x * -z / 9.5, y, z, n > 5 && r < 0.22 ? 'no' : r > 0.92 ? 'gold' : 'go', Math.max(1.35, 2.5 - n * 0.02))) }) } },
  { id: 't6', name: '짝 맞추기', env: 'indoor', time: 75, gifts: ['time'], about: '카드를 외워 짝 맞추기', tip: '잠깐 보여 드려요. 같은 그림 두 장을 이어서 쏘세요.', par: [2000, 5000, 9000],
    run(g) { let level = 0, open = null, lock = 0, cards = [], wait = 0.01
      const deal = () => { const [c, r] = [[4, 2], [4, 3], [4, 4], [4, 4]][Math.min(level, 3)]; level++; const n = c * r / 2, s = shuffle([...shuffle(SUITS.map((_, i) => i)).slice(0, n)].flatMap((x) => [x, x])), size = r > 3 ? 0.8 : 0.92, gap = size + 0.12; open = null
        cards = s.map((k, i) => g.add(new Card(g, (i % c - (c - 1) / 2) * gap, 2.1 + ((r - 1) / 2 - ((i / c) | 0)) * gap, -9.9, k, { size, onFlip })))
        lock = 1.6 + n * 0.42; g.shout('외우세요!', `${n}쌍`); g.after(lock, () => { cards.forEach((c) => (c.want = 0)); g.sfx('flip') }) }
      const onFlip = (c, h) => { if (lock > 0) return; c.want = 1; if (!open) { open = c; return } const a = open; open = null; if (a.suit === c.suit) { a.done = c.done = 0.001; g.after(0.35, () => { g.sfx('gift'); g.gain(300, c.obj.position, '짝!') }); if (cards.every((q) => q.done)) { wait = 2; g.after(0.8, () => { g.raw(500); g.shout('판 완성!', '+500') }) } } else { lock = 0.85; g.combo = 0; g.after(0.85, () => { a.want = c.want = 0; g.sfx('flip') }) } }
      return (dt) => { lock -= dt; if (wait > 0) { wait -= dt; if (wait <= 0) deal() } } } },
  { id: 't7', name: '강도 소탕', env: 'town', time: 50, gifts: T, about: '강도만, 시민은 안 돼요', tip: '복면이나 두건을 쓴 강도만 쏘세요. 머리는 150점.', par: [1600, 3800, 6200],
    run(g) { let n = 0; return every(() => Math.max(0.62, 1.25 - n * 0.014), () => { const f = WINDOWS.filter((w) => !g.ents.some((e) => e.slot === w)); if (f.length < 7) return; n++; const w = pick(f), e = g.add(new Popup(g, w, n > 2 && Math.random() < 0.3, Math.max(1.35, 2.5 - n * 0.025))); e.slot = w }) } },
  { id: 't8', name: '과일 사격', env: 'farm', time: 50, gifts: T, about: '솟구치는 과일 터뜨리기', tip: '꼭대기에서 멈칫할 때가 기회. 폭탄은 피하세요.', par: [1900, 4300, 7000],
    run(g) { let n = 0; const o = { onBomb: (h) => { g.oops(200, h.point, '폭탄이에요!'); g.shake = 0.5 } }; const toss = () => { const x = pick([-3.3, 0, 3.3]) + rand(-0.4, 0.4); g.add(new Fruit(g, x, -x * rand(0, 0.35) + rand(-0.6, 0.6), rand(6.2, 7.5), { ...o, bomb: n > 4 && Math.random() < 0.17 })); g.sfx('launch') }
      return every(() => (n % 6 === 0 ? 2.1 : Math.max(0.55, 1 - n * 0.008)), () => { n++; toss(); if (n % 6 === 0) for (let i = 1; i < 4; i++) g.after(i * 0.13, toss) }) } },
  { id: 't9', name: '장거리 저격', env: 'valley', time: 75, gifts: ['ammo', 'time'], about: '바람을 읽고 쏘는 140m', tip: '바람이 총알을 밀어요. 바람이 불어오는 쪽으로 옮겨 겨누세요.', par: [3000, 7000, 12000],
    run(g) { let n = 0, wait = 0.1; const o = { onHit: (e, h, d) => { const p = d < 0.27 ? 300 : d < 0.52 ? 200 : 120; g.gain(p + Math.round(e.dist / 10) * 10, h.point, d < 0.27 ? '정중앙!' : ''); e.done = true; wait = 0.9 } }
      const next = () => { g.ents.forEach((e) => { if (e instanceof Gong) e.gone = true }); const dist = [50, 65, 80, 70, 95, 110, 90, 125, 140][Math.min(n, 8)] + (n > 8 ? rand(-40, 0) : 0); n++; g.setWind(n < 3 ? 0 : (((Math.random() * 7) | 0) - 3) * 1.5 || 2); const e = g.add(new Gong(g, rand(-0.15, 0.15) * dist, 1.3 + dist * 0.012, -dist, 0.62 + dist * 0.004, o)); e.dist = dist; g.range = dist; g.note() }
      return (dt) => { if (!wait) return; wait -= dt; if (wait <= 0) { wait = 0; next() } } } },
]

/** 물결마다 [종류, 수]의 묶음이 섞여 나온다 */
const waves = (list, o = {}) => (g) => {
  let w = -1, queue = [], t = 0, gap = 1, rest = 0.6; const total = list.reduce((a, l) => a + l.mix.reduce((b, m) => b + m[1], 0), 0); g.left = total; g.total = total
  return (dt) => {
    g.left = queue.length + g.ents.filter((e) => e instanceof Zombie && e.alive).length + list.slice(w + 1).reduce((a, l) => a + l.mix.reduce((b, m) => b + m[1], 0), 0)
    if (queue.length) { t -= dt; if (t <= 0) { const k = queue.shift(); spawn(g, k, o); t = gap * rand(0.7, 1.3) } return }
    if (g.ents.some((e) => e instanceof Zombie && e.alive)) return
    if (w >= list.length - 1) return g.finish(true)
    rest -= dt; if (rest > 0) return; rest = 1.4; w++; queue = shuffle(list[w].mix.flatMap(([k, n]) => Array(n).fill(k))); gap = list[w].gap; t = 0; g.shout(w === list.length - 1 ? '마지막 습격' : `${w + 1}차 습격`); g.sfx('groan')
  }
}
function spawn(g, k, o = {}) { const z = rand(...(o.z || [-24, -18])) + (k === 'crawl' ? 5 : 0), x = rand(-1, 1) * (o.w || 0.36) * -z; const e = g.add(new Zombie(g, k, x, z, { rise: o.rise, speed: o.speed })); if (Math.random() < 0.6) g.sfx('groan'); return e }

const ZOMBIE = [
  { id: 'z1', name: '한밤의 묘지', env: 'grave', about: '무덤에서 일어난다', tip: '머리는 한 발, 몸은 두 발이면 쓰러져요.', run: waves([{ mix: [['walk', 4]], gap: 2.2 }, { mix: [['walk', 6]], gap: 1.7 }, { mix: [['walk', 7], ['crawl', 1]], gap: 1.4 }], { rise: true, z: [-19, -12], w: 0.3 }) },
  { id: 'z2', name: '지하주차장', env: 'parking', about: '빨간 통을 노려라', tip: '빨간 통을 멘 좀비는 통을 쏘면 옆까지 터져요.', run: waves([{ mix: [['walk', 4], ['bomb', 1]], gap: 1.5 }, { mix: [['walk', 6], ['bomb', 2]], gap: 1.1 }, { mix: [['walk', 7], ['fat', 2], ['bomb', 2]], gap: 1 }], { z: [-26, -20], w: 0.13 }) },
  { id: 'z3', name: '네온 골목', env: 'street', about: '뛰어오는 좀비', tip: '후드를 쓴 좀비는 달려와요. 먼저 쏘세요.', run: waves([{ mix: [['walk', 4], ['run', 1]], gap: 1.5 }, { mix: [['walk', 4], ['run', 4]], gap: 1.4 }, { mix: [['walk', 5], ['run', 6], ['fat', 1]], gap: 1.15 }], { z: [-32, -25], w: 0.11, speed: 1.08 }) },
  { id: 'z4', name: '안개 숲', env: 'forest', about: '낮게 기어온다', tip: '발밑을 살피세요. 기어오는 좀비는 낮아요.', run: waves([{ mix: [['walk', 3], ['crawl', 3]], gap: 1.6 }, { mix: [['walk', 4], ['crawl', 4], ['run', 1]], gap: 1.3 }, { mix: [['walk', 5], ['crawl', 5], ['run', 3]], gap: 1.1 }], { z: [-23, -17], w: 0.17, speed: 1.08 }) },
  { id: 'z5', name: '막차가 끊긴 역', env: 'subway', about: '전부 다 몰려온다', tip: '급한 것부터. 뛰는 좀비, 가까운 좀비 순서로.', run: waves([{ mix: [['walk', 5], ['run', 2]], gap: 1.2 }, { mix: [['walk', 5], ['run', 3], ['bomb', 2], ['crawl', 2]], gap: 1 }, { mix: [['walk', 6], ['run', 5], ['fat', 2], ['bomb', 2], ['crawl', 2]], gap: 0.92 }], { z: [-28, -22], w: 0.1, speed: 1.12 }) },
  { id: 'z6', name: '옥상의 거인', env: 'roof', about: '보스전', tip: '머리는 두 배로 아파요. 날아오는 초록 덩어리는 쏴서 막으세요.', boss: true,
    run(g) { const b = g.add(new Zombie(g, 'boss', 0, -30)); g.boss = b; g.sfx('roar'); g.shout('거인 등장'); let phase = 0, throwT = 5, addT = 7, end = 0
      return (dt) => { if (!b.alive) { end += dt; if (end < dt * 1.5) { g.shake = 0.7; g.sfx('boom'); g.ents.forEach((e) => { if (e instanceof Zombie && e.alive) e.kill('body', e.obj.position.clone().setY(1)); if (e instanceof Slime) e.dead = true }) } if (end > 2.4) g.finish(true); return }
        if (b.obj.position.z > -13) b.hold = true; const k = b.hp / b.max, ph = k > 0.66 ? 0 : k > 0.33 ? 1 : 2; if (ph > phase) { phase = ph; g.sfx('roar'); g.shake = 0.5; g.shout(ph === 1 ? '화가 났어요' : '마지막 발악'); throwT = 1.2 }
        throwT -= dt; if (throwT <= 0) { throwT = [4.4, 3.5, 2.7][phase]; const p = b.obj.position.clone(); p.y = 3.4; g.add(new Slime(g, p)); g.sfx('launch') }
        addT -= dt; if (addT <= 0 && g.ents.filter((e) => e instanceof Zombie && e.alive).length < 4) { addT = [7, 6, 5][phase]; spawn(g, pick(phase ? ['walk', 'run', 'walk', 'crawl'] : ['walk', 'walk', 'crawl']), { z: [-24, -19], w: 0.28 }) } } } },
  { id: 'z7', name: '무한 생존', env: 'grave', about: '얼마나 버틸까', tip: '갈수록 빨라져요. 선물을 꼭 챙기세요.', endless: true, par: [4000, 10000, 20000],
    run(g) { let n = 0; const go = every(() => Math.max(0.6, 2.1 - n * 0.022), () => { if (g.ents.filter((e) => e instanceof Zombie && e.alive).length > 11) return; n++; if (n % 20 === 0) g.shout(`${n}마리째`, '점점 빨라져요'); const r = Math.random(); spawn(g, n < 7 ? 'walk' : r < 0.52 ? 'walk' : r < 0.7 ? 'run' : r < 0.82 ? 'crawl' : r < 0.91 ? 'bomb' : 'fat', { rise: Math.random() < 0.4, z: [-23, -15], w: 0.3, speed: 1 + Math.min(0.55, n * 0.006) }) }); return go } },
]
for (const s of TARGET) s.mode = 't'
for (const s of ZOMBIE) { s.mode = 'z'; s.gifts = Z }
export const STAGES = [...TARGET, ...ZOMBIE]
