#!/usr/bin/env python3
"""Builds pages/get/<slug>/: the page a shared game link opens. An iPhone or iPad goes straight to the
App Store, an Android phone to Google Play, anything else sees both buttons. The social tags give
WhatsApp, iMessage and the rest a picture and a line. No tracking, no scripts from elsewhere.
usage: get-pages.py <folder with the sbonholo repos> [slug ...] [--soon]   (needs Pillow; slugs = build only those)"""
import html, os, sys
from PIL import Image
R = sys.argv[1]; HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ONLY = [x for x in sys.argv[2:] if not x.startswith('--')]
BASE = 'https://sbonholo.github.io/ArboriumApp/get/'
F = 'formigo/'
P = lambda d, l='en-US': (F + d + f'/fastlane/play/{l}/images/featureGraphic.png', F + d + f'/fastlane/play/{l}/images/icon.png')
# slug, name, line (en, pt, es), App Store id, Play package, (wide picture, icon), dark color, accent, live in the stores ('android' = on Google Play, still waiting on the App Store;
# 'review' = in both stores' reviews: both buttons and a note, nobody is sent on by itself, so the page is right before and after each approval)
APPS = [
 ('santas-big-night', "Santa's Big Night", ('Fly the sleigh. Bring every house a present.', 'Voe no trenó e leve um presente a cada casa.', 'Vuela el trineo y lleva un regalo a cada casa.'), '6841008600', 'com.arborium.santasbignight', P('santas-big-night'), '#0d1b3a', '#ffc94a', True),
 ('tree-topper', 'Tree Topper: Elf Climb', ('Climb the Christmas tree and light the star.', 'Suba na árvore de Natal e acenda a estrela.', 'Sube al árbol de Navidad y enciende la estrella.'), '6841003851', 'com.arborium.treetopper', P('tree-topper'), '#0b1020', '#ffd75e', True),
 ('sky-archer', 'Sky Archer: Bow Battle', ('Archery duels in the sky.', 'Duelos de arco e flecha no céu.', 'Duelos de arco en el cielo.'), '6841003982', 'com.arborium.skyarcher', P('sky-archer'), '#07090f', '#ffcf5a', True),
 ('stud-rush', 'Stud Rush: Tower Meltdown', ('Climb fast. Beat the magma.', 'Suba rápido. Fuja do magma.', 'Sube rápido. Gana al magma.'), '6843451963', 'com.arborium.studrush', P('stud-rush'), '#141a3d', '#ffd23f', True),
 ('catch-the-charm', 'Catch the Charm', ('Hide and seek in a giant bowl of breakfast.', 'Esconde-esconde numa tigela gigante de café da manhã.', 'Escondite en un tazón gigante de desayuno.'), '6852107184', 'com.arborium.catchthecharm', P('catch-the-charm'), '#1c2470', '#ffc02e', True),
 ('zero-gravity-racing', 'Zero Gravity Racing', ('Anti-gravity space racing.', 'Corrida espacial antigravidade.', 'Carreras espaciales antigravedad.'), '6843444457', 'com.arborium.zerogravityracing', P('zero-gravity-racing'), '#070a18', '#5ee0ff', True),
 ('formigo', 'Formigo: Ant Colony', ('Grow a jungle ant kingdom.', 'Crie seu reino de formigas.', 'Crea tu reino de hormigas.'), '6840463434', 'com.arborium.formigo', (F + 'fastlane/play/en-US/images/featureGraphic.png', F + 'assets/icon-only.png'), '#102a1c', '#f5be3c', True),
 ('marombinha', 'Marombinha', ('Train, work, evolve.', 'Treine, trabalhe e evolua.', 'Entrena, trabaja y evoluciona.'), '6843443916', 'com.arborium.marombinha', P('marombinha', 'pt-BR'), '#0c0a1c', '#ffd23f', True),
 ('valdris', 'Valdris Online', ('Forge a legend. Seal the Abyss.', 'Forje a lenda. Feche o Abismo.', 'Forja tu leyenda.'), '6840467586', 'app.arborium.valdris', ('salsa/loja/graficos/play-destaque-1024x500.png', 'salsa/loja/graficos/play-icone-512.png'), '#050403', '#d9a441', True),
 ('batalha-brasil', 'Batalha Brasil', ('Political-humor arcade brawler.', 'Fliperama de humor político.', 'Peleas arcade de humor político.'), '6840467736', 'app.arborium.batalhabrasil', ('batalha-brasil/store/screenshots/play-feature-1024x500.png', 'batalha-brasil/store/screenshots/play-icon-512.png'), '#0b1a12', '#ffd23f', True),
 ('arborium', 'Arborium App', ('Every tree is a treasure.', 'Toda árvore é um tesouro.', 'Cada árbol es un tesoro.'), '6474360529', 'com.arborium.trees', P('arborium'), '#05100c', '#d9a35f', True),
 ('loyal-and-loaded', 'Loyal & Loaded', ('Offline battle royale shooter.', 'Battle royale offline.', 'Battle royale sin conexión.'), '6850024639', 'app.arborium.loyalandloaded', P('loyal-and-loaded'), '#05070a', '#ffb52e', 'android'),
 ('route-9-zombies', 'Route 9 Zombies', ('Forty miles of road, one night, and the dead are walking.', 'Quarenta milhas de estrada, uma noite e os mortos andando.', 'Cuarenta millas de carretera, una noche y los muertos caminan.'), '6854208712', 'com.arborium.route9zombies', P('route-9-zombies'), '#0a0b0d', '#f2703a', 'review'),
 ('toy-sort-town', 'Toy Sort Town', ('Sort the toys. Build your town.', 'Organize os brinquedos. Construa sua cidade.', 'Ordena los juguetes. Construye tu ciudad.'), '', 'com.arborium.toysorttown', P('toy-sort-town'), '#0b6f72', '#ffd23f', False),  # when the Apple record exists: its id here, and 'review'
 ('lickety-swing', 'Lickety Swing', ('Swing a frog by its tongue. How far can you go?', 'Balance um sapo pela língua. Até onde você vai?', 'Balancea una rana por la lengua. ¿Hasta dónde llegas?'), '', 'com.arborium.licketyswing', P('lickety-swing'), '#0f3350', '#ff4f86', False),  # at launch: put the App Store id in and change False to 'review'
 ('moon-splash', 'Moon Splash', ('Help Baby Orca reach the Moon.', 'Ajude a orquinha a chegar à Lua.', 'Ayuda a la pequeña orca a llegar a la Luna.'), '', 'com.arborium.moonsplash', P('moon-splash'), '#2a1766', '#ffd21f', False),  # when the Apple record exists: its id here, and 'review'
]
T = {'en': ('Get it on the App Store', 'Get it on Google Play', 'Free. No ads.', 'Coming soon to the App Store and Google Play', 'Coming soon to the App Store', 'New game. If your store does not show it yet, it is still being approved. Try again soon.'),
     'pt': ('Baixar na App Store', 'Baixar no Google Play', 'Grátis. Sem anúncios.', 'Em breve na App Store e no Google Play', 'Em breve na App Store', 'Jogo novo. Se a sua loja ainda não mostra o jogo, ele está em aprovação. Tente de novo em breve.'),
     'es': ('Descargar en App Store', 'Descargar en Google Play', 'Gratis. Sin anuncios.', 'Muy pronto en App Store y Google Play', 'Muy pronto en App Store', 'Juego nuevo. Si tu tienda aún no lo muestra, está en aprobación. Inténtalo pronto.')}
