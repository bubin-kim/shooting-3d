// 스테이지 목록. 테마마다 레벨이 셋이고, run(g, c)가 진행을 맡아 update(dt)를 돌려준다. c는 그 레벨의 설정이다.
import { rand, pick, lerp, THREE } from './kit.js?v=7'
import { Paper, Plate, Gong, Clay, Fruit, Slider, Bottle, Disc, Card, Popup, Zombie, Rock, SUITS } from './actors.js?v=7'
import { SPOTS } from './worlds.js?v=7'

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]] } return a }
/** 일정 간격으로 부른다. gap은 함수도 된다 */
const every = (gap, f, first = 0) => { let t = first; return (dt) => { t -= dt; if (t <= 0) { f(); t = typeof gap === 'function' ? gap() : gap } } }
/** [처음, 끝] 사이를 n번째까지 천천히 옮겨 간다 */
const ramp = ([a, b], n, over) => lerp(a, b, Math.min(1, n / over))
const count = (g, C) => g.ents.filter((e) => e instanceof C && !e.dead).length
const undead = (g) => g.ents.filter((e) => e instanceof Zombie && e.alive).length
const T = ['ammo', 'time', 'slow'], Z = ['ammo', 'slow', 'ammo', 'life'], X = ['ammo', 'time', 'life', 'slow']

