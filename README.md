# Emberwood

A co-op forest survival game for the browser. Keep the campfire burning, find the four lost kids and survive until Day 99.

**Play:** https://f34th3r.github.io/forest-nights/

Works on phones, iPads and desktop. Add it to your home screen on iOS for full screen.

## Playing together

1. One player taps **Host a camp**. A 5-letter room code appears in the top left.
2. Open the menu (top left) and tap **Copy invite link**, or just tell the other player the code.
3. The other player opens the link (or types the code) and taps **Join**.

Up to 6 players. The connection is peer-to-peer (WebRTC through PeerJS), so there is no game server: the host's device runs the world. If the host leaves, the session ends; the host can **Continue** later from the automatic save.

## How it works

- Chop trees, put the logs in your sack and feed the campfire. Each campfire level pushes the fog back and reveals more forest.
- Drop logs and scrap into the grinder, then craft at the bench: map, beds, farm plots, traps, crock pot, torches and more (5 bench tiers).
- At night something hunts in the dark. It stays out of the firelight and a flashlight makes it back off.
- Every bed and every rescued kid adds +1 day per night.

Controls on touch: left thumb moves (dynamic thumbstick), drag anywhere else to look, pinch to zoom, buttons for jump, swing, sprint and drop. Keyboard: WASD, Space, Shift, right mouse to look, wheel to zoom, E interact, Q drop, 1-9 hotbar, M map.

## Tech

Source is plain ES modules in `js/`. The published page loads one bundled file (`app.<hash>.js`, built with esbuild) so a visit never mixes old and new code. three.js for rendering, PeerJS for multiplayer. Everything is static files, so it runs from GitHub Pages.

Movement and camera use the default Roblox humanoid constants (walk speed 16 studs/s, jump power 50, gravity 196.2, camera distance 12.5, FOV 70, same touch sensitivities and thumbstick/jump button layout).

Emberwood is an original fan-made game. It is not affiliated with Roblox or with the makers of any other game. See [CREDITS.md](CREDITS.md) for asset licenses.
