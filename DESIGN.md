---
name: Kunz LED Studio
description: A desktop broadcast desk for the Kunz door display.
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

# Design System: Kunz LED Studio

## Overview

**Creative North Star: The shared broadcast desk**

The interface borrows the boxed K, restrained graphite surfaces and magenta controls from kunz.im. The sign is the brightest object at the workbench. Playback and editing have separate visual identities so visitors can draw without worrying that every stroke is live.

**Key Characteristics:**
- A 6:1 output monitor and a square-cell drawing surface.
- One horizontal strip for the program and one for a clip’s frames.
- Real artwork in every thumbnail.

## Colors

Magenta marks actions and selection. Thin blue-grey lines separate groups. Secondary text carries timing and metadata. Warm yellow indicates unsaved changes or connection issues.

**The Two Cursors Rule.** The moving line marks playback. A stationary outline marks selection.

## Typography

Space Grotesk for headings, fields and actions. JetBrains Mono for measurements, timecodes, compact navigation and the wordmark. Noto Sans Hebrew supports bilingual input. Sign glyphs are independent of the interface type scale.

## Layout

The workspace takes 94% of the window up to 1420px. The editor places a flexible canvas beside a 255–310px inspector. At 880px and below the inspector moves underneath. At 740px playback controls occupy a separate row. Wide sequences scroll inside their own strips.

## Elevation & Depth

Use ruled bands and tonal changes in the workspace. Reserve offset shadows for dialogs and transient notifications. Only the LED monitor simulates emitted light.

## Shapes

Square frames, straight separators, minimally rounded controls. The circular play/pause button distinguishes playback from editing commands.

## Components

The masthead holds the brand, output status and shared resources. The LED monitor uses inset rounded diodes, while editing uses square pixels and an optional grid. Clip thumbnails combine artwork, name, duration and a drag grip. Active tools use tinted magenta with a border. Focus uses a two-pixel magenta outline; disabled actions recede. Dialogs protect unsaved changes and confirm shared destructive actions.

## Do's and Don'ts

### Do:
- Do preserve the 6:1 pixel geometry across breakpoints.
- Do keep private preview distinct from shared playback.

### Don't:
- Don't render editor chrome over the drawing grid.
- Don't rely on drag alone for sequence changes.
