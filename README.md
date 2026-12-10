# Flavor Atlas

A Stardew-style pixel-art world map of every dish I've cooked, growing into a cooking game. Dishes
live on their cuisine's territory on a real world map; uncharted cuisines stay muted. See
`PLAN.md` for the roadmap and `CLAUDE.md` for how the project is built.

## Layout

| Path | What it is |
|---|---|
| `data/cuisine_data.json` | Regions, 67 cuisines (with `seeds`: lat/lon points of real influence), 68 flavor ingredients, 35 dishes with counts, native names, flavors and lineage |
| `geo/project.mjs` | Coastlines (Natural Earth 50m) and 37 large lakes in the Patterson projection, 80°N to 56°S, plus every cuisine's seed points |
| `geo/territories.mjs` | Territory rules: country to cuisine table, plus splits (China by province, US by state, Inuit Nunangat, India, Isan, Romandy, DR Congo, overseas territories) |
| `geo/biomes.mjs` | Climate zones and the latitude of every row; sets the art pixel size `FS` |
| `geo/render_fine.js` | Rasterizes land, territories and climate zones at art-pixel resolution |
| `tools/sprites.py` | Tree, shrub, rock and floating-object sprites |
| `tools/paint_map.py` | The map painter: biomes, grass and flower motifs, cliffs, beaches, water, sea life, tree placements |
| `tools/export_web.py` | Copies map outputs into `web/` |
| `tools/check_places.py` | About 190 reference places (`geo/probes.txt`) must land in the right cuisine |
| `web/` | The site (Vite + TypeScript) |
| `legacy/` | The old single-file Claude artifact page, for reference |

## Run

```
npm install && npm --prefix web install
pip install numpy scipy pillow
npx playwright install chromium   # once, for screenshots and map rasterizing
npm run dev                       # site at http://localhost:5173
npm run site                      # production build into web/dist
npm run all                       # full map rebuild (geo, sprites, paint, export, checks)
npm run shots                     # build/shot_*.png at laptop, phone and zoomed views
```

Changed only the site code? `npm run dev` is enough. Changed cuisines, territories, sprites or the
painter? `npm run all`.