import json
for slug, name, line, ios, play, (wide, icon), dark, accent, live in APPS:
    if not live and '--soon' not in sys.argv: continue  # a page goes up when the game does
    if ONLY and slug not in ONLY: continue
    out = os.path.join(HERE, 'pages', 'get', slug); os.makedirs(out, exist_ok=True)
    im = Image.open(os.path.join(R, wide)).convert('RGB'); im.save(os.path.join(out, 'wide.jpg'), quality=82, optimize=True)
    ic = Image.open(os.path.join(R, icon)).convert('RGBA'); bg = Image.new('RGBA', ic.size, dark); bg.alpha_composite(ic); bg.convert('RGB').resize((256, 256), Image.LANCZOS).save(os.path.join(out, 'icon.jpg'), quality=86)
    a = f'https://apps.apple.com/app/id{ios}'; g = f'https://play.google.com/store/apps/details?id={play}'
    e = html.escape; url = BASE + slug + '/'
    words = {k: [line[i]] + list(T[k]) for i, k in enumerate(('en', 'pt', 'es'))}
    btn = f'<p class="b"><a id="a" href="{a}">{T["en"][0]}</a><a id="g" href="{g}">{T["en"][1]}</a></p><p id="f">{T["en"][2]}</p>' if live else f'<p id="s" class="soon">{T["en"][3]}</p>'
    go = "var u=navigator.userAgent,ios=/iPhone|iPad|iPod/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1);if(ios)location.replace(A);else if(/Android/.test(u))location.replace(G);" if live else ''
    if live == 'android':  # no App Store button or redirect until Apple approves
        btn = f'<p class="b"><a id="g" href="{g}">{T["en"][1]}</a></p><p id="f">{T["en"][2]}</p><p id="n">{T["en"][4]}</p>'
        go = "if(/Android/.test(navigator.userAgent))location.replace(G);"
    if live == 'review':
        btn += f'<p id="r">{T["en"][5]}</p>'; go = ''
    page = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{e(name)}</title><meta name="description" content="{e(line[0])}"><meta name="theme-color" content="{dark}">{'' if live and live != 'review' else '<meta name="robots" content="noindex">'}
