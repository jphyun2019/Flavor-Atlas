# Flavor Atlas

A Stardew-style pixel world map of every dish I've cooked. Dishes float on their cuisine's territory; undiscovered cuisines stay muted. The published page is a single self-contained HTML file (`dist/flavor-atlas.html`).

## Layout

| Path | What it is |
|---|---|
| `data/cuisine_data.json` | **The data you edit.** Regions, 67 cuisines (with `seeds`: lat/lon points of real influence), 68 flavor ingredients, 35 dishes with counts, native names, flavors and lineage. |
| `src/atlas.src.html` | Page source: HUD, pixel sprite engine (every dish/ingredient sprite is drawn in code), land painter, water life, interaction. `__DATA__` and `__MASK__` get filled in by the build. |
| `geo/project.mjs` | Projects coastlines (Natural Earth 50m, Patterson projection, 80°N to 56°S, 10000 px wide) and every cuisine's seed points. |
| `geo/territories.mjs` | **Territory rules.** Country → cuisine table, plus sub-country splits: China by province, US by state (South, Louisiana, Hawaii), Inuit Nunangat in Canada, India north/south/Bengal, Isan, Romandy, eastern/southern DR Congo, overseas territories. |
| `geo/render_land.js` | Rasterizes land into the bit mask (headless Chromium). |
| `geo/render_territories.js` | Rasterizes territories, then absorbs small patches fully enclosed by another cuisine. |
| `geo/probes.txt` | ~190 reference places and the cuisine each should belong to. |
| `tools/` | `build.py` (assemble page), `check_places.py` (verify territories), `preview_territories.py` (flat territory map), `screenshot.js` (laptop + phone screenshots). |
| `dist/flavor-atlas.html` | Built page, as last published. |

## Build

```
npm install
npx playwright install chromium   # once
npm run all        # geo pipeline + build + territory checks
npm run preview    # optional: build/territories.png
npm run shots      # optional: build/shot_laptop.png, build/shot_phone.png
```

Python needs `numpy`, `scipy`, `pillow`.

- Changed only `data/cuisine_data.json` dish entries or `src/`? `npm run build` is enough.
- Changed cuisines, seeds or `geo/territories.mjs`? Run `npm run all`.

## Plan

1. ~~Dataset~~ 2. ~~Map visualizer~~ 3. Logging + saved data 4. Pantry proficiency, discovery counter, quests 5. Stats page 6. ~~Pixel art~~
