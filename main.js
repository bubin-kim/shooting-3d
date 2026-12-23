// 조작, 첫 화면, 점수판. 게임 자체는 game.js가 맡는다.
import { View } from './scene.js?v=6'
import { Game } from './game.js?v=6'
import { Paper, Zombie, PEOPLE } from './actors.js?v=6'
import { STAGES } from './stages.js?v=6'
import { GUNS, times } from './rules.js?v=6'
import { prepare } from './people.js?v=6'
import { onProgress } from './load.js?v=6'
import { wake, setSound, ambience } from './sound.js?v=6'
import { clamp, THREE } from './kit.js?v=6'

const $ = (id) => document.getElementById(id), B = document.body
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('zero:' + k)) ?? d } catch { return d } }
const save = (k, v) => { try { localStorage.setItem('zero:' + k, JSON.stringify(v)) } catch {} }
const BARS = (n) => [1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')
const again = (el) => { el.classList.remove('go2'); void el.offsetWidth; el.classList.add('go2') }

let gun = load('gun', 'rifle'), mode = load('mode', 't'), sound = load('sound', true), rec = load('rec', {}), cur = null, paused = false
if (!GUNS[gun]) gun = 'rifle'

// ---------- 점수판 ----------
const ui = {
  loading(st) { $('load').hidden = false; $('loadx').hidden = true; $('load').querySelector('p').textContent = `${st.name} 준비 중`; $('load').querySelector('b').style.width = '4%'; $('name').textContent = st.name; $('zero').hidden = true },
  failed() { $('load').querySelector('p').textContent = '화면을 받지 못했어요. 인터넷 연결을 확인하고 다시 골라 주세요.'; $('loadx').hidden = false },
  zero(g) {
    $('load').hidden = true; aim.x = view.W / 2; aim.y = view.H * 0.5; $('zero').hidden = false; $('zT').textContent = '영점 확인 3발'; $('zP').textContent = `빨간 점을 표적 가운데에 맞추고 세 발을 쏘세요. 총알은 빨간 점에 그대로 맞아요. ${g.st.tip}`; for (const i of $('dots').children) i.className = ''; $('dots').hidden = $('skip').hidden = false; g.ammo = 3
    for (const k of ['life', 'combo', 'wind', 'bossbar', 'ammo', 'score', 'mid']) $(k).hidden = true; B.classList.remove('dry')
  },
  shot(n) { [...$('dots').children].forEach((e, i) => (e.className = i < n ? 'on' : '')) },
  zeroed(r, bonus) { $('zT').textContent = '영점 확인 완료'; $('zP').textContent = `세 발이 ${Math.max(1, Math.round(r.spread * 200))}cm 안에 모였어요. ${bonus ? `보너스 ${bonus}점` : '모일수록 보너스가 커져요.'}`; $('dots').hidden = $('skip').hidden = true },
  count(g) { $('zero').hidden = true; $('ammo').hidden = $('score').hidden = $('mid').hidden = false; g.view.scope = true; ui.hud(g) },
  big(t) { ui.shout(String(t), '') },
  shout(a, b) { $('shout').children[0].textContent = a; $('shout').children[1].textContent = b; again($('shout')) },
  hud(g) {
    $('score').textContent = g.score.toLocaleString(); const t = Math.ceil(g.time), st = g.st; $('mid').className = st.time && t <= 10 ? 'hurry' : ''
    ;[$('info').textContent, $('unit').textContent] = st.time ? [t, '초'] : st.boss ? ['', ''] : st.endless ? [g.kills, '처치'] : st.mode === 'z' ? [g.left ?? '', '남은 좀비'] : [g.left ?? st.total, '남은 접시']
    if (st.mode === 'z') { const n = Math.max(3, g.lives); $('life').hidden = false; $('life').innerHTML = Array.from({ length: n }, (_, k) => `<i class="${k < g.lives ? 'on' : ''}"></i>`).join(''); $('life').setAttribute('aria-label', `생명 ${g.lives}`) }
    B.classList.toggle('dry', g.ammo <= 0); $('acount').textContent = g.ammo; $('amax').textContent = '/ ' + g.G.mag; $('atext').textContent = g.busy > 0 ? '장전 중' : g.ammo <= g.G.mag * 0.34 ? '탄통을 쏴서 장전' : ''
    $('combo').hidden = g.combo < 2; if (g.combo > 1) $('combo').textContent = `${g.combo}연속  ×${times(g.combo).toFixed(1)}`
  },
  left(g) { if (g.st.mode === 'z' && !g.boss && !g.st.endless && g.left !== ui.l) { ui.l = g.left; ui.hud(g) } if (g.boss) { $('bossbar').hidden = false; $('bossbar').firstChild.style.width = Math.max(0, g.boss.hp / g.boss.max * 100) + '%' } },
  empty() { $('atext').textContent = '탄통을 쏴서 장전' }, reloading() { $('atext').textContent = '장전 중' },
  kick(k) { rec1 += k }, mark() { const m = $('mark'); m.style.left = view.p.x + 'px'; m.style.top = view.p.y + 'px'; again(m) },
  float(x, y, t, c) { const s = document.createElement('span'); s.textContent = t; s.className = c; s.style.left = clamp(x, 60, view.W - 60) + 'px'; s.style.top = clamp(y, 110, view.H - 50) + 'px'; $('fly').append(s); setTimeout(() => s.remove(), 900) },
  wind(w) { const e = $('wind'), n = Math.min(3, Math.ceil(Math.abs(w) / 1.6)); e.hidden = false; e.innerHTML = w ? `<svg viewBox="0 0 64 14" style="transform:scaleX(${w > 0 ? 1 : -1})" aria-hidden="true"><path d="M2 7h${20 + n * 13}m-7-5 7 5-7 5"/></svg><span>${w > 0 ? '오른쪽' : '왼쪽'}으로 ${Math.abs(w)}m/s</span>` : '<span>바람 없음</span>' },
  hurt() { again($('red')); navigator.vibrate?.(80) }, gift() {},
  over(r) {
    const st = cur, old = rec[st.id] || { score: 0, stars: 0 }, fresh = r.score > old.score && r.score > 0; rec[st.id] = { score: Math.max(old.score, r.score), stars: Math.max(old.stars, r.stars) }; save('rec', rec)
    $('oN').textContent = st.name; $('oT').textContent = r.clear ? (st.mode === 'z' ? '생존 성공' : ['기록 미달', '합격', '우수', '특등 사수'][r.stars]) : st.endless ? `${r.kills}마리 처치` : '생존 실패'
    $('stars').innerHTML = BARS(r.stars); $('stars').setAttribute('aria-label', `3단계 중 ${r.stars}단계`); $('oS').textContent = r.score.toLocaleString()
    const need = st.par?.find((p) => p > r.score); $('oB').textContent = fresh ? '새 기록' : st.mode === 'z' && !st.endless ? (r.clear && r.stars < 3 ? (r.acc < 0.6 ? '명중률 60%를 넘기면 등급이 올라요' : '절반을 머리로 잡으면 등급이 올라요') : '') : need ? `다음 등급까지 ${(need - r.score).toLocaleString()}점` : ''
    $('oD').innerHTML = [['명중률', Math.round(r.acc * 100) + '%'], ['최고 연속', r.best], st.mode === 'z' ? ['헤드샷', r.heads] : ['영점 보너스', r.bonus]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')
    const same = STAGES.filter((s) => s.mode === st.mode); $('nextst').hidden = !r.clear || same.indexOf(st) === same.length - 1; $('retry2').classList.toggle('go', $('nextst').hidden); $('over').hidden = false; B.classList.add('hold')
    // 연달아 쏘다가 단추를 잘못 누르지 않게 잠깐 막아 둔다
    const b = $('over').querySelector('.btns'); b.inert = true; setTimeout(() => { b.inert = false; if (!$('over').hidden) ($('nextst').hidden ? $('retry2') : $('nextst')).focus({ preventScroll: true }) }, 700)
  },
}

// ---------- 시작 ----------
let view, game, demo, rec1 = 0
try { await Promise.race([Promise.all([...[400, 600, 700].map((w) => document.fonts.load(w + ' 60px "IBM Plex Sans KR"', '장전사격화기엄금'))]), new Promise((r) => setTimeout(r, 2500))]) } catch {}
try { view = await View.open($('stage')) } catch (e) { const gl = document.createElement('canvas').getContext('webgl2'); if (gl) $('fail').textContent = '화면을 받지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.'; $('fail').hidden = false; throw e }
game = new Game(view, ui)

onProgress.f = (k) => { $('load').querySelector('b').style.width = Math.max(4, k * 100) + '%' }
function list() {
  for (const m of ['t', 'z']) $('tab-' + m).setAttribute('aria-selected', m === mode)
  $('list').setAttribute('aria-labelledby', 'tab-' + mode)
  $('list').innerHTML = STAGES.filter((s) => s.mode === mode).map((s) => { const r = rec[s.id]; return `<button class="card" data-id="${s.id}"><img src="docs/${s.id}.jpg?v=6" alt="" loading="lazy">${r ? `<span><em class="bars">${BARS(r.stars)}</em>${r.score.toLocaleString()}</span>` : ''}<div><b>${s.name}</b><small>${s.about}</small></div></button>` }).join('')
}
/** 첫 화면 뒤에서는 표적(또는 비틀거리는 좀비)을 천천히 훑는다 */
async function home() {
  const key = (game.key = {}); game.quit(); paused = false; cur = null; demo = null; B.dataset.screen = 'home'; B.classList.remove('hold', 'dry'); $('over').hidden = $('paused').hidden = $('load').hidden = true; ambience(null); list()
  await Promise.all([view.setWorld(mode === 't' ? 'range' : 'market'), mode === 'z' ? prepare(PEOPLE) : null]); if (game.key !== key) return
  view.setGun(gun, GUNS[gun]); view.scope = true; const wide = view.W > view.H * 1.15; demo = game.add(mode === 't' ? new Paper(game, wide ? 4.6 : 1.4, wide ? -10.5 : -8.5, { stay: true, y: wide ? 0 : 2.1 }) : new Zombie(game, 'walk', wide ? 4.1 : 1.3, wide ? -8.6 : -7, { who: 'm14' })); B.classList.add('ready')
}
function start(st) { cur = st; paused = false; ui.l = null; B.dataset.screen = 'game'; B.classList.remove('hold'); $('over').hidden = $('paused').hidden = true; rec1 = 0; game.start(st, gun).catch(() => {}); ambience(st.mode === 'z' ? 'night' : st.env === 'laser' || st.env === 'indoor' ? null : 'day'); document.activeElement?.blur() }
function pause(v) { if (B.dataset.screen !== 'game' || !$('over').hidden) return; paused = v; $('paused').hidden = !v; B.classList.toggle('hold', v); if (v) $('resume').focus({ preventScroll: true }) }

document.querySelector(`input[value=${gun}]`).checked = true
$('guns').addEventListener('change', (e) => { gun = e.target.value; save('gun', gun); view.setGun(gun, GUNS[gun]) })
for (const m of ['t', 'z']) $('tab-' + m).onclick = () => { mode = m; save('mode', m); home() }
$('list').onclick = (e) => { const c = e.target.closest('.card'); if (c) { wake(); start(STAGES.find((s) => s.id === c.dataset.id)) } }
$('skip').onclick = () => game.skip()
$('pause').onclick = () => pause(true); $('resume').onclick = () => pause(false)
$('retry1').onclick = $('retry2').onclick = () => start(cur); $('exit1').onclick = $('exit2').onclick = $('loadx').onclick = home
$('nextst').onclick = () => { const s = STAGES.filter((s) => s.mode === cur.mode); start(s[s.indexOf(cur) + 1]) }
const mute = () => { $('sound').classList.toggle('mute', !sound); $('sound').setAttribute('aria-label', sound ? '소리 끄기' : '소리 켜기'); setSound(sound) }
$('sound').onclick = () => { sound = !sound; save('sound', sound); mute() }; mute()

// ---------- 조준 ----------
// 마우스는 가리키는 곳, 손가락은 끈 만큼 움직인다.
const aim = { x: innerWidth / 2, y: innerHeight / 2 }, keys = new Set(), touch = new Map(), cv = view.r.domElement
const playing = () => B.dataset.screen === 'game' && !paused && $('over').hidden
const shoot = () => { if (playing()) game.fire(view.p) }
const fix = () => { aim.x = clamp(aim.x, 0, view.W); aim.y = clamp(aim.y, 0, view.H) }
addEventListener('pointerdown', wake); addEventListener('keydown', wake)
addEventListener('pointermove', (e) => {
  if (!playing()) return
  if (e.pointerType === 'mouse') { aim.x = e.clientX; aim.y = e.clientY; return }
  const t = touch.get(e.pointerId); if (!t) return
  aim.x += (e.clientX - t.x) * 1.45; aim.y += (e.clientY - t.y) * 1.45; t.far += Math.abs(e.clientX - t.x) + Math.abs(e.clientY - t.y); t.x = e.clientX; t.y = e.clientY; fix()
})
cv.addEventListener('pointerdown', (e) => { if (!playing()) return; e.preventDefault(); if (e.pointerType === 'mouse') { aim.x = e.clientX; aim.y = e.clientY; settle(); if (e.button === 0) shoot(); return } touch.set(e.pointerId, { x: e.clientX, y: e.clientY, far: 0, t: performance.now(), x0: e.clientX, y0: e.clientY }) })
const lift = (e) => {
  const t = touch.get(e.pointerId); touch.delete(e.pointerId); if (!t || e.type === 'pointercancel' || t.far > 12 || performance.now() - t.t > 260 || !playing()) return
  // 톡 치면 쏜다. 장전 상자는 바로 톡 쳐도 된다
  if (view.box.visible && view.cast({ x: t.x0, y: t.y0 }).intersectObject(view.box.userData.hit, false).length) game.fire({ x: t.x0, y: t.y0 }); else shoot()
}
addEventListener('pointerup', lift); addEventListener('pointercancel', lift); cv.addEventListener('contextmenu', (e) => e.preventDefault())
$('trigger').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); wake(); shoot() })
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (B.dataset.screen === 'game') pause(!paused); return }
  if (!playing() || e.target.closest?.('button')) return
  if (e.key.startsWith('Arrow')) { keys.add(e.key); e.preventDefault() } else if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) shoot() }
})
addEventListener('keyup', (e) => keys.delete(e.key)); addEventListener('blur', () => keys.clear())
document.addEventListener('visibilitychange', () => { if (document.hidden && playing()) pause(true) })
/** 흔들림과 반동을 더한 실제 조준점 */
function settle() { const t = performance.now() / 1000, s = game.G.sway * (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.3 : 1); view.p.x = aim.x + Math.sin(t * 1.3) * s + Math.sin(t * 2.9) * s * 0.4; view.p.y = aim.y + Math.cos(t * 1.7) * s - rec1 }

