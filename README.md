# Hide + Seek: Great Britain

Plain HTML, CSS and JavaScript with no build step.

## Running it
1. Run `python -m http.server` in this folder.
2. Open http://localhost:8000 (the lobby).
3. **Testing on one PC:** Click **Test both on this PC** (or open `hider.html?room=CODE` and click **Seeker tab** in the header). Same-PC tabs sync instantly via `BroadcastChannel`.
4. **Online across two devices:** Host the folder on any static host (or HTTPS server), open the Hider screen, and send the **Copy link** URL (or room code) to the Seeker. Separate devices connect peer-to-peer via WebRTC (PeerJS).

## Files
- `index.html`: Lobby (Host as Hider, Join as Seeker, or test both on one PC)
- `hider.html`: Authoritative Hider screen (hiding spot, zone, hand, deck, answering)
- `seeker.html`: Separate Seeker screen (public clues, shading, questions, curses — never receives Hider secrets)
- `js/core.js`: 20 hub stations, helpers, API base URL, save key
- `js/stations.js`: 2,610 UK railway stations
- `js/questions.js`: Question rulebook, Overpass & Open-Meteo queries
- `js/cards.js`: 100-card deck, in-game dice roller, curses & Hangman
- `js/map.js`: Leaflet + OpenFreeMap + OpenRailwayMap layers
- `js/shade.js`: Ruled-out map shading and loading status
- `js/net.js`: Dual-transport room sync (`BroadcastChannel` + PeerJS) and Seeker state sanitizer
- `js/game.js`: Clock, travel, questioning, rendering and event handlers

Train and bus data: https://transitous.org/sources/ (open-source, non-commercial use only).
