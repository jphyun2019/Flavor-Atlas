// Stored sprite data. The step vocabulary is defined and validated in steps.ts; these are the shapes
// the database and the server pass around. Spec: docs/superpowers/specs/2026-12-17-cook-logging-and-ai-checks-design.md

/** One drawing step: plain data, never code. See steps.ts for the vocabulary. */
export interface Step { op: string; [k: string]: unknown }

/** A dish's sprite: AI-drawn steps chosen by a player, or a marker for a hand-made sprite in sprites.ts. */
export type SpriteData =
  | { v: 1; steps: Step[]; model: string; chosenBy: string; createdAt: string }
  | { v: 0; handmade: true };
