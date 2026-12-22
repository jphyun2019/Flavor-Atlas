// Pixel name labels for the map: cuisine names and dish names.
import { crop, outlinedText } from './pix';

export type Label = HTMLCanvasElement & { cssW: number; cssH: number };
const labels = new Map<string, Label>();

/** Pixel text with a one-pixel outline, shown at 2x. */
export function textLabel(text: string, font: string, fill: string, stroke: string): Label {
  const key = `${text}:${font}:${fill}:${stroke}`;
  const hit = labels.get(key);
  if (hit) return hit;
  const cv = crop(outlinedText(text, font, fill, stroke)) as Label;
  cv.cssW = cv.width * 2;
  cv.cssH = cv.height * 2;
  labels.set(key, cv);
  return cv;
}

/** A cuisine name for the map. */
export function nameLabel(text: string, hue: number, charted: boolean, small = false): Label {
  return textLabel(text, small ? '8px Galmuri7' : '10px Galmuri9', charted ? '#fffaf0' : '#ebe6dc', charted ? `hsl(${hue} 50% 16%)` : '#5a5650');
}

/** A dish name for the map. */
export function dishLabel(text: string): Label {
  return textLabel(text, '8px Galmuri7', '#4a2a12', '#fff6e0');
}

/** Forget cached labels once the fonts have loaded. */
export function clearLabels(): void {
  labels.clear();
}
