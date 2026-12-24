// 점수 계산. 화면과 상관없는 규칙만 모아 둔다.
export const GUNS = {
  pistol: { name: '권총', mag: 12, gap: 0.17, reload: 0.35, zoom: 1.55, r: 0.27, kick: 11, sway: 1.6, pierce: 0, about: '빠른 연사, 넓은 시야', nums: '12발' },
  rifle: { name: '소총', mag: 8, gap: 0.5, reload: 0.75, zoom: 1.7, r: 0.35, kick: 20, sway: 1, pierce: 2, about: '덜 흔들리고 좀비 관통', nums: '8발' },
}
export const MAX_LIFE = 5

/** 사람 모양 표적지. x, y는 표적지 가운데를 0으로 한 미터. 0이면 종이 밖 */
export const RING = 0.052
export const CHEST = [0, -0.12], HEAD = [0, 0.47]
export function inside(x, y) {
  if ((x / 0.155) ** 2 + ((y - 0.47) / 0.19) ** 2 < 1) return true
  if (Math.abs(x) < 0.09 && y > 0.2 && y < 0.35) return true
  if (y > 0.25 || y < -0.66) return false
  const w = 0.41, q = 0.16
  const dx = Math.abs(x) - (w - q), dy = y - (0.25 - q)
  return dx > 0 && dy > 0 ? dx * dx + dy * dy < q * q : Math.abs(x) < w
}
export function ring(x, y) {
  if (!inside(x, y)) return 0
  const chest = 10 - Math.floor(Math.hypot(x - CHEST[0], y - CHEST[1]) / RING)
  const head = 10 - Math.floor(Math.hypot(x - HEAD[0], y - HEAD[1]) / 0.045)
  return Math.max(chest, y > 0.27 ? head : 0, 4)
}
/** 연속으로 맞히면 최대 두 배 */
export const times = (combo) => 1 + Math.min(Math.max(combo - 1, 0), 10) * 0.1
export const worth = (base, combo) => Math.round(base * times(combo) / 10) * 10

/** 영점 연습 세 발의 탄착군: 가운데와 퍼진 정도(미터) */
export function groupOf(shots) {
  const n = shots.length, cx = shots.reduce((a, s) => a + s[0], 0) / n, cy = shots.reduce((a, s) => a + s[1], 0) / n
  return { cx, cy, spread: Math.max(...shots.map((s) => Math.hypot(s[0] - cx, s[1] - cy))) }
}
export const zeroBonus = (spread) => (spread < 0.04 ? 300 : spread < 0.09 ? 200 : spread < 0.16 ? 100 : 0)

/** 별 0~3개 */
export function stars(st, r) {
  if (st.mode === 'x' && !r.clear) return 0
  if (st.mode === 'z') return st.endless ? st.par.filter((p) => r.score >= p).length : !r.clear ? 0 : 1 + (r.acc >= 0.6) + (r.kills > 0 && r.heads / r.kills >= 0.5)
  return st.par.filter((p) => r.score >= p).length
}
/** 좀비 한 마리: 머리는 한 발, 몸은 두 발 */
export const hurt = (hp, part) => (part === 'head' ? 0 : hp - 1)
export const ZOMBIE_HP = 2
/** 바람에 밀리는 거리(미터) */
export const drift = (wind, dist) => wind * dist * dist * 2e-5
