/* =====================================================================
   DECK — басқару, мәтін қозғалысы, 3D жапсырмалар, баяндамашы жазбасы (N), өңдеу (E · Ctrl+S).
   Мәтін де, сахна да бір уақыттан есептеледі: t = 0 — камера орнына жеткен сәт.
   ===================================================================== */
(() => {
const X = NZ, {clamp, lerp, E, rng} = X, {max, min, floor, abs} = Math;
const QS = new URLSearchParams(location.search), STATIC = QS.get('static') === '1', $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const stage = $('#deckStage'), slides = $$('.slide'), N = slides.length, NOTES = JSON.parse($('#notes-data').textContent);
if (QS.get('bet') === '0') X.NOFACE = true;

/* ---------------------------------------------------------------- мәтінді дайындау */
// жыртылған қағаз жиегі: әр қағаздікі бөлек, бірақ тұрақты
const torn = (el, sd) => { const r = rng(sd), p = [], n = 26, w = el.offsetWidth, h = el.offsetHeight, q = (a, k) => `${a[0].toFixed(1)}px ${a[1].toFixed(1)}px`; const J = () => r() * 3.2; for (let i = 0; i <= n; i++) p.push([w * i / n, J()]); for (let i = 1; i <= 8; i++) p.push([w - J(), h * i / 9]); for (let i = n * 2; i >= 0; i--) p.push([w * i / (n * 2), h - 1 - r() * 8.5]); for (let i = 8; i > 0; i--) p.push([J(), h * i / 9]); $('.pp', el).style.clipPath = `polygon(${p.map(q).join(',')})`; };
const split = el => { const walk = n => { [...n.childNodes].forEach(c => { if (c.nodeType === 3) { const f = document.createDocumentFragment(); c.textContent.split(/(\s+)/).forEach(w => { if (!w) return; if (/^\s+$/.test(w)) f.append(w); else { const s = document.createElement('span'); s.className = 'w'; s.textContent = w; f.append(s); } }); c.replaceWith(f); } else if (c.nodeType === 1 && c.tagName !== 'BR') walk(c); }); }; walk(el); return $$('.w', el); };
const items = slides.map((s, i) => [...s.children].map((el, k) => { const d = el.dataset, o = {el, at: +(d.at || 0), out: d.out ? +d.out : null, an: d.an || 'up', d: +(d.d || .75), pin: d.pin, dx: +(d.dx || 0), dy: +(d.dy || 0), rot: +(d.rot || 0), last: ''}; if (o.an === 'words') { o.html = el.innerHTML; o.ws = split(el); } if (o.an === 'count') { o.a = +d.from; o.b = +d.to; } if (d.hot) o.hot = d.hot.split(',').map(Number); if (el.classList.contains('q')) { const pp = document.createElement('div'); pp.className = 'pp'; el.prepend(pp); torn(el, i * 31 + k * 7 + 3); } return o; }));
const put = (o, tr, op) => { const k = tr + '|' + op; if (k === o.last) return; o.last = k; o.el.style.transform = tr; o.el.style.opacity = op; };
const txt = (i, t, fade) => items[i].forEach(o => { let u = clamp((t - o.at) / o.d), g = o.out === null ? 1 : 1 - clamp((t - o.out) / .45); g *= fade; if (X.instant) { u = t >= o.at ? 1 : 0; } const r = o.rot ? ` rotate(${o.rot}deg)` : '';
  if (o.pin) { const p = X.pin(i, o.pin); if (!p || u <= 0 || g <= 0) return put(o, 'scale(0)', 0); const a = o.el.dataset.a || 'b', ax = a === 'l' ? '0' : a === 'r' ? '-100%' : '-50%', ay = a === 't' ? '0' : a === 'b' ? '-100%' : '-50%', s = E.oBack(u); return put(o, `translate(${(p[0] + o.dx).toFixed(1)}px,${(p[1] + o.dy).toFixed(1)}px) translate(${ax},${ay}) scale(${(.6 + .4 * s).toFixed(3)})`, (min(1, u * 2.4) * g).toFixed(3)); }
  if (o.an === 'words') { const n = o.ws.length, st = min(.075, 1.1 / n); o.ws.forEach((w, k) => { const v = X.instant ? (t >= o.at ? 1 : 0) : clamp((t - o.at - k * st) / .62), e = E.o3(v), key = e.toFixed(3); if (w._k !== key) { w._k = key; w.style.transform = e >= 1 ? '' : `translateY(${(34 * (1 - e)).toFixed(1)}px) rotate(${(4 * (1 - e)).toFixed(2)}deg)`; w.style.opacity = key; } }); return put(o, 'none' + r, g.toFixed(3)); }
  if (o.an === 'count') { const v = o.a + (o.b - o.a) * E.io2(u), s = String(Math.round(v)); if (o.el.textContent !== s) o.el.textContent = s; return put(o, 'none', (clamp((t - o.at + .3) / .3) * g).toFixed(3)); }
  if (o.hot) { const n = o.hot.filter(h => t >= h).length; if (o.n !== n) { o.n = n; [...o.el.children].forEach((c, k) => c.classList.toggle('hot', k < n)); } }
  if (o.an === 'slip') { const e = E.o3(u), b = E.oBack(u); return put(o, `translateY(${(-46 * (1 - e)).toFixed(1)}px) rotate(${(o.rot + -5 * (1 - b)).toFixed(2)}deg)`, (min(1, u * 2.2) * g).toFixed(3)); }
  if (o.an === 'pop') { const b = E.oBack(u); return put(o, `scale(${(.55 + .45 * b).toFixed(3)})` + r, (min(1, u * 2.2) * g).toFixed(3)); }
  const e = E.o3(u); put(o, `translateY(${(30 * (1 - e)).toFixed(1)}px)` + r, (e * g).toFixed(3)); });

/* ---------------------------------------------------------------- көрсету */
let cur = -1, from = -1, t0 = 0, tf = 0, res = {lo: [1280, 720], hi: [1920, 1080]}[QS.get('q')] || [1600, 900], k = 1;
const now = () => performance.now() / 1000;
const fit = () => { k = min(innerWidth / 1920, innerHeight / 1080); stage.style.transform = `translate(${(innerWidth - 1920 * k) / 2}px,${(innerHeight - 1080 * k) / 2}px) scale(${k})`; };
const hud = $('#hud'), HP = [[10, 64], [32, 53], [54, 42], [76, 31], [98, 20]], dot = $('circle', hud); let hx = null;
const hudDraw = (i, f) => { const c = X.SC[i].step; hud.classList.toggle('on', c !== undefined); if (c === undefined) return; const p = HP[c], q = [p[0] + 11, p[1] - 9]; hx = hx || q; const e = E.io3(clamp(f)); dot.setAttribute('cx', lerp(hx[0], q[0], e)); dot.setAttribute('cy', lerp(hx[1], q[1], e) - 9 * Math.sin(Math.PI * e) * (hx[0] !== q[0])); if (f >= 1) hx = q; };
// аспаны өзгеретін слайдта мәтін түсі де бірге өзгереді: tone(t) 0 — қара сия, 1 — ақшыл
const tone = (i, t) => { const f = X.SC[i].tone; if (!f) return; const v = f(t), s = slides[i], c = [22, 48, 43].map((a, j) => Math.round(lerp(a, [251, 241, 220][j], v))); s.style.color = `rgb(${c})`; s.classList.toggle('night', v > .5); s.classList.toggle('day', v <= .5); };
// бір кадр: tau — слайд ауысқаннан бері
const frame = (i, tau, fr, tfr, target) => { const t = X.shoot(i, tau, fr, tfr, target), fly = X.ctx.fly; slides.forEach((s, j) => s.classList.toggle('on', j === i || (fly && j === fr && tau < .5))); if (fly && fr >= 0 && tau < .5) txt(fr, tfr + tau, 1 - clamp(tau / .38)); txt(i, t, 1); tone(i, t); if (fly && fr >= 0 && tau < .5) tone(fr, tfr + tau); hudDraw(i, X.tdur(i, fr) ? (tau - .3) / X.tdur(i, fr) : 1); return t; };
const go = i => { if (i < 0 || i >= N || i === cur) return; const t = now(); tf = cur < 0 ? 0 : t - t0 - X.lead(cur, from); from = cur; cur = i; t0 = t; if (!STATIC) { try { history.replaceState(null, '', '#' + (i + 1)); } catch (e) {} } note(); idle(i); };
// келесі сахнаны алдын ала құру (кідіріссіз ауысу үшін)
const idle = i => { const f = () => { for (const j of [i + 1, i - 1]) if (j >= 0 && j < N && !X.SC[j].S) { X.sceneBuild(j); return setTimeout(f, 60); } }; setTimeout(f, 1400); };
let fs = [], pt = 0, drop = 0;
const loop = () => { requestAnimationFrame(loop); const t = now(); frame(cur, t - t0, from, tf); const d = t - pt; pt = t; if (QS.get('q') || t - t0 < 4.5 || d > .5) { fs = []; return; } fs.push(d); if (fs.length > 70) { const a = fs.reduce((x, y) => x + y) / fs.length; fs = []; if (a > .037 && drop < 2) { drop++; res = drop === 1 ? [1280, 720] : [960, 540]; X.setSize(...res); } } };

/* ---------------------------------------------------------------- жазба, өңдеу, сақтау */
const nb = $('#notes'), toast = (m, ms = 2200) => { const e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), ms); };
const note = () => { const n = NOTES[cur]; if (!n) return; nb.innerHTML = `<h3><span>${n.t}</span><span>${n.d || ''}</span></h3>` + n.n.map(p => `<p>${p}</p>`).join('') + (NOTES[cur + 1] ? `<p class="nx">Келесі: ${NOTES[cur + 1].t}</p>` : ''); };
let edit = false, KEY = '';
// түзету браузер жадында мәтіннің нақты нұсқасымен сақталады: презентация жаңарса, ескі түзету жаңа мәтінді жаппайды
const h32 = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
const plain = () => items.forEach(l => l.forEach(o => { if (o.ws) { o.el.innerHTML = o.html; o.ws = []; } }));
const setEdit = v => { edit = v; document.body.classList.toggle('edit', v); if (v) plain(); $$('.ed').forEach(e => e.contentEditable = v ? 'true' : 'inherit'); if (!v) { items.forEach(l => l.forEach(o => { if (o.an === 'words') { o.html = o.el.innerHTML; o.ws = split(o.el); } if (o.el.classList.contains('q')) { o.el.querySelector('.pp').style.clipPath = ''; torn(o.el, 5); } })); store(); } toast(v ? 'Өңдеу режимі: мәтінді басып өзгертіңіз. Ctrl+S – сақтау, E немесе Esc – шығу' : 'Өңдеу аяқталды'); };
const edEls = () => $$('.ed').map(e => { const it = items.flat().find(o => o.el === e); return it && it.ws && it.ws.length ? it.html : e.innerHTML; });
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(edEls())); } catch (e) {} };
const restore = () => { if (STATIC || SAVED) return; try { const a = JSON.parse(localStorage.getItem(KEY) || 'null'), els = $$('.ed'); if (a && a.length === els.length) els.forEach((e, i) => { const it = items.flat().find(o => o.el === e); if (it && it.an === 'words') { if (it.html !== a[i]) { e.innerHTML = it.html = a[i]; it.ws = split(e); } } else if (e.innerHTML !== a[i]) e.innerHTML = a[i]; }); } catch (e) {} };
const SAVED = document.documentElement.dataset.saved === '1';
const save = async () => { const a = edEls(), c = document.documentElement.cloneNode(true); $$('.ed', c).forEach((e, i) => { e.innerHTML = a[i]; e.removeAttribute('contenteditable'); }); $$('.pp', c).forEach(e => e.remove()); $$('.slide', c).forEach(s => { s.classList.remove('on'); [...s.children].forEach(e => { const st = e.dataset.st || ''; e.setAttribute('style', st); }); }); c.dataset.saved = '1'; $('body', c).className = ''; $('#notes', c).className = ''; $('#notes', c).innerHTML = ''; $('#toast', c).className = ''; $('#loader', c).className = ''; $('#deckStage', c).removeAttribute('style'); const html = '<!DOCTYPE html>\n' + c.outerHTML, name = 'namaz-presentation.html'; store();
  // claude.ai бетінің ішінде файлды тек платформаның өзі сақтай алады; жергілікті файлда – кәдімгі жүктеу
  if (location.protocol !== 'file:' && window.claude && typeof window.claude.use === 'function') { toast('Сақтау терезесі ашылады…', 6000); try { const d = await window.claude.use('downloads'); if (!d) throw {code: 'unavailable'}; await d.save({filename: name, data: html}); toast('Сақталды: ' + name); } catch (e) { toast(e && e.code === 'declined' ? 'Файл сақталмады' : 'Бұл терезеде файл сақталмайды. Презентация файлын компьютерден ашып, Ctrl+S басыңыз', 5200); } return; }
  const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([html], {type: 'text/html'})); l.download = name; l.click(); toast('Сақталды: ' + name); };
