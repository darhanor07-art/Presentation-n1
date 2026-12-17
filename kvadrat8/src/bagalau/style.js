// CSS .bg-app астында ғана. "12u" = 12 дизайн-пиксель (1920x1080 бойынша), --u арқылы масштабталады.
const RAW = String.raw`
.bg-app{position:relative;width:100%;height:100%;overflow:hidden;display:flex;flex-direction:column;--u:1px;
  font-family:'Inter',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#2B1B5E;background-color:#EFE8FB;
  background-image:linear-gradient(#CBB9EE 1.5px,transparent 1.5px),linear-gradient(90deg,#CBB9EE 1.5px,transparent 1.5px),linear-gradient(#DCCFF5 1px,transparent 1px),linear-gradient(90deg,#DCCFF5 1px,transparent 1px);
  background-size:120u 120u,120u 120u,24u 24u,24u 24u;
  -webkit-user-select:none;user-select:none;touch-action:manipulation;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;outline:none;line-height:1.15}
.bg-app *,.bg-app *::before,.bg-app *::after{box-sizing:border-box}
:where(.bg-app) button{font:inherit;color:inherit;border:0;background:none;padding:0;margin:0;cursor:pointer;touch-action:manipulation}
.bg-app svg{display:block}
.bg-app [hidden]{display:none!important}

/* ── жоғарғы жолақ ── */
.bg-top{position:relative;z-index:6;flex:0 0 auto;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10u 26u;padding:12u 28u 12u 32u;
  background:rgba(255,249,238,.94);border-bottom:4u solid #D8C9F3;box-shadow:0 6u 0 rgba(107,75,216,.08)}
.bg-hasclose .bg-top{padding-right:130u}
.bg-brand{display:flex;align-items:center;gap:18u;min-width:0}
.bg-logo{flex:0 0 auto;width:78u;height:78u}
.bg-brandtxt{display:flex;flex-direction:column;gap:9u;min-width:0}
.bg-title{margin:0;font-weight:800;font-size:44u;letter-spacing:-.01em;color:#2B1B5E;white-space:nowrap}
.bg-chips{display:flex;gap:10u;flex-wrap:wrap}
.bg-chip{font-weight:700;font-size:23u;padding:9u 20u;border-radius:999px;background:#E6DBFA;color:#6B5AA6;white-space:nowrap;transition:background .2s,color .2s,transform .2s}
.bg-chip.bg-on{background:#6B4BD8;color:#fff;transform:scale(1.05);box-shadow:0 4u 0 #4B33A8}
.bg-chip.bg-off{opacity:.45;text-decoration:line-through}
.bg-groups{display:flex;align-items:flex-start;gap:26u;padding:6u 14u;border-radius:30u}
.bg-groups.bg-pulse{animation:bg-pulse .9s ease-in-out 2}
@keyframes bg-pulse{0%,100%{background:rgba(240,84,92,0);transform:scale(1)}30%{background:rgba(240,84,92,.2);transform:scale(1.07)}60%{background:rgba(240,84,92,.08);transform:scale(1.02)}}
.bg-gbtn{position:relative;display:flex;flex-direction:column;align-items:center;gap:6u;min-width:112u;transition:transform .25s cubic-bezier(.3,1.6,.5,1)}
.bg-gav{position:relative;width:110u;height:110u;border-radius:50%;background:#fff;border:5u solid #fff;box-shadow:0 5u 0 rgba(107,75,216,.25),0 0 0 3u #D8C9F3;transition:box-shadow .2s}
.bg-gav img{display:block;width:100%;height:100%;border-radius:50%}
.bg-gname{font-weight:700;font-size:23u;color:#5B4B9A}
.bg-gbtn.bg-on{transform:scale(1.08)}
.bg-gbtn.bg-on .bg-gav{box-shadow:0 0 0 8u #6B4BD8,0 8u 0 8u rgba(75,51,168,.35)}
.bg-gbtn.bg-on .bg-gname{color:#4B33A8}
.bg-gck{position:absolute;right:-6u;top:-6u;width:44u;height:44u;border-radius:50%;background:#6B4BD8;border:4u solid #fff;padding:6u;transform:scale(0);transition:transform .25s cubic-bezier(.3,1.8,.5,1)}
.bg-gbtn.bg-on .bg-gck{transform:scale(1)}
.bg-tools{display:flex;align-items:center;gap:14u}
.bg-iconbtn{width:84u;height:84u;border-radius:50%;background:#fff;color:#6B4BD8;padding:15u;border:4u solid #D8C9F3;box-shadow:0 5u 0 rgba(107,75,216,.2)}
.bg-iconbtn:active{transform:translateY(3u)}
.bg-close{position:absolute;right:26u;top:20u;width:92u;height:92u;border-radius:50%;background:#F0545C;color:#fff;padding:24u;border:5u solid #fff;box-shadow:0 6u 0 #B83A42,0 10u 24u rgba(0,0,0,.25);z-index:30}
.bg-close:active{transform:translateY(3u)}

/* ── көріністер ── */
.bg-main{position:relative;flex:1 1 0;min-height:0}
.bg-view{position:absolute;inset:0;display:none}
.bg-view.bg-on{display:flex;animation:bg-in .4s ease both}
@keyframes bg-in{from{opacity:0;transform:translateY(14u)}to{opacity:1;transform:none}}

/* 1-қадам */
.bg-s1{flex-direction:column;padding:10u 34u 112u}
.bg-head{flex:0 0 auto;text-align:center;padding:6u 0 12u}
.bg-h1{margin:0;font-weight:800;font-size:60u;letter-spacing:-.015em;color:#2B1B5E}
.bg-sub{font-family:'Caveat','Inter',cursive;font-weight:700;font-size:48u;color:#6B4BD8;line-height:1;margin-top:2u}
.bg-cards{flex:1 1 0;min-height:0;display:grid;grid-template-columns:repeat(3,1fr);gap:32u}
.bg-card{position:relative;display:flex;flex-direction:column;min-height:0;background:#FFF9EE;border-radius:36u;border:4u solid var(--c);box-shadow:0 12u 0 var(--cd),0 22u 34u rgba(43,27,94,.18);cursor:pointer;overflow:hidden;will-change:transform}
.bg-card:active{transform:translateY(4u)}
.bg-band{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:12u;height:104u;padding:0 26u 0 34u;background:var(--c);color:#fff;grid-area:band}
.bg-lab{font-family:'JetBrains Mono','Inter',monospace;font-weight:700;font-size:70u;letter-spacing:-.02em;white-space:nowrap;text-shadow:0 3u 0 rgba(0,0,0,.14)}
.bg-badge{min-width:68u;height:68u;padding:0 14u;border-radius:34u;background:#fff;color:var(--cd);font-weight:800;font-size:42u;display:flex;align-items:center;justify-content:center;box-shadow:0 4u 0 rgba(0,0,0,.18)}
.bg-plane{flex:0 0 auto;padding:16u 22u 4u;grid-area:plane}
.bg-plane svg{width:100%;height:auto}
.bg-cardbody{flex:1 1 0;min-height:0;display:flex;flex-direction:column;grid-area:body}
.bg-cap{flex:0 0 auto;font-weight:700;font-size:29u;line-height:1.22;text-align:center;padding:8u 24u 4u;color:#2B1B5E}
.bg-jar{position:relative;flex:1 1 0;min-height:96u;margin:6u 22u 22u;border-radius:30u;border:4u dashed var(--c);background:color-mix(in srgb,var(--c) 11%,transparent);display:flex;flex-wrap:wrap;align-content:flex-end;justify-content:center;padding:6u 10u;overflow:hidden}
.bg-jar:empty::after{content:'';position:absolute;left:50%;top:50%;width:46u;height:46u;margin:-23u 0 0 -23u;border-radius:50%;border:5u dotted var(--c);opacity:.45}
.bg-st{display:block;height:var(--h);width:auto;margin:calc(var(--h)*-.07) calc(var(--h)*-.1);transform:rotate(var(--r));pointer-events:none;-webkit-user-drag:none}
@keyframes bg-draw{to{stroke-dashoffset:0}}
.bg-chalk{stroke-dasharray:1;stroke-dashoffset:1;animation:bg-draw 1.5s .25s cubic-bezier(.4,0,.2,1) forwards}
.bg-chalk2{animation-delay:.3s}
.bg-rootglow{transform-box:fill-box;transform-origin:center;animation:bg-rp 1.4s ease-in-out infinite}
@keyframes bg-rp{0%,100%{transform:scale(.8);opacity:.45}50%{transform:scale(1.35);opacity:.12}}

/* 2-қадам */
.bg-s2{flex-direction:column;background:radial-gradient(ellipse at 20% 50%,#34206B 0%,#1B1035 62%);color:#fff}
.bg-stars{position:absolute;inset:0;width:100%;height:100%}
.bg-s2head{position:relative;flex:0 0 auto;text-align:center;padding:12u 20u 0;z-index:2}
.bg-s2head .bg-h1{color:#fff;font-size:56u}
.bg-s2head .bg-sub{color:#FFD76B;font-size:44u}
.bg-solar{position:relative;flex:1 1 0;min-height:0;z-index:1}
.bg-stage{position:absolute;left:50%;top:50%;transform-origin:center center}
.bg-orbits{position:absolute;left:0;top:0;pointer-events:none}
.bg-sunwrap{position:absolute;pointer-events:none}
.bg-sunglow{position:absolute;border-radius:50%;background:radial-gradient(circle,rgba(255,196,60,.75) 0%,rgba(255,140,30,.35) 38%,rgba(255,120,20,0) 68%)}
.bg-pl{position:absolute;display:flex;flex-direction:column;align-items:center;cursor:pointer;will-change:transform}
.bg-pl:active .bg-orb{transform:scale(.94)}
.bg-pl.bg-pop{animation:bg-plpop .5s ease}
@keyframes bg-plpop{0%{transform:scale(1)}30%{transform:scale(1.12)}100%{transform:scale(1)}}
.bg-plbody{position:relative;flex:0 0 auto}
.bg-orb{position:absolute;inset:0;border-radius:50%;overflow:hidden;background:#222;transition:transform .2s;box-shadow:0 0 36px rgba(255,255,255,.14)}
.bg-tex{position:absolute;left:-25%;top:-25%;width:150%;height:150%;background-image:var(--t);background-size:auto 100%;background-position:center;background-repeat:no-repeat;animation:bg-spin 16s ease-in-out infinite alternate}
@keyframes bg-spin{from{transform:translateX(-13%)}to{transform:translateX(13%)}}
.bg-shade{position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at 32% 30%,rgba(255,255,255,.34) 0%,rgba(255,255,255,0) 38%),radial-gradient(circle at 62% 60%,rgba(0,0,0,0) 42%,rgba(8,4,30,.72) 100%);box-shadow:inset 0 0 0 2px rgba(255,255,255,.08)}
.bg-sun .bg-shade{background:radial-gradient(circle at 40% 38%,rgba(255,255,255,.18) 0%,rgba(255,255,255,0) 40%),radial-gradient(circle at 50% 50%,rgba(0,0,0,0) 55%,rgba(160,40,0,.55) 100%)}
.bg-ringw{position:absolute;left:50%;top:50%;width:0;height:0;transform:rotate(-17deg);pointer-events:none}
.bg-ring{position:absolute;border-radius:50%;border:14px solid rgba(232,208,150,.85);box-shadow:0 0 0 5px rgba(160,120,60,.35),inset 0 0 0 5px rgba(160,120,60,.35)}
.bg-ring.bg-front{clip-path:inset(50% 0 0 0)}
.bg-plabel{flex:0 0 auto;text-align:center;margin-top:34px;width:330px;text-shadow:0 2px 10px rgba(10,4,40,.9),0 0 4px rgba(10,4,40,.9)}
.bg-plabel b{display:block;font-weight:800;font-size:36px;color:#fff;letter-spacing:.01em}
.bg-plabel span{display:block;font-weight:600;font-size:25px;line-height:1.15;color:#E4D8FF;margin-top:3px}
.bg-plbadge{position:absolute;min-width:50px;height:50px;padding:0 12px;border-radius:25px;background:#FFD76B;color:#3A2400;font-weight:800;font-size:30px;display:flex;align-items:center;justify-content:center;border:4px solid #fff;box-shadow:0 4px 0 rgba(0,0,0,.25);z-index:5;transform:scale(0);transition:transform .3s cubic-bezier(.3,1.8,.5,1)}
.bg-plbadge.bg-has{transform:scale(1)}
.bg-cluster{position:absolute;left:50%;top:0;width:0;height:0;pointer-events:none;z-index:4}
.bg-cluster .bg-st{position:absolute;margin:0;height:var(--h);left:var(--x);top:var(--y)}
.bg-skip{position:absolute;right:30u;top:16u;z-index:3;display:flex;align-items:center;gap:12u;padding:16u 26u;border-radius:999px;background:rgba(255,255,255,.14);color:#E4D8FF;font-weight:700;font-size:26u;border:3u solid rgba(255,255,255,.25)}
.bg-skip svg{width:30u;height:30u}

/* нәтиже */
.bg-s3{flex-direction:column;padding:16u 34u 22u;gap:16u;overflow:auto}
.bg-verdict{flex:0 0 auto;display:flex;align-items:center;gap:26u;padding:16u 30u;border-radius:30u;color:#fff;background:var(--vc,#6B4BD8);box-shadow:0 8u 0 var(--vd,#4B33A8)}
.bg-vtxt{flex:1 1 auto;font-weight:800;font-size:44u;line-height:1.12;text-shadow:0 3u 0 rgba(0,0,0,.14)}
.bg-vtot{display:block;font-weight:600;font-size:25u;opacity:.92;margin-top:5u;text-shadow:none}
.bg-print{flex:0 0 auto;display:flex;align-items:center;gap:14u;padding:18u 30u;border-radius:999px;background:#fff;color:#4B33A8;font-weight:800;font-size:28u;box-shadow:0 5u 0 rgba(0,0,0,.2)}
.bg-print svg{width:36u;height:36u}
.bg-panels{flex:1 0 auto;display:grid;grid-template-columns:1.25fr 1fr;gap:20u;min-height:0}
.bg-panel{background:#FFF9EE;border-radius:30u;border:4u solid #D8C9F3;padding:16u 22u 18u;box-shadow:0 8u 0 rgba(107,75,216,.12);display:flex;flex-direction:column;gap:10u}
.bg-ph{margin:0;font-weight:800;font-size:30u;color:#4B33A8}
.bg-brow{display:flex;align-items:center;gap:16u}
.bg-bchip{flex:0 0 auto;width:150u;text-align:center;padding:10u 0;border-radius:18u;background:var(--c);color:#fff;font-family:'JetBrains Mono','Inter',monospace;font-weight:700;font-size:34u}
.bg-btrack{position:relative;flex:1 1 auto;height:76u;border-radius:22u;background:#EFE8FB;overflow:hidden;box-shadow:inset 0 0 0 3u #E0D4F6}
.bg-bfill{position:absolute;left:0;top:0;bottom:0;border-radius:22u;background:linear-gradient(90deg,var(--c),color-mix(in srgb,var(--c) 55%,#fff));display:flex;align-items:center;padding-left:6u;overflow:hidden;transition:width .6s cubic-bezier(.3,1.2,.5,1)}
.bg-bst{position:absolute;inset:0;display:flex;flex-wrap:wrap;align-content:center;justify-content:flex-start;padding:3u 8u;overflow:hidden}
.bg-bst .bg-st{flex:0 0 auto}
.bg-bnum{flex:0 0 auto;width:96u;text-align:right;font-weight:800;font-size:46u;color:var(--cd)}
.bg-bnum small{display:block;font-size:20u;font-weight:700;color:#6B5AA6}
.bg-gt{display:grid;grid-template-columns:minmax(0,1.5fr) repeat(3,1fr);gap:8u 10u;align-items:center}
.bg-gth{text-align:center;padding:6u 0;border-radius:14u;background:var(--c);color:#fff;font-family:'JetBrains Mono','Inter',monospace;font-weight:700;font-size:26u}
.bg-gtn{display:flex;align-items:center;gap:12u;font-weight:700;font-size:26u;min-width:0}
.bg-gtn img{width:56u;height:56u;border-radius:50%;flex:0 0 auto;box-shadow:0 0 0 3u #fff,0 0 0 5u #D8C9F3}
.bg-gtc{text-align:center;padding:8u 0;border-radius:14u;background:#fff;font-weight:800;font-size:34u;box-shadow:inset 0 0 0 3u #EFE8FB}
.bg-gtc.bg-z{color:#B8AAD8;font-weight:600}
.bg-prow{display:flex;align-items:center;gap:14u}
.bg-pmini{position:relative;flex:0 0 auto;width:58u;height:58u;border-radius:50%;overflow:hidden;background:#222 var(--t) center/auto 100% no-repeat;box-shadow:0 3u 0 rgba(0,0,0,.2)}
.bg-pmini::after{content:'';position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at 34% 30%,rgba(255,255,255,.3),transparent 40%),radial-gradient(circle at 62% 60%,transparent 45%,rgba(8,4,30,.55))}
.bg-pn{flex:0 0 auto;width:150u;min-width:0}
.bg-pn b{display:block;font-weight:800;font-size:26u}
.bg-pn span{display:block;font-weight:600;font-size:17u;color:#6B5AA6;line-height:1.1}
.bg-ptrack{flex:1 1 auto;height:30u;border-radius:15u;background:#EFE8FB;overflow:hidden}
.bg-pfill{height:100%;border-radius:15u;background:linear-gradient(90deg,#6B4BD8,#A98BF5);transition:width .6s cubic-bezier(.3,1.2,.5,1)}
.bg-pc{flex:0 0 auto;width:56u;text-align:right;font-weight:800;font-size:34u;color:#4B33A8}

/* сырғымалы эффектілер */
.bg-fx{position:absolute;inset:0;pointer-events:none;z-index:20;overflow:hidden}
.bg-fx>*{position:absolute;left:0;top:0;will-change:transform,opacity}
.bg-toast{position:absolute;left:50%;bottom:16u;z-index:25;max-width:92%;padding:12u 44u;border-radius:999px;font-weight:800;font-size:40u;text-align:center;color:#fff;background:#6B4BD8;box-shadow:0 8u 0 rgba(0,0,0,.22),0 18u 40u rgba(0,0,0,.25);pointer-events:none;opacity:0;transform:translate(-50%,40u)}
.bg-toast.bg-pos{background:#2FBF71}.bg-toast.bg-zero{background:#E9A21A}.bg-toast.bg-neg{background:#F0545C}.bg-toast.bg-warn{background:#F0545C}
.bg-toast.bg-show{opacity:1;transform:translate(-50%,0);transition:transform .35s cubic-bezier(.3,1.6,.5,1),opacity .2s}

/* мұғалім мәзірі */
.bg-menu{position:absolute;right:26u;top:170u;z-index:40;width:560u;padding:18u;border-radius:30u;background:#fff;border:4u solid #D8C9F3;box-shadow:0 12u 0 rgba(107,75,216,.16),0 26u 50u rgba(43,27,94,.3);display:flex;flex-direction:column;gap:10u;animation:bg-in .22s ease both}
.bg-mi{display:flex;align-items:center;gap:20u;min-height:76u;padding:8u 22u;border-radius:22u;background:#F5F0FD;font-weight:700;font-size:28u;text-align:left}
.bg-mi:active{background:#E6DBFA}
.bg-mi svg{width:40u;height:40u;flex:0 0 auto;color:#6B4BD8}
.bg-mi span{flex:1 1 auto}
.bg-mi.bg-danger svg{color:#F0545C}
.bg-sw{flex:0 0 auto;width:72u;height:40u;border-radius:20u;background:#CFC4EA;position:relative;transition:background .2s}
.bg-sw::after{content:'';position:absolute;left:4u;top:4u;width:32u;height:32u;border-radius:50%;background:#fff;box-shadow:0 2u 0 rgba(0,0,0,.2);transition:transform .2s}
.bg-sw.bg-on{background:#2FBF71}.bg-sw.bg-on::after{transform:translateX(32u)}
.bg-modal{position:absolute;inset:0;z-index:50;background:rgba(27,16,53,.62);display:flex;align-items:center;justify-content:center;animation:bg-in .2s ease both}
.bg-mbox{width:min(900u,92%);padding:44u 48u 40u;border-radius:40u;background:#FFF9EE;text-align:center;border:5u solid #D8C9F3;box-shadow:0 14u 0 rgba(107,75,216,.2)}
.bg-mq{font-weight:800;font-size:46u;line-height:1.15;margin-bottom:34u}
.bg-mq small{display:block;font-size:28u;font-weight:600;color:#6B5AA6;margin-top:10u}
.bg-mbtns{display:flex;gap:26u;justify-content:center}
.bg-mb{min-width:300u;min-height:120u;padding:0 30u;border-radius:30u;font-weight:800;font-size:40u;color:#fff;box-shadow:0 8u 0 rgba(0,0,0,.2)}
.bg-mb:active{transform:translateY(4u)}
.bg-mb.bg-yes{background:#F0545C}.bg-mb.bg-no{background:#6B4BD8}

/* тік экран (портрет) және шағын экрандар */
.bg-portrait .bg-brand{flex:1 1 100%}
.bg-portrait .bg-groups{flex:1 1 auto;justify-content:center}
.bg-portrait .bg-tools{position:absolute;right:20u;top:14u}
.bg-portrait.bg-hasclose .bg-tools{right:150u}
.bg-portrait .bg-top{padding-right:200u}
.bg-portrait .bg-h1{font-size:50u}
.bg-portrait .bg-sub{font-size:42u}
.bg-portrait .bg-s1{padding:8u 22u 104u}
.bg-portrait .bg-cards{grid-template-columns:1fr;grid-template-rows:repeat(3,1fr);gap:22u}
.bg-portrait .bg-card{display:grid;grid-template-columns:46% 1fr;grid-template-rows:auto 1fr;grid-template-areas:"band band" "plane body"}
.bg-portrait .bg-band{height:76u}
.bg-portrait .bg-lab{font-size:56u}
.bg-portrait .bg-badge{height:56u;min-width:56u;font-size:34u}
.bg-portrait .bg-plane{position:relative;padding:0;min-height:0}
.bg-portrait .bg-plane svg{position:absolute;left:14u;top:8u;width:calc(100% - 20u);height:calc(100% - 14u)}
.bg-portrait .bg-cap{font-size:25u;padding:8u 16u 2u}
.bg-portrait .bg-jar{margin:4u 14u 14u}
.bg-portrait .bg-panels{grid-template-columns:1fr}
.bg-portrait .bg-vtxt{font-size:36u}
.bg-portrait .bg-menu{top:120u}
.bg-portrait .bg-s3{padding:12u 22u 18u}
.bg-portrait .bg-verdict{flex-wrap:wrap}
.bg-portrait .bg-print{padding:14u 24u}

@media print{
  .bg-app{position:static!important;height:auto!important;overflow:visible!important;background:#fff!important;color:#000!important;display:block}
  .bg-top,.bg-s1,.bg-s2,.bg-fx,.bg-toast,.bg-menu,.bg-modal,.bg-close,.bg-print{display:none!important}
  .bg-main{position:static}
  .bg-view.bg-s3{display:flex!important;position:static!important;animation:none!important;padding:0}
  .bg-verdict,.bg-panel,.bg-bchip,.bg-gth,.bg-bfill,.bg-pfill{-webkit-print-color-adjust:exact;print-color-adjust:exact;box-shadow:none!important}
  .bg-panel{background:#fff!important;border:2px solid #999}
}
@media (prefers-reduced-motion:reduce){.bg-tex{animation:none}.bg-chalk{animation-duration:.01s;animation-delay:0s}.bg-rootglow{animation:none}}
`;
export const CSS = RAW.replace(/(-?(?:\d+\.?\d*|\.\d+))u(?![\w-])/g, 'calc(var(--u)*$1)');
