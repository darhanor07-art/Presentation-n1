"""Winter Camp: X-баннер 80×180 см, баннер 2×3 м (тік және көлденең), бейдж A6 → html/*.html. Өлшемдер мм."""
import os
NAVY,ICE,OR='#0C1529','#F0F9FF','#EA580C'
DATE='27 желтоқсан – 7 қаңтар'; PLACE='Атырау қаласы. Студенттерге арналған семинар'
ITEMS=(('Ағылшын сабақтары','Сөйлеу тәжірибесі және тілдік ойындар'),('Нетворкинг','Жаңа таныстар, болашақ серіктестер'),('Ораторлық өнер','Көпшілік алдында сенімді сөйлеуге жаттығу'),('Ойындар мен активитилер','Командамен орындалатын тапсырмалар'),('Қонақ спикерлер','Шақырылған қонақтармен ашық әңгіме'))
CSS=f'''*{{box-sizing:border-box;margin:0;padding:0}}body{{position:relative;overflow:hidden;background:{NAVY};color:{NAVY};font-family:"Inter Display",Inter,sans-serif;-webkit-print-color-adjust:exact}}
.a{{position:absolute}}h1{{color:#fff;font-weight:900;line-height:.87;letter-spacing:-.008em;white-space:nowrap}}
.d{{font-weight:800;line-height:1.08;letter-spacing:-.018em;white-space:nowrap;color:#fff}}.p{{font-weight:600;line-height:1.15;letter-spacing:-.012em;color:#fff}}
ul{{list-style:none;display:flex;flex-direction:column;justify-content:space-between}}li b{{display:block;font-weight:800;line-height:1.1;letter-spacing:-.012em;white-space:nowrap}}li span{{display:block;font-family:Inter;font-weight:500;line-height:1.25;letter-spacing:-.01em;color:#33415C}}'''
os.makedirs('html',exist_ok=True)
def save(n,w,h,body,css=''):
    open(f'html/{n}.html','w',encoding='utf-8').write(f'<!DOCTYPE html><html lang="kk"><head><meta charset="utf-8"><title>Winter Camp</title><style>@page{{size:{w}mm {h}mm;margin:0}}html{{overflow:hidden}}html,body{{width:{w}mm;height:{h-.3}mm}}html{{background:{OR if n.startswith("badge") else ICE}}}{CSS}{css}</style></head><body data-w="{w}" data-h="{h}">{body}</body></html>')
box=lambda x,y,w,h,c:f'<div class="a" style="left:{x}mm;top:{y}mm;width:{w}mm;height:{h}mm;background:{c}"></div>'
obj=lambda cx,cy,s:f'<img class="a" src="../ice.jpg" style="left:{cx-s/2}mm;top:{cy-s/2}mm;width:{s}mm;height:{s}mm">'
def txt(tag,x,y,fs,s,cls='',w=None): return f'<{tag} class="a {cls}" style="left:{x}mm;top:{y}mm;font-size:{fs}mm;{f"width:{w}mm" if w else ""}">{s}</{tag}>'
def lst(x,y,w,h,b,s):
    li=''.join(f'<li><b style="font-size:{b}mm">{t}</b><span style="font-size:{s}mm;margin-top:{b*.07:.1f}mm">{u}</span></li>' for t,u in ITEMS)
    return f'<ul class="a" style="left:{x}mm;top:{y}mm;width:{w}mm;height:{h}mm">{li}</ul>'
T='WINTER<br>CAMP'
save('banner-80x180',810,1810, obj(405,630,580)+txt('h1',55,66,163,T)+box(0,905,810,212,OR)+txt('b',60,932,59.5,DATE,'d')+txt('p',60,1010,36,PLACE.replace('. ','.<br>'),'p',690)+box(0,1117,810,693,ICE)+lst(60,1160,690,575,48,25))
# 2×3 м, кесу шеті 10 мм
save('banner-2x3m',2020,3020, obj(1010,1480,1290)+txt('h1',118,120,436,T)+box(0,1480,2020,370,OR)+txt('b',130,1533,150,DATE,'d')+txt('p',130,1716,76,PLACE,'p')+box(0,1850,2020,1170,ICE)+lst(130,1930,1760,960,84,46))
save('banner-3x2m',3020,2020, obj(755,1330,1230)+txt('h1',118,120,316,T)+box(1510,0,1510,520,OR)+txt('b',1630,162,109,DATE,'d')+txt('p',1630,312,55,PLACE,'p')+box(1510,520,1510,1500,ICE)+lst(1630,660,1260,1210,98,54))
# Бейдж A6, 105×148; екі түрі төменгі жолақтың түсімен ажыратылады. Координаталар кесілген жиектен
ROLES=(('qatysushy','Қатысушы',OR,'#fff'),('uiymdastyrushy','Ұйымдастырушы',ICE,NAVY))
def badge(x,y,role,bg,fg):
    return (obj(x+52.5,y+114,126)+txt('h1',x+8.4,y+15,22.4,T)+box(x-3,y+114,111,40,bg)
        +f'<b class="a d" style="left:{x+9}mm;top:{y+120.5}mm;font-size:10.2mm;color:{fg}">{role}</b><p class="a p" style="left:{x+9}mm;top:{y+133}mm;font-size:5.2mm;color:{fg}">Атырау қаласы</p>')
for n,role,bg,fg in ROLES:
    save(f'badge-{n}-a6',111,154,badge(3,3,role,bg,fg),f'html{{background:{bg}!important}}')
    cell=lambda x,y:f'<div class="a" style="left:{x}mm;top:{y}mm;width:105mm;height:148.5mm;overflow:hidden;background:{NAVY}">{badge(0,0,role,bg,fg)}</div>'
    save(f'badge-{n}-a4-4up',210,297,''.join(cell(x,y) for x in (0,105) for y in (0,148.5)),f'html{{background:{bg}!important}}')
