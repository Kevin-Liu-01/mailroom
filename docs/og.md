# The share image

`public/og.png` is a screenshot of `/og`, a page that lays the hero out at exactly 1200×630 and paints it dark with the
theme's own tokens inline (so the box is dark even on a light page). A 4px magenta outline marks the box for cropping.
The card sets "sorted" with `<SortedWord still />`, so the word stands in steel from the start and the capture never
waits for the hero's sort. The steel needs WebGL2, which headless Chrome has.

To regenerate after a change to the hero scene, the headline or the tokens:

1. Run the dev server, then capture the page with headless Chrome at 2× (no window opens):

   ```bash
   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --force-device-scale-factor=2 \
     --virtual-time-budget=12000 --window-size=1456,1000 --user-data-dir="$(mktemp -d)" --hide-scrollbars \
     --screenshot=og-raw.png http://localhost:3000/og
   ```

2. Crop inside the magenta outline. The page's scroll wrapper clips the outline's top and bottom bands, so read all
   four edges from the side bands: the box is 2400×1260 device pixels, at (256, 258) with the current 65px header.
3. Resize the crop to 1200×630 with a Lanczos filter and write `public/og.png`. Keep it under 300 KB.
4. Check that `<meta property="og:image">` on production points at `/og.png`.

The metadata lives in `src/app/layout.tsx` (`openGraph.images`, `twitter.images`). The page is `robots: noindex`.
