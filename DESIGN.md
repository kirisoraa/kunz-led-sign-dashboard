---
name: Kunz LED Studio
description: Interface specifications for the 96 × 16 LED sign.
colors:
  primary: '#ff4dd6'
  graphite: '#0a0b0d'
  panel: '#101217'
  foreground: '#e6e7ea'
  secondary: '#a1a7b4'
  line: '#2a3040'
  ink: '#150c15'
typography:
  heading:
    fontFamily: 'Space Grotesk, Noto Sans Hebrew, sans-serif'
    fontSize: '18px'
    fontWeight: 600
    letterSpacing: '-0.035em'
    lineHeight: 1.2
  body:
    fontFamily: 'Space Grotesk, Noto Sans Hebrew, sans-serif'
    fontSize: '15px'
    lineHeight: 1.45
  data:
    fontFamily: 'JetBrains Mono, monospace'
    fontSize: '12px'
rounded:
  control: '3px'
  dialog: '4px'
spacing:
  row: '8px'
  field: '12px'
  workspace: '22px'
components:
  button-primary:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.ink}'
    rounded: '{rounded.control}'
    height: '34px'
  field:
    backgroundColor: '{colors.panel}'
    textColor: '{colors.foreground}'
    height: '34px'
    rounded: '{rounded.control}'
---

# Kunz LED Studio interface

## Overview

The monitor shows the server output. The editor shows the local draft. The two images can show different clips.

- Keep the 6:1 ratio of the sign.
- Use separate rows for timeline clips and animation frames.
- Show the clip image, name and duration in each timeline entry.

## Colors

Use magenta for the primary action, selected tools and keyboard focus. Use yellow for unsaved changes and connection faults. Include a text label for each fault.

**Playback and selection:** A vertical line shows the playback position. A border identifies the clip in the editor.

## Typography

| Font | Use |
| --- | --- |
| Space Grotesk | Headings, buttons and input fields |
| JetBrains Mono | Time, dimensions, coordinates and navigation |
| Noto Sans Hebrew | Hebrew text in the interface |

The sign uses separate fonts. A change to the interface font must not change the sign image.

## Layout

The desktop interface uses 94% of the window width, up to 1,420 pixels. The clip settings panel uses 255 to 310 pixels. The canvas uses the remaining width.

| Window width | Layout change |
| --- | --- |
| 880 pixels or less | Put the clip settings below the editor. |
| 740 pixels or less | Put the playback controls on a separate row. |
| 660 pixels or less | Show navigation icons without the text labels. |

If the timeline or frame row is too wide, scroll that row horizontally. Keep the page width constant.

## Components

- **Header:** Show the connection status and controls for the library, history and keyboard shortcuts.
- **Monitor:** Use rounded pixels to simulate the LEDs. Do not apply the light effect to the pixel grid.
- **Editor:** Use square pixels. Let the user switch the grid on or off.
- **Controls:** Use a circular button for play and pause. Use rectangular buttons for editor commands.
- **Keyboard focus:** Show a magenta outline two pixels wide.
- **Dialogs:** Ask for confirmation before you discard a draft, delete a clip or restore a snapshot.
- **Sequence controls:** Provide buttons to move clips and frames. Do not require a drag operation to change the clip order.
- **Playback:** Keep the draft in the editor when playback advances. Do not put controls over the pixel grid.
