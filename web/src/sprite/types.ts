// Sprites as data: an AI (or a person) describes a dish sprite as a list of drawing steps, which
// steps.ts checks and draws with the engine. Steps are never code.
import type { MotifName } from './engine.js';

export type Hex = string;

/** How an ellipse or rectangle is coloured, cell by cell. */
export type Fill =
  | Hex
  /** Lit left side (x < x0), shaded right side (x > x1). */
  | { kind: 'lr'; left: Hex; mid: Hex; right: Hex; x0: number; x1: number }
  /** Top colour above row y, bottom colour from row y down. */
  | { kind: 'tb'; top: Hex; bottom: Hex; y: number }
  /** Repeating flecks: a where (x*ax + y*by) % mod == 0, else b. */
  | { kind: 'pattern'; a: Hex; b: Hex; ax: number; by: number; mod: number }
  /** Soft marbling (curry, sauce): a where swirl(x, y) > t, else b. */
  | { kind: 'swirl'; a: Hex; b: Hex; t: number };

/** Rows and columns a shape may cover (inclusive). */
export interface Bounds { x0?: number; x1?: number; y0?: number; y1?: number }

export type MotifRef = MotifName | { dot: Hex } | { patch: (Hex | null)[][] };

export type Step =
  | { op: 'bowl'; fill: Hex; body?: Hex; rim?: Hex; band?: Hex }
  | { op: 'pot'; fill: Hex; body?: Hex; specks?: boolean }
  | { op: 'plate'; body?: Hex }
  | { op: 'curryPlate'; fill: Hex; hi: Hex }
  | { op: 'tray'; fill: Hex }
  /** The other shared serving pieces. A basket, steamer and sleeve get their front wall after the food. */
  | { op: 'skillet'; fill?: Hex }
  | { op: 'board' }
  | { op: 'glass'; fill: Hex }
  | { op: 'basket' }
  | { op: 'steamer' }
  | { op: 'sleeve' }
  /** A hand-placed piece of pixel art: rows of letters ('.' is empty), its top-left at (x, y). */
  | { op: 'stamp'; rows: string[]; colors: Record<string, Hex>; x: number; y: number; flip?: boolean }
  /** A one-pixel line through the points. */
  | { op: 'line'; points: [number, number][]; color: Hex }
  /** Sets the area later scatter, strands and clipped pixels use (templates set it too). */
  | { op: 'area'; cx: number; cy: number; rx: number; ry: number }
  | { op: 'ellipse'; cx: number; cy: number; rx: number; ry: number; fill: Fill; bounds?: Bounds; /** Lit upper left. */ hi?: Hex; /** Shaded underside. */ lo?: Hex }
  | { op: 'rect'; x: number; y: number; w: number; h: number; fill: Fill }
  | { op: 'mound'; cx: number; cy: number; rx: number; ry: number; color: Hex; texture?: 'swirl' | 'grain' }
  /** A noodle heap with visible strands; sets the area to its top. */
  | { op: 'noodles'; cx: number; cy: number; rx: number; ry: number; color: Hex; hi?: Hex }
  /** A folded half-moon (taco, dumpling, wrap) seen from the side; sets the area to its filling. */
  | { op: 'fold'; cx: number; cy: number; rx: number; ry: number; shell: Hex; fill: Hex }
  /** An open flatbread (soft taco, tostada) seen at an angle; sets the area to its middle. */
  | { op: 'flatbread'; cx: number; cy: number; rx: number; ry: number; color: Hex }
  | { op: 'strands'; n: number; colors: Hex[]; y0: number; y1: number; thick?: boolean }
  | { op: 'scatter'; n: number; motif: MotifRef; w?: number; h?: number }
  | { op: 'motif'; motif: MotifRef; x: number; y: number }
  | { op: 'pixel'; x: number; y: number; color: Hex }
  /** Single pixels; with clip, only those inside the current area. */
  | { op: 'pixels'; points: [number, number, Hex][]; clip?: boolean };

export type SpriteData =
  | { v: 1; steps: Step[]; model: string; chosenBy: string; createdAt: string; /** Scatter seed; absent means seedOf(dish id). */ seed?: number }
  | { v: 0; handmade: true };
