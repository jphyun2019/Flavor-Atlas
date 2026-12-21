/** True when the player asked their system for less motion: every effect then jumps to its end. */
export const RM: boolean = matchMedia('(prefers-reduced-motion: reduce)').matches;
