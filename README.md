# Hide + Seek: Great Britain

Plain HTML, CSS and JavaScript with no build step.

## Cloud Sync & Async Multiplayer
Game state is split into separate cloud documents (`pub`, `hider`, `seeker`, `photos`, `shade`) so **Hider and Seeker can play asynchronously even when the other player switches tabs, locks their phone, or goes offline**, and **both players can switch devices freely** simply by opening the same room code.
- **Built-in Cloud (zero setup):** Uses retained MQTT-over-WSS cloud storage (`broker.emqx.io` with `broker.hivemq.com` fallback) plus instant same-PC `BroadcastChannel` sync and local offline caching.
- **Optional Permanent Cloud DB:** Open **Cloud storage** at the bottom of `index.html` (or set `DEFAULT_CLOUD_DB` in `js/net.js`) to connect any free **Firebase Realtime Database** URL for permanent multi-week cloud persistence.

## Running it
1. Run `python -m http.server` in this folder (or deploy directly to GitHub Pages).
2. Open `index.html` (the Public Lobby).
3. **Play with others without sharing a code:** Click **Host public game** (or **Quick Match**) on the lobby page.
4. **Private games / switching devices:** Enter any room code under **Host or resume as Hider** or **Join or resume as Seeker** to start or resume from the cloud on any device.

## Network UTC clock
All game timers, timetables, deadlines, and logs run on **network-synced UTC** (`timeapi.io` / `worldtimeapi.org` + server HTTP `Date` header) rather than relying on your phone or PC clock, keeping both players and real UK timetables aligned even if a device clock is skewed.

## Hiding stations
Hiders must stay within 2 km of a **National Rail** or **Metro/Tube** station during the hiding period (bus stops do not count as hiding stations). The 2 km hiding zone centers on that rail or metro/tube station.

## Early train booking
While travelling (or viewing any station on the map), click **Book onward from …** or shift the departure board time (`+30m`, `+1h`, `Arrival`) and reserve up to 5 connecting services. When you reach each boarding station, the game automatically boards your reserved train.

## Multi-day mutual pause
Either player can click **Pause** in the header; once the other player clicks **Agree & Pause**, active walks, clocks, curses, time traps, and pending answer deadlines freeze cleanly in the cloud. If either player is aboard a moving train, tube, or bus, their ride is cut to the **very next stop** and the timer keeps running until they reach that stop, pausing automatically on arrival.

## Files
- `index.html`: Public Lobby, cross-device room resume, and optional Firebase Cloud DB settings
- `hider.html`: Authoritative Hider screen (private hiding spot, zone, hand, deck, answering)
- `seeker.html`: Self-sufficient Seeker screen (public clues, shading, travel, bookings, questions, curses — never receives Hider secrets)
- `js/lobby.js`: Serverless public room discovery (MQTT over WSS + `BroadcastChannel`)
- `js/net.js`: Cloud-first async sync engine (MQTT Retained / Firebase RTDB + `BroadcastChannel` + compact path serialization)
- `js/core.js`, `stations.js`, `questions.js`, `cards.js`, `map.js`, `shade.js`, `game.js`: Core rules, map, timetables, deck & UI

Train and bus data: https://transitous.org/sources/ (open-source, non-commercial use only).
