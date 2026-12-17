// JSON schema for the sprite model's answer (structured output). It mirrors src/sprite/types.ts;
// number ranges are not expressible here, so validSteps enforces them afterwards.
import { K } from '../../src/sprite/engine.js';

const obj = (props: Record<string, unknown>, required: string[]) => ({ type: 'object', properties: props, required, additionalProperties: false });
const N = { type: 'number' }, I = { type: 'integer' }, S = { type: 'string', description: '#rrggbb' }, B = { type: 'boolean' };
const fill = {
  anyOf: [
    S,
    obj({ kind: { const: 'lr' }, left: S, mid: S, right: S, x0: N, x1: N }, ['kind', 'left', 'mid', 'right', 'x0', 'x1']),
    obj({ kind: { const: 'tb' }, top: S, bottom: S, y: N }, ['kind', 'top', 'bottom', 'y']),
    obj({ kind: { const: 'pattern' }, a: S, b: S, ax: I, by: I, mod: I }, ['kind', 'a', 'b', 'ax', 'by', 'mod']),
    obj({ kind: { const: 'swirl' }, a: S, b: S, t: N }, ['kind', 'a', 'b', 't']),
  ],
};
const motif = {
  anyOf: [
    { type: 'string', enum: Object.keys(K) },
    obj({ dot: S }, ['dot']),
    obj({ patch: { type: 'array', items: { type: 'array', items: { anyOf: [S, { type: 'null' }] } } } }, ['patch']),
  ],
};
const ellipse = { cx: N, cy: N, rx: N, ry: N };
const step = {
  anyOf: [
    obj({ op: { const: 'bowl' }, fill: S, body: S, rim: S, band: S }, ['op', 'fill']),
    obj({ op: { const: 'pot' }, fill: S, body: S, specks: B }, ['op', 'fill']),
    obj({ op: { const: 'plate' }, body: S }, ['op']),
    obj({ op: { const: 'curryPlate' }, fill: S, hi: S }, ['op', 'fill', 'hi']),
    obj({ op: { const: 'tray' }, fill: S }, ['op', 'fill']),
    obj({ op: { const: 'area' }, ...ellipse }, ['op', 'cx', 'cy', 'rx', 'ry']),
    obj({ op: { const: 'ellipse' }, ...ellipse, fill, bounds: obj({ x0: N, x1: N, y0: N, y1: N }, []) }, ['op', 'cx', 'cy', 'rx', 'ry', 'fill']),
    obj({ op: { const: 'rect' }, x: N, y: N, w: I, h: I, fill }, ['op', 'x', 'y', 'w', 'h', 'fill']),
    obj({ op: { const: 'mound' }, ...ellipse, color: S, texture: { type: 'string', enum: ['swirl', 'grain'] } }, ['op', 'cx', 'cy', 'rx', 'ry', 'color']),
    obj({ op: { const: 'strands' }, n: I, colors: { type: 'array', items: S }, y0: N, y1: N, thick: B }, ['op', 'n', 'colors', 'y0', 'y1']),
    obj({ op: { const: 'scatter' }, n: I, motif, w: I, h: I }, ['op', 'n', 'motif']),
    obj({ op: { const: 'motif' }, motif, x: N, y: N }, ['op', 'motif', 'x', 'y']),
    obj({ op: { const: 'pixel' }, x: N, y: N, color: S }, ['op', 'x', 'y', 'color']),
    obj({ op: { const: 'pixels' }, points: { type: 'array', items: { type: 'array', items: { anyOf: [N, S] } } }, clip: B }, ['op', 'points']),
  ],
};

/** { options: [{ idea, steps }] }: idea is one line on how this option shows the dish. */
export const SPRITE_SCHEMA = obj({
  options: { type: 'array', items: obj({ idea: { type: 'string' }, steps: { type: 'array', items: step } }, ['idea', 'steps']) },
}, ['options']);
