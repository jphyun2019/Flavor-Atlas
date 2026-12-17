// Turns stored sprites (AI drawing steps or hand sprites) into canvases for the panels.
import { G, SZ, hx, outline, rng, seedOf, type Grid } from './sprite/engine';
import { DA } from './sprite/hand';
import { plate } from './sprite/engine';
import { drawSteps } from './sprite/steps';
import type { SpriteData, Step } from './sprite/types';

type Fn = (g: Grid, r: () => number) => void;

export function gridCanvas(g: Grid): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = cv.height = SZ;
  const c = cv.getContext('2d')!, im = c.createImageData(SZ, SZ);
  g.forEach((v, i) => {
    if (!v) return;
    const [r, gg, b] = hx(v);
    im.data.set([r, gg, b, 255], i * 4);
  });
  c.putImageData(im, 0, 0);
  return cv;
}

/** A plain plate: what a dish shows until a sprite is picked. */
export function plateCanvas(): HTMLCanvasElement {
  const g = G();
  plate(g, {});
  return gridCanvas(outline(g));
}

export const stepsCanvas = (steps: Step[], id: string): HTMLCanvasElement => gridCanvas(drawSteps(steps, seedOf(id)));

/** The dish's sprite: AI steps, its hand sprite, or a plain plate. */
export function spriteCanvas(id: string, s: SpriteData | null): HTMLCanvasElement {
  if (s?.v === 1) return gridCanvas(drawSteps(s.steps, s.seed ?? seedOf(id)));
  const f = (DA as Record<string, Fn>)[id];
  if (!f) return plateCanvas();
  const g = G();
  f(g, rng(seedOf(id)));
  return gridCanvas(outline(g));
}
