// Titles, captions and the cloud passage, drawn on the finished picture in 1080x1920 px. A pure function of F (global film frame).
// Harness contract: loadFonts(), drawOverlay(g, F, proj, W, H), drawClouds(g, clouds, W, H).
import { drawCaption } from './captions';
import { drawTitles } from './titles';
import type { Proj } from '../types';
export { loadFonts } from './fonts';
export { drawClouds } from './clouds';

export function drawOverlay(g: CanvasRenderingContext2D, F: number, _proj: Proj, _W: number, _H: number): void {
  drawTitles(g, F);
  drawCaption(g, F);
}
