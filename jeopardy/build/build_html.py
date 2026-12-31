#!/usr/bin/env python3
"""jeopardy/index.html жинайды: барлығы бір файлда, интернетсіз ашылады.
Қолданылуы: python3 build_html.py          жинау
            python3 build_html.py --open   сұрақтарды өңдеу үшін questions.json файлына ашу
            python3 build_html.py --song ән.mp3 --out файл.html   жеңіс әні ішіне салынған жеке нұсқа
              (әннің авторлық құқығы бар, сондықтан бұл файл ашық репозиторийге салынбайды)
Репозиторий ашық болғандықтан, сұрақтар мен жауаптар кодталған questions.b64 файлында сақталады."""
import base64, json, pathlib, sys
B = pathlib.Path(__file__).parent
R = {'latin': 'U+0000-024F,U+2000-206F,U+2190-21FF,U+2212', 'cyrillic': 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116', 'cyrillic-ext': 'U+0460-048F,U+0492-04AF,U+04B2-052F'}
def face(name, file, w):
    return ''.join("@font-face{font-family:'%s';font-weight:%s;font-display:block;src:url(data:font/woff2;base64,%s) format('woff2');unicode-range:%s}" % (name, w, base64.b64encode((B/f'fonts/{file}-{s}.woff2').read_bytes()).decode(), r) for s, r in R.items())
arg = lambda k: pathlib.Path(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else None
song, out = arg('--song'), arg('--out') or B.parent/'index.html'
assert not song or out.resolve() != (B.parent/'index.html').resolve(), 'ән салынған нұсқаға --out көрсетіңіз: index.html ашық репозиторийде тұр'
rd = lambda n: (B/n).read_text('utf8')
qj, qb = B/'questions.json', B/'questions.b64'
if '--open' in sys.argv:
    qj.write_text(base64.b64decode(qb.read_text()).decode(), 'utf8'); sys.exit('questions.json ашылды. Өзгертіп болған соң build_html.py қайта іске қосыңыз.')
if qj.exists(): qb.write_text(base64.encodebytes(qj.read_bytes()).decode())
q = json.loads(base64.b64decode(qb.read_text()))
assert [len(r['cats']) for r in q] == [5, 6] and all(len(c['q']) == 5 and all(len(x) == 3 for x in c['q']) for r in q for c in r['cats']), 'сұрақтар құрылымы дұрыс емес'
parts = {'/*FONTS*/': face('Yeseva One', 'yeseva-400', 400) + face('Alegreya Sans', 'alegsans-500', 500) + face('Alegreya Sans', 'alegsans-800', 800), '/*CSS*/': rd('game.css'), '/*THREE*/': rd('vendor/three.min.js').replace('</script', '<\\/script'),
         '/*DATA*/': 'const GLYPHS=' + rd('glyphs.json') + ';const Q64="' + base64.b64encode(json.dumps(q, ensure_ascii=False, separators=(',', ':')).encode()).decode() + '";const S64="' + (base64.b64encode(song.read_bytes()).decode() if song else '') + '";', '/*WORLD*/': rd('world.js'), '/*AUDIO*/': rd('audio.js'), '/*GAME*/': rd('game.js')}
h = rd('index.tpl.html')
for k, v in parts.items(): h = h.replace(k, v, 1)
out.write_text(h, 'utf8'); print(out.name, len(h.encode()) // 1024, 'KB')
