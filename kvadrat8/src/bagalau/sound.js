// WebAudio синтезі: pop, екі нотты chime, blip. Желі жоқ, файл жоқ.
export function createSound() {
  let ac = null, enabled = true;
  const ctx = () => {
    if (ac) return ac;
    try { const A = window.AudioContext || window.webkitAudioContext; if (A) ac = new A(); } catch (e) { ac = null; }
    return ac;
  };
  const tone = (type, f0, f1, t0, dur, vol) => {
    const a = ctx(); if (!a || !enabled) return;
    try {
      if (a.state === 'suspended') a.resume();
      const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + t0;
      o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.8);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
    } catch (e) { /* дыбыс міндетті емес */ }
  };
  return {
    unlock() { const a = ctx(); if (a && a.state === 'suspended') { try { a.resume(); } catch (e) { /* */ } } },
    set(v) { enabled = !!v; },
    pop() { tone('sine', 620, 170, 0, 0.14, 0.22); tone('triangle', 1200, 400, 0, 0.06, 0.08); },
    chime() { tone('triangle', 659.25, 659.25, 0.08, 0.32, 0.17); tone('triangle', 987.77, 987.77, 0.2, 0.5, 0.17); },
    soft() { tone('triangle', 523.25, 523.25, 0.08, 0.3, 0.12); },
    blip() { tone('sine', 880, 1320, 0, 0.12, 0.12); },
    warn() { tone('sine', 300, 240, 0, 0.18, 0.12); },
  };
}
