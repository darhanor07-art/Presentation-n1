// Entry for the set preview harness (does not touch Root.tsx / index.ts): node tools/settest.mjs renders named views of the sets.
import { registerRoot } from 'remotion';
import { SetRoot } from './setroot';
registerRoot(SetRoot);