// ---------- 표적 ----------
const TARGET = [
  { id: 't1', name: '표적지 사격', env: 'range', time: 45, gifts: T, about: '가운데 10점을 노리세요', tip: '표적마다 두 발. 가운데일수록 점수가 커요.',
    levels: [
      { note: '가까운 표적이 천천히 나와요', far: [9, 10, 12], life: [6.4, 5], gap: [2.3, 1.6], move: 0, max: 3 },
      { note: '표적이 멀어지고 좌우로 움직여요', far: [11, 13, 16], life: [5, 3.8], gap: [2, 1.35], move: 0.4, sp: 1.4, max: 4 },
      { note: '더 멀리서 빠르게 움직이다 금방 숨어요', far: [13, 17, 21], life: [4, 2.8], gap: [1.6, 1.05], move: 0.65, sp: 2.1, max: 5 }],
    run(g, c) { const spots = [-3.4, -1.7, 0, 1.7, 3.4]; let n = 0
      return every(() => ramp(c.gap, n, 18), () => { const live = g.ents.filter((e) => e instanceof Paper), free = spots.filter((x) => !live.some((e) => Math.abs(e.x / e.k - x) < 0.5)); if (live.length >= c.max || !free.length) return; n++; const z = pick(c.far), k = z / 11, e = g.add(new Paper(g, pick(free) * k, -z, { life: ramp(c.life, n, 18), move: Math.random() < c.move ? c.sp : 0 })); e.k = k }) } },
  { id: 't2', name: '스틸 챌린지', env: 'steel', time: 60, gifts: ['ammo', 'time'], about: '철판을 다 눕히고 빨간 판', tip: '흰 철판 다섯 장 먼저, 빨간 판은 맨 마지막.',
    levels: [
      { note: '큰 철판이 한 줄로 서 있어요', sets: [0, 1], big: 1.18 },
      { note: '철판이 작아지고 앞뒤로 흩어져요', sets: [1, 2, 3], big: 1 },
      { note: '철판이 좌우로 움직여요', sets: [2, 3, 4], big: 0.95, move: 0.45 }],
    run(g, c) { let round = 0, plates, stop, t0, wait = 0.1
      const layouts = [(i) => [(i - 2) * 1.25, 1.3, -9, 0.27], (i) => [(i - 2) * 1.4, 0.9 + (i % 2) * 0.9, -10 - (i % 2) * 2, 0.25], (i) => [(i - 2) * 1.15, 1 + Math.abs(i - 2) * 0.45, -11, 0.21], (i) => [rand(-0.35, 0.35) + (i - 2) * 1.4, rand(0.8, 2.2), rand(-14, -9), 0.23], (i) => [(i - 2) * 1.7, rand(0.8, 2.3), -10.5 - (i % 2) * 3.5, 0.23]]
      const deal = () => { const f = layouts[c.sets[round % c.sets.length]]; round++; t0 = g.clock; const hit = (p, h) => { g.gain(100, h.point); return true }
        plates = [0, 1, 2, 3, 4].map((i) => { const [x, y, z, r] = f(i); return g.add(new Plate(g, x, y, z, r * c.big * (z < -11 ? 1.2 : 1), { square: (i + round) % 3 === 0, move: c.move && (i + round) % 2 ? [c.move, rand(1.3, 2)] : null, onHit: hit })) })
        stop = g.add(new Plate(g, pick([-1, 1]) * 3.55, 0.75, -8.8, 0.24, { stop: true, onHit: (p, h) => { if (plates.some((q) => !q.down)) { g.sfx('bad'); g.float(h.point, '아직이에요', 'bad'); return false } const s = g.clock - t0, b = Math.max(100, Math.round((1000 - s * 90) / 10) * 10); g.raw(b); g.shout(`${s.toFixed(1)}초`, `빠르기 보너스 +${b}`); wait = 1; return true } })); if (!g.relay) g.shout(`${round}번째 세트`) }
      return (dt) => { if (!wait) return; wait -= dt; if (wait <= 0) { wait = 0; g.ents.forEach((e) => { if (e instanceof Plate) e.gone = true }); deal() } } } },
  { id: 't3', name: '클레이 사격', env: 'clay', gifts: ['ammo', 'slow'], about: '날아가는 접시 맞히기', tip: '접시가 날아갈 앞쪽을 미리 겨누세요.',
    levels: [
      { note: '접시 15장이 한 장씩 날아요', total: 15, solo: 7, pair: 99, v: 0.93 },
      { note: '접시 20장, 두 장씩 엇갈려 날아요', total: 20, solo: 4, pair: 9, v: 1 },
      { note: '접시 25장, 세 장씩 빠르게 날아요', total: 25, solo: 0, pair: 0, trio: 9, v: 1.12 }],
    run(g, c) { const N = c.total; let out = 0, done = 0, wait = 0.8; g.left = N; const o = { onHit: (e) => { done++; g.gain(100, e.obj.position); g.left = N - done }, onMiss: () => { done++; g.combo = 0; g.left = N - done } }
      return (dt) => { if (count(g, Clay)) return; if (done >= N) return g.finish(true); wait -= dt; if (wait > 0) return; wait = 0.8; const n = N - out, s = out < c.solo ? [0] : out < c.pair ? [pick([-1, 1])] : out < (c.trio ?? 99) ? [-1, 1] : [-1, 0, 1]; for (const k of s.slice(0, n)) { out++; g.sfx('launch'); launch(g, k, c.v, o) } } } },
  { id: 't4', name: '유원지 사격장', env: 'fair', time: 50, gifts: T, about: '낡은 양철 표적과 유리병', tip: '노란 별은 300점이에요.',
    levels: [
      { note: '오리와 토끼가 느긋하게 지나가요', v: 0.78, gap: 1.2, hop: 0.12 },
      { note: '빨라지고 토끼가 높이 뛰어요', v: 1.2, gap: 1, hop: 0.34 },
      { note: '아주 빠르고 가운데 줄이 오락가락해요', v: 1.6, gap: 0.82, hop: 0.5, weave: true }],
    run(g, c) { const row = (y, z, kind, v, gap, dir, o) => every(gap * c.gap, () => g.add(new Slider(g, Math.random() < 0.07 ? 'star' : kind, y, z, v * c.v * dir, -dir * 4.1, o)), 0)
      const a = row(0.84, -7.5, 'duck', 1.1, 1.35, 1), b = row(1.76, -8.7, 'rabbit', 1.7, 1.5, -1, { hop: c.hop, weave: c.weave }), d = row(2.66, -9.8, 'duck', 1.5, 1.4, 1), slots = [-3, -1.8, -0.6, 0.6, 1.8, 3]
      const e = every(1.7 * c.gap, () => { const f = slots.filter((x) => !g.ents.some((e) => e instanceof Bottle && Math.abs(e.obj.position.x - x) < 0.3)); if (f.length > 2) g.add(new Bottle(g, pick(f), 3.33, -10.25)) }, 0.2)
      return (dt) => { a(dt); b(dt); d(dt); e(dt) } } },
  { id: 't5', name: '레이저 사격', env: 'laser', time: 45, gifts: T, about: '불이 켜지는 순간 쏘기', tip: '초록 불을 빨리 쏠수록 점수가 커요. 빨간 X는 감점이에요.',
    levels: [
      { note: '초록 불만 켜져요', gap: [1.15, 0.8], life: [2.9, 2.2], no: 0 },
      { note: '빨간 X가 섞여 나와요. X는 쏘지 마세요', gap: [0.98, 0.62], life: [2.4, 1.6], no: 0.22 },
      { note: '불이 금방 꺼지고 표적이 흔들려요', gap: [0.82, 0.5], life: [1.9, 1.25], no: 0.3, move: 0.55 }],
    run(g, c) { let n = 0; return every(() => ramp(c.gap, n, 45), () => { n++; const live = g.ents.filter((e) => e instanceof Disc); let x, y, z, k = 0; do { x = rand(-3.6, 3.6); y = rand(1, 4.9); z = rand(-13, -8.5) } while (live.some((e) => Math.hypot(e.x - x, e.obj.position.y - y) < 1.25) && k++ < 14); const r = Math.random(); g.add(new Disc(g, x * -z / 9.5, y, z, r < c.no ? 'no' : r > 0.92 ? 'gold' : 'go', ramp(c.life, n, 45), { move: c.move })) }) } },
  { id: 't6', name: '짝 맞추기', env: 'indoor', time: 75, gifts: ['time'], about: '카드를 외워 짝 맞추기', tip: '잠깐 보여 드려요. 같은 그림 두 장을 이어서 쏘세요.',
    levels: [
      { note: '카드 여덟 장부터 시작해요', boards: [[4, 2], [4, 2], [4, 3]], look: [1.6, 0.48] },
      { note: '카드가 열두 장, 열여섯 장으로 늘어요', boards: [[4, 3], [4, 4]], look: [1.5, 0.4] },
      { note: '짧게 보여 주고, 맞힐 때마다 두 장이 자리를 바꿔요', boards: [[4, 3], [4, 4]], look: [1.2, 0.28], swap: true }],
    run(g, c) { let level = 0, open = null, lock = 0, cards = [], wait = 0.01
      const deal = () => { const [w, r] = c.boards[Math.min(level, c.boards.length - 1)]; level++; const n = w * r / 2, s = shuffle([...shuffle(SUITS.map((_, i) => i)).slice(0, n)].flatMap((x) => [x, x])), size = r > 3 ? 0.8 : 0.92, gap = size + 0.12; open = null
        cards = s.map((k, i) => g.add(new Card(g, (i % w - (w - 1) / 2) * gap, 2.15 + ((r - 1) / 2 - ((i / w) | 0)) * gap, -9.3, k, { size, onFlip })))
        lock = c.look[0] + n * c.look[1]; g.shout('외우세요', `${n}쌍`); g.after(lock, () => { cards.forEach((c) => (c.want = 0)); g.sfx('flip') }) }
      const swap = () => { const q = shuffle(cards.filter((k) => !k.done && !k.want)); if (q.length < 3) return; const [a, b] = q, p = a.home; a.go(b.home); b.go(p); g.sfx('launch'); lock = Math.max(lock, 0.75) }
      const onFlip = (k) => { if (lock > 0) return; k.want = 1; if (!open) { open = k; return } const a = open; open = null; if (a.suit === k.suit) { a.done = k.done = 0.001; g.after(0.35, () => { g.sfx('gift'); g.gain(300, k.obj.position, '짝') }); if (cards.every((q) => q.done)) { wait = 2; g.after(0.8, () => { g.raw(500); g.shout('판 완성', '+500') }) } else if (c.swap) g.after(0.7, swap) } else { lock = 0.85; g.combo = 0; g.after(0.85, () => { a.want = k.want = 0; g.sfx('flip') }) } }
      return (dt) => { lock -= dt; if (wait > 0) { wait -= dt; if (wait <= 0) deal() } } } },
  { id: 't7', name: '강도 소탕', env: 'town', time: 50, gifts: T, men: true, about: '강도만, 시민은 안 돼요', tip: '복면을 쓰고 총을 든 강도만 쏘세요. 머리는 150점.',
    levels: [
      { note: '강도가 오래 서 있고 시민은 드물어요', gap: [1.5, 1.05], life: [3.3, 2.5], good: 0.15 },
      { note: '시민이 자주 끼어들어요', gap: [1.2, 0.75], life: [2.4, 1.7], good: 0.3 },
      { note: '시민이 절반 가까이, 순식간에 숨어요', gap: [0.98, 0.58], life: [1.8, 1.2], good: 0.42 }],
    run(g, c) { let n = 0; return every(() => ramp(c.gap, n, 36), () => { const f = SPOTS.filter((w) => !g.ents.some((e) => e.slot === w)); if (f.length < 7) return; n++; const w = pick(f), e = g.add(new Popup(g, w, n > 2 && Math.random() < c.good, ramp(c.life, n, 36))); e.slot = w }) } },
  { id: 't8', name: '과일 사격', env: 'farm', time: 50, gifts: T, about: '솟구치는 과일 터뜨리기', tip: '꼭대기에서 멈칫할 때가 기회예요.',
    levels: [
      { note: '과일이 하나씩 느긋하게 올라와요', gap: [1.2, 0.9], bomb: 0, burst: 3, per: 8 },
      { note: '다이너마이트가 섞여요. 쏘면 감점이에요', gap: [1, 0.62], bomb: 0.17, burst: 4, per: 6 },
      { note: '과일이 쏟아지고 다이너마이트도 늘어요', gap: [0.82, 0.48], bomb: 0.27, burst: 5, per: 5 }],
    run(g, c) { let n = 0; const go = () => { toss(g, pick([-3.3, 0, 3.3]), n > 4 ? c.bomb : 0) }
      return every(() => (n % c.per === 0 ? c.gap[0] * 1.9 : ramp(c.gap, n, 45)), () => { n++; go(); if (n % c.per === 0) for (let i = 1; i < c.burst; i++) g.after(i * 0.13, go) }) } },
  { id: 't9', name: '장거리 저격', env: 'valley', time: 70, gifts: ['ammo', 'time'], about: '바람을 읽고 쏘는 160m', tip: '바람이 총알을 밀어요. 바람이 불어오는 쪽으로 옮겨 겨누세요.',
    levels: [
      { note: '80m까지, 바람은 거의 없어요', dist: [40, 50, 60, 55, 65, 75, 60, 80], wind: [0, 0, 0, 0, 1.5], big: 1.1 },
      { note: '110m까지, 바람이 좌우로 불어요', dist: [65, 80, 70, 95, 85, 110], wind: [0, 1.5, 3, 4.5], big: 1 },
      { note: '160m까지, 바람이 아주 세요', dist: [95, 120, 110, 140, 130, 160], wind: [3, 4.5, 6, 7.5], big: 0.95 }],
    run(g, c) { let n = 0, wait = 0.1; const o = { onHit: (e, h, d) => { const p = d < 0.27 ? 300 : d < 0.52 ? 200 : 120; g.gain(p + Math.round(e.dist / 10) * 10, h.point, d < 0.27 ? '정중앙' : ''); e.done = true; wait = 0.9 } }
      const next = () => { g.ents.forEach((e) => { if (e instanceof Gong) e.gone = true }); const dist = c.dist[n < c.dist.length ? n : (Math.random() * c.dist.length) | 0]; n++; g.setWind(pick([-1, 1]) * pick(c.wind.slice(0, n + 1)) || 0); const e = g.add(new Gong(g, rand(-0.15, 0.15) * dist, 1.3 + dist * 0.012, -dist, (0.62 + dist * 0.004) * c.big, o)); e.dist = dist; g.range = dist; g.note() }
      return (dt) => { if (!wait) return; wait -= dt; if (wait <= 0) { wait = 0; next() } } } },
]
/** 접시 한 장을 띄운다. s: 왼쪽 -1, 앞 0, 오른쪽 1 */
function launch(g, s, v, o) { const k = pick([-1, 1]); return g.add(new Clay(g, s ? [s * 10.6, 2, -19.4] : [0, 1, -15.6], new THREE.Vector3(s ? -s * rand(5.2, 6.6) * v : k * rand(1, 2.6) * v, s ? rand(4.4, 5.4) : rand(6.4, 7.4), s ? rand(-0.5, 0.8) : rand(-3.4, -2)), o)) }
function toss(g, x0, bomb, z) { const x = x0 + rand(-0.4, 0.4); g.sfx('launch'); return g.add(new Fruit(g, x, -x * rand(0, 0.35) + rand(-0.6, 0.6), rand(6.2, 7.5), { z, bomb: Math.random() < bomb, onBomb: (h) => { g.oops(200, h.point, '다이너마이트'); g.shake = 0.5 } })) }

