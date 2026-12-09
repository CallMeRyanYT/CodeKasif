# Code KAŞİF website

Promotional and download site for **Code KAŞİF** by Keşfet Lab. Plain HTML, CSS and JavaScript: no build step, no dependencies to install.

## Run it

Serve the folder and open it:

```sh
npx serve .
```

The page also opens straight from disk (`index.html`), but the playable demo needs a web server, because it loads the game's JavaScript modules.

## Deploy

The live site (https://code-kasif-site.vercel.app) is the Vercel project `code-kasif-site` (team `cmr13`). It is not connected to git: it is deployed from this folder with the Vercel CLI (`vercel --prod`), and `.vercel/project.json` links the folder to the project.

- **Vercel:** import the folder (or repo) as a project with framework preset "Other". No build command, output directory is the project root.
- **GitHub Pages:** push the folder to a repository and enable Pages for the branch root.

All paths are relative, so the site also works from a sub-path such as `username.github.io/repo/`.

## Files

| Path | What it does |
| --- | --- |
| `index.html` | Page structure and all English copy |
| `css/styles.css` | Light and dark themes, layout, motion, reduced-motion support |
| `js/i18n.js` | Turkish copy, script-rendered strings in both languages, world and age-path content |
| `js/site.js` | Language and theme toggles, navbar, hero robot, world map, age paths, install checklist |
| `js/playground.js` | Hosts the playable demo's frame: loads it when near, sizes it, passes the language, rests it off screen |
| `demo/` | The playable demo: the game's own play screen with the first Explorer mission (see below) |
| `tools/sync-demo.mjs` | Refreshes the demo's copy of the game's modules, stylesheets and pictures |
| `js/release.js` | Live GitHub Release details, QR code, copy-link button |
| `vendor/qrcode.js` | QR Code Generator by Kazuhiko Arase (MIT) |
| `assets/` | Artwork copied from the game's `dist/assets/` folder, same filenames |

## Things you may want to change

- **Links** (APK, GitHub API, repo, browser game) are in one place at the top of `js/i18n.js` (`CK.links`).
- **Last known release** shown before GitHub answers, or when it rate-limits: `FALLBACK` at the top of `js/release.js`. The download button itself always points at `releases/latest/download/CodeKasif.apk`, so it never goes stale.
- **Demo mission:** `DEMO_MISSIONS` at the top of `demo/demo-app.js` (its place in the Explorer chapter, 0 = mission 1). The demo is one mission: when it is won, the last box offers only **Back to the site** (scrolls the page to the top) and **Download the app** (scrolls to the download section). In the site's frame the demo asks the page to scroll with a `back` or `download` message (`js/playground.js`); opened on its own it goes to `../` or `../#download`.
- **Worlds and age paths:** `CK.worlds` and `CK.paths` in `js/i18n.js`. The world pictures (`assets/world-*.webp` and their `-thumb` versions) are made from the game's maps (`journey-map.webp`, `mars-map.webp`, `ice-map.webp`).
- **Copy:** English in `index.html`, Turkish under the same key in `js/i18n.js`.

If an image is missing, the page swaps in a CSS or SVG stand-in, so it never shows a broken picture.

## The playable demo

The "Try it" section shows `demo/index.html` in a frame. That page runs the game's real code, so it looks and plays exactly like the game:

- Everything in `demo/` except `index.html`, `demo-app.js` and `demo.css` is a copy of a file from the game's `dist/` folder. The only change is the asset path (`/assets/…` becomes `../assets/…`).
- `demo/demo-app.js` is the mission-running part of the game's `app.js` (same functions, same order) without menus, maps, story, voice files, music and saved progress. It has no mission bar and no "Full game" button: the demo is a single mission.
- When the game's board, blocks, robot or styles change, run `node tools/sync-demo.mjs path/to/dist` (default `../dist`) and redeploy. If `app.js` changes how a mission is drawn or run, carry that change into `demo/demo-app.js` by hand.
- The game's "play in browser" address is `CK.links.play` in `js/i18n.js`.

## Keeping it smooth

Scrolling stays smooth because nothing animates unless it is on screen and every animation is a transform or opacity change the GPU can do alone. If you add effects, avoid `backdrop-filter`, `filter` on anything that moves, SVG `<animate>` tags, and animating many small elements separately; `site.js` adds `.is-away` to off-screen sections, which switches their animations off.
