// 조작, 첫 화면, 점수판. 게임 자체는 game.js가 맡는다.
import { View } from './scene.js?v=2'
import { Game } from './game.js?v=2'
import { Paper, Zombie } from './actors.js?v=2'
import { STAGES } from './stages.js?v=2'
import { GUNS, times } from './rules.js?v=2'
import { wake, setSound, ambience } from './sound.js?v=2'
import { clamp, THREE } from './kit.js?v=2'

const $ = (id) => document.getElementById(id), B = document.body
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('zero:' + k)) ?? d } catch { return d } }
const save = (k, v) => { try { localStorage.setItem('zero:' + k, JSON.stringify(v)) } catch {} }
const STAR = (on) => `<svg viewBox="0 0 24 24" class="${on ? 'on' : ''}" aria-hidden="true"><path d="M12 1.800l3.100 6.700 7.300.9-5.400 5 1.400 7.200L12 18l-6.400 3.600L7 14.400l-5.400-5 7.300-.9z"/></svg>`
const HEART = (on) => `<svg viewBox="0 0 24 24" class="${on ? '' : 'off'}" aria-hidden="true"><path d="M12 21C3 14.500 1.500 10.500 1.500 7.700 1.500 4.500 4 2.500 6.700 2.500c2.200 0 4.200 1.200 5.300 3.300 1.100-2.100 3.100-3.300 5.300-3.300 2.700 0 5.200 2 5.200 5.200 0 2.800-1.500 6.800-10.500 13.300z"/></svg>`
const again = (el) => { el.classList.remove('go2'); void el.offsetWidth; el.classList.add('go2') }

let gun = load('gun', 'rifle'), mode = load('mode', 't'), sound = load('sound', true), rec = load('rec', {}), cur = null, paused = false
if (!GUNS[gun]) gun = 'rifle'