// ---------- 좀비 ----------
const total = (l) => l.reduce((a, [, m]) => a + Object.values(m).reduce((b, n) => b + n, 0), 0)
/** 물결마다 [나오는 간격, { 종류: 수 }]가 섞여 나온다 */
function waves(g, c) {
  const list = c.waves; let w = -1, queue = [], t = 0, gap = 1, rest = 0.6; g.left = g.total = total(list)
  return (dt) => {
    const live = undead(g); g.left = queue.length + live + total(list.slice(w + 1))
    if (queue.length) { t -= dt; if (t <= 0) { spawn(g, queue.shift(), c); t = gap * rand(0.7, 1.3) } return }
    if (live) return
    if (w >= list.length - 1) return g.finish(true)
    rest -= dt; if (rest > 0) return; rest = 1.4; w++; gap = list[w][0]; queue = shuffle(Object.entries(list[w][1]).flatMap(([k, n]) => Array(n).fill(k))); t = 0; g.shout(w === list.length - 1 ? '마지막 습격' : `${w + 1}차 습격`); g.sfx('groan')
  }
}
function spawn(g, k, o = {}) { const z = rand(...(o.z || [-24, -18])) + (k === 'crawl' ? 5 : 0), x = rand(-1, 1) * (o.w || 0.36) * -z, e = g.add(new Zombie(g, k, x, z, { rise: o.rise, speed: o.speed })); if (Math.random() < 0.6) g.sfx('groan'); return e }