items.flat().forEach(o => o.el.dataset.st = o.el.getAttribute('style') || '');

const full = async () => { const d = document.documentElement; try { await (document.fullscreenElement ? document.exitFullscreen() : d.requestFullscreen()); } catch (e) { toast('Бұл терезеде толық экран жабық. Презентация файлын компьютерден ашыңыз', 4200); } };
const keys = e => { const c = e.key; if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') { e.preventDefault(); return save(); } if (edit) { if (c === 'Escape') setEdit(false); else if (e.code === 'KeyE' && !document.activeElement.isContentEditable) setEdit(false); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return; if (['ArrowRight', ' ', 'PageDown', 'Enter', 'ArrowDown'].includes(c)) { e.preventDefault(); go(cur + 1); } else if (['ArrowLeft', 'PageUp', 'Backspace', 'ArrowUp'].includes(c)) { e.preventDefault(); go(cur - 1); } else if (c === 'Home') go(0); else if (c === 'End') go(N - 1); else if (e.code === 'KeyN') nb.classList.toggle('on'); else if (e.code === 'KeyF') full(); else if (e.code === 'KeyE') setEdit(true); else if (e.code === 'KeyR') { t0 = now(); from = -1; } };
const boot = async () => { fit(); addEventListener('resize', fit); await Promise.all(['800 20px "Alegreya"', 'italic 500 20px "Alegreya"', '700 20px "Alegreya Sans"', '500 20px "Alegreya Sans"', '800 20px "Alegreya Sans"'].map(f => document.fonts.load(f, 'Ққ'))); await new Promise(r => setTimeout(r, 30));
  items.forEach((l, i) => l.forEach((o, j) => { if (o.el.classList.contains('q')) torn(o.el, i * 31 + j * 7 + 3); }));
  X.init3($('#gl'), {w: res[0], h: res[1], preserve: STATIC, msaa: +(QS.get('msaa') || 4)}); X.buildWorld(); X.buildBook(); X.buildNiches(); X.coverText([['Ең ұлы ғибадат', 9.5, 10.5, 'italic 600'], ['М. Фетхуллаһ Гүлен кітабының негізгі идеялары', 19.5, 4.5, '500']]);
  KEY = 'namaz-' + h32(edEls().join('|')); restore(); if (STATIC) { X.instant = false; window.DECK = {N, frame, lead: X.lead, tdur: X.tdur, dur: i => X.SC[i].end, res: (w, h) => X.setSize(w, h)}; $('#loader').remove(); document.title = 'ok'; return; }
  addEventListener('keydown', keys); let sx = 0; stage.addEventListener('click', e => { if (edit || e.target.closest('#notes')) return; go(cur + (e.clientX < innerWidth * .22 ? -1 : 1)); }); addEventListener('touchstart', e => sx = e.touches[0].clientX, {passive: true}); addEventListener('touchend', e => { const d = e.changedTouches[0].clientX - sx; if (abs(d) > 50 && !edit) { e.preventDefault(); go(cur + (d < 0 ? 1 : -1)); } });
  go(clamp((parseInt(location.hash.slice(1)) || 1) - 1, 0, N - 1)); loop(); $('#loader').classList.add('off'); if (cur === 0) setTimeout(() => toast('→ келесі слайд · N – баяндамашы сөзі · F – толық экран · E – өңдеу', 5200), 900); };
boot().catch(e => { console.error(e); document.body.dataset.err = String(e.stack || e); $('#loader') && ($('#loader').textContent = 'WebGL қажет: Chrome немесе Edge браузерінен ашыңыз'); });
})();
