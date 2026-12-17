# Kunz LED Studio

Kunz LED Studio controls a 96 × 16 RGB sign. Use a browser to make clips and set their sequence. The server repeats the sequence after you close the browser.

[Install on Proxmox](deploy/proxmox.md) · [Update an installation](deploy/proxmox.md#update-the-application) · [Check sign compatibility](#sign-hardware-and-compatibility)

![The sign preview shows the Kunz logo. The editor shows a different clip.](docs/studio.webp)

## Start the simulator

Use Node.js 24 LTS and npm. The minimum Node.js version is 22.18.

1. Open a terminal in the repository directory.
2. If `SIGN_URL` has a value, run `unset SIGN_URL`.
3. Run these commands:

   ```sh
   npm ci
   npm run build
   npm start
   ```

4. Open [http://127.0.0.1:3000](http://127.0.0.1:3000).
5. Check that the header shows **Simulator**.

The simulator does not send data to the sign. On the first start, the server creates `data/kunz.sqlite` with five example clips.

## Connect to the sign

**CAUTION:** Use only one server to control the sign. Two servers can overwrite each other’s frames.

1. Stop the simulator with `Ctrl+C`.
2. Stop any other server that controls this sign.
3. Start the server with the address of the sign. For example:

   ```sh
   SIGN_URL=http://10.5.40.63 BRIGHTNESS=0.25 npm start
   ```

4. Check that the header shows **Sign online**.
5. Check the image on the physical sign.
6. If the text reads backwards, select **Mirror sign**.

**Now playing** shows the frame that the server generates. The sign does not send an image back to the server. The sign can show the last frame after the server stops.

### Server settings

The server reads these environment variables at startup. The defaults below apply to `npm start`.

| Variable | Default | Function |
| --- | --- | --- |
| `SIGN_URL` | Not set | Use the base URL of the sign. Omit `/update`. |
| `BRIGHTNESS` | `0.25` | Set the RGB scale factor for the sign. Range: `0 < BRIGHTNESS ≤ 1`. |
| `HOST` | `127.0.0.1` | Select the network address for the dashboard. |
| `PORT` | `3000` | Select the TCP port for the dashboard. |
| `DATA_DIR` | `./data` | Set the directory for the SQLite database. |
| `TZ` | System time zone | Set the time zone for the clock. Example: `Asia/Jerusalem`. |

**CAUTION:** The dashboard has no access controls. Anyone with access can change or delete all clips.

Restrict access to trusted devices on the local network. Do not expose the dashboard to the internet. If you use a reverse proxy, preserve the `Host` header. Enable WebSocket connections on `/api/live`.

## Use the dashboard

### Add a clip

1. Select **Add clip**.
2. Select **Pixel art**, **Text**, **Image or GIF**, **Effect**, or **Clock**.
3. Make the clip in the editor.
4. Set the name and duration.
5. Check the clip in your browser. If necessary, select **Preview**.
6. Select **Save to loop**.

The server adds the clip to the library and the end of the timeline. Other users can now see and change the clip.

### Change a clip

Select a clip on the timeline. Playback continues while you work. Only your browser tab has the draft. If you close the tab before you save, you lose the changes.

Select **Save clip** to replace the saved version. If another user changed the clip, select **Save as new** to keep both versions. Select **Overwrite** only if you intend to replace the other version.

### Control playback

These actions affect all users immediately.

| Task | Action |
| --- | --- |
| Play a clip now | Select the play button on its thumbnail. |
| Change the order | Drag a clip or use the arrows in **Clip settings**. |
| Change the duration | Drag the right edge of a clip. |
| Play clips in random order | Select **Loop**. Select **Shuffle** to return to the timeline order. |
| Remove a clip from the timeline | Select the scissors in **Clip settings**. The clip stays in the library. |
| Reverse the image from left to right | Select **Mirror sign**. The preview and saved clips do not change. |

The server shows the Kunz logo if the timeline is empty. A transition starts when the next clip starts. It cannot take more than half the duration of that clip.

### Use the library and history

- In **Library**, search by clip name or creator. Use the type filter to limit the results.
- Select **Add to timeline** to use a saved clip. Each clip can occur only once on the timeline.
- Select **Remix** in the library to edit a copy. The copy button in the editor saves a new clip immediately.
- To restore a previous version, select **History**. Select a snapshot. Then select **Restore snapshot**.

The server keeps the last 30 snapshots. When you restore a snapshot, you replace the library, timeline and shuffle setting for all users. The server records the change as a new snapshot. It keeps the current **Mirror sign** setting.

### Edit pixels and frames

| Task | Control |
| --- | --- |
| Erase a pixel | Right mouse button |
| Select a color from the image | `Alt` + click |
| Change the zoom | `Ctrl` or `Cmd` + mouse wheel, or pinch on a touchscreen |
| Move the enlarged image | Hold `Space` and drag. |
| Copy part of a frame | Select an area. Copy it. Select the destination. Paste the copy. |
| Show the previous frame under the current frame | Select **Onion skin**. |
| Show all shortcuts | Select the keyboard button in the header. |

Set **Frame (ms)** for each frame. Select **Loop** to repeat the sequence. Select **Ping-pong** to play the sequence in both directions.

### Use an effect

Select **Add clip** and then **Effect**. Select one of the 14 thumbnails. Adjust the speed and, if available, the color.

**Conway’s Game of Life** has four starting patterns: Random, Gliders, Pulsars and R-pentomino. For **Random**, set the initial density. Select **New seed** to generate a different pattern. Each replay starts with the same saved pattern.

At 1× speed, the board advances four generations per second. Cells that cross an edge enter at the opposite edge. New cells are bright. Older cells change to blue.

**Rule 30** adds each generation to the bottom row. The other rows move up.

![Eight effects at four frames per second](docs/effects.gif)

## Sign hardware and compatibility

The door sign has 1,536 RGB pixels. The first LED shows the Wi-Fi connection status. The panel manufacturer and model number are unknown.

The dashboard and API pages on the sign match firmware revision `51dcaff`. This revision specifies the following settings:

| Parameter | Value |
| --- | --- |
| Target board | ESP32-S3-DevKitC-1 |
| FastLED driver | WS2811 |
| Data pin | GPIO 2 |
| Color order | GRB |
| Wiring | Serpentine. The LED chain changes direction at the end of each row. |

For a second sign with the same firmware and dimensions, change `SIGN_URL` to the new address. For a different controller, check its API against these requirements:

| Item | Requirement |
| --- | --- |
| Request | Accept `POST /update` without authentication. Use `Content-Type: application/json`. |
| Frame | Accept 96 arrays of 16 pixels each. Each array describes one column from bottom to top. |
| Pixel | Accept six hexadecimal digits in RGB order, for example `"ff8000"`. Do not include `#`. |
| Mirror | Reverse the column order for `?mirror=1`. If the controller does not support this option, switch off **Mirror sign**. |
| Response | Return an HTTP 2xx status and `{"status":"ok"}` within two seconds. |
| Speed | For four frames per second, complete each update in less than 250 ms. |

The server draws text before it sends the frame. The controller does not need a `/text` endpoint. A different API or resolution requires an adapter or a change to the software.

## Development and tests

Run `npm run dev` in one terminal. Run `npm run ui` in a second terminal. Open the URL that Vite shows.

Run these checks from the repository directory:

```sh
npm run check
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

If Chromium is already available, set `CHROMIUM_PATH` to its executable instead of installing it. The browser tests use two clients and a temporary simulator. The test for simultaneous edits expects an HTTP `409` response.

See [application behavior and limits](PRODUCT.md) and [interface specifications](DESIGN.md).
