# Dashboard checks

Use the simulator for these checks. See the [interface specifications](../../DESIGN.md) for dimensions, colors and fonts.

## Playback and selection

1. Start playback with two or more clips on the timeline.
2. Select a clip other than the one on the monitor.
3. Change the clip in the editor.
4. Wait for the next clip to start.
5. Check that the playback line moves to the next clip.
6. Check that the selection border stays on the clip in the editor.
7. Check that the editor keeps the changes.

## Private preview

1. Open the dashboard in a second browser tab.
2. Select **Preview** in the first tab.
3. Check that the second tab shows the original clip.
4. Select **Save clip** in the first tab.
5. Check that the second tab shows the new version.

## Screen size and controls

Repeat these checks at desktop and phone widths:

- Check that the monitor shows all 96 columns and 16 rows.
- Check that **Add clip** is visible without vertical scrolling.
- Check that the timeline scrolls independently of the page.
- Use the arrow buttons to change the clip order.
- Use the keyboard to select a tool. Check that the focus outline is visible.