const ZOMBIE = [
  { id: 'z1', name: '한밤의 묘지', env: 'grave', about: '무덤에서 일어난다', tip: '머리는 한 발, 몸은 두 발이면 쓰러져요.', rise: true, z: [-18, -11], w: 0.28, run: waves,
    levels: [
      { note: '느릿느릿 걸어오는 좀비 열 마리', speed: 0.88, waves: [[2.4, { walk: 4 }], [1.9, { walk: 6 }]] },
      { note: '기어오는 좀비가 섞여요', speed: 1, waves: [[2, { walk: 5 }], [1.6, { walk: 5, crawl: 1 }], [1.4, { walk: 6, crawl: 2 }]] },
      { note: '떼로 일어나 뛰어와요', speed: 1.12, waves: [[1.6, { walk: 6, crawl: 1 }], [1.35, { walk: 6, crawl: 2, run: 1 }], [1.15, { walk: 7, crawl: 2, run: 3 }]] }] },
  { id: 'z2', name: '심야 정비소', env: 'garage', about: '빨간 가스통을 노려라', tip: '빨간 가스통을 멘 좀비는 통을 쏘면 옆까지 터져요.', z: [-26, -20], w: 0.13, run: waves,
    levels: [
      { note: '가스통 좀비를 노려 한꺼번에 잡으세요', speed: 0.95, waves: [[1.7, { walk: 4, bomb: 1 }], [1.35, { walk: 5, bomb: 2 }]] },
      { note: '덩치 큰 좀비가 섞여요', speed: 1.08, waves: [[1.4, { walk: 5, bomb: 1 }], [1.1, { walk: 5, bomb: 2, fat: 1 }], [1, { walk: 6, bomb: 2, fat: 2 }]] },
      { note: '뛰는 좀비까지 한꺼번에 몰려와요', speed: 1.2, waves: [[1.1, { walk: 6, bomb: 2, run: 1 }], [0.95, { walk: 6, bomb: 2, fat: 2, run: 2 }], [0.85, { walk: 8, bomb: 3, fat: 2, run: 3 }]] }] },
  { id: 'z3', name: '밤의 시장 골목', env: 'market', about: '뛰어오는 좀비', tip: '뛰어오는 좀비부터 먼저 쏘세요.', z: [-32, -25], w: 0.11, run: waves,
    levels: [
      { note: '뛰어오는 좀비가 가끔 나와요', speed: 1, waves: [[1.7, { walk: 4, run: 1 }], [1.5, { walk: 4, run: 3 }]] },
      { note: '절반이 뛰어와요', speed: 1.08, waves: [[1.5, { walk: 4, run: 2 }], [1.35, { walk: 4, run: 4 }], [1.2, { walk: 4, run: 5, fat: 1 }]] },
      { note: '거의 다 뛰어와요', speed: 1.16, waves: [[1.3, { walk: 3, run: 5 }], [1.15, { walk: 3, run: 7 }], [1, { walk: 3, run: 9, bomb: 2 }]] }] },
  { id: 'z4', name: '안개 숲', env: 'forest', about: '낮게 기어온다', tip: '발밑을 살피세요. 기어오는 좀비는 낮아요.', z: [-23, -17], w: 0.17, run: waves,
    levels: [
      { note: '기어오는 좀비를 조심하세요', speed: 0.95, waves: [[1.9, { walk: 3, crawl: 2 }], [1.6, { walk: 4, crawl: 3 }]] },
      { note: '뛰는 좀비가 안개 속에 숨어 있어요', speed: 1.08, waves: [[1.6, { walk: 3, crawl: 3 }], [1.35, { walk: 4, crawl: 3, run: 1 }], [1.2, { walk: 4, crawl: 4, run: 2 }]] },
      { note: '위아래로 쉴 틈 없이 몰려와요', speed: 1.2, waves: [[1.3, { walk: 4, crawl: 4, run: 1 }], [1.1, { walk: 4, crawl: 5, run: 3 }], [0.95, { walk: 5, crawl: 6, run: 4 }]] }] },
  { id: 'z5', name: '막차 끊긴 육교', env: 'bridge', about: '전부 다 몰려온다', tip: '급한 것부터. 뛰는 좀비, 가까운 좀비 순서로.', z: [-28, -22], w: 0.065, run: waves,
    levels: [
      { note: '여러 종류가 조금씩 섞여 나와요', speed: 1, waves: [[1.6, { walk: 4, run: 1, bomb: 1 }], [1.35, { walk: 4, run: 2, bomb: 1, crawl: 1 }]] },
      { note: '좁은 길로 한꺼번에 들어와요', speed: 1.1, waves: [[1.3, { walk: 5, run: 2 }], [1.1, { walk: 4, run: 3, bomb: 2, crawl: 1 }], [1, { walk: 5, run: 4, fat: 1, bomb: 1, crawl: 1 }]] },
      { note: '모든 좀비가 총출동해요', speed: 1.2, waves: [[1.05, { walk: 5, run: 3, bomb: 1 }], [0.92, { walk: 5, run: 4, bomb: 2, crawl: 2 }], [0.85, { walk: 6, run: 6, fat: 2, bomb: 2, crawl: 2 }]] }] },
  { id: 'z6', name: '들판의 거인', env: 'field', about: '보스전', tip: '머리는 두 배로 아파요. 날아오는 돌덩이는 쏴서 부수세요.', boss: true,
    levels: [
      { note: '거인이 돌을 천천히 던져요', hp: [26], rock: [5.6, 4.6, 3.8], add: [9, 8, 7] },
      { note: '더 튼튼하고 돌을 자주 던져요', hp: [38], rock: [4.3, 3.4, 2.7], add: [7, 6, 5] },
      { note: '거인이 둘이에요', hp: [32, 32], rock: [3.8, 3, 2.4], add: [7, 6, 5] }],
    run(g, c) { const N = c.hp.length, B = c.hp.map((hp, i) => { const b = new Zombie(g, 'boss', N > 1 ? (i ? 5 : -5) : 0, -30 - i * 3, { hp }); b.tx = N > 1 ? (i ? 2.4 : -2.4) : 0; return g.add(b) }), alive = () => B.filter((b) => b.alive); g.boss = { max: c.hp.reduce((a, b) => a + b, 0), get hp() { return B.reduce((a, b) => a + (b.alive ? Math.max(0, b.hp) : 0), 0) } }; g.sfx('roar'); g.shout('거인 등장'); let phase = 0, rockT = 5, addT = c.add[0], end = 0, n = 0
      return (dt) => { const L = alive(); if (!L.length) { if (!end) { g.shake = 0.7; g.sfx('boom'); g.ents.forEach((e) => { if (e instanceof Zombie && e.alive) e.kill('body', e.obj.position.clone().setY(1)); if (e instanceof Rock) e.dead = true }) } end += dt; if (end > 2.4) g.finish(true); return }
        for (const b of L) if (b.obj.position.z > -13) b.hold = true; const k = g.boss.hp / g.boss.max, ph = k > 0.66 ? 0 : k > 0.33 ? 1 : 2; if (ph > phase) { phase = ph; g.sfx('roar'); g.shake = 0.5; g.shout(ph === 1 ? '화가 났어요' : '마지막 발악'); rockT = 1.2 }
        rockT -= dt; if (rockT <= 0) { rockT = c.rock[phase]; const p = L[n++ % L.length].obj.position.clone(); p.y = 3.6; g.add(new Rock(g, p)); g.sfx('launch') }
        addT -= dt; if (addT <= 0 && undead(g) < 4) { addT = c.add[phase]; spawn(g, pick(phase ? ['walk', 'run', 'walk', 'crawl'] : ['walk', 'walk', 'crawl']), { z: [-24, -19], w: 0.28 }) } } } },
  { id: 'z7', name: '밤길 생존', env: 'road', about: '끝까지 버티기', tip: '갈수록 빨라져요. 보급 상자를 꼭 챙기세요.',
    levels: [
      { note: '60초만 버티면 통과예요', time: 60, gap: [2.6, 1.55], over: 30, sp: [0.95, 1.15], late: 9 },
      { note: '90초, 더 빨리 몰려와요', time: 90, gap: [2.1, 1.05], over: 60, sp: [1, 1.35], late: 6 },
      { note: '시간 제한 없이 쓰러질 때까지', endless: true, gap: [1.7, 0.6], over: 75, sp: [1.05, 1.6], late: 4 }],
    run(g, c) { let n = 0; return every(() => ramp(c.gap, n, c.over), () => { if (undead(g) > 11) return; n++; if (c.endless && n % 20 === 0) g.shout(`${n}마리째`, '점점 빨라져요'); const r = Math.random(); spawn(g, n < c.late ? 'walk' : r < 0.52 ? 'walk' : r < 0.7 ? 'run' : r < 0.82 ? 'crawl' : r < 0.91 ? 'bomb' : 'fat', { z: [-24, -17], w: 0.09, speed: ramp(c.sp, n, c.over) }) }) } },
]

