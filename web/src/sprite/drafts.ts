// Sprites drawn as steps during the sprite tests. HAND_DRAFTS are hand-drawn; PICKED are the ones
// Jonny chose (2026-12-17) for each dish, hand-drawn or AI, waiting to be saved to the catalog.
import type { Step } from './types.js';

const kimchi: Step = { op: 'motif', motif: { patch: [['#fbe9c4', '#f2cf96', '#e0532a'], ['#e0532a', '#c93a1e', '#a82a16']] }, x: 0, y: 0 };
const km = (x: number, y: number): Step => ({ ...kimchi, x, y } as Step);

export const HAND_DRAFTS: Record<string, Step[]> = {
  kimchi_jjigae: [
    { op: 'pot', fill: '#d8432a', specks: true },
    km(5, 9), km(11, 7), km(15, 10), km(9, 11),
    { op: 'motif', motif: 'tofu', x: 13, y: 9 },
    { op: 'motif', motif: 'tofu', x: 7, y: 9 },
    { op: 'motif', motif: { patch: [['#f2c4b0', '#e8a890'], ['#c97c66', '#b06a56']] }, x: 10, y: 8 },
    { op: 'scatter', n: 4, motif: 'green' },
    { op: 'scatter', n: 4, motif: { dot: '#f37042' } },
  ],
  japchae: [
    { op: 'plate' },
    { op: 'noodles', cx: 12, cy: 12, rx: 7.6, ry: 4.4, color: '#8c5c3c', hi: '#c89a70' },
    { op: 'motif', motif: { patch: [['#f6a84a', '#f08a2a', '#d8701a']] }, x: 7, y: 9 },
    { op: 'motif', motif: { patch: [['#9ad35c', '#4f9e35', '#3c8a2e']] }, x: 13, y: 8 },
    { op: 'motif', motif: { patch: [['#fbe68a', '#f6d04a']] }, x: 15, y: 11 },
    { op: 'motif', motif: { patch: [['#9ad35c', '#4f9e35']] }, x: 9, y: 12 },
    { op: 'pixels', points: [[11, 9, '#fff6dc'], [8, 11, '#fff6dc'], [14, 10, '#fff6dc'], [12, 12, '#fff6dc']] },
  ],
  pho: [
    { op: 'bowl', fill: '#d9b06a', band: '#3a68b0' },
    { op: 'strands', n: 3, colors: ['#fbf6ea'], y0: 8, y1: 12, thick: true },
    { op: 'motif', motif: { patch: [['#c97a5e', '#e0a088', '#c97a5e'], ['#a85c44', '#b86a52', '#a85c44']] }, x: 6, y: 8 },
    { op: 'motif', motif: { patch: [['#c97a5e', '#e0a088', '#c97a5e'], ['#a85c44', '#b86a52', '#a85c44']] }, x: 11, y: 9 },
    { op: 'scatter', n: 3, motif: { dot: '#f6f2ff' } },
    { op: 'scatter', n: 4, motif: 'green' },
    { op: 'motif', motif: 'leaf', x: 16, y: 6 },
    { op: 'motif', motif: 'leaf', x: 18, y: 7 },
    { op: 'motif', motif: 'lime', x: 15, y: 9 },
  ],
  pad_thai: [
    { op: 'plate' },
    { op: 'noodles', cx: 11, cy: 12, rx: 7.2, ry: 4.4, color: '#e0a050', hi: '#f6cf8a' },
    { op: 'motif', motif: 'shrimp', x: 6, y: 10 },
    { op: 'motif', motif: 'shrimp', x: 12, y: 10 },
    { op: 'motif', motif: { patch: [['#f8f2dc', '#e6dcb8', '#f8f2dc']] }, x: 8, y: 13 },
    { op: 'motif', motif: { patch: [['#9ad35c', '#4f9e35']] }, x: 15, y: 12 },
    { op: 'pixels', points: [[10, 9, '#c4904f'], [11, 9, '#e0b476'], [16, 10, '#c4904f'], [9, 12, '#e0b476']] },
    { op: 'motif', motif: { patch: [[null, '#e2f4b0'], ['#8cc63f', '#d8f07a'], ['#5f9e2a', '#5fae35']] }, x: 18, y: 11 },
  ],
  tacos_al_pastor: [
    { op: 'plate' },
    { op: 'flatbread', cx: 8, cy: 11, rx: 6, ry: 3.8, color: '#f0e4c0' },
    { op: 'mound', cx: 8, cy: 10.5, rx: 4, ry: 2.2, color: '#a8421c', texture: 'grain' },
    { op: 'motif', motif: { patch: [['#fbd35a', '#f2b632'], ['#e8a628', '#d8901e']] }, x: 5, y: 9 },
    { op: 'motif', motif: { patch: [['#fbd35a', '#f2b632'], ['#e8a628', '#d8901e']] }, x: 9, y: 10 },
    { op: 'pixels', points: [[8, 9, '#fbf8f0'], [7, 11, '#fbf8f0'], [11, 9, '#fbf8f0']] },
    { op: 'motif', motif: 'green', x: 7, y: 10 },
    { op: 'flatbread', cx: 15.6, cy: 14.2, rx: 6, ry: 3.8, color: '#f0e4c0' },
    { op: 'mound', cx: 15.6, cy: 13.7, rx: 4, ry: 2.2, color: '#a8421c', texture: 'grain' },
    { op: 'motif', motif: { patch: [['#fbd35a', '#f2b632'], ['#e8a628', '#d8901e']] }, x: 12, y: 12 },
    { op: 'motif', motif: { patch: [['#fbd35a', '#f2b632'], ['#e8a628', '#d8901e']] }, x: 16, y: 13 },
    { op: 'pixels', points: [[15, 12, '#fbf8f0'], [14, 14, '#fbf8f0'], [18, 12, '#fbf8f0']] },
    { op: 'motif', motif: 'green', x: 14, y: 13 },
    { op: 'motif', motif: 'lime', x: 3, y: 16 },
  ],
};

