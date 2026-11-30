# Smartspatula Kitchen

One tool for your whole kitchen: the recipe collection, a fresh pick every night, a weekly planner and one combined shopping list.

## What's where

| Path | What it is |
| --- | --- |
| `index.html` | The recipe site — **all recipe cards live here; this is the one place to edit recipes** |
| `recipes/` | One page per recipe, generated from `index.html` (don't edit by hand) |
| `sitemap.xml` | List of all pages for Google, generated |
| `tools/build_recipe_pages.py` | Rebuilds `recipes/` and `sitemap.xml` |
| `contact.html` | Contact page |
| `css/styles.css` | Main look: colors, fonts, cards, filters |
| `css/site.css` | Shared header/footer and the contact page |
| `js/recipes.js` | Search, filters, sorting, ratings |
| `js/filters-panel.js` | The "More filters & sorting" panel |
| `js/kitchen-tools.js` | Tonight's pick, spotlight, fridge search, planner, shopping list, favorites |
| `js/recipe-page.js` | Recipe pages: servings scaler, US/metric, cook mode, save, planner, print, share |
| `css/recipe.css` | Recipe page look, cook mode and print layout |
| `js/contact.js` | Contact form — set `FORM_ENDPOINT` or `CONTACT_EMAIL` at the top |
| `images/covers/` | Share images for each recipe (generated, don't edit) |
| `images/own/` | **Your own photos.** Name a file after the recipe's page, e.g. `creme-brulee.jpg`, and rebuild |
| `photo-log.csv` | Where every image came from and its license. Add a row for every new photo |
| `css/theme.css` | The current look: colors, fonts, covers, homepage layout |
| `js/home.js` | Homepage search box and "Show all recipes" |

## Adding or editing a recipe

1. Add or edit the recipe card in `index.html` (copy an existing `<article class="card">` as a template).
2. Rebuild the recipe pages:

   ```bash
   python3 tools/build_recipe_pages.py
   ```

3. Commit and push. Every recipe title must be unique; the script will tell you if two clash.

If the site moves to its own domain, change `BASE_URL` at the top of the script and rebuild.

## Preview locally

Open `index.html` in a browser, or run a tiny local server from this folder:

```bash
python3 -m http.server 8000
```

Then visit http://localhost:8000.

## Photos

Only use photos you took yourself or that come with a license allowing commercial use (for example Unsplash).
Credit is not the same as permission. Log every photo in `photo-log.csv`.
