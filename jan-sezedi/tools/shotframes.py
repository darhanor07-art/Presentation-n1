import json,sys
tl=json.load(open('/home/user/Presentation-n1/jan-sezedi/src/timeline.json'))
out=[]
for s in tl['shots']:
    f0=round(s['t0']*30); f1=round(s['t1']*30)-1
    out+= [f0+2,(f0+f1)//2,f1-2]
print(' '.join(map(str,out)))
