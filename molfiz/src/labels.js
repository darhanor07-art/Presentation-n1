import * as THREE from 'three';
import { mh } from './mathml.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const subs = (s) => s;

/* HTML-подписи, привязанные к 3D-точкам. Позиция каждый кадр = project(camera). Простое расталкивание. */
export class Labels {
  constructor(host) {
    this.host = host; this.list = []; this.blocked = [];
    this._v = new THREE.Vector3(); this._v2 = new THREE.Vector3();
    this.active = [];
  }
  /** o: {text, color, kind:'chip'|'unk'|'plain'|'tag', anchor, bpAnchor, out, big} */
  create(o) {
    const el = document.createElement('div');
    el.className = 'lbl ' + (o.kind || 'chip');
    el.innerHTML = mh(o.text);
    if (o.color && o.kind !== 'unk') el.style.setProperty('--c', o.color);
    this.host.appendChild(el);
    const l = {
      el, kind: o.kind || 'chip', text: o.text, anchor: o.anchor.clone(), bpAnchor: o.bpAnchor ? o.bpAnchor.clone() : null,
      out: o.out ? o.out.clone() : null, p: 0, t0: -1, mode: 'real', w: [0, 0], h: [0, 0], dirty: true,
      x: 0, y: 0, vis: false, id: o.id || '', noBp: !!o.noBp, bpOnly: !!o.bpOnly, hideBp: !!(o.hideBp || o.noBp), shift: [0, 0],
    };
    el.style.opacity = '0';
    this.list.push(l);
    const self = this;
    l.show = (t) => { if (l.t0 < 0) l.t0 = t; };
    l.hide = () => { l.t0 = -1; l.p = 0; };
    l.set = (txt) => { l.text = txt; el.innerHTML = mh(txt); l.dirty = true; };
    l.remove = () => { el.remove(); const i = self.list.indexOf(l); if (i >= 0) self.list.splice(i, 1); };
    return l;
  }
  clear() { this.list.forEach((l) => l.el.remove()); this.list.length = 0; }

  _measure(l, mode) {
    const i = mode === 'bp' ? 1 : 0;
    l.el.classList.toggle('bp', mode === 'bp');
    l.w[i] = l.el.offsetWidth; l.h[i] = l.el.offsetHeight;
  }

  /** t — время сцены; wipe — позиция шторки в px (0 реальность … 1920 чертёж) */
  layout(cam, t, wipe) {
    const act = this.active; act.length = 0;
    const near = cam.near;
    for (const l of this.list) {
      if (l.t0 >= 0) l.p = clamp((t - l.t0) / 0.45); else l.p = 0;
      if (l.p <= 0) { if (l.vis) { l.el.style.opacity = '0'; l.vis = false; } continue; }
      if (l.dirty) { this._measure(l, 'real'); if (!l.noBp) this._measure(l, 'bp'); l.dirty = false; l.el.classList.toggle('bp', l.mode === 'bp'); }
      // режим стиля
      let mode = 'real';
      const hasBp = !!l.bpAnchor && !l.noBp;
      if (l.hideBp) {
        const inBp = wipe >= 1919 || (wipe > 1 && (() => { const a = this._proj(cam, l.anchor, near); return a && a.x < wipe; })());
        if (inBp) { if (l.vis) { l.el.style.opacity = '0'; l.vis = false; } continue; }
      }
      if (l.bpOnly) mode = 'bp';
      else if (hasBp) {
        if (wipe >= 1919) mode = 'bp';
        else if (wipe > 1) {
          const a = this._proj(cam, l.anchor, near);
          mode = a && a.x < wipe ? 'bp' : 'real';
        }
      }
      if (l.mode !== mode) { l.mode = mode; l.el.classList.toggle('bp', mode === 'bp'); }
      const anchor = mode === 'bp' && hasBp ? l.bpAnchor : l.anchor;
      const pr = this._proj(cam, anchor, near);
      if (!pr) { if (l.vis) { l.el.style.opacity = '0'; l.vis = false; } continue; }
      l.x = pr.x; l.y = pr.y;
      const mi = mode === 'bp' ? 1 : 0;
      l.cw = l.w[mi] || l.w[0]; l.ch = l.h[mi] || l.h[0];
      // экранное направление выноса
      if (l.out) {
        const q = this._proj(cam, this._v2.copy(anchor).addScaledVector(l.out, 1e-2 * (cam.position.distanceTo(anchor) * 0.1)), near, true);
        if (q) { let dx = q.x - pr.x, dy = q.y - pr.y; const m = Math.hypot(dx, dy) || 1; l.dx = dx / m; l.dy = dy / m; }
        else { l.dx = 0; l.dy = -1; }
      } else { l.dx = 0; l.dy = -1; }
      act.push(l);
    }
    this._solve(act);
    for (const l of act) {
      const e = l.p, s = 0.6 + 0.4 * (1 - Math.pow(1 - e, 3)) + Math.sin(e * Math.PI) * 0.06;
      l.el.style.opacity = String(Math.min(1, e * 1.6));
      l.el.style.transform = `translate(${(l.x - l.cw / 2).toFixed(1)}px,${(l.y - l.ch / 2).toFixed(1)}px) scale(${s.toFixed(3)})`;
      l.vis = true;
    }
  }

