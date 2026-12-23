// 소리는 전부 그 자리에서 만들어 낸다(음원 파일 없음)
let ac, noise, out, on = true, amb
export const setSound = (v) => { on = v; if (out) out.gain.value = v ? 0.9 : 0 }
export function wake() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return }
  const A = window.AudioContext || window.webkitAudioContext
  if (!A) return
  ac = new A(); out = ac.createGain(); out.gain.value = on ? 0.9 : 0
  const c = ac.createDynamicsCompressor(); out.connect(c).connect(ac.destination)
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate)
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
}
function env(g0, t, d) { const g = ac.createGain(); g.gain.setValueAtTime(g0, t); g.gain.exponentialRampToValueAtTime(0.0008, t + d); g.connect(out); return g }
function hiss(g0, d, type, f0, f1 = f0, q = 0.7, at = 0) {
  if (!ac || !on) return
  const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter()
  s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d)
  s.connect(f).connect(env(g0, t, d)); s.start(t, Math.random()); s.stop(t + d)
}
function tone(g0, d, type, f0, f1 = f0, at = 0) {
  if (!ac || !on) return
  const t = ac.currentTime + at, o = ac.createOscillator()
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d)
  o.connect(env(g0, t, d)); o.start(t); o.stop(t + d)
}
export const sfx = {
  pistol() { hiss(0.75, 0.13, 'lowpass', 6500, 700); hiss(0.2, 0.5, 'bandpass', 900, 260); tone(0.7, 0.13, 'sine', 210, 55) },
  rifle() { hiss(0.95, 0.2, 'lowpass', 8000, 420); hiss(0.34, 1, 'bandpass', 620, 160); tone(0.95, 0.22, 'sine', 160, 36); hiss(0.12, 0.05, 'highpass', 3000, 3000, 1, 0.26); hiss(0.14, 0.06, 'highpass', 2200, 2200, 1, 0.38) },
  laser() { tone(0.16, 0.16, 'sawtooth', 1900, 240); tone(0.2, 0.2, 'sine', 950, 120) },
  dry() { hiss(0.25, 0.03, 'highpass', 2600); tone(0.1, 0.03, 'square', 900, 500) },
  reload() { hiss(0.3, 0.06, 'highpass', 1800); hiss(0.35, 0.05, 'highpass', 2600, 2600, 1, 0.16); tone(0.18, 0.05, 'square', 420, 300, 0.16) },
  ding() { for (const [f, g, d] of [[1240, 0.22, 0.7], [2630, 0.13, 0.45], [4100, 0.07, 0.25]]) tone(g, d, 'sine', f * (0.97 + Math.random() * 0.06)); hiss(0.15, 0.04, 'highpass', 4000) },
  paper() { hiss(0.22, 0.06, 'bandpass', 1500, 700) },
  pop() { hiss(0.35, 0.09, 'bandpass', 1300, 500); tone(0.25, 0.08, 'triangle', 700, 200) },
  glass() { for (let i = 0; i < 6; i++) tone(0.09, 0.16, 'triangle', 2200 + Math.random() * 3600, 1800, i * 0.018); hiss(0.25, 0.2, 'highpass', 4200) },
  clay() { hiss(0.4, 0.14, 'bandpass', 2600, 900); tone(0.1, 0.06, 'square', 500, 260) },
  splat() { hiss(0.5, 0.16, 'lowpass', 1500, 240); tone(0.3, 0.12, 'sine', 180, 70) },
  body() { hiss(0.32, 0.1, 'lowpass', 900, 200); tone(0.35, 0.1, 'sine', 130, 60) },
  boom() { hiss(1, 0.9, 'lowpass', 1800, 60); tone(1, 0.6, 'sine', 110, 28) },
  bad() { tone(0.14, 0.18, 'square', 220, 150); tone(0.14, 0.22, 'square', 165, 110, 0.12) },
  tick(hi) { tone(0.2, 0.1, 'sine', hi ? 1320 : 780) },
  gift() { [660, 880, 1108, 1320].forEach((f, i) => tone(0.13, 0.2, 'triangle', f, f, i * 0.06)) },
  hurt() { hiss(0.6, 0.25, 'lowpass', 900, 160); tone(0.4, 0.3, 'sawtooth', 150, 60) },
  launch() { hiss(0.2, 0.25, 'bandpass', 500, 1800) },
  flip() { hiss(0.16, 0.08, 'bandpass', 900, 1700) },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(0.13, 0.35, 'triangle', f, f, i * 0.1)) },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(0.13, 0.4, 'triangle', f, f, i * 0.16)) },
  roar() { groan(0.5, 1.5, 58) },
  groan() { groan(0.13, 0.9 + Math.random() * 0.6, 78 + Math.random() * 50) },
}
/** 으어어 */
function groan(g0, d, f0) {
  if (!ac || !on) return
  const t = ac.currentTime, o = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), f = ac.createBiquadFilter(), g = ac.createGain()
  o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * 1.25, t + d * 0.3); o.frequency.linearRampToValueAtTime(f0 * 0.8, t + d)
  l.frequency.value = 23; lg.gain.value = f0 * 0.12; l.connect(lg).connect(o.frequency)
  f.type = 'bandpass'; f.Q.value = 2.4; f.frequency.setValueAtTime(380, t); f.frequency.linearRampToValueAtTime(760, t + d * 0.4); f.frequency.linearRampToValueAtTime(300, t + d)
  g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(g0 * 2, t + d * 0.25); g.gain.linearRampToValueAtTime(0.001, t + d)
  o.connect(f).connect(g).connect(out); o.start(t); l.start(t); o.stop(t + d); l.stop(t + d)
}
/** 배경음: 낮에는 바람, 밤에는 으스스한 웅웅거림 */
export function ambience(kind) {
  if (amb) { const a = amb; amb = null; a.g.gain.setTargetAtTime(0, ac.currentTime, 0.2); setTimeout(() => a.n.forEach((x) => x.stop()), 900) }
  if (!ac || !kind) return
  const g = ac.createGain(), s = ac.createBufferSource(), f = ac.createBiquadFilter(), n = [s]
  s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = kind === 'night' ? 240 : 420; s.connect(f).connect(g).connect(out); s.start()
  g.gain.value = 0; g.gain.setTargetAtTime(kind === 'night' ? 0.07 : 0.035, ac.currentTime, 0.8)
  if (kind === 'night') for (const h of [55, 58.3, 82]) { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = h; const k = ac.createGain(); k.gain.value = 0.5; o.connect(k).connect(g); o.start(); n.push(o) }
  amb = { g, n }
}
