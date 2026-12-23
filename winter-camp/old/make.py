"""Winter Camp X-баннері: 800×1800 мм + 5 мм кесу шеті → banner.html"""
import math
CX,CY=405,692
def bubble(x,y,w,h,txt,fill,col,tail):
    # tail: құйрықтың бағыты (қар ұшқынының ортасына қарай)
    tx,ty=x+tail*w*.26,y+h/2-1
    return (f'<rect x="{x-w/2}" y="{y-h/2}" width="{w}" height="{h}" rx="20" fill="{fill}"/><path d="M{tx-15} {ty}h30l{-15+tail*-14} 26z" fill="{fill}"/>'
            f'<text x="{x}" y="{y+13}" text-anchor="middle" font-size="39" font-weight="800" fill="{col}">{txt}</text>')
g=''
for a in range(0,360,60):
    s=f'<g transform="rotate({a} {CX} {CY})"><path d="M{CX} {CY}V{CY-262}'
    for d,l in ((95,46),(150,62)): s+=f'M{CX-l*.87} {CY-d-l*.5}L{CX} {CY-d}L{CX+l*.87} {CY-d-l*.5}'
    g+=s+'"/></g>'
B=''
for a,t,f,c,tl,w in ((0,'Hello!','#FFFFFF','#0C4A6E',0,170),(60,'Speak up','#EA580C','#FFFFFF',-1,204),(300,'Сәлем!','#38BDF8','#062F49',1,176)):
    r=math.radians(a); B+=bubble(CX+math.sin(r)*262,CY-math.cos(r)*262,w,84,t,f,c,tl)
dots=''.join(f'<circle cx="{x}" cy="{y}" r="{q}"/>' for x,y,q in ((70,470,6),(135,415,4),(250,455,4),(700,430,6),(760,500,4),(575,440,4),(60,690,5),(750,700,6),(95,840,4),(710,835,4)))
items=(('Ағылшын сабақтары','Сөйлеу тәжірибесі және тілдік ойындар'),('Нетворкинг','Жаңа таныстар, болашақ серіктестер'),('Ораторлық өнер','Көпшілік алдында сенімді сөйлеуге жаттығу'),('Ойындар мен квесттер','Командамен орындалатын тапсырмалар'),('Қонақ спикерлер','Шақырылған қонақтармен ашық әңгіме'))
li=''.join(f'<li><b>{a}</b><span>{b}</span></li>' for a,b in items)
page=f'''<!DOCTYPE html><html lang="kk"><head><meta charset="utf-8"><title>Winter Camp — X-баннер 80×180 см</title><style>
@page{{size:810mm 1810mm;margin:0}}*{{box-sizing:border-box;margin:0;padding:0}}html,body{{width:810mm;height:1810mm}}
body{{position:relative;overflow:hidden;background:#F0F9FF;color:#0C4A6E;font-family:"Inter Display",Inter,sans-serif;-webkit-print-color-adjust:exact}}
svg{{position:absolute;left:0;top:0;width:810mm;height:1000mm}}
h1{{position:absolute;left:60mm;top:74mm;margin-left:-5mm;color:#fff;font-weight:900;font-size:167mm;line-height:.87;letter-spacing:-.008em}}
.when{{position:absolute;left:0;right:0;top:880mm;height:212mm;padding:27mm 60mm 0;background:#EA580C;color:#fff}}
.when b{{display:block;font-weight:800;font-size:59.5mm;line-height:1.08;letter-spacing:-.018em;white-space:nowrap}}
.when span{{display:block;font-weight:600;font-size:36mm;line-height:1.15;margin-top:12mm;letter-spacing:-.012em}}
ul{{position:absolute;left:60mm;right:60mm;top:1122mm;list-style:none}}
li{{padding:15mm 0 18mm;border-top:1.6mm solid #0C4A6E}}li:first-child{{border-top:0}}
li b{{display:block;font-weight:800;font-size:48mm;line-height:1.1;letter-spacing:-.012em}}
li span{{display:block;font-family:Inter;font-weight:500;font-size:25mm;line-height:1.25;letter-spacing:-.01em;margin-top:3mm;color:#23506B}}
</style></head><body>
<svg viewBox="0 0 810 1000" font-family="Inter Display"><rect width="810" height="1000" fill="#0C4A6E"/><g fill="#7DD3FC">{dots}</g><g fill="none" stroke="#BAE6FD" stroke-width="15" stroke-linecap="round" stroke-linejoin="round">{g}</g>{B}</svg>
<h1>WINTER<br>CAMP</h1>
<div class="when"><b>27 желтоқсан – 7 қаңтар</b><span>Атырау қаласы. Студенттерге арналған күндізгі кемп</span></div>
<ul>{li}</ul></body></html>'''
open('banner.html','w',encoding='utf-8').write(page)
# 3-нұсқа: қар ұшқынының орнына FLUX.2-klein (Hugging Face) жасаған фото
a,b=page.index('<svg'),page.index('</svg>')+6
photo=page[:a]+'<div class="ph"></div>'+page[b:]
photo=photo.replace('</style>','.ph{position:absolute;left:0;top:0;width:810mm;height:886mm;background:#0C4A6E url(photo.jpg) 50% 100%/cover no-repeat}h1{top:66mm;font-size:163mm}</style>')
open('banner-photo.html','w',encoding='utf-8').write(photo)
