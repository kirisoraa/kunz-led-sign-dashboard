# Kunz LED Studio: system behavior

## Users and access

Users share one library, one timeline and one sign. The server does not require a user account. A creator name identifies a clip but does not restrict access to it.

## Clips and frames

A clip is one item in the library. The timeline specifies which clips to play and in which order. A frame is one 96 × 16 pixel image.

| Clip type | How the server gets the frames |
| --- | --- |
| Pixel art | The browser sends the frames and the duration of each frame. |
| Image or GIF | The browser converts the file to pixel frames. The server does not store the original file. |
| Text | The server draws English or Hebrew text with local fonts. |
| Effect | The server calculates each frame from the clip settings and the elapsed time. |
| Clock | The server draws the time in its own time zone. |

## Limits

| Item | Limit |
| --- | --- |
| Library | 256 clips |
| Timeline | One entry per clip |
| Clip duration | 1 to 300 seconds |
| Pixel animation | 80 frames per clip |
| Frame duration | 250 to 10,000 ms |
| Transition duration | 0.25 to 5 seconds, but no more than half the clip duration |
| File size | 8 MiB per file |
| Image formats | JPEG, PNG, WebP and GIF |
| GIF size | 16 million pixels across all frames |
| History | 30 previous snapshots |

The browser increases GIF frame durations below 250 ms to 250 ms. It decreases durations above 10,000 ms to 10,000 ms.

## Changes and recovery

| Action | Result |
| --- | --- |
| Edit or preview a draft | The saved clip does not change. Closing the tab discards the draft. |
| Save a new clip | The server adds the clip to the library and the timeline. |
| Save an existing clip | The server checks the clip version. If the versions differ, the user must resolve the conflict. |
| Move or resize a clip on the timeline | The server saves the change immediately. |
| Remove a clip from the timeline | The library keeps the clip. |
| Delete a clip from the library | The server removes the clip from the library and the timeline. |
| Restore a snapshot | The server restores the library, timeline and shuffle setting. The mirror setting does not change. |
| Restart the server | Playback starts at the first clip. The server does not keep the pause state or playback position. |

## Output to the sign

The server calculates four frames per second. It sends only one HTTP request at a time. If a request is still in progress, the server skips the next transmission.

If the image does not change, the server sends it again after five seconds. A request times out after two seconds. After a failure, the server waits 2.5 seconds before it tries again.

The server sends the preview to browsers before it applies the brightness setting. The sign applies the mirror setting. Neither setting changes the saved frames.

## Software components

| Directory | Function |
| --- | --- |
| `src/` | Svelte browser interface, canvas editor and file conversion |
| `shared/` | TypeScript data types, artwork, effects and transitions |
| `server/` | Node.js playback, Fastify HTTP and WebSocket interfaces, text rendering and SQLite storage |
| `deploy/` | systemd service, example configuration and [installation procedure](deploy/proxmox.md) |
| `tests/` | Unit tests and browser tests |
