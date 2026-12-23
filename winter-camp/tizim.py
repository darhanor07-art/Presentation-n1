"""Ұйымдастырушылар дайындайтын заттар тізімі (A4) → html/tizim-zattar.html"""
N='#24324F'
def R(x,y,w,h,f,r=2,e=''): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{f}" {e}/>'
def P(d,f='none',s='',w=0): return f'<path d="{d}" fill="{f}"'+(f' stroke="{s}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"' if s else '')+'/>'
def E(x,y,a,b,f): return f'<ellipse cx="{x}" cy="{y}" rx="{a}" ry="{b}" fill="{f}"/>'
I={
'tv':R(4,9,40,26,N,3)+R(7,12,34,20,'#38BDF8',1)+P('M7 32L20 12H28L15 32Z','#7DD3FC')+R(16,38,16,3,N),
'board':R(5,8,38,25,'#A9B8CC',2)+R(8,11,32,19,'#fff',1)+P('M12 17H28M12 23H22','none','#EA580C',2.4)+P('M14 34L10 43M34 34L38 43','none','#7588A3',3),
'hdmi':P('M24 27V34Q24 42 33 42H42','none',N,4)+R(14,15,20,13,'#3B4C70',3)+P('M16 6H32V12L29 15H19L16 12Z','#C6D2E2')+R(20,9,8,2,'#7588A3',1),
'adapter':P('M20 24H30','none',N,4)+R(4,16,17,16,'#0EA5E9',3)+R(29,16,15,16,'#EA580C',3)+R(8,21,9,6,'#E0F2FE',1)+R(40,20,5,8,'#C6D2E2',1),
'marker':'<g transform="rotate(45 24 24)">'+R(19,12,10,24,'#EA580C',2)+R(19,33,10,10,N,2)+P('M20 12L22 5H26L28 12Z','#C6D2E2')+R(22.5,2,3,4,'#EA580C',1)+'</g>',
'cloth':P('M7 14Q16 8 24 13T41 13L43 36Q34 42 25 37T8 38Z','#38BDF8')+P('M12 19Q18 15 24 19T37 19M13 31Q19 27 25 31T38 31','none','#E0F2FE',2.2),
'table':E(24,17,20,6,'#8A4B22')+E(24,15.5,20,6,'#C97B3F')+P('M11 21L8 41M37 21L40 41M24 23V43','none','#8A4B22',3.5),
'boiler':R(12,7,24,30,'#DDE6F0',5)+R(12,29,24,8,'#A9B8CC',3)+R(17,3,14,5,N,2)+R(21,24,6,4,N,1)+P('M24 27V31','none',N,3)+R(10,38,28,5,N,2)+f'<circle cx="24" cy="16" r="3.5" fill="#EA580C"/>',
'thermos':R(16,4,16,9,'#C6D2E2',3)+R(13,13,22,31,'#EA580C',5)+R(13,20,22,5,'#FDBA74',0)+P('M35 22H40V35H35','none',N,3),
'toaster':R(13,5,10,16,'#E3A857',3)+R(26,5,10,16,'#E3A857',3)+R(5,15,38,24,'#C6D2E2',7)+R(5,32,38,7,'#8FA1BA',3)+R(10,18,28,3,N,1)+f'<circle cx="34" cy="28" r="3" fill="#EA580C"/>'+R(9,39,6,3,N,1)+R(33,39,6,3,N,1),
'tray':E(24,31,21,8,'#8FA1BA')+E(24,29,21,8,'#DDE6F0')+E(24,29,15,5,'#C6D2E2')+P('M15 15H27V22Q27 28 21 28T15 22Z','#EA580C')+P('M27 17H31V22H27','none','#EA580C',2.2)+P('M19 11Q17 8 19 5M24 11Q22 8 24 5','none','#8FA1BA',1.8),
'dishes':f'<circle cx="25" cy="24" r="14" fill="#fff"/><circle cx="25" cy="24" r="14" fill="none" stroke="#7DD3FC" stroke-width="3"/><circle cx="25" cy="24" r="7" fill="#E0F2FE"/>'+P('M5 9V17M8 9V41M11 9V17M5 17H11','none','#7588A3',2.4)+P('M43 41V9Q38 14 40 26H43','#7588A3','#7588A3',2),
'ext':P('M31 30Q44 30 42 19T30 9H26','none',N,3)+R(18,5,9,8,N,2)+P('M18 7.5H13M18 11H13','none','#8FA1BA',2)+R(3,23,31,14,'#fff',4)+R(3,34,31,4,'#A9B8CC',2)+''.join(f'<circle cx="{x}" cy="29" r="3.6" fill="#24324F"/>' for x in (9,18.5,28)),
'bag':P('M20 13Q12 5 16 4T24 9Q28 2 32 4T28 13Z','#4B5B78')+P('M20 13H28Q30 18 36 22Q44 28 42 37Q41 44 33 44H15Q7 44 6 37Q4 28 12 22Q18 18 20 13Z','#33415C')+R(18,11.5,12,4,'#EA580C',2)+P('M14 27Q10 32 12 38M21 21Q19 24 18 27M31 24Q36 28 36 33','none','#8FA1BA',2.2),
'paper':R(13,5,26,34,'#A9B8CC',2)+R(9,9,26,34,'#fff',2)+P('M14 17H30M14 23H30M14 29H30M14 35H24','none','#8FA1BA',2),
'fairy':P('M15 19Q15 15 20 14H28Q33 15 33 19V40Q33 44 29 44H19Q15 44 15 40Z','#22C55E')+R(20,8,8,7,'#EA580C',1)+R(22,3,4,6,'#FDBA74',1)+R(15,24,18,11,'#fff',1)+f'<circle cx="24" cy="29.5" r="3.5" fill="#38BDF8"/><circle cx="39" cy="12" r="3" fill="#BAE6FD"/><circle cx="36" cy="5.5" r="2" fill="#BAE6FD"/>',
'sponge':R(5,15,38,22,'#FACC15',5)+P('M5 20Q5 13 11 13H37Q43 13 43 20V21H5Z','#16A34A')+E(14,29,2.6,2,'#CA9A04')+E(25,31,3,2.2,'#CA9A04')+E(35,27,2.4,1.8,'#CA9A04'),
'napkin':P('M14 24Q17 6 24 13Q31 4 34 24Z','#fff')+P('M24 13V23','none','#C6D2E2',1.8)+R(6,22,36,20,'#0EA5E9',4)+E(24,24,12,3.2,'#0C4A6E')+P('M12 34H36','none','#7DD3FC',2.4),
'towel':R(12,9,22,32,'#fff',2)+E(23,41,11,3.5,'#DDE6F0')+P('M34 12H42V36L39 34L37 37L34 35Z','#E8EEF5')+E(23,9,11,4.5,'#DDE6F0')+E(23,9,4,1.8,'#B08457')+P('M13 20H33M13 30H33','none','#7DD3FC',1.8),
}
G=(('Экран',(('tv','ТВ'),('board','Тақта'),('-marker','Маркер'),('-cloth','Тряпка'),('hdmi','HDMI'),('adapter','Переходник'))),
('Жабдық',(('table','Сехба'),('boiler','Бойлер'),('thermos','Термос (4 л)'),('toaster','Тостер'),('tray','Поднос'),('dishes','Ыдыс-аяқ'),('ext','Удлинитель'))),
('Хозтовар',(('paper','Бумага'),('fairy','Фейри'),('sponge','Губка'),('bag','Пакет (қоқыс пакеті)'),('napkin','Салфетка'),('towel','Бумажные полотенца'))))
def group(t,items,cls=''):
    return f'<section class="{cls}"><h2>{t}</h2><ul>'+''.join(f'<li{" class=sub" if k[0]=="-" else ""}><svg viewBox="-3 -3 54 54">{I[k.strip("-")]}</svg>{n}</li>' for k,n in items)+'</ul></section>'
