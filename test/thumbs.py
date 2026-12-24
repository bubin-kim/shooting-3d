"""스테이지 고르기 그림(docs/*.jpg)과 README 그림을 다시 만든다. 서버를 먼저 띄운다: python3 -m http.server 8123"""
import io, base64
from PIL import Image
from playwright.sync_api import sync_playwright
import importlib.util, sys, pathlib
src = pathlib.Path(__file__).with_name('play.py').read_text(); BOT = src.split("r'''")[1].split("'''")[0]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport=dict(width=800, height=600)); pg.goto('http://localhost:8123/'); pg.wait_for_function('window.zero', timeout=120000); pg.evaluate('zero.auto=false'); pg.evaluate(BOT + ';null')
    # 스테이지마다 멈출 때: 초
    T = dict(t1=9, t2=2.4, t3=11, t4=9, t5=10, t6=5.2, t7=14, t8=9, t9=4.4, z1=13, z2=14, z3=12, z4=13, z5=13, z6=11, z7=22)
    only = sys.argv[1].split(',') if len(sys.argv) > 1 else T
    for i, t in T.items():
        if i not in only: continue
        u = pg.evaluate("""async([i,t])=>{const slow=i[0]==='z';await sleepless(i+'-2','rifle',{err:slow?60:14,react:slow?2.6:3,until:t});const v=zero.view;v.scope=false;v.box.visible=false;
          const f=v.cam.fov;v.cam.fov=i==='t9'?26:f*(slow?.62:i==='t3'?.5:.8);v.cam.updateProjectionMatrix();v.render();const d=v.r.domElement.toDataURL('image/jpeg',.95);v.cam.fov=f;v.cam.updateProjectionMatrix();return d}""", [i, t])
        Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB').resize((480, 360), Image.LANCZOS).save(f'docs/{i}.jpg', quality=82)
    b.close()
