const {chromium}=require('playwright');(async()=>{const [src='banner.html',out='winter-camp']=process.argv.slice(2);const b=await chromium.launch();const mm=96/25.4;
const p=await b.newPage({viewport:{width:Math.ceil(810*mm),height:Math.ceil(1810*mm)},deviceScaleFactor:.5});
await p.goto('file://'+__dirname+'/'+src);await p.evaluate(()=>document.fonts.ready);
// мәтін шеттен кемінде 50 мм (55 мм кесу шетімен) ішке ме
console.log(await p.evaluate(()=>[...document.querySelectorAll('h1,b,.when span,li span')].map(e=>{const r=document.createRange();r.selectNodeContents(e);const q=r.getBoundingClientRect(),m=96/25.4;return e.textContent.slice(0,22)+' | '+[q.left,q.right,q.bottom].map(v=>Math.round(v/m)).join(' ')+(q.right/m>755||q.bottom/m>1755?'  !!!':'')}).join('\n')));
await p.screenshot({path:out+'-preview.png'});await p.pdf({path:out+'-80x180.pdf',preferCSSPageSize:true,printBackground:true});await b.close()})()