// ---------- 점수판 ----------
const ui = {
  zero(g) { $('zero').hidden = false; $('zT').textContent = '영점 연습 3발'; $('zP').textContent = `표적 가운데를 세 번 쏘면 총의 영점이 맞춰져요. ${g.st.tip}`; for (const i of $('dots').children) i.className = ''; $('dots').hidden = $('skip').hidden = false; g.ammo = 3; $('life').innerHTML = ''; $('combo').hidden = $('wind').hidden = $('bossbar').hidden = true; $('score').textContent = g.st.name; $('info').textContent = '영점 연습'; $('info').className = ''; $('shells').innerHTML = ''; $('acount').textContent = ''; B.classList.remove('dry') },
  shot(n) { [...$('dots').children].forEach((e, i) => (e.className = i < n ? 'on' : '')) },
  zeroed(r, bonus) { $('zT').textContent = '영점 조정 완료'; $('zP').textContent = `세 발이 ${Math.max(1, Math.round(r.spread * 200))}cm 안에 모였어요. ${bonus ? `보너스 +${bonus}점` : '모일수록 보너스가 커져요.'}`; $('dots').hidden = $('skip').hidden = true },
  count(g) { $('zero').hidden = true; g.view.scope = true; ui.hud(g) },
  big(t) { ui.shout(String(t), '') },
  shout(a, b) { $('shout').children[0].textContent = a; $('shout').children[1].textContent = b; again($('shout')) },
  hud(g) {
    $('score').textContent = g.score.toLocaleString(); const i = $('info'), t = Math.ceil(g.time)
    i.textContent = g.st.time ? `${t}초` : g.boss ? '거인' : g.st.endless ? `${g.kills}마리` : g.st.mode === 'z' ? `남은 좀비 ${g.left ?? ''}` : `남은 접시 ${g.left ?? g.st.total}`; i.className = g.st.time && t <= 10 ? 'hurry' : ''
    if (g.st.mode === 'z') { const n = Math.max(3, g.lives); $('life').innerHTML = Array.from({ length: n }, (_, k) => HEART(k < g.lives)).join('') }
    const m = g.G.mag, n = Math.max(m, g.ammo); $('shells').innerHTML = Array.from({ length: n }, (_, k) => `<i class="${k < g.ammo ? '' : 'off'}"></i>`).join('')
    B.classList.toggle('dry', g.ammo <= 0); $('acount').textContent = g.busy > 0 ? '장전 중' : g.ammo <= 0 ? '장전 상자를 쏘세요' : `${g.ammo}발`
    $('combo').hidden = g.combo < 2; if (g.combo > 1) $('combo').innerHTML = `${g.combo} 연속<small>점수 ×${times(g.combo).toFixed(1)}</small>`
  },
  left(g) { if (g.st.mode === 'z' && !g.boss && !g.st.endless && g.left !== ui.l) { ui.l = g.left; ui.hud(g) } if (g.boss) { $('bossbar').hidden = false; $('bossbar').firstChild.style.width = Math.max(0, g.boss.hp / g.boss.max * 100) + '%' } },
  empty() { $('acount').textContent = '장전 상자를 쏘세요' }, reloading() { $('acount').textContent = '장전 중' },
  kick(k) { rec1 += k; }, mark() { const m = $('mark'); m.style.left = view.p.x + 'px'; m.style.top = view.p.y + 'px'; again(m) },
  float(x, y, t, c) { const s = document.createElement('span'); s.textContent = t; s.className = c; s.style.left = clamp(x, 60, view.W - 60) + 'px'; s.style.top = clamp(y, 120, view.H - 60) + 'px'; $('fly').append(s); setTimeout(() => s.remove(), 950) },
  wind(w) { const e = $('wind'); e.hidden = false; e.textContent = w ? `바람 ${w > 0 ? '▶'.repeat(Math.ceil(w / 1.6)) : '◀'.repeat(Math.ceil(-w / 1.6))} ${Math.abs(w)}m/s` : '바람 없음' },
  hurt() { again($('red')); navigator.vibrate?.(80) }, gift() {},
  over(r) {
    const st = cur, old = rec[st.id] || { score: 0, stars: 0 }, fresh = r.score > old.score && r.score > 0; rec[st.id] = { score: Math.max(old.score, r.score), stars: Math.max(old.stars, r.stars) }; save('rec', rec)
    $('oN').textContent = st.name; $('oT').textContent = r.clear ? (st.mode === 'z' ? '살아남았어요' : ['다음엔 더 잘할 거예요', '좋아요', '훌륭해요', '명사수!'][r.stars]) : st.endless ? `${r.kills}마리를 막았어요` : '좀비에게 당했어요'
    $('stars').innerHTML = [1, 2, 3].map((i) => STAR(i <= r.stars)).join(''); $('stars').setAttribute('aria-label', `별 ${r.stars}개`); $('oS').textContent = r.score.toLocaleString()
    const need = st.par?.find((p) => p > r.score); $('oB').textContent = fresh ? '새 기록이에요' : st.mode === 'z' && !st.endless ? (r.clear && r.stars < 3 ? (r.acc < 0.6 ? '명중률 60%를 넘기면 별이 늘어요' : '절반을 머리로 잡으면 별이 늘어요') : '') : need ? `별 하나 더까지 ${(need - r.score).toLocaleString()}점` : ''
    $('oD').innerHTML = [['명중률', Math.round(r.acc * 100) + '%'], ['최고 연속', r.best], st.mode === 'z' ? ['헤드샷', r.heads] : ['영점 보너스', r.bonus]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')
    const same = STAGES.filter((s) => s.mode === st.mode); $('nextst').hidden = same.indexOf(st) === same.length - 1; $('over').hidden = false; B.classList.add('hold')
    // 연달아 쏘다가 단추를 잘못 누르지 않게 잠깐 막아 둔다
    const b = $('over').querySelector('.btns'); b.inert = true; setTimeout(() => { b.inert = false; if (!$('over').hidden) ($('nextst').hidden ? $('retry2') : $('nextst')).focus({ preventScroll: true }) }, 700)
  },
}

// ---------- 시작 ----------
let view, game, demo, rec1 = 0
try { await Promise.race([Promise.all([document.fonts.load('60px Jua', '장전영점사격'), document.fonts.load('60px "Black Han Sans"', '영점')]), new Promise((r) => setTimeout(r, 2500))]) } catch {}
try { view = new View($('stage')) } catch (e) { $('fail').hidden = false; throw e }
game = new Game(view, ui)

function list() {
  for (const m of ['t', 'z']) $('tab-' + m).setAttribute('aria-selected', m === mode)
  $('list').setAttribute('aria-labelledby', 'tab-' + mode)
  $('list').innerHTML = STAGES.filter((s) => s.mode === mode).map((s) => { const r = rec[s.id]; return `<button class="card" data-id="${s.id}"><img src="docs/${s.id}.jpg?v=2" alt="" width="320" height="200" loading="lazy"><div><b>${s.name}</b><small>${s.about}</small><span class="st">${[1, 2, 3].map((i) => STAR(r && i <= r.stars)).join('')}${r ? `<em>${r.score.toLocaleString()}</em>` : ''}</span></div></button>` }).join('')
}
function home() {
  game.quit(); paused = false; cur = null; B.dataset.screen = 'home'; B.classList.remove('hold', 'dry'); $('over').hidden = $('paused').hidden = true; ambience(null); list()
  view.setWorld(mode === 't' ? 'range' : 'grave'); view.setGun(gun, GUNS[gun]); view.scope = true
  const wide = view.W > view.H; game.add(mode === 't' ? new Paper(game, wide ? 4.9 : 1.6, wide ? -11 : -8.5, { stay: true, y: wide ? 0.6 : 2.4 }) : new Zombie(game, 'walk', wide ? 4.6 : 1.7, wide ? -10 : -9)); demo = game.ents[0]
}
function start(st) { cur = st; paused = false; ui.l = null; B.dataset.screen = 'game'; B.classList.remove('hold'); $('over').hidden = $('paused').hidden = true; rec1 = 0; aim.x = view.W / 2; aim.y = view.H * 0.5; game.start(st, gun); ambience(st.mode === 'z' ? 'night' : st.env === 'laser' || st.env === 'indoor' ? null : 'day'); document.activeElement?.blur() }
function pause(v) { if (B.dataset.screen !== 'game' || !$('over').hidden) return; paused = v; $('paused').hidden = !v; B.classList.toggle('hold', v); if (v) $('resume').focus({ preventScroll: true }) }

document.querySelector(`input[value=${gun}]`).checked = true
$('guns').addEventListener('change', (e) => { gun = e.target.value; save('gun', gun); view.setGun(gun, GUNS[gun]) })
for (const m of ['t', 'z']) $('tab-' + m).onclick = () => { mode = m; save('mode', m); home() }
$('list').onclick = (e) => { const c = e.target.closest('.card'); if (c) { wake(); start(STAGES.find((s) => s.id === c.dataset.id)) } }
$('skip').onclick = () => game.skip()
$('pause').onclick = () => pause(true); $('resume').onclick = () => pause(false)
$('retry1').onclick = $('retry2').onclick = () => start(cur); $('exit1').onclick = $('exit2').onclick = home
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
    // 예시 표적(또는 제자리에서 비틀거리는 좀비)을 천천히 훑는다
    const t = view.t, c = view.screen(new THREE.Vector3(0, mode === 't' ? 1.15 : 1.4, 0).add(demo.obj.position)); view.p.x = c.x + Math.sin(t * 0.5) * view.R * 0.1; view.p.y = c.y + Math.sin(t * 0.8) * view.R * 0.08
    if (mode === 'z') { demo.hold = true; demo.update(dt, t) } view.update(dt); return
  }
  if (paused) return
  const v = (keys.size ? 420 : 0) * dt; if (v) { aim.x += (keys.has('ArrowRight') - keys.has('ArrowLeft')) * v; aim.y += (keys.has('ArrowDown') - keys.has('ArrowUp')) * v; fix() }
  rec1 *= Math.exp(-dt * 11); settle(); game.update(dt); ui.left(game)
}
let last = performance.now(), auto = true
view.r.setAnimationLoop((now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!auto) return; step(dt); view.render(); view.pace(dt * 1000) })
home(); B.classList.add('ready')
// 시험용: test/play.py가 화면 없이 빠르게 돌려 볼 때 쓴다
window.zero = { game, view, aim, step, start, home, STAGES, THREE, set auto(v) { auto = v }, set gun(v) { gun = v } }
