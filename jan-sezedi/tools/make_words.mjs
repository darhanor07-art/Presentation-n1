// node tools/make_words.mjs  -> voice/words.json: the narration phrases of src/timeline.json split into words with spread-out start times (the same
// rule the on-screen reveal uses: across the first 70 % of the phrase, proportional to word length, min 0.12 s apart). Nothing in src/ reads it:
// the picture reads timeline.json directly. It exists for a later voice take (transcribe it, then retime timeline.json).
import fs from 'node:fs';
const tl = JSON.parse(fs.readFileSync(new URL('../src/timeline.json', import.meta.url), 'utf8'));
const out = [];
for (const p of tl.narration) {
  const ws = p.text.split(/\s+/), L = ws.map((w) => Math.max(2, w.length)), tot = L.reduce((a, b) => a + b, 0), span = 0.7 * (p.t1 - p.t0);
  let acc = 0, prev = -9;
  ws.forEach((w, i) => { const s = Math.max(p.t0 + span * (acc / tot), prev + 0.12); out.push({ w, s: +s.toFixed(3), e: +Math.min(p.t1, s + 0.12 + 0.03 * L[i]).toFixed(3) }); prev = s; acc += L[i]; });
}
fs.mkdirSync(new URL('../voice/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL('../voice/words.json', import.meta.url), JSON.stringify(out));
console.log(out.length, 'words ->', 'voice/words.json');