  _proj(cam, p, near, raw) {
    const v = this._v.copy(p).applyMatrix4(cam.matrixWorldInverse);
    if (v.z > -near * 1.05) return null;
    v.applyMatrix4(cam.projectionMatrix);
    const o = { x: (v.x * 0.5 + 0.5) * 1920, y: (-v.y * 0.5 + 0.5) * 1080 };
    if (!raw && (Math.abs(v.x) > 3 || Math.abs(v.y) > 3)) return o;
    return o;
  }

  _solve(act) {
    const gap = 10, M = 24;
    for (let it = 0; it < 6; it++) {
      for (let i = 0; i < act.length; i++) {
        const a = act[i];
        for (let j = i + 1; j < act.length; j++) {
          const b = act[j];
          const dx = b.x - a.x, dy = b.y - a.y;
          const ox = (a.cw + b.cw) / 2 + gap - Math.abs(dx), oy = (a.ch + b.ch) / 2 + gap - Math.abs(dy);
          if (ox > 0 && oy > 0) {
            if (oy <= ox) {
              const sg = dy === 0 ? (a.dy <= b.dy ? 1 : -1) : Math.sign(dy);
              a.y -= sg * oy / 2; b.y += sg * oy / 2;
            } else {
              const sg = dx === 0 ? 1 : Math.sign(dx);
              a.x -= sg * ox / 2; b.x += sg * ox / 2;
            }
          }
        }
      }
      for (const l of act) {
        // блокированные области (панели)
        for (const r of this.blocked) {
          const hx = l.cw / 2 + 8, hy = l.ch / 2 + 8;
          if (l.x + hx > r.x && l.x - hx < r.x + r.w && l.y + hy > r.y && l.y - hy < r.y + r.h) {
            const left = r.x - hx - l.x, right = r.x + r.w + hx - l.x, up = r.y - hy - l.y, down = r.y + r.h + hy - l.y;
            const c = [[Math.abs(left), left, 0], [Math.abs(right), right, 0], [Math.abs(up), 0, up], [Math.abs(down), 0, down]]
              .sort((p, q) => p[0] - q[0])[0];
            l.x += c[1]; l.y += c[2];
          }
        }
        l.x = clamp(l.x, M + l.cw / 2, 1920 - M - l.cw / 2);
        l.y = clamp(l.y, M + l.ch / 2, 1080 - M - l.ch / 2);
      }
    }
  }

  rects() {
    const out = [];
    for (const l of this.list) {
      if (l.vis && l.p >= 0.99) out.push({ id: l.id, text: l.text, rect: { x: l.x - l.cw / 2, y: l.y - l.ch / 2, w: l.cw, h: l.ch } });
    }
    return out;
  }
}
