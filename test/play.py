"""자동으로 한 판씩 돌려 보는 시험. 서버를 먼저 띄운다: python3 -m http.server 8123
스테이지는 t1-2(테마-레벨)처럼 적고, t1이라고만 적으면 세 레벨을 모두 돈다.
사용법: python3 test/play.py shots 폴더   (스테이지마다 화면 저장)
        python3 test/play.py bot 횟수     (자동 플레이로 점수 분포 확인. 끝에 weak를 붙이면 서툰 실력)"""
import sys, json
from playwright.sync_api import sync_playwright
BOT = r'''
window.sleepless = async (id, gun, o) => { // o: err(px 오차), react(초), until(초)
  const { game: g, view: v, aim, THREE } = zero, st = zero.STAGES.find(s => s.key === id)
  zero.auto = false; zero.gun = gun; zero.start(st); while (g.state !== 'zero') await new Promise(r => setTimeout(r, 30)); g.skip()
  let cd = 0.6, tgt = null, T = 0; const V = new THREE.Vector3(), dt = 1/40
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.4
  while (T < (o.until || 200) && g.state !== 'over') {
    if (g.hold) { zero.step(dt); await new Promise(r => setTimeout(r, 2)); continue }
    T += dt; cd -= dt
    if (g.state === 'play' && cd <= 0) {
      let c = null
      if (g.ammo <= 0 || (g.ammo < 3 && !g.ents.some(e => e.alive && e.obj.position.z > -9))) { if (g.busy <= 0) { const b = v.box.getWorldPosition(V.clone()), s = v.screen(b); aim.x = s.x; aim.y = s.y; zero.step(0.001); v.p.x = s.x; v.p.y = s.y; g.fire(v.p); cd = o.react * 1.1 } }
      else {
        const es = g.ents.filter(e => !e.dead && !e.down && !e.good && !e.bomb && e.kind !== 'no' && (e.alive ?? true) && !e.off && !(e.sink && e.up < 1) && !(e.o && e.o.stop && g.ents.some(q => q.o && !q.o.stop && q.hinge && !q.down)) && !(e.suit !== undefined && (e.want || e.done)) && !(e.rise < 0.4) && !(e.slot && (e.t < 0.25 || e.t > e.life)))
        const pri = e => e.gift ? -20 : e.obj.position.z
        es.sort((a, b) => pri(b) - pri(a)); c = es[0]
        if (c && c.suit !== undefined) { const open = es.length && g.ents.find(q => q.suit !== undefined && q.want && !q.done); const m = open && Math.random() < 0.6 ? es.find(q => q.suit === open.suit && q !== open) : null; c = m || es[(Math.random() * es.length) | 0] }
        if (c) {
          const h = c.b ? (Math.random() < 0.5 ? c.hits[0] : c.hits[1]) : c.hits[0]; h.getWorldPosition(V); if (c.arm && c.head) V.y += 0.5 + 0.6; if (c.p && c.pts) V.y += 0.22
          const s = v.screen(V), same = tgt === c, k = o.err * (g.gun === 'rifle' ? 0.95 : 1.1) / (v.w.zoom || 1)
          let wx = 0; if (g.wind && g.range) { const q = v.screen(V.clone().setX(V.x - g.wind * g.range * g.range * 2e-5 * (0.7 + Math.random() * 0.6))); wx = q.x - s.x }
          aim.x = s.x + gauss() * k + wx; aim.y = s.y + gauss() * k; v.p.x = aim.x; v.p.y = aim.y; tgt = c; g.fire(v.p); cd = same ? Math.max(g.G.gap, o.react * 0.45) : o.react
        }
      }
    }
    zero.step(dt)
  }
  if (o.point) { const e = g.ents.filter(e => !e.gift && (e.alive ?? true)).sort((a, b) => b.obj.position.z - a.obj.position.z)[0]; if (e) { (e.hits[0]).getWorldPosition(V); const s = v.screen(V); aim.x = s.x + 8; aim.y = s.y + 6; zero.step(0.001) } }
  return { score: g.score, state: g.state, t: +g.clock.toFixed(0), acc: +(g.hits / g.shots).toFixed(2), kills: g.kills, heads: g.heads, lives: g.lives, left: g.left }
}'''
LV = (24, 1.25) if 'weak' in sys.argv else (13, .75)
def main():
    kind, arg = sys.argv[1], sys.argv[2]
    ids = sys.argv[3].split(',') if len(sys.argv) > 3 and sys.argv[3] != 'weak' else None
    size = dict(width=int(sys.argv[4]), height=int(sys.argv[5])) if len(sys.argv) > 5 else dict(width=1280, height=720)
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = b.new_page(viewport=size, has_touch=size['width'] < 900, is_mobile=size['width'] < 900)
        pg.on('pageerror', lambda e: print('ERROR', e)); pg.on('console', lambda m: m.type == 'error' and '404' not in m.text and print('CONSOLE', m.text[:400]))
        pg.goto('http://localhost:8123/', wait_until='load'); pg.wait_for_function('window.zero', timeout=120000); pg.evaluate('zero.auto=false'); pg.evaluate(BOT + ';null')
        ids = ids or pg.evaluate('zero.STAGES.map(s=>s.key)'); ids = [k for i in ids for k in ([i] if '-' in i else [f'{i}-{n}' for n in (1, 2, 3)])]
        for i in ids:
            if kind == 'shots':
                print(i, json.dumps(pg.evaluate("([i,u])=>{return sleepless(i,i.charCodeAt(1)%2?'rifle':'pistol',{err:13,react:.75,until:u,point:true}).then(r=>{zero.view.render();return r})}", [i, float(sys.argv[6]) if len(sys.argv) > 6 else 12])), flush=True)
                pg.wait_for_timeout(1800); pg.screenshot(path=f'{arg}/{i}.png')
            else:
                for gun in ('pistol', 'rifle'):
                    r = [pg.evaluate("([i,g,e,r])=>sleepless(i,g,{err:e,react:r,until:240})", [i, gun, *LV]) for _ in range(int(arg))]
                    print(i, gun, 'scores', sorted(x['score'] for x in r), 'acc', r[0]['acc'], 'end', [f"{x['t']}s/{x['lives']}L/{x['kills']}k{x['heads']}h" for x in r], flush=True)
        b.close()
main()
