# Product

## Register

brand

## Users

Aayush Mondkar (architecture student, owner of the site) and anyone he shares the link with: friends, family, studio peers. Visitors arrive to browse his photographs, on phones as often as on laptops. There is nothing to buy and nothing to sign up for; the job is looking.

## Product Purpose

A personal photo archive. One page, one object: a revolving globe made of Aayush's pictures. Visitors spin it, find an image, and open it large with a short caption (title, date, place). Success is a visitor idly spinning the globe longer than they meant to.

## Brand Personality

Quiet, exact, gallery-like. The site has no theme by design: plain white, black type, and the photographs carry all the color. The single word "Archive" is the entire identity. The craft lives in the motion of the globe, not in decoration.

## Anti-references

- Portfolio-template sites: no nav bar, no hero copy, no about section, no footer links.
- Masonry/grid photo dumps (Pinterest, default Squarespace galleries): the globe is the only browsing surface.
- Anything themed: no tinted backgrounds, no accent color, no dark mode variant. White, black, photos.

## Design Principles

1. **The photographs are the palette.** Every non-photo element is white, black, or gray; nothing competes.
2. **One object, fully crafted.** All motion budget goes into the globe: its drift, drag inertia, and the open/close of a picture.
3. **Nothing to learn.** The globe invites touch on sight; a tap does the obvious thing; closing is always one gesture away.
4. **Mobile is the first screen, not the fallback.** Touch drag, viewport fit, and tap targets are designed before mouse hover.

## Accessibility & Inclusion

- `prefers-reduced-motion`: the globe does not auto-rotate and the viewer opens without transitions; dragging remains available.
- Enlarged viewer is keyboard operable: Escape closes, arrow keys move between photos.
- Text is pure black on pure white (21:1). Captions never sit on top of images.
- Alt text comes from each photo's title in the manifest.