// ---------- 믹스 ----------
/** 섞여 나오는 것들: [이름, 만들기]. 자리가 필요한 것은 빈 칸(col)에만 선다 */
// 앞줄 넷, 뒷줄 다섯. 서로 가리지 않게 엇갈려 선다 [옆으로 벌어진 정도, 거리]
const SPOT = [[-0.27, 8.6], [-0.09, 8.6], [0.09, 8.6], [0.27, 8.6], [-0.35, 12], [-0.18, 12], [0, 12], [0.18, 12], [0.35, 12]]
const stand = (g, make, h, back) => { const f = SPOT.filter((c) => (!back || c[1] > 10) && !g.ents.some((e) => e.spot === c)); if (!f.length) return false; const c = pick(f), z = c[1] + rand(-0.5, 0.9), e = g.add(make(c[0] * z, -z)); e.spot = c; e.sink = h; return e }
const MAKE = {
  paper: ['표적지', (g, c) => count(g, Paper) < 3 && stand(g, (x, z) => new Paper(g, x, z, { life: 4.6 * c.life }), 2.4, true)],
  plate: ['철판', (g, c) => count(g, Plate) < 3 && stand(g, (x, z) => new Plate(g, x, rand(0.8, 1.9), z, 0.25, { life: 4 * c.life, onHit: (p, h) => { g.gain(100, h.point); return true } }), 2.4)],
  disc: ['레이저', (g, c) => { const r = Math.random(); return stand(g, (x, z) => new Disc(g, x, rand(1, 2.5), z, r < c.no ? 'no' : r > 0.9 ? 'gold' : 'go', 2.4 * c.life, { stand: true }), 3) }],
  popup: ['강도', (g, c) => stand(g, (x, z) => new Popup(g, [x, 0, z], Math.random() < c.good, 2.4 * c.life), 0)],
  fruit: ['과일', (g, c) => toss(g, pick([-3.9, 3.9]), c.bomb, -9.9)],
  clay: ['클레이', (g, c) => { g.sfx('launch'); return launch(g, pick([-1, 1]), 1, { onHit: (e) => g.gain(100, e.obj.position), onMiss: () => { g.combo = 0 } }) }],
  bottle: ['유리병', (g) => { const f = [-4.1, -3.5, 3.5, 4.1].filter((x) => !g.ents.some((e) => e instanceof Bottle && Math.abs(e.obj.position.x - x) < 0.3)); return f.length && g.add(new Bottle(g, pick(f), 0.7, -9.9)) }],
  zombie: ['좀비', (g, c) => undead(g) < c.horde && spawn(g, pick(c.dead), { z: [-22, -16], w: 0.26, speed: c.speed })],
}
/** 무게만큼 자주 나온다 */
const draw = (w) => { let r = Math.random() * Object.values(w).reduce((a, b) => a + b, 0); for (const k in w) if ((r -= w[k]) <= 0) return k }
function jumble(g, c) {
  let n = 0, rush = null, left = 0, next = rand(11, 14); for (const k of shuffle(Object.keys(c.mix)).slice(0, 3)) MAKE[k][1](g, c) // 시작하자마자 세 가지가 나와 있다
  const go = every(() => (rush ? c.rush : ramp(c.gap, n, 50)), () => { n++; for (let i = 0; i < 5; i++) if (MAKE[rush || draw(c.mix)][1](g, c)) return }, 0)
  return (dt) => {
    next -= dt; if (rush && (left -= dt) <= 0) rush = null
    if (next <= 0 && !rush) { next = rand(17, 21); rush = pick(c.rushes.filter((k) => k !== c.last)); c.last = rush; left = 5; g.shout(`${MAKE[rush][0]} 러시`, '5초 동안 몰려나와요'); g.sfx(rush === 'zombie' ? 'roar' : 'tick') }
    go(dt)
  }
}
/** 종목 룰렛에 나오는 좀비 라운드: 가까이에서 바로 나온다 */
const pack = (g, c) => every(1.45 - c.lv * 0.17, () => { if (undead(g) < 3 + c.lv) spawn(g, pick([['walk'], ['walk', 'walk', 'run'], ['walk', 'run', 'crawl']][c.lv - 1]), { z: [-20, -13 - c.lv], w: Math.min(c.w || 0.2, 0.2), rise: c.rise, speed: 0.85 + c.lv * 0.1 }) })
/** 종목마다 점수가 쌓이는 빠르기가 달라서, 룰렛에서는 비슷하게 맞춘다 */
const EVEN = { t3: 1.5, t4: 2, t9: 0.4 }
const ROUND = 15
const MIX = [
  { id: 'x1', name: '뒤섞인 해변', env: 'beach', gifts: X, men: true, about: '표적, 과일, 레이저, 좀비가 한꺼번에', tip: '무엇이 나올지 몰라요. 좀비가 코앞까지 오면 생명이 줄어요.', run: jumble,
    levels: [
      { note: '표적과 과일 사이로 좀비가 걸어와요', time: 60, gap: [1, 0.72], rush: 0.55, life: 1.25, no: 0, good: 0, bomb: 0, horde: 3, dead: ['walk'], speed: 0.95, mix: { paper: 3, plate: 2.4, disc: 3, fruit: 3, bottle: 1.4, zombie: 1.6 }, rushes: ['fruit', 'disc', 'plate'] },
      { note: '시민, 빨간 X, 다이너마이트는 쏘지 마세요', time: 70, gap: [0.82, 0.56], rush: 0.42, life: 1, no: 0.16, good: 0.3, bomb: 0.13, horde: 5, dead: ['walk', 'walk', 'crawl', 'run'], speed: 1.05, mix: { paper: 2.4, plate: 2, disc: 3, popup: 2.6, fruit: 3, clay: 1.8, bottle: 1, zombie: 2 }, rushes: ['fruit', 'disc', 'clay', 'popup'] },
      { note: '전부 다, 훨씬 빠르게 나와요', time: 80, gap: [0.66, 0.42], rush: 0.34, life: 0.8, no: 0.24, good: 0.38, bomb: 0.2, horde: 7, dead: ['walk', 'run', 'crawl', 'bomb'], speed: 1.15, mix: { paper: 2, plate: 2, disc: 3, popup: 3, fruit: 3, clay: 2, bottle: 0.8, zombie: 2.6 }, rushes: ['fruit', 'disc', 'clay', 'popup', 'zombie'] }] },
  { id: 'x2', name: '종목 룰렛', gifts: X, men: true, relay: true, about: '15초마다 장소와 종목이 바뀐다', tip: '어떤 종목이 나올지는 매번 달라요. 바뀌면 바로 적응하세요.',
    levels: [
      { note: '쉬운 종목 네 가지를 이어서 해요', rounds: 4, time: 4 * ROUND },
      { note: '다섯 종목, 중간 난이도', rounds: 5, time: 5 * ROUND },
      { note: '여섯 종목, 가장 어려운 난이도', rounds: 6, time: 6 * ROUND }],
    /** 시작 전에 이번 판의 종목을 뽑는다. 좀비가 한 번은 꼭 나온다 */
    deal(c) { const z = Math.max(1, Math.round(c.rounds / 3)), a = shuffle(TARGET.filter((s) => s.id !== 't6')).slice(0, c.rounds - z), b = shuffle(ZOMBIE.filter((s) => s.run === waves || s.id === 'z7')).slice(0, z); return shuffle([...a, ...b]).map((s) => ({ ...level(s, c.lv), relay: true, ...(s.mode === 'z' ? { run: pack } : {}) })) },
    run(g, c) { const list = g.rounds, go = (s) => { g.mul = EVEN[s.id] || 1; return s.run(g, s) }; let i = 0, t = ROUND, step = go(list[0]); g.shout(list[0].name, `1번째 종목`)
      return (dt) => { t -= dt; if (t <= 0 && g.time > 4) { t = ROUND; i++; const s = list[i % list.length]; step = null; g.travel(s, `${i + 1}번째 종목`, () => { step = go(s) }); return } step?.(dt) } } },
  { id: 'x3', name: '채석장의 밤', env: 'pit', gifts: X, men: true, about: '좀비 떼 속에 섞인 표적', tip: '좀비를 먼저 막고, 틈틈이 표적으로 점수를 챙기세요.', run: jumble,
    levels: [
      { note: '좀비가 천천히 오고 표적이 드문드문', time: 60, gap: [1.15, 0.85], rush: 0.6, life: 1.25, no: 0, good: 0, bomb: 0, horde: 5, dead: ['walk'], speed: 0.95, mix: { zombie: 5, disc: 3, plate: 1.6, fruit: 2 }, rushes: ['disc', 'fruit'] },
      { note: '뛰는 좀비와 빨간 X가 섞여요', time: 75, gap: [0.92, 0.66], rush: 0.5, life: 1, no: 0.18, good: 0.3, bomb: 0.1, horde: 6, dead: ['walk', 'walk', 'walk', 'run', 'crawl', 'bomb'], speed: 1, mix: { zombie: 4.6, disc: 3, plate: 1.4, fruit: 2, popup: 1.6 }, rushes: ['disc', 'zombie', 'fruit'] },
      { note: '좀비 떼가 끝없이 밀려와요', time: 90, gap: [0.75, 0.5], rush: 0.42, life: 0.85, no: 0.25, good: 0.36, bomb: 0.16, horde: 8, dead: ['walk', 'walk', 'run', 'crawl', 'bomb', 'fat'], speed: 1.08, mix: { zombie: 5.6, disc: 3, plate: 1.2, fruit: 2, popup: 2, clay: 1 }, rushes: ['zombie', 'disc', 'zombie', 'popup'] }] },
]
for (const s of TARGET) s.mode = 't'
for (const s of ZOMBIE) { s.mode = 'z'; s.gifts = Z; s.lives = 3; s.people = true }
for (const s of MIX) { s.mode = 'x'; s.lives = 3; s.people = true }

