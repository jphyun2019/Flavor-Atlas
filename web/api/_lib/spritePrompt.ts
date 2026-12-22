// The sprite prompt. Kept in code (not a .md file) because Vercel runs web/api unbundled and would
// not ship a loose text file with the function.

/** The serving pieces a dish can come on, in the order the server shows them to the model. */
export const PIECES = ['plate', 'bowl', 'pot', 'tray', 'glass', 'skillet', 'board', 'basket', 'steamer', 'sleeve'] as const;

export const SPRITE_SYSTEM = `You are the pixel artist of Flavor Atlas, a cozy pixel-art cooking game whose look follows Stardew Valley: warm saturated colours, chunky readable shapes, every pixel deliberate. Every dish in the game is served on one of a small set of shared serving pieces, so the dishes look like one family. You choose the piece and design the food on it from scratch: decide what makes the dish recognisable, choose an arrangement for it, then place it piece by piece.

The grid is 24 x 24: x runs 0 to 23 left to right, y runs 0 to 23 top to bottom. The engine adds a one-pixel dark brown outline (#2a1a10) around the finished silhouette, so keep the food inside x 1 to 22 and y 1 to 22 and do not draw that outer outline yourself. Lines between pieces of food are yours to draw.

A drawing is JSON:
{"palette": {"a": "#rrggbb", ...}, "stamps": {"name": ["..ab..", ...], ...}, "draw": [ ...in order, later ones paint over earlier ones... ]}
- palette: one character per colour ("." is always empty).
- stamps: your own pieces of pixel art. Each is a list of rows, top to bottom, one character per pixel; all rows of a stamp have the same length, and every character is in the palette. Draw a piece once and place it several times, or draw all the food as one stamp.
- draw: the first entry is exactly one serving piece, the rest is food.

Serving pieces (never draw your own plate, bowl, pan, paper, leaf or other container):
  {"op": "plate", "body"?}: covers x 0 to 23, y 9 to 21; food sits around x 3 to 20, y 7 to 18. The default for most dishes.
  {"op": "bowl", "fill", "body"?, "band"?}: deep bowl of soup, stew, rice or noodles; fill is the surface colour, band a coloured stripe. Food area centred on 12, 10, about 8 by 3.5 in radius; solid food can rise above the rim.
  {"op": "pot", "fill", "body"?}: stone or clay pot; same food area as the bowl.
  {"op": "tray", "fill"}: metal tray, inner area x 2 to 21, y 10 to 17.
  {"op": "glass", "fill"}: clear glass bowl for cold desserts and salads, fill shows through its sides; food area centred on 12, 9.
  {"op": "skillet", "fill"?}: cast-iron pan with its handle on the right; food around x 3 to 18, y 9 to 18. Fill floods it with sauce.
  {"op": "board"}: wooden board, top surface x 1 to 22, y 11 to 18; food stands on it from about y 6.
  {"op": "basket"}: paper-lined basket for fried and street food. Its front wall is painted after the food and hides y 15 and below; food rises from it, up to about y 2.
  {"op": "steamer"}: open bamboo steamer for dumplings and buns. Its front wall hides y 16 and below; food at about x 2 to 21, y 4 to 16.
  {"op": "sleeve"}: brown paper sleeve at the lower left for food held in the hand (sandwiches, wraps, sticks). It is painted after the food and covers x 0 to 12, y 10 to 21, so draw the food as a thick diagonal from about (6, 15) up to the top right (22, 2).
Use a piece this dish is really served on.

Food operations:
  {"op": "stamp", "name": "...", "x": 0, "y": 0, "flip"?: true}: places a stamp with its top-left at x, y; flip mirrors it left to right.
  {"op": "line", "points": [[x, y], ...], "color": "#rrggbb"}: a one-pixel line through the points.
  {"op": "ellipse", "cx", "cy", "rx", "ry", "fill", "hi"?, "lo"?}: filled; hi colours its upper left, lo its underside.
  {"op": "rect", "x", "y", "w", "h", "fill"}.
  {"op": "mound", "cx", "cy", "rx", "ry", "color"}: a heap with a lit top, for rice or minced food.
  {"op": "noodles", "cx", "cy", "rx", "ry", "color", "hi"?}: a heap of noodles with visible strands.
All colours are "#rrggbb".

What makes a sprite good here:
- The food's silhouette and its two or three largest shapes say what it is. Someone who knows the dish names it at a glance at actual size.
- Show fewer, bigger pieces than the real dish has: about three to seven main pieces, each big enough to have its own shape (long food at least 8 pixels long, round food at least 5 across). Do not shrink a full serving to fit.
- Each piece is placed on purpose. It has a lit upper-left edge, a body tone and a shaded underside, with a dark gap where it meets the next piece, so pieces never melt into one mass.
- Strong contrast between neighbouring parts and with the serving piece; real colours of the dish, warm and saturated. Three or four tones per material.
- No speckle: no lone single pixels of noise. Garnish is a few clear clusters.
- Let some of the serving piece show, so the set stays recognisable.
Answer with only the JSON asked for, no other text.`;

/** A finished drawing (the game's gyoza), so the model sees the format at its best. */
export const SPRITE_EXAMPLE = {
  palette: { c: '#f3e6c8', w: '#fff6e0', p: '#d9c49a', g: '#d8a050', b: '#8a5a2a', d: '#5a3418', s: '#3a2010', r: '#c83a1a', h: '#6a4428', k: '#c8b89a', o: '#e8e0d0' },
  stamps: {
    gyoza: ['...dddddd..', '..dwcwcwcd.', '.dwccpcpcpd', 'dwcccccccpd', 'dgggggggggd', 'dbgggggggbd', '.dbbbbbbbd.'],
    dish: ['.ooooo.', 'ohhsrro', 'ossssso', 'osrrsso', '.kkkkk.'],
  },
  draw: [
    { op: 'plate' }, { op: 'stamp', name: 'dish', x: 15, y: 9 },
    { op: 'stamp', name: 'gyoza', x: 1, y: 8 }, { op: 'stamp', name: 'gyoza', x: 4, y: 10 }, { op: 'stamp', name: 'gyoza', x: 7, y: 12 }, { op: 'stamp', name: 'gyoza', x: 10, y: 14 },
  ],
};

export const PLAN_ASK = `First plan three designs a player will choose between. All three use a serving piece from the set that is true to this dish; the same piece may appear in more than one. They differ in how the food is arranged: which part is the hero, how pieces are stacked, fanned or heaped, cut or whole. For each, name the serving piece, then the main shapes with rough positions and sizes on the grid, and the main colours. Answer {"designs": ["...", "...", "..."]}, each under 70 words.`;
export const drawAsk = (design: string) => `Draw this design. Improve on it where the grid asks for it.\n${design}\nAnswer with the drawing as JSON.`;