/** Jonny's picks, 2026-12-17: kimchi jjigae, pho and tacos al pastor by hand, japchae and pad thai from the AI.
 *  Saved to the live catalog (dishes.sprite) the same day. */
export const PICKED: Record<string, Step[]> = {
  kimchi_jjigae: HAND_DRAFTS.kimchi_jjigae,
  japchae: [{'op': 'plate'}, {'op': 'noodles', 'cx': 12, 'cy': 12.4, 'rx': 7.8, 'ry': 4, 'color': '#8a5a34', 'hi': '#c79a66'}, {'op': 'scatter', 'n': 4, 'motif': {'patch': [['#f08a2c', '#f08a2c']]}}, {'op': 'scatter', 'n': 4, 'motif': {'patch': [['#3f8f3a', '#5fb04a']]}}, {'op': 'scatter', 'n': 3, 'motif': {'patch': [['#f6d65a', '#f6d65a']]}}, {'op': 'scatter', 'n': 2, 'motif': 'mush'}, {'op': 'scatter', 'n': 2, 'motif': 'meat'}, {'op': 'scatter', 'n': 6, 'motif': {'dot': '#fbf3dc'}}],
  pho: HAND_DRAFTS.pho,
  tacos_al_pastor: HAND_DRAFTS.tacos_al_pastor,
  pad_thai: [{'op': 'plate'}, {'op': 'noodles', 'cx': 11.5, 'cy': 12.2, 'rx': 7.6, 'ry': 4, 'color': '#d9884a', 'hi': '#f2b777'}, {'op': 'scatter', 'n': 3, 'motif': 'shrimp'}, {'op': 'scatter', 'n': 3, 'motif': {'patch': [['#f7e07a', '#f2c94c']]}}, {'op': 'scatter', 'n': 5, 'motif': {'patch': [['#c98a4e', '#e8c08a']]}}, {'op': 'scatter', 'n': 3, 'motif': {'patch': [['#f6f1dc', '#e8e2c4', '#f6f1dc']]}}, {'op': 'scatter', 'n': 4, 'motif': 'green'}, {'op': 'motif', 'motif': 'lime', 'x': 17, 'y': 12}],
};
