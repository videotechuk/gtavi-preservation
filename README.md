# GTA VI Website Preservation Project

A local archive of every **Grand Theft Auto VI** website update. Each captured
snapshot is a fully self-contained static mirror of `rockstargames.com/VI`, and
a single landing page lets you pick which one to browse.

## Quick start

Double-click **`START.bat`** (or run `node launcher.js`), then open
<http://localhost:8080>.

The launcher:
1. Starts every build's own local server (each on its own port).
2. Serves the landing page on port **8080**, where you choose a build.

Close the `GTAVI Preservation Servers` window (or press `Ctrl+C`) to stop everything.

> Requires [Node.js](https://nodejs.org) (tested on v24). No `npm install` needed —
> the servers use only Node's built-in modules.

## Builds currently archived

| Build | Date | Port | Folder |
|-------|------|------|--------|
| Cover Art Day | 2026-06-23 | 8099 | `builds/cover_art_day/mirror` |
| June 24 | 2026-06-24 | 8123 | `builds/june_24/VI_New/mirror` |
| Pre-Order Now | 2026-06-25 | 8124 | `builds/pre-order_now/VI_Backup_2026-06-25/mirror` |

Each build also has its own `START.bat` inside its `mirror` folder if you want to
launch just that one snapshot.

## Adding a new capture

The landing page is data-driven from `builds.json`, so adding a future update is
two steps:

1. Drop the new mirror folder under `builds/` (it must contain a `server.js` and a
   `site/` directory — same shape as the existing ones).
2. Add an entry to `builds.json`:

   ```json
   {
     "id": "unique_id",
     "name": "Display Name",
     "date": "2026-07-01",
     "tag": "Short label",
     "description": "What changed in this capture.",
     "port": 8125,
     "serverDir": "builds/your_folder/mirror"
   }
   ```

   Use a **unique `port`** that no other build uses, and point `serverDir` at the
   folder containing that build's `server.js`.

Restart the launcher and the new build appears automatically — including a freshly
captured card thumbnail (see below). You normally don't need to set `thumb`; leave
it out and the launcher saves the capture to `landing/assets/thumbs/<id>.png`.

## Card thumbnails (automatic)

Each card shows a live screenshot of that build's homepage plus its **archived
size** (computed from the `site/` folder on startup).

- **On launch**, the launcher captures a thumbnail for any build that doesn't have
  one yet — so a newly added build gets its picture automatically.
- **To refresh** thumbnails after a site changed, run `node capture-thumbs.js`
  (recaptures all) or `node capture-thumbs.js --missing` (only missing ones).

Capture uses the `puppeteer-core` bundled inside `builds/cover_art_day/` driving a
local **Chrome or Edge**. If neither is found, capture is skipped and the card
falls back to the build's own `boot.png` / `test_local.png` — everything else still
works. Set the `CHROME_PATH` env var to point at a specific browser if needed.

## How a capture works

Each `builds/.../mirror/server.js` serves the static `site/` snapshot on a fixed
port and redirects `/` to `/VI`. If a requested asset wasn't captured, it falls
back to fetching from `rockstargames.com` (needs internet) and caches it. The
`capture-*.js` scripts in each folder are the Puppeteer tools originally used to
create the mirror.

## GitHub Pages hosting

The archive is also published as a fully static site at:

**https://videotechuk.github.io/gtavi-preservation/**

Build the static site with:

```
node build-static.js /gtavi-preservation
```

This writes a self-contained `docs/` folder (what GitHub Pages serves):

* copies each build's `site/` into `docs/builds/<id>/` **byte-for-byte** — no
  rewriting of any captured file (true preservation)
* generates `docs/sw.js`, a **service worker** that transparently maps the
  captured app's absolute `/VI/...` requests back to the archived copy of
  whichever build the requesting page belongs to
* injects a small shim into each capture's HTML that registers the service
  worker (reloading once on a cold first visit), fakes `location` to `/VI`
  while the app boots — the captures are Next.js apps that only hydrate on
  their original path — then restores the real URL
* generates the static landing page (which pre-registers the service worker,
  so entering a build needs no reload) and copies the brand assets

Pages is configured to serve from the **`main` branch `/docs` folder**. Re-run the
build, commit `docs/`, and push to update the live site.

> **Why a service worker?** The captures' chunk loader matches loaded `<script>`
> tags against their exact original `/VI/_next/...` URLs, so *any* URL rewriting
> stalls hydration forever. Serving the original bytes and remapping requests
> in-flight is the only static-hosting approach that lets the full app boot —
> intro animation, scroll experience, menus and all. The only requirement is a
> browser with service-worker support (all modern ones).

## Layout

```
GTAVI Preveration Project/
├─ START.bat            ← double-click to launch everything (local)
├─ launcher.js          ← starts all build servers + serves the landing page
├─ serve.js             ← shared: spawns each build's server
├─ capture.js           ← shared: live thumbnail capture (Puppeteer)
├─ capture-thumbs.js    ← refresh card thumbnails on demand
├─ build-static.js      ← generates the static docs/ site for GitHub Pages
├─ builds.json          ← manifest of every preserved build
├─ README.md
├─ landing/assets/      ← GTA VI fonts, logos, cover art, card thumbnails
├─ docs/                ← generated static site (served by GitHub Pages)
└─ builds/              ← local source captures (git-ignored; not pushed)
   ├─ cover_art_day/  ├─ june_24/  └─ pre-order_now/
```
