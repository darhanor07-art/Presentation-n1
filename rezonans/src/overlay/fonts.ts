import u0_0 from '../../public/fonts/oswald-latin-700-normal.woff2';
import u0_1 from '../../public/fonts/oswald-latin-ext-700-normal.woff2';
import u0_2 from '../../public/fonts/oswald-cyrillic-700-normal.woff2';
import u0_3 from '../../public/fonts/oswald-cyrillic-ext-700-normal.woff2';
import u1_0 from '../../public/fonts/inter-latin-600-normal.woff2';
import u1_1 from '../../public/fonts/inter-latin-ext-600-normal.woff2';
import u1_2 from '../../public/fonts/inter-cyrillic-600-normal.woff2';
import u1_3 from '../../public/fonts/inter-cyrillic-ext-600-normal.woff2';
import u2_0 from '../../public/fonts/inter-latin-800-normal.woff2';
import u2_1 from '../../public/fonts/inter-latin-ext-800-normal.woff2';
import u2_2 from '../../public/fonts/inter-cyrillic-800-normal.woff2';
import u2_3 from '../../public/fonts/inter-cyrillic-ext-800-normal.woff2';
import u3_0 from '../../public/fonts/inter-latin-900-normal.woff2';
import u3_1 from '../../public/fonts/inter-latin-ext-900-normal.woff2';
import u3_2 from '../../public/fonts/inter-cyrillic-900-normal.woff2';
import u3_3 from '../../public/fonts/inter-cyrillic-ext-900-normal.woff2';
import s0 from '../../public/fonts/stix-two-text-latin-600-normal.woff2';
import s1 from '../../public/fonts/stix-two-text-greek-600-normal.woff2';
import s2 from '../../public/fonts/stix-two-text-cyrillic-600-normal.woff2';
import s3 from '../../public/fonts/stix-two-text-latin-600-italic.woff2';
import s4 from '../../public/fonts/stix-two-text-greek-600-italic.woff2';
import s5 from '../../public/fonts/stix-two-text-cyrillic-600-italic.woff2';

const R = [
  'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
  'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
  'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116',
  'U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F',
];

const FACES: [string, number, string, string, string?][] = [
  ['CapOswald', 700, u0_0, R[0]],
  ['CapOswald', 700, u0_1, R[1]],
  ['CapOswald', 700, u0_2, R[2]],
  ['CapOswald', 700, u0_3, R[3]],
  ['CapInter', 600, u1_0, R[0]],
  ['CapInter', 600, u1_1, R[1]],
  ['CapInter', 600, u1_2, R[2]],
  ['CapInter', 600, u1_3, R[3]],
  ['CapInter', 800, u2_0, R[0]],
  ['CapInter', 800, u2_1, R[1]],
  ['CapInter', 800, u2_2, R[2]],
  ['CapInter', 800, u2_3, R[3]],
  ['CapInter', 900, u3_0, R[0]],
  ['CapInter', 900, u3_1, R[1]],
  ['CapInter', 900, u3_2, R[2]],
  ['CapInter', 900, u3_3, R[3]],
  ['CapStix', 600, s0, 'U+0000-00FF,U+2000-206F,U+2190-22FF', 'normal'],
  ['CapStix', 600, s1, 'U+0370-03FF', 'normal'],
  ['CapStix', 600, s2, 'U+0400-045F', 'normal'],
  ['CapStix', 600, s3, 'U+0000-00FF,U+2000-206F,U+2190-22FF', 'italic'],
  ['CapStix', 600, s4, 'U+0370-03FF', 'italic'],
  ['CapStix', 600, s5, 'U+0400-045F', 'italic'],
];

const SAMPLE = 'πν lgT Аа Қазақ ӘәҒғҚқҢңӨөҰұҮүҺһІі 0123456789 %?!…–';
let ready: Promise<void> | null = null;
export function loadFonts(): Promise<void> {
  return (ready ??= (async () => {
    for (const [fam, weight, url, unicodeRange, style] of FACES) {
      const face = new FontFace(fam, `url(${url})`, { weight: String(weight), unicodeRange, style: style ?? 'normal' });
      document.fonts.add(face);
      await face.load();
    }
    await Promise.all([...new Set(FACES.map(([f, w, , , st]) => `${st ?? 'normal'} ${w} 60px ${f}`))].map((spec) => document.fonts.load(spec, SAMPLE)));
  })());
}
