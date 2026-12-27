// The two type families of the titles, inlined as data URLs with the unicode ranges of their subsets (Kazakh needs cyrillic + cyrillic-ext).
// Inter comes from @fontsource/inter; Oswald 700 (OFL, licence beside it) lives in the git-ignored assets/fonts/.
import o0 from '../../assets/fonts/oswald-latin-700-normal.woff2';
import o1 from '../../assets/fonts/oswald-latin-ext-700-normal.woff2';
import o2 from '../../assets/fonts/oswald-cyrillic-700-normal.woff2';
import o3 from '../../assets/fonts/oswald-cyrillic-ext-700-normal.woff2';
import a0 from '@fontsource/inter/files/inter-latin-200-normal.woff2';
import a1 from '@fontsource/inter/files/inter-latin-ext-200-normal.woff2';
import a2 from '@fontsource/inter/files/inter-cyrillic-200-normal.woff2';
import a3 from '@fontsource/inter/files/inter-cyrillic-ext-200-normal.woff2';
import b0 from '@fontsource/inter/files/inter-latin-600-normal.woff2';
import b1 from '@fontsource/inter/files/inter-latin-ext-600-normal.woff2';
import b2 from '@fontsource/inter/files/inter-cyrillic-600-normal.woff2';
import b3 from '@fontsource/inter/files/inter-cyrillic-ext-600-normal.woff2';
import c0 from '@fontsource/inter/files/inter-latin-900-normal.woff2';
import c1 from '@fontsource/inter/files/inter-latin-ext-900-normal.woff2';
import c2 from '@fontsource/inter/files/inter-cyrillic-900-normal.woff2';
import c3 from '@fontsource/inter/files/inter-cyrillic-ext-900-normal.woff2';

const RANGES = [
  'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2212,U+2215,U+FEFF,U+FFFD',
  'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
  'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116',
  'U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F',
];
const FACES: [string, number, string[]][] = [
  ['AqOswald', 700, [o0, o1, o2, o3]],
  ['AqInter', 200, [a0, a1, a2, a3]],
  ['AqInter', 600, [b0, b1, b2, b3]],
  ['AqInter', 900, [c0, c1, c2, c3]],
];
let ready: Promise<void> | null = null;
export function loadFonts(): Promise<void> {
  return (ready ??= (async () => {
    await Promise.all(FACES.flatMap(([fam, weight, urls]) => urls.map(async (url, i) => {
      const face = new FontFace(fam, `url(${url})`, { weight: String(weight), unicodeRange: RANGES[i] });
      document.fonts.add(face);
      await face.load();
    })));
  })());
}
