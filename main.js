// 조작, 첫 화면, 점수판. 게임 자체는 game.js가 맡는다.
import { View } from './scene.js?v=7'
import { Game } from './game.js?v=7'
import { Paper, Zombie, Disc, PEOPLE } from './actors.js?v=7'
import { STAGES, THEMES, level } from './stages.js?v=7'
import { GUNS, times } from './rules.js?v=7'
import { prepare } from './people.js?v=7'
import { onProgress } from './load.js?v=7'
import { wake, setSound, ambience } from './sound.js?v=7'
import { clamp, THREE } from './kit.js?v=7'

const $ = (id) => document.getElementById(id), B = document.body
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('zero:' + k)) ?? d } catch { return d } }
const save = (k, v) => { try { localStorage.setItem('zero:' + k, JSON.stringify(v)) } catch {} }
const BARS = (n) => [1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')
const again = (el) => { el.classList.remove('go2'); void el.offsetWidth; el.classList.add('go2') }

let gun = load('gun', 'rifle'), mode = load('mode', 't'), sound = load('sound', true), rec = load('levels', {}), cur = null, paused = false
if (!GUNS[gun]) gun = 'rifle'
const MODES = ['t', 'z', 'x']; if (!MODES.includes(mode)) mode = 't'
const GRADE = ['기록 미달', '합격', '우수', '특등 사수'], got = (s, n) => rec[`${s.id}-${n}`]?.stars || 0
/** 다음에 할 레벨: 아직 통과하지 못한 가장 낮은 레벨 */
const todo = (s) => [1, 2, 3].find((n) => !got(s, n)) || 3
const bare = () => { for (const k of ['life', 'combo', 'wind', 'bossbar', 'ammo', 'score', 'mid']) $(k).hidden = true; B.classList.remove('dry') }

// ---------- 점수판 ----------
const ui = {
  loading(st) { $('load').hidden = false; $('loadx').hidden = true; $('load').querySelector('p').textContent = `${st.name} 준비 중`; $('load').querySelector('b').style.width = '4%' },
  title(st) { $('name').textContent = `${st.name} 레벨 ${st.lv}`; $('zero').hidden = true },
  /** 연습 없이 바로 시작할 때 */
  ready() { $('load').hidden = true; bare() },
  /** 레벨 번호와 이번 레벨에서 달라지는 점 */
  intro(st) { ui.shout(`레벨 ${st.lv}`, st.note); $('shout').classList.add('slow') },
  fade(on, st) { $('fade').classList.toggle('on', on); if (st) mood(st) },
  failed() { $('load').querySelector('p').textContent = '화면을 받지 못했어요. 인터넷 연결을 확인하고 다시 골라 주세요.'; $('loadx').hidden = false },
  zero(g) {
    $('load').hidden = true; aim.x = view.W / 2; aim.y = view.H * 0.5; $('zero').hidden = false; $('zT').textContent = '영점 확인 3발'; $('zP').textContent = `빨간 점을 표적 가운데에 맞추고 세 발을 쏘세요. 총알은 빨간 점에 그대로 맞아요. ${g.st.tip}`; for (const i of $('dots').children) i.className = ''; $('dots').hidden = $('skip').hidden = false; g.ammo = 3; bare()
  },
  shot(n) { [...$('dots').children].forEach((e, i) => (e.className = i < n ? 'on' : '')) },
  zeroed(r, bonus) { $('zT').textContent = '영점 확인 완료'; $('zP').textContent = `세 발이 ${Math.max(1, Math.round(r.spread * 200))}cm 안에 모였어요. ${bonus ? `보너스 ${bonus}점` : '모일수록 보너스가 커져요.'}`; $('dots').hidden = $('skip').hidden = true },
  count(g) { $('zero').hidden = true; $('ammo').hidden = $('score').hidden = $('mid').hidden = false; g.view.scope = true; ui.hud(g) },
  big(t) { ui.shout(String(t), '') },
  shout(a, b) { $('shout').children[0].textContent = a; $('shout').children[1].textContent = b; $('shout').classList.remove('slow'); again($('shout')) },
  hud(g) {
    $('score').textContent = g.score.toLocaleString(); const t = Math.ceil(g.time), st = g.st; $('mid').className = st.time && t <= 10 ? 'hurry' : ''
    ;[$('info').textContent, $('unit').textContent] = st.time ? [t, '초'] : st.boss ? ['', ''] : st.endless ? [g.kills, '처치'] : st.mode === 'z' ? [g.left ?? '', '남은 좀비'] : [g.left ?? st.total, '남은 접시']
    if (st.lives) { const n = Math.max(3, g.lives); $('life').hidden = false; $('life').innerHTML = Array.from({ length: n }, (_, k) => `<i class="${k < g.lives ? 'on' : ''}"></i>`).join(''); $('life').setAttribute('aria-label', `생명 ${g.lives}`) }
    B.classList.toggle('dry', g.ammo <= 0); $('acount').textContent = g.ammo; $('amax').textContent = '/ ' + g.G.mag; $('atext').textContent = g.busy > 0 ? '장전 중' : g.ammo <= g.G.mag * 0.34 ? '탄통을 쏴서 장전' : ''
    $('combo').hidden = g.combo < 2; if (g.combo > 1) $('combo').textContent = `${g.combo}연속  ×${times(g.combo).toFixed(1)}`
  },
  left(g) { if (g.st.waves && g.left !== ui.l) { ui.l = g.left; ui.hud(g) } if (g.boss) { $('bossbar').hidden = false; $('bossbar').firstChild.style.width = Math.max(0, g.boss.hp / g.boss.max * 100) + '%' } },
  empty() { $('atext').textContent = '탄통을 쏴서 장전' }, reloading() { $('atext').textContent = '장전 중' },
  kick(k) { rec1 += k }, mark() { const m = $('mark'); m.style.left = view.p.x + 'px'; m.style.top = view.p.y + 'px'; again(m) },
  float(x, y, t, c) { const s = document.createElement('span'); s.textContent = t; s.className = c; s.style.left = clamp(x, 60, view.W - 60) + 'px'; s.style.top = clamp(y, 110, view.H - 50) + 'px'; $('fly').append(s); setTimeout(() => s.remove(), 900) },
  wind(w) { const e = $('wind'); if (w === null) { e.hidden = true; return } const n = Math.min(3, Math.ceil(Math.abs(w) / 1.6)); e.hidden = false; e.innerHTML = w ? `<svg viewBox="0 0 64 14" style="transform:scaleX(${w > 0 ? 1 : -1})" aria-hidden="true"><path d="M2 7h${20 + n * 13}m-7-5 7 5-7 5"/></svg><span>${w > 0 ? '오른쪽' : '왼쪽'}으로 ${Math.abs(w)}m/s</span>` : '<span>바람 없음</span>' },
  hurt() { again($('red')); navigator.vibrate?.(80) }, gift() {},
  over(r) {
    const st = cur, old = rec[st.key] || { score: 0, stars: 0 }, fresh = r.score > old.score && r.score > 0; rec[st.key] = { score: Math.max(old.score, r.score), stars: Math.max(old.stars, r.stars) }; save('levels', rec)
    $('oN').textContent = `${st.name} 레벨 ${st.lv}`; $('oT').textContent = r.clear ? (st.mode === 'z' ? '생존 성공' : GRADE[r.stars]) : st.endless ? `${r.kills}마리 처치` : st.mode === 'x' ? '전투 불능' : '생존 실패'
    $('stars').innerHTML = BARS(r.stars); $('stars').setAttribute('aria-label', `3단계 중 ${r.stars}단계`); $('oS').textContent = r.score.toLocaleString()
    const need = (r.clear || st.endless) && st.par?.find((p) => p > r.score); $('oB').textContent = fresh && r.stars ? '새 기록' : st.mode === 'z' && !st.endless ? (r.clear && r.stars < 3 ? (r.acc < 0.6 ? '명중률 60%를 넘기면 등급이 올라요' : '절반을 머리로 잡으면 등급이 올라요') : '') : need ? `${r.stars ? '다음 등급' : '합격'}까지 ${(need - r.score).toLocaleString()}점` : ''
    $('oD').innerHTML = [['명중률', Math.round(r.acc * 100) + '%'], ['최고 연속', r.best], st.mode === 'z' ? ['헤드샷', r.heads] : st.mode === 'x' ? ['잡은 좀비', r.kills] : ['영점 보너스', r.bonus]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')
    // 통과하면 같은 테마의 다음 레벨로, 레벨 3까지 끝내면 다음 테마로
    const n = after(st), b1 = $('nextst'); b1.hidden = !r.stars || !n; if (n) { b1.children[0].textContent = n.id === st.id ? `레벨 ${n.lv} 시작` : `다음 테마: ${n.name}`; b1.children[1].textContent = n.id === st.id ? n.note : n.about }
    $('steps').innerHTML = [1, 2, 3].map((k) => `<li class="${got(st, k) ? 'done' : ''}${k === st.lv ? ' now' : ''}">레벨 ${k}</li>`).join('')
    $('retry2').classList.toggle('go', b1.hidden); $('over').hidden = false; B.classList.add('hold')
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
  for (const m of MODES) $('tab-' + m).setAttribute('aria-selected', m === mode)
  $('list').setAttribute('aria-labelledby', 'tab-' + mode)
  $('list').innerHTML = THEMES.filter((s) => s.mode === mode).map((s) => { const n = todo(s); return `<article class="card"><button class="pic" data-id="${s.id}" data-lv="${n}" aria-label="${s.name} 레벨 ${n} 시작"><img src="docs/${s.id}.jpg?v=7" alt="" loading="lazy"><span><b>${s.name}</b><small>${s.about}</small></span></button><div class="lv">${[1, 2, 3].map((k) => `<button data-id="${s.id}" data-lv="${k}" class="${k === n ? 'next' : ''}" aria-label="${s.name} 레벨 ${k}, ${got(s, k) ? GRADE[got(s, k)] : '아직 통과 전'}" title="${s.levels[k - 1].note}">레벨 ${k}<em class="bars" aria-hidden="true">${BARS(got(s, k))}</em></button>`).join('')}</div></article>` }).join('')
}
/** 이 레벨 다음에 할 판. 마지막 테마의 레벨 3이면 없다 */
function after(st) { if (st.lv < 3) return level(st.theme, st.lv + 1); const a = THEMES.filter((s) => s.mode === st.mode), t = a[a.indexOf(st.theme) + 1]; return t && level(t, 1) }
/** 첫 화면 뒤에서는 표적(또는 비틀거리는 좀비)을 천천히 훑는다 */
async function home() {
  const key = (game.key = {}); game.quit(); paused = false; cur = null; demo = null; B.dataset.screen = 'home'; B.classList.remove('hold', 'dry'); $('over').hidden = $('paused').hidden = $('load').hidden = true; ambience(null); list()
  await Promise.all([view.setWorld({ t: 'range', z: 'market', x: 'beach' }[mode]), mode === 't' ? null : prepare(PEOPLE)]); if (game.key !== key) return
  view.setGun(gun, GUNS[gun]); view.scope = true; const wide = view.W > view.H * 1.15, zombie = (x, z) => game.add(new Zombie(game, 'walk', x, z, { who: 'm14' }))
  if (mode === 't') demo = game.add(new Paper(game, wide ? 4.6 : 1.4, wide ? -10.5 : -8.5, { stay: true, y: wide ? 0 : 2.1 })); else if (mode === 'z') demo = zombie(wide ? 4.1 : 1.3, wide ? -8.6 : -7)
  else { demo = zombie(wide ? 4.9 : 1.3, wide ? -10 : -7); if (wide) { game.add(new Paper(game, 3, -11.5, { stay: true })); game.add(new Disc(game, 6.8, 1.9, -11.5, 'go', 1e9, { stand: true })) } }
  B.classList.add('ready')
}
const mood = (st) => ambience(st.mode === 'z' || st.id === 'x3' ? 'night' : ['laser', 'indoor'].includes(st.env) ? null : 'day')
/** quick: 같은 테마를 이어서 하면 영점 확인 없이 바로 시작한다 */
function start(st, quick = false) { cur = st; paused = false; ui.l = null; B.dataset.screen = 'game'; B.classList.remove('hold'); $('over').hidden = $('paused').hidden = true; rec1 = 0; game.start(st, gun, quick).catch(() => {}); mood(game.rounds?.[0] || st); document.activeElement?.blur() }
function pause(v) { if (B.dataset.screen !== 'game' || !$('over').hidden) return; paused = v; $('paused').hidden = !v; B.classList.toggle('hold', v); if (v) $('resume').focus({ preventScroll: true }) }

document.querySelector(`input[value=${gun}]`).checked = true
$('guns').addEventListener('change', (e) => { gun = e.target.value; save('gun', gun); view.setGun(gun, GUNS[gun]) })
for (const m of MODES) $('tab-' + m).onclick = () => { mode = m; save('mode', m); home() }
$('list').onclick = (e) => { const c = e.target.closest('[data-lv]'); if (c) { wake(); start(level(THEMES.find((s) => s.id === c.dataset.id), +c.dataset.lv)) } }
$('skip').onclick = () => game.skip()
$('pause').onclick = () => pause(true); $('resume').onclick = () => pause(false)
$('retry1').onclick = $('retry2').onclick = () => start(cur, !['load', 'zero', 'adjust'].includes(game.state)); $('exit1').onclick = $('exit2').onclick = $('loadx').onclick = home
$('nextst').onclick = () => { const n = after(cur); start(n, n.id === cur.id) }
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
    if (mode !== 't') { demo.hold = true; demo.update(dt, t) } view.update(dt); return
  }
  if (paused || game.state === 'load') return
  const v = (keys.size ? 420 : 0) * dt; if (v) { aim.x += (keys.has('ArrowRight') - keys.has('ArrowLeft')) * v; aim.y += (keys.has('ArrowDown') - keys.has('ArrowUp')) * v; fix() }
  rec1 *= Math.exp(-dt * 11); settle(); game.update(dt); ui.left(game)
}
let last = performance.now(), auto = true
view.r.setAnimationLoop((now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!auto || !view.w) return; step(dt); view.render(); view.pace(dt * 1000) })
await home()
// 시험용: test/play.py가 화면 없이 빠르게 돌려 볼 때 쓴다
window.zero = { game, view, aim, step, start, home, STAGES, THEMES, level, THREE, set auto(v) { auto = v }, set gun(v) { gun = v } }
