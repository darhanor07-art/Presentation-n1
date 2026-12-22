/* Кнопка «№» + счётчик + окно перехода (левый нижний угол). Без prompt()/alert(). */
import { T } from '../strings.js';
export function createGoto(host, { total, problems, titleOf, onGo, slideOf }) {
  const root = document.createElement('div'); root.id = 'gt';
  root.innerHTML = `<div class="card"><div class="cl">${T.goto.label(total)}</div><div class="cl cl2">${T.goto.labelEx(problems)}</div><input type="text" inputmode="numeric" maxlength="3" autocomplete="off" spellcheck="false"><div class="pv"></div><div class="row"><button class="pri" data-m="s">${T.goto.toSlide}</button><button data-m="p">${T.goto.toProblem}</button></div></div><div class="btn" title="${T.goto.btnTitle}">№</div><div class="cnt">1 / ${total}</div>`;
  host.appendChild(root);
  const card = root.querySelector('.card'), inp = root.querySelector('input'), pv = root.querySelector('.pv');
  const btn = root.querySelector('.btn'), cnt = root.querySelector('.cnt');
  let open = false;
  const num = () => (/^\d+$/.test(inp.value) ? parseInt(inp.value, 10) : NaN);
  function preview() {
    const v = num(); pv.classList.remove('err');
    if (isNaN(v)) { pv.textContent = T.goto.enter; return; }
    if (v < 1 || v > total) { pv.textContent = ''; return; }
    pv.textContent = T.slideWord + ' ' + v + ' → ' + titleOf(v);
    if (v <= problems) pv.textContent += '\n' + T.exampleWord + ' ' + v + ' → ' + titleOf(slideOf(v));
  }
  function show(prefill) {
    open = true; card.classList.add('open'); inp.value = prefill || ''; preview(); inp.focus();
    if (prefill) inp.setSelectionRange(inp.value.length, inp.value.length); else inp.select();
  }
  function close() { open = false; card.classList.remove('open'); inp.blur(); }
  function err(msg) {
    pv.textContent = msg; pv.classList.add('err');
    card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
  }
  function submit(asProblem) {
    const v = num();
    if (isNaN(v)) return err(T.goto.enter);
    if (asProblem) { if (v < 1 || v > problems) return err(T.goto.noProblem(problems)); close(); onGo(slideOf(v)); }
    else { if (v < 1 || v > total) return err(T.goto.noSlide(total)); close(); onGo(v); }
  }
  inp.addEventListener('input', () => { inp.value = inp.value.replace(/\D/g, ''); preview(); });
  inp.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); submit(e.shiftKey); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  });
  ['keyup', 'keypress', 'click', 'pointerdown', 'mousedown', 'touchstart'].forEach((t) => root.addEventListener(t, (e) => e.stopPropagation()));
  btn.addEventListener('click', () => (open ? close() : show('')));
  root.querySelector('[data-m="s"]').addEventListener('click', () => submit(false));
  root.querySelector('[data-m="p"]').addEventListener('click', () => submit(true));
  document.addEventListener('pointerdown', (e) => { if (open && !root.contains(e.target)) close(); }, true);
  return { open: show, close, isOpen: () => open, setCount: (n) => { cnt.textContent = n + ' / ' + total; }, el: root };
}
