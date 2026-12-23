// html/*.html → *.pdf (1:1) және *-preview.png; мәтіннің жиекке не бір-біріне тимеуін тексереді
const {chromium}=require('playwright'),fs=require('fs');(async()=>{const b=await chromium.launch(),mm=96/25.4;
for(const f of fs.readdirSync(__dirname+'/html')){const n=f.replace('.html','');const p=await b.newPage();await p.goto('file://'+__dirname+'/html/'+f);
const {w,h}=await p.evaluate(()=>({w:+document.body.dataset.w,h:+document.body.dataset.h}));
await p.evaluate(()=>document.fonts.ready);
await p.pdf({path:__dirname+'/'+n+'.pdf',preferCSSPageSize:true,printBackground:true});
const c=await b.newContext({viewport:{width:Math.ceil(w*mm),height:Math.ceil(h*mm)},deviceScaleFactor:Math.min(3,1800/(Math.min(w,h)*mm))}),q=await c.newPage();
await q.goto('file://'+__dirname+'/html/'+f);await q.evaluate(()=>document.fonts.ready);
console.log(n,await q.evaluate(()=>{const m=96/25.4,B=[...document.querySelectorAll('h1,.d,.p,li b,li span')].map(e=>{const r=document.createRange();r.selectNodeContents(e);const x=r.getBoundingClientRect();return [e.textContent.slice(0,14),x.left/m,x.top/m,x.right/m,x.bottom/m]}),W=+document.body.dataset.w,H=+document.body.dataset.h,o=[],s=Math.min(W,H)*.04;
for(const a of B){if(a[1]<s||a[3]>W-s||a[4]>H-s)o.push('ЖИЕК '+a.map(v=>v.toFixed?Math.round(v):v));for(const c of B)if(a!==c&&a[2]<c[2]&&a[4]-c[2]>s*.12&&a[1]<c[3]&&c[1]<a[3])o.push('ҚАБАТ '+a[0]+'/'+c[0])}return o.join('; ')||'OK'}));
await q.screenshot({path:__dirname+'/'+n+'-preview.png'});await c.close();await p.close()}await b.close()})()
