"""Crea la simulación web en dist/demo a partir del código real de la app."""
import os, re, shutil
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); O = os.path.join(R, 'dist', 'demo'); os.makedirs(O, exist_ok=True)
rd = lambda p: open(os.path.join(R, p), encoding='utf8').read()
def wr(n, s): open(os.path.join(O, n), 'w', encoding='utf8').write(s)
def sub(s, a, b): assert a in s, a; return s.replace(a, b)
for f in ('core.js', 'creature.js', 'creature.css', 'pet3d.js'): shutil.copy(os.path.join(R, 'src', f), O)
wr('platforms.js', sub(rd('src/platforms.js'), 'module.exports =', 'window.Platforms ='))
s = rd('src/overlay.js').replace('innerWidth', 'DESK.w').replace('innerHeight', 'DESK.h'); s = sub(s, 'document.body.append', 'DESK.layer.append')
wr('overlay.js', '// Generado desde src/overlay.js\nfunction startOverlay(api, DESK) {\n' + s + '\nreturn { pets, home, floorY };\n}\n')
s = rd('src/panel.js').replace('document.getElementById', 'ROOT.getElementById').replace('document.querySelector', 'ROOT.querySelector'); s = sub(s, 'location.hash.slice(1)', "'mascotas'")
wr('panel.js', '// Generado desde src/panel.js\nfunction startPanel(api, ROOT) {\n' + s + '\nreturn { showTab };\n}\n')
c = rd('src/overlay.css'); wr('overlay.css', re.sub(r'\*\{box-sizing.*?\n|html,body\{.*?\n', '', c))
c = rd('src/panel.css').replace(':root{', ':host{').replace('body{margin:0;height:100vh;', '.app{height:100%;position:relative;').replace('@media(max-width:850px)', '@container (max-width:850px)')
c = sub(c, '#toast{position:fixed', '#toast{position:absolute') + """:host{display:block;height:100%;container-type:inline-size}
@container (max-width:620px){.app{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}nav{padding:6px}h1,#mini{display:none}#tabs{display:flex;overflow-x:auto}nav button{width:auto;flex:none;margin:0}main{padding:16px}.editor-grid{grid-template-columns:minmax(0,1fr)}.stage{position:static}header{flex-wrap:wrap}#toast{left:50%}}
"""
wr('panel.css', c)
b = re.search(r'<body>(.*?)<script', rd('src/panel.html'), re.S).group(1)
shutil.copy(os.path.join(R, 'demo', 'escritorio.js'), O)
wr('index.html', rd('demo/index.html').replace('<!--PANEL-->', b))

# escritorio del vídeo de demostración
V = os.path.join(R, 'dist', 'video'); os.makedirs(V, exist_ok=True)
for f in ('core.js', 'creature.js', 'creature.css', 'pet3d.js', 'platforms.js', 'overlay.js', 'overlay.css'): shutil.copy(os.path.join(O, f), V)
for f in ('index.html', 'video.js'): shutil.copy(os.path.join(R, 'demo', 'video', f), V)
