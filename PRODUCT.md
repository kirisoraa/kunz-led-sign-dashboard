# Kunz LED

## Platform
web · desktop first, touch friendly, on the hackerspace LAN

## Stack
Svelte 5, TypeScript, Vite, Canvas, Fastify, WebSockets, SQLite, browser image conversion, Node on Debian LXC. No cloud dependencies.

## Users
Members and visitors of Kunz, usually on a laptop. No accounts or privileged editors.

## Product Purpose
Keep the 96×16 door sign interesting around the clock. A visitor should be able to make something, preview it privately and save it into a shared loop without stopping the show.

## Operating Context
One always-on scheduler, ordered by default, optional shuffle and transitions. Simulator unless explicitly configured. Sign HTTP acknowledges frames at about 6/s; target 4/s, drop stale frames. Preview is server output, not hardware readback.

## Capabilities and Constraints
Live synchronized playback and timeline; private drafts, explicit save with conflict detection. Automatic community library, remix, optional nickname, last 30 changes recoverable. Pixel and frame editing, bilingual text, images, GIFs, effects, clock. Default KUNZ when empty. No per-user permissions.

## Brand Commitments
Follow kunz.im. Laptop-first creative workspace, not a public landing page.

## Accessibility & Inclusion
Keyboard alternatives to drag actions, touch controls, visible focus, local fonts, Hebrew and English sign content.
