# The Last Recording

A playable first-person 3D psychological horror game built with **Three.js**, **React**, **TypeScript**, and procedural **Web Audio API** sound design. No paid APIs or external media assets are required—all textures, 3D geometry, winter music, ambient wind, and audio effects are generated directly in code.

## Running Locally

```bash
npm install
npm run dev
```

Then open the displayed local URL (typically `http://localhost:3000` or `http://localhost:5173`) in a modern browser.

## Build for Production

```bash
npm run build
npm run preview
```

## Controls

- **WASD** — Move around the bedroom
- **Mouse** (click to lock pointer, or click-and-drag) — Look around
- **Arrow Keys** — Alternative camera turn fallback
- **E** (or Left Click when locked) — Interact with objects
- **Shift** — Walk faster
- **C / Ctrl** — Crouch
- **M** — Mute / unmute audio
- **Esc** — Pause menu

## Story Flow

1. **Before Sleep (11:47 PM)** — Drink the cold glass of water on the bedside table, set it back down, check the bare surface of the table carefully, and go to sleep. Explore the room's environmental details (window, curtains, radiator, locked door, desk journal, empty cassette deck, mirror, wardrobe).
2. **Awakening (03:17 AM)** — Wake up to colder moonlight, swaying curtains, and a mysterious cassette resting on the exact bare spot you checked earlier.
3. **The Cassette (5 Stages)** — Interact with the cassette to play it: a winter music-box melody begins, a whispered voice emerges underneath, strange lines escalate as the tape detunes, the music suddenly cuts out, and the voice speaks alone.
4. **Aftermath** — After the ending reveal, choose **Explore Room** to inspect the altered handwritten journal entry on the desk and the condensation on the window.
