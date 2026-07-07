# Design

## Theme

None, deliberately. Plain white page (`#ffffff`), black ink (`#000000`), grays only for secondary caption text and placeholder tiles. The photographs supply all color. No dark mode.

## Typography

- **Wordmark & titles:** "Helvetica Neue World 75 Bold" via `@font-face` (drop the licensed `HelveticaNeueWorld-75Bold.woff2` into `fonts/`), falling back to `"Helvetica Neue"` (macOS/iOS) then `Arial` bold (Windows/Android).
- Stack: `"Helvetica Neue World", "Helvetica Neue", Helvetica, Arial, sans-serif`.
- Wordmark: the single word **Archive**, top-left, `font-weight: 700`, `clamp(1.125rem, 1rem + 1vw, 1.5rem)`, letter-spacing `-0.01em`.
- Caption title: 700 weight; caption meta (date · place): 400 weight, `#555` minimum.
- No other type on the page.

## Layout

- Full-viewport WebGL canvas; the globe is centered and sized to fit the shorter viewport axis with breathing room.
- "Archive" fixed at top-left with `clamp(1.25rem, 4vw, 3rem)` padding. Nothing else is chrome.
- Enlarged viewer: opaque white overlay; image capped at `82vh` / `92vw`; caption below the image, left-aligned to it; close (×) top-right; prev/next chevrons at the sides (bottom corners on touch).

## Components

- **Globe:** photo tiles (64 today, grows with the archive; tiles shrink as the count rises so the sphere never crowds) on a Fibonacci sphere, tiles tangent to the surface, double-sided; white fog fades the far side. Auto-rotates slowly (one revolution ≈ 60s), drag/swipe to spin with inertia, drift resumes after idle.
- **Photo tile:** flat image plane, aspect ratio preserved from the source image, no border or shadow.
- **Viewer:** HTML overlay (not WebGL) for crispness and accessibility.

## Motion

- Globe drift: constant slow Y rotation; drag applies velocity with exponential decay (ease-out).
- Viewer open/close: 300ms opacity + slight scale (0.98 → 1), `cubic-bezier(0.22, 1, 0.36, 1)`.
- Hovered/pressed tile scales to 1.06 (lerped in the render loop).
- `prefers-reduced-motion: reduce`: no auto-rotation, no viewer transition, no tile scale; drag still works.

## Data

`photos/manifest.js` exports `PHOTOS: [{ src, title, date, place }]`. Empty manifest → the site generates numbered gray placeholder tiles so the globe is never empty.