export const THEMES = [...TARGET, ...ZOMBIE, ...MIX]
/** 테마의 n번째 레벨 (1~3) */
export const level = (s, n) => ({ ...s, ...s.levels[n - 1], par: PAR[s.id]?.[n - 1], lv: n, key: `${s.id}-${n}`, theme: s })
/** 등급 기준 점수: 합격, 우수, 특등 사수. test/play.py bot으로 돌려 본 점수에 맞췄다 */
const PAR = {
  t1: [[1200, 3000, 4800], [1200, 3000, 5000], [1200, 2700, 5000]], t2: [[1600, 4500, 12000], [1300, 3800, 11000], [1100, 3200, 10000]], t3: [[500, 1100, 1800], [600, 1500, 2400], [700, 1700, 3000]],
  t4: [[500, 1300, 2500], [550, 1400, 2700], [550, 1400, 2500]], t5: [[1100, 3200, 7500], [1200, 3200, 7000], [1200, 3200, 7000]], t6: [[2200, 5500, 9500], [2000, 5000, 8500], [1800, 4500, 7500]],
  t7: [[1200, 2800, 4000], [1200, 2900, 4300], [1000, 2300, 3300]], t8: [[1400, 3800, 8000], [1400, 3700, 8000], [1400, 3600, 8000]], t9: [[4000, 14000, 40000], [3000, 10000, 30000], [1500, 5000, 12000]],
  z7: [null, null, [2500, 8000, 20000]], x1: [[1600, 3800, 7500], [1900, 4500, 8000], [2200, 5500, 10000]], x2: [[1400, 3600, 8000], [1900, 5000, 10000], [2200, 6000, 12000]], x3: [[1400, 3800, 7500], [2100, 5500, 11000], [2500, 7000, 14000]],
}
export const STAGES = THEMES.flatMap((s) => [1, 2, 3].map((n) => level(s, n)))