function step(dt) {
  if (B.dataset.screen === 'home') {
    if (!demo) return; const t = view.t, c = view.screen(new THREE.Vector3(0, mode === 't' ? 1.3 : 1.45, 0).add(demo.obj.position)); view.p.x = c.x + Math.sin(t * 0.5) * view.R * 0.07; view.p.y = c.y + Math.sin(t * 0.8) * view.R * 0.05
    if (mode === 'z') { demo.hold = true; demo.update(dt, t) } view.update(dt); return
  }
  if (paused || game.state === 'load') return
  const v = (keys.size ? 420 : 0) * dt; if (v) { aim.x += (keys.has('ArrowRight') - keys.has('ArrowLeft')) * v; aim.y += (keys.has('ArrowDown') - keys.has('ArrowUp')) * v; fix() }
  rec1 *= Math.exp(-dt * 11); settle(); game.update(dt); ui.left(game)
}
let last = performance.now(), auto = true
view.r.setAnimationLoop((now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!auto || !view.w) return; step(dt); view.render(); view.pace(dt * 1000) })
await home()
// 시험용: test/play.py가 화면 없이 빠르게 돌려 볼 때 쓴다
window.zero = { game, view, aim, step, start, home, STAGES, THREE, set auto(v) { auto = v }, set gun(v) { gun = v } }
