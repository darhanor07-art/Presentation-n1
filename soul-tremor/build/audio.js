// node build/audio.js [out.wav] -> deterministic 82 s stereo 44.1 kHz WAV synthesized from the cue list in src/timeline.js
const fs = require('fs'), path = require('path'), TL = require('../src/timeline.js');
const SR = 44100, N = Math.round(TL.DUR * SR), L = new Float32Array(N), R = new Float32Array(N), A = TL.audio;
let seed = 12345; const rnd = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 * 2 - 1; };
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const add = (i, l, r) => { L[i] += l; R[i] += r === undefined ? l : r; };
/* 1. drone bed: detuned low sines + slow-moving low-passed noise, level follows the story */
{ let n1 = 0, n2 = 0;
  for (let i = 0; i < N; i++) { const t = i / SR, lvl = 0.5 + 0.5 * sm(TL.T.talk[0], TL.T.talk[0] + 4, t) - 0.25 * sm(TL.T.voidA[0], TL.T.voidA[0] + 2, t) + 0.0, lfo = 0.75 + 0.25 * Math.sin(t * 0.37);
    n1 += (rnd() - n1) * 0.004; n2 += (rnd() - n2) * 0.004;
    const s = (Math.sin(2 * Math.PI * 41.2 * t) * 0.5 + Math.sin(2 * Math.PI * 61.8 * t + Math.sin(t * 0.2)) * 0.28 + Math.sin(2 * Math.PI * 82.6 * t) * 0.14 * (0.5 + 0.5 * Math.sin(t * 0.11))) * 0.22 * lvl * lfo;
    add(i, s + n1 * 1.8 * lvl, s + n2 * 1.8 * lvl); } }
/* 2. heartbeat (lub-dub) */
const thump = (t0, g, f0) => { const len = Math.floor(0.28 * SR), i0 = Math.floor(t0 * SR); for (let k = 0; k < len && i0 + k < N; k++) { const t = k / SR, e = Math.exp(-t * 17), ph = 2 * Math.PI * (f0 * t - 18 * (1 - Math.exp(-t * 12)) * 0 ); add(i0 + k, Math.sin(2 * Math.PI * f0 * t) * e * g + rnd() * e * e * 0.05 * g); } };
A.heartbeat.forEach(([a, b, bpm0, bpm1]) => { let t = a; while (t < b) { const k = (t - a) / (b - a), bpm = bpm0 + (bpm1 - bpm0) * k, g = 0.5 * Math.min(1, (t - a) / 1.5) * Math.min(1, (b - t) / 1.2 + 0.2); thump(t, g, 52); thump(t + 0.2 * (60 / bpm) * 1.6, g * 0.7, 46); t += 60 / bpm; } });
/* 3. wind on the roof: band-limited noise with moving cutoff */
{ let y = 0, y2 = 0; const [a, b] = A.wind; for (let i = Math.floor(a * SR); i < Math.min(N, Math.floor((b + 0.6) * SR)); i++) { const t = i / SR, env = sm(a, a + 0.8, t) * (1 - sm(b - 0.2, b + 0.6, t)), c = 0.02 + 0.03 * (0.5 + 0.5 * Math.sin(t * 3.1)), x = rnd(); y += (x - y) * c; y2 += (y - y2) * c * 2; const s = (y - y2) * 5 * env * (0.7 + 0.3 * Math.sin(t * 7)); add(i, s * 0.6, s * 0.5); } }
/* 4. generic whoosh (noise through a swept one-pole low-pass), deep variants for the death passes */
const whoosh = (t0, dur, peak, g, pan, deep) => { let y = 0, y2 = 0; const i0 = Math.floor(t0 * SR), n = Math.floor(dur * SR);
  for (let k = 0; k < n && i0 + k < N; k++) { const u = k / n, env = Math.pow(Math.sin(Math.PI * Math.min(1, u / peak * 0.5 + (u > peak ? 0.5 + 0.5 * (u - peak) / (1 - peak) * 0 : 0))), 1) * (u < peak ? sm(0, peak, u) : 1 - sm(peak, 1, u)), c = (deep ? 0.01 : 0.03) + (deep ? 0.05 : 0.18) * env; y += (rnd() - y) * c; y2 += (y - y2) * c;
    const s = y2 * env * g * (deep ? 9 : 5); const p = pan * (u * 2 - 1) * 0.5 + 0.5; add(i0 + k, s * (1 - p * 0.6), s * (0.4 + p * 0.6)); } };
