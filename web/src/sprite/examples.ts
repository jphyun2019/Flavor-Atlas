// Hand sprites written as drawing steps: they draw exactly like their hand-made code (tested), and
// the AI sees them as worked examples of the vocabulary.
import type { Step } from './types.js';

export const EXAMPLES: Record<string, Step[]> = {
  sundubu_jjigae: [
    { op: 'pot', fill: '#d23f26', specks: true },
    { op: 'scatter', n: 3, motif: 'tofu' },
    { op: 'motif', motif: 'yolk', x: 11, y: 9 },
    { op: 'scatter', n: 4, motif: 'green' },
    { op: 'scatter', n: 5, motif: { dot: '#f37042' } },
  ],
  jjajangmyeon: [
    { op: 'bowl', fill: '#f0d184', band: '#c9302c' },
    { op: 'strands', n: 4, colors: ['#f6e2a6', '#d9b465'], y0: 7, y1: 13 },
    { op: 'ellipse', cx: 12, cy: 9.4, rx: 5.6, ry: 2.4, fill: { kind: 'pattern', a: '#4d3626', b: '#2a1b13', ax: 1, by: 1, mod: 5 } },
    { op: 'motif', motif: 'cuke', x: 10, y: 7 },
    { op: 'motif', motif: 'cuke', x: 13, y: 7 },
    { op: 'pixel', x: 12, y: 6, color: '#c8eca2' },
  ],
  bulgogi: [
    { op: 'plate' },
    { op: 'ellipse', cx: 12, cy: 12.6, rx: 7.6, ry: 3.8, fill: '#5f341c' },
    { op: 'area', cx: 12, cy: 12.6, rx: 7.6, ry: 3.8 },
    { op: 'scatter', n: 9, motif: 'meat' },
    { op: 'scatter', n: 4, motif: { patch: [['#f2e3c0', '#e6d2a2']] } },
    { op: 'scatter', n: 3, motif: 'green' },
    { op: 'scatter', n: 5, motif: { dot: '#fbf3dc' } },
  ],
  miyeokguk: [
    { op: 'bowl', fill: '#a99a6c', band: '#3a68b0' },
    { op: 'strands', n: 5, colors: ['#2c5a2a', '#3d7536'], y0: 7, y1: 13 },
    { op: 'scatter', n: 2, motif: { patch: [['#7a4a30', '#7a4a30']] } },
  ],
  pajeon: [
    { op: 'plate' },
    { op: 'ellipse', cx: 12, cy: 13, rx: 9.5, ry: 5, fill: '#b8772c' },
    { op: 'ellipse', cx: 12, cy: 12.6, rx: 8.8, ry: 4.4, fill: { kind: 'pattern', a: '#d39039', b: '#e6ac52', ax: 2, by: 1, mod: 5 } },
    { op: 'area', cx: 12, cy: 12.6, rx: 8.6, ry: 4.3 },
    { op: 'pixels', clip: true, points: [0, 1, 2, 3].flatMap(k => [0, 1, 2, 3, 4, 5].map(t => [5 + k * 4 + t * .7, 9.5 + t, t % 2 ? '#9ad35c' : '#4f9e35'] as [number, number, string])) },
  ],
  gaeng_phet: [
    { op: 'curryPlate', fill: '#d4532c', hi: '#ee8a5c' },
    { op: 'scatter', n: 3, motif: { patch: [['#f4dfb8', '#f4dfb8', '#f4dfb8'], ['#f4dfb8', '#f4dfb8', '#f4dfb8']] } },
    { op: 'scatter', n: 2, motif: 'leaf' },
    { op: 'scatter', n: 3, motif: { dot: '#a8140e' } },
  ],
  yakisoba: [
    { op: 'plate' },
    { op: 'mound', cx: 12, cy: 12.4, rx: 8, ry: 4, color: '#9a5a2c', texture: 'swirl' },
    { op: 'area', cx: 12, cy: 12.4, rx: 7.4, ry: 3.6 },
    { op: 'scatter', n: 4, motif: { patch: [['#d2e8a2', '#b2d27a']] } },
    { op: 'scatter', n: 4, motif: { dot: '#e3405c' } },
    { op: 'scatter', n: 8, motif: { dot: '#3f8f3a' } },
    { op: 'scatter', n: 2, motif: { patch: [['#e9b9a0', '#e9b9a0']] } },
  ],
  carbonara: [
    { op: 'plate' },
    { op: 'mound', cx: 12, cy: 12.4, rx: 7.8, ry: 4, color: '#f2d27c', texture: 'swirl' },
    { op: 'area', cx: 12, cy: 12, rx: 7, ry: 3.4 },
    { op: 'scatter', n: 5, motif: { patch: [['#f6dccc', '#c76f4c'], ['#c76f4c', '#c76f4c']] } },
    { op: 'scatter', n: 8, motif: { dot: '#2b2420' } },
    { op: 'scatter', n: 4, motif: { dot: '#fff6dc' } },
  ],
};
