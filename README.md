# Kunz LED Studio

A shared, always-on playlist for the 96 × 16 RGB sign at Kunz. The server plays the loop even when every browser is closed. The workspace is inspired by [kunz.im](https://kunz.im).

![Kunz LED Studio playing the mountain logo while editing Space cat](docs/studio.webp)

## Run locally

Use **Node.js 24 LTS** and npm. The server runs the TypeScript sources directly (minimum Node 22.18). Run commands from the repository root.

```sh
npm ci
npm run build
npm start
```

Open **http://127.0.0.1:3000**. This starts a simulator with five editable clips and a SQLite database in `./data`. No sign traffic is sent unless `SIGN_URL` is set. Fonts and the built UI are served locally.

To run on the door, stop the simulator and start **one** playback server:

```sh
HOST=0.0.0.0 TZ=Asia/Jerusalem SIGN_URL=http://10.5.40.63 BRIGHTNESS=0.25 npm start
```

This immediately replaces the image on the sign. `BRIGHTNESS` scales hardware RGB values, not the preview (0 exclusive to 1 inclusive). The sign normally holds the last image after shutdown. Running a second controller or using the sign’s own dashboard can temporarily overwrite the display.

**Trusted LAN only.** There are intentionally no accounts, passwords or privileged controls. Everyone with access can edit, play, delete and restore everything. Restrict access to trusted clients using the LXC/network firewall. Do not publish it directly to the internet. If proxying, preserve the original `Host` header and support WebSocket upgrades on `/api/live`.

## Sign hardware and compatibility

The **Kunz door sign** is a 96 × 16 RGB matrix (1,536 pixels) with custom Wi-Fi firmware. Its `/` and `/docs` pages match the pages embedded in [alon-abadi/ledsign at `51dcaff`](https://github.com/alon-abadi/ledsign/tree/51dcaff1175fc5ccc6e09e8ddafb6a0c82697574) byte-for-byte. That firmware [targets the ESP32-S3-DevKitC-1](https://github.com/alon-abadi/ledsign/blob/51dcaff1175fc5ccc6e09e8ddafb6a0c82697574/platformio.ini#L11-L20) and [configures FastLED for WS2811, GRB color order, GPIO 2 and serpentine wiring](https://github.com/alon-abadi/ledsign/blob/51dcaff1175fc5ccc6e09e8ddafb6a0c82697574/src/main.cpp#L8-L20). These are firmware settings, not a verified panel brand or retail model number. The first LED shows Wi-Fi status.

**What works without code changes?** The Kunz installation is tested. Another 96 × 16 sign already running the same firmware should work by setting `SIGN_URL` to its base URL. Other controllers can also work, regardless of LED chipset, if they already implement the same [frame API](https://github.com/alon-abadi/ledsign/blob/51dcaff1175fc5ccc6e09e8ddafb6a0c82697574/src/main.cpp#L599-L662):

- Accept unauthenticated `POST /update` with `Content-Type: application/json`. Each frame is an array of 96 columns, each containing 16 bottom-to-top `rrggbb` strings without `#` (about 14 KB per frame).
- Support `?mirror=1` to reverse the 96-column axis, or turn off **Mirror sign** if the installation does not need it.
- Return HTTP success with JSON `{"status":"ok"}` within two seconds. Aim for under 250 ms per update to keep up with 4 FPS. Studio renders text itself, so `/text` is not required.

Matching dimensions or LED chips alone are **not** enough. For example, [stock WLED](https://kno.wled.ge/interfaces/json-api/) uses a different API, and a bare LED panel has no HTTP interface. Both need compatible firmware or an adapter. Other resolutions need a mapping layer or changes to Studio.

## Using the studio

- **Now playing** is the server’s live output, not a camera or a device readback. Double arrows enlarge it; the chevron collapses it. Playback controls affect everyone. Use **Loop** to switch to shuffle, or the play icon on a thumbnail to jump to that clip.
- **Mirror sign** beside Now playing flips the physical output left to right using the sign’s `?mirror=1` option. It defaults to on, applies even while paused, and persists independently of playlist history. The preview, editor and saved artwork stay unflipped.
- **Timeline:** select a clip to edit without interrupting playback. Drag clips to reorder or drag a right edge to resize. Arrow controls and the duration field offer alternatives. Ordering, resizing on the timeline and playback actions are shared immediately. Transitions belong to the incoming clip and run for at most half its duration.
- **Add clip:** draw pixel art, import a still or animated GIF, write English or Hebrew text, choose an effect, or add a server-local clock. Preview is private. Save adds a new clip to both the library and loop. Editing an existing clip updates it in place. Unsaved drafts only live in that tab. If someone else changes your clip, save as new or explicitly overwrite.
- **Pixels:** right-click to erase, Alt-click to sample, Ctrl/Cmd + wheel to zoom, Space + drag to pan. Pinch to zoom on touchscreens. Select a region, copy, then select a destination and paste. The layers icon ghosts the previous frame. Set frame times individually, duplicate, reorder and choose loop or ping-pong. See the keyboard icon for shortcuts.
- **Library:** search by creator or name, filter by type and hover for playback. Scissors remove a clip from the timeline without deleting it. A clip can appear once per timeline; remix for a separate copy. The editor’s copy action saves a remix immediately. Empty timelines play the built-in Kunz logo.
- **History:** restore one of the last 30 complete saved states. This changes the library, timeline and shuffle setting for everyone. A restore is itself a new save. Playback position and pause are not persisted.

Up to 256 library clips, 1–300 seconds each, 80 frames per clip, 250–10,000 ms per frame. Imports accept JPEG, PNG, WebP stills and GIFs up to 8 MiB (GIF: 16 megapixels across all frames). Images are converted in the browser. Fast GIF frames are lengthened to 250 ms. Text previews use the server’s local fonts, including a Hebrew fallback; scroll long messages so they remain legible.

## Procedural effects

Choose **Add clip → Effect** to try the 14 effects. The picker shows rendered thumbnails. The large preview plays locally unless you prefer reduced motion. Adjust speed and, where available, color. Nothing changes on the door until you save.

**Conway’s Game of Life** runs on a wrapping 96 × 16 board. Choose Random, Gliders, Pulsars or R-pentomino. On Random, adjust the starting density or press **New seed** until you like the pattern. Newly born cells are bright and survivors shift toward blue. At 1×, the simulation advances four generations per second. Saved clips restart from the same board on every loop, even if the controller skips a frame.

**Rule 30** draws each new generation along the bottom and scrolls the last 16 rows upward. The gallery below shows eight effects rendered by the same code as the sign, at 4 FPS. Aurora, Plasma, Rain, Fire, Starfield and Rainbow are also available.

![Animated previews of Game of Life, Kunz bounce, Synthwave, Jellyfish, Meteor shower, Lava lamp, Oscilloscope and Rule 30](docs/effects.gif)

## Proxmox / Debian LXC

For a fresh installation, follow the [Proxmox web UI and container console runbook](deploy/proxmox.md). It includes Node.js installation, simulator checks, optional library migration and the live handoff. The short version follows.

Use a separate unprivileged container, not the InvenTree container. Start with 1 vCPU, 1 GB RAM and 8 GB disk; allow extra RAM or swap for the frontend build. Enable start at boot, give it a stable LAN address, and ensure it can reach the sign over HTTP. Docker and nesting are not required.

Install Git, CA certificates, tzdata, **Node 24** and npm in the container. Check `node -v` and `command -v node`; the unit assumes `/usr/bin/node`. The distribution’s default Node may be too old. Copy or clone the repo to `/opt/kunz-led`. As root inside the container:

```sh
cd /opt/kunz-led
useradd --system --user-group --home-dir /var/lib/kunz-led --shell /usr/sbin/nologin kunz-led
npm ci
npm run build
npm prune --omit=dev
install -m 0644 deploy/kunz-led.service /etc/systemd/system/kunz-led.service
install -m 0640 deploy/kunz-led.env.example /etc/kunz-led.env
systemctl daemon-reload
systemctl enable --now kunz-led
journalctl -u kunz-led -n 30 --no-pager
```

Visit `http://<container-ip>:3000` and verify **Simulator** first. Edit `/etc/kunz-led.env`, uncomment `SIGN_URL`, then `systemctl restart kunz-led`. Expect **Sign online** after a successful frame. To disconnect, comment the line and restart. `PORT`, `HOST`, `BRIGHTNESS`, `TZ` and `SIGN_URL` are read at startup. `DATA_DIR` defaults to `data/` and is set to `/var/lib/kunz-led` by the service.

For a consistent backup, stop the service, copy **all** of `/var/lib/kunz-led`, and restart. For updates, stop the unit, update the checkout, rerun `npm ci && npm run build && npm prune --omit=dev`, and restart. Keep the data directory owned by `kunz-led`.

## Development and checks

```sh
npm run dev          # API + player, localhost:3000
npm run ui           # second terminal: Vite with /api and WebSocket proxy
npm run check        # Svelte and TypeScript
npm test             # scheduler, driver, drawing, storage and rendering
npm run build
npx playwright install chromium  # or point CHROMIUM_PATH at an existing Chromium
npm run test:browser # two clients on a disposable simulator, including an intentional 409 conflict
```

- `src/`: Svelte workspace, Canvas previews, local editing and GIF compositing.
- `shared/`: clip model, original pixel artwork, frame timing, transitions and procedural renderer. RGB is row-major, packed as six hex characters per pixel for storage.
- `server/`: Fastify HTTP and WebSocket server, SQLite snapshots referencing immutable clip versions, text rasterizer and 4 Hz playback. Only one hardware request can be in flight. Unchanged frames are refreshed every five seconds; failed writes back off and retry. The driver converts to 96 columns of 16 bottom-first RGB strings for `POST /update`. Firmware reserves one LED for connectivity.
- `docs/studio.webp`: screenshot of the built simulator with the bundled example clips, not a photo of the physical sign.