<meta property="og:type" content="website"><meta property="og:title" content="{e(name)}"><meta property="og:description" content="{e(line[0])}{' ' + T['en'][2] if live else ''}">
<meta property="og:url" content="{url}"><meta property="og:image" content="{url}wide.jpg"><meta property="og:image:width" content="{im.width}"><meta property="og:image:height" content="{im.height}"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="icon.jpg">
<style>*{{box-sizing:border-box}}body{{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:24px;background:{dark};color:#fff;font:600 18px/1.45 system-ui,-apple-system,Roboto,sans-serif;text-align:center}}main{{width:min(440px,100%)}}.w{{width:100%;height:auto;border-radius:20px;display:block}}.i{{width:88px;height:88px;border-radius:20px;margin:-44px auto 0;display:block;position:relative;border:4px solid {dark}}}h1{{font-size:30px;line-height:1.15;margin:16px 0 4px;color:{accent}}}p{{margin:8px 0;color:#dfe5f2}}.b{{display:grid;gap:12px;margin:22px 0 10px}}a{{display:block;min-height:54px;padding:14px;border-radius:14px;background:{accent};color:#14100a;font-weight:800;text-decoration:none}}a:focus-visible{{outline:3px solid #fff;outline-offset:3px}}.soon{{margin-top:22px;font-weight:800;color:#fff}}</style></head>
<body><main><img class="w" src="wide.jpg" alt="" width="{im.width}" height="{im.height}"><img class="i" src="icon.jpg" alt="" width="88" height="88"><h1>{e(name)}</h1><p id="l">{e(line[0])}</p>{btn}</main>
<script>(function(){{var A={json.dumps(a)},G={json.dumps(g)},T={json.dumps(words, ensure_ascii=False)},k=(navigator.language||'en').slice(0,2),t=T[k];if(t&&k!=='en'){{document.documentElement.lang=k;[['l',0],['a',1],['g',2],['f',3],['s',4],['n',5],['r',6]].forEach(function(p){{var n=document.getElementById(p[0]);if(n)n.textContent=t[p[1]]}})}}{go}}})()</script>
</body></html>
'''
    open(os.path.join(out, 'index.html'), 'w').write(page)
    print(slug, os.path.getsize(os.path.join(out, 'wide.jpg')) // 1024, 'KB')
