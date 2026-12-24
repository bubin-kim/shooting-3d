import assert from 'node:assert/strict'
import { ring, inside, worth, times, groupOf, zeroBonus, stars, hurt, ZOMBIE_HP, drift, CHEST, HEAD } from '../rules.js'
const t = (n, f) => { f(); console.log('ok', n) }
t('표적지 점수', () => { assert.equal(ring(...CHEST), 10); assert.equal(ring(...HEAD), 10); assert.equal(ring(0.3, -0.6), 4); assert.equal(ring(0.49, 0.6), 0); assert.ok(!inside(0.45, 0)) })
t('연속 점수는 두 배까지', () => { assert.equal(times(1), 1); assert.equal(times(50), 2); assert.equal(worth(100, 3), 120) })
t('좀비: 머리 한 발, 몸 두 발', () => { assert.equal(hurt(ZOMBIE_HP, 'head'), 0); const a = hurt(ZOMBIE_HP, 'body'); assert.ok(a > 0); assert.equal(hurt(a, 'body'), 0); assert.equal(hurt(a, 'head'), 0) })
t('탄착군', () => { const g = groupOf([[0, 0], [0.03, 0], [0, 0.03]]); assert.ok(g.spread < 0.04); assert.equal(zeroBonus(g.spread), 300); assert.equal(zeroBonus(1), 0) })
t('별', () => { const p = { mode: 't', par: [100, 200, 300] }; assert.equal(stars(p, { score: 250 }), 2); const z = { mode: 'z' }; assert.equal(stars(z, { clear: false }), 0); assert.equal(stars(z, { clear: true, acc: 0.7, kills: 10, heads: 5 }), 3); assert.equal(stars(z, { clear: true, acc: 0.1, kills: 0, heads: 0 }), 1) })
t('바람', () => { assert.equal(drift(0, 100), 0); assert.ok(drift(3, 140) > drift(3, 70) && drift(-3, 70) < 0) })
t('믹스는 버텨야 등급을 받는다', () => { const p = { mode: 'x', par: [100, 200, 300] }; assert.equal(stars(p, { clear: false, score: 900 }), 0); assert.equal(stars(p, { clear: true, score: 220 }), 2) })