whoosh(A.fall.whoosh0, A.fall.impact - A.fall.whoosh0 + 0.1, 0.9, 0.7, 0, false);
A.deathPasses.forEach((t, i) => whoosh(t - 0.9, 1.9, 0.5, 0.75, i % 2 ? -1 : 1, true));
/* 5. impact thud */
{ const i0 = Math.floor(A.fall.impact * SR); for (let k = 0; k < 2.2 * SR && i0 + k < N; k++) { const t = k / SR, e = Math.exp(-t * 3.2), f = 34 + 70 * Math.exp(-t * 14); add(i0 + k, Math.sin(2 * Math.PI * f * t) * e * 0.95 + rnd() * Math.exp(-t * 28) * 0.5); } }
/* 6. distant siren: sweeping two-tone with a doppler-ish pitch and level ramp, low-passed */
{ let ph = 0, lp = 0; const [a, b] = A.siren; for (let i = Math.floor(a * SR); i < Math.min(N, Math.floor(b * SR)); i++) { const t = i / SR, env = sm(a, a + 3, t) * (1 - sm(b - 4, b, t)) * 0.9, dop = 1 + 0.05 * Math.sin((t - a) * 0.5) - 0.03 * sm(a, b, t), f = (700 + 260 * Math.sin(2 * Math.PI * 0.42 * (t - a))) * dop; ph += 2 * Math.PI * f / SR;
    let s = Math.sign(Math.sin(ph)) * 0.5 + Math.sin(ph) * 0.5; lp += (s - lp) * 0.08; const pan = 0.5 + 0.4 * Math.sin((t - a) * 0.3); add(i, lp * env * 0.07 * (1 - pan * 0.5), lp * env * 0.07 * (0.5 + pan * 0.5)); } }
/* 8. phone: DTMF 1-0-3, ringback, call click, answer click */
const tone = (t0, dur, fs, g) => { const i0 = Math.floor(t0 * SR), n = Math.floor(dur * SR); for (let k = 0; k < n && i0 + k < N; k++) { const t = k / SR, e = Math.min(1, t / 0.005) * Math.min(1, (dur - t) / 0.01); let v = 0; fs.forEach(f => v += Math.sin(2 * Math.PI * f * t)); add(i0 + k, v * e * g, v * e * g); } };
const DT = { 1: [697, 1209], 0: [941, 1336], 3: [697, 1477] };
A.dtmf.forEach(([t, d]) => tone(t, 0.14, DT[d], 0.09));
tone(A.call, 0.06, [1200], 0.08); tone(A.answer, 0.05, [900], 0.06);
{ const [a, b] = A.ringback; for (let t = a; t < b; t += 0.9) tone(t, Math.min(0.5, b - t), [425], 0.05); }
/* 9. thigh thuds (fist hits) */
A.thuds.forEach(t0 => { const i0 = Math.floor(t0 * SR); for (let k = 0; k < 0.5 * SR && i0 + k < N; k++) { const t = k / SR, e = Math.exp(-t * 14); add(i0 + k, Math.sin(2 * Math.PI * (60 + 60 * Math.exp(-t * 30)) * t) * e * 0.8 + rnd() * Math.exp(-t * 60) * 0.3); } });
/* 10. soul double thumps (deeper, scaled by closeness) */
A.soulThumps.forEach(([t0, g]) => thump(t0, 0.55 * g, 44));
/* 11. shroud cloth whoosh */
whoosh(A.cloth, 1.0, 0.4, 0.35, 0, false);
/* 7. swell under END: slow-attack minor chord pad */
{ const [a, b] = A.swell; for (let i = Math.floor(a * SR); i < N; i++) { const t = i / SR, env = sm(a, a + 3, t) * (1 - sm(b - 0.6, b, t)); let s = 0; [110, 130.8, 164.8, 220].forEach((f, k) => { s += Math.sin(2 * Math.PI * f * t + k) * (0.5 / (k + 1)) ; }); add(i, s * env * 0.12, s * env * 0.12); } }
/* master: gentle soft clip, fade in/out, write 16-bit */
let peak = 0; for (let i = 0; i < N; i++) { const t = i / SR, f = Math.min(1, t / 0.4) * Math.min(1, (TL.DUR - t) / 0.8); L[i] = Math.tanh(L[i] * 1.1) * f; R[i] = Math.tanh(R[i] * 1.1) * f; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
const g = 0.89 / peak, buf = Buffer.alloc(44 + N * 4); buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { buf.writeInt16LE(Math.round(L[i] * g * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(R[i] * g * 32767), 46 + i * 4); }
const out = process.argv[2] || path.join(__dirname, '..', 'out', 'audio.wav'); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, buf); console.log('wrote', out, (N / SR).toFixed(1) + 's, pre-norm peak', peak.toFixed(2));