open('html/tizim-zattar.html','w',encoding='utf-8').write('''<!DOCTYPE html><html lang="kk"><head><meta charset="utf-8"><title>Семинарға керек заттар</title><style>
@page{size:210mm 297mm;margin:0}*{box-sizing:border-box;margin:0;padding:0}html{overflow:hidden;background:#0C1529}html,body{width:210mm;height:296.7mm}
body{position:relative;overflow:hidden;background:#0C1529;color:#fff;font-family:"Inter Display",Inter,sans-serif;-webkit-print-color-adjust:exact}
img{position:absolute;width:112mm;right:-38mm;top:-42mm}
h1{position:absolute;left:16mm;top:15mm;font-weight:900;font-size:19mm;line-height:.98;letter-spacing:-.015em}
section{position:absolute;left:16mm}h2{font-weight:800;font-size:8.6mm;line-height:1;color:#FF7A2F;letter-spacing:-.01em;margin-bottom:4.5mm}
ul{list-style:none}li{display:flex;align-items:center;height:14.6mm;font-weight:600;font-size:8.2mm;letter-spacing:-.01em;white-space:nowrap}
li svg{width:11.5mm;height:11.5mm;margin-right:4mm;flex:none;filter:drop-shadow(.35mm 0 0 #fff) drop-shadow(-.35mm 0 0 #fff) drop-shadow(0 .35mm 0 #fff) drop-shadow(0 -.35mm 0 #fff)}
li.sub{margin-left:15.5mm;height:11.6mm;font-size:6.6mm;color:#CFE3F5}li.sub svg{width:9mm;height:9mm;margin-right:3mm}
.g0,.g1{top:72mm}.g1{left:94mm}.g2{top:215mm}.g2 ul{columns:2;width:156mm;column-gap:0}
</style></head><body data-w="210" data-h="297"><img src="../ice.jpg"><h1>Семинарға<br>керек заттар</h1>'''+''.join(group(t,i,f'g{n}') for n,(t,i) in enumerate(G))+'</body></html>')
