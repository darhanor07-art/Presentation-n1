import { rbox, cyl, mesh, group, at } from '../../../lib/geo';
import { plastic, fabric } from '../../../lib/tex';
import type { ItemBuilder } from '../../../types';

export const items: Record<string, ItemBuilder> = {
  demoBlock: () => ({ root: group(mesh(at(rbox(0.2, 0.06, 0.14, 0.015), 0, 0.03, 0), fabric('demo:block', '#e8a33c'))) }),
  demoCup: () => ({ root: group(mesh(cyl(0.04, 0.05, 0.11), plastic('demo:cup', '#1e8c8a'))) }),
};
