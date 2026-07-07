# Archive

A personal photo archive: one white page, one word, and a revolving globe of pictures.
Drag or swipe to spin the globe; tap a picture to see it large with its caption.

## Viewing the site

Double-click **`start.bat`**. It starts a tiny local server and opens the site at
http://localhost:8420 in your browser. (Browsers block parts of the site when an
HTML file is opened directly, which is why the server is needed.)

## Adding your photos

1. Copy your image files (`.jpg`, `.png`, `.webp`, ...) into the **`photos/`** folder.
2. Open **`photos/manifest.js`** and add one line per picture:

   ```js
   export const PHOTOS = [
     { src: "photos/rome-pantheon.jpg", title: "Pantheon oculus", date: "March 2026", place: "Rome" },
     { src: "photos/mumbai-dusk.jpg",   title: "Marine Drive",    date: "",           place: "Mumbai" },
   ];
   ```

   `title`, `date`, and `place` show in the caption when a photo is enlarged;
   leave any of them as `""` to omit it.

While the list is empty, the globe shows numbered gray placeholder tiles.
If you add fewer than about 30 photos, they repeat around the sphere so the
globe stays full; each copy still opens the correct caption.

Tip: export photos at around 1600-2000px on the long edge. Bigger files load
slower and look no better on the globe.

## The font

The wordmark and captions ask for **Helvetica Neue World 75 Bold**. If you own
the license, drop the file into `fonts/` named exactly
`HelveticaNeueWorld-75Bold.woff2` and it is picked up automatically. Without it,
the site falls back to Helvetica Neue (Mac/iPhone) or bold Arial (Windows/Android).

## Publishing later

The site is fully static (no build step), so any static host works:
GitHub Pages, Netlify, Vercel, Cloudflare Pages. Upload the whole folder
except `serve.ps1` / `start.bat` (harmless to include, just unnecessary).
