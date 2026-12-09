# Flavor Atlas

A Stardew-style pixel world map of every dish I've cooked. Dishes float on their cuisine's territory; undiscovered cuisines stay muted. The published page is a single self-contained HTML file (`dist/flavor-atlas.html`).

## Layout

| Path | What it is |
|---|---|
| `data/cuisine_data.json` | **The data you edit.** Regions, 67 cuisines (with `seeds`: lat/lon points of real influence), 68 flavor ingredients, 35 dishes with counts, native names, flavors and lineage. |
| `src/atlas.src.html` | Page source: HUD, dish/ingredient sprite engine, territory recolouring, live water life, interaction. `__DATA__`, `__ART__`, `__GEO__` are filled in by the build. |
| `geo/project.mjs` | Coastlines (Natural Earth 50m) in the Patterson projection, 80°N to 56°S, plus every cuisine's seed points. |
| `geo/territories.mjs` | **Territory rules.** Country → cuisine table, plus splits: China by province, US by state, Inuit Nunangat, India north/south/Bengal, Isan, Romandy, DR Congo, overseas territories. |
| `geo/biomes.mjs` | Climate zones (savanna, tropical, desert, highland, ice) and the latitude of every row. |
| `geo/render_fine.js` | Rasterizes land, territories and climate zones at art-pixel resolution (1 px = 2 world units). |
| `tools/sprites.py` | Tree, shrub and rock sprites, drawn from leaf clumps with fixed shading rules. |
| `tools/paint_map.py` | **The map painter.** Coast cleanup, water depth bands and foam line, south-facing cliffs, beaches, biome ground with designed tuft/flower motifs, dunes, water decorations, tree placements. No per-pixel randomness. |
| `tools/build.py` | Assembles `dist/flavor-atlas.html`; `dist/terrain.png` and `dist/info.png` are published next to it. |
| `tools/check_places.py` | ~190 reference places (`geo/probes.txt`) must land in the right cuisine; no enclosed patches. |
| `dist/` | The published page and its two map images. |

## Build

```
npm install
npx playwright install chromium   # once
npm run all        # geo rasters + sprites + paint + build + checks
npm run shots      # build/shot_*.png at laptop, phone and zoomed views
npm run preview    # build/territories.png
```

Python needs `numpy`, `scipy`, `pillow`. Changed only dishes or `src/`? `npm run build` is enough. Changed cuisines, territories or the painter? `npm run all`.

## Plan

1. ~~Dataset~~ 2. ~~Map visualizer~~ 3. Logging + saved data 4. Pantry proficiency, discovery counter, quests 5. Stats page 6. ~~Pixel art~~
