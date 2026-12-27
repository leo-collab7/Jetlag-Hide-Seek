# Hide + Seek: Great Britain

Plain HTML, CSS and JavaScript with no build step.

## Running it
1. Run `python -m http.server` in this folder (or deploy directly to GitHub Pages).
2. Open `index.html` (the Public Lobby).
3. **Play with others without sharing a code:** Click **Host public game** (or **Quick Match**) on the lobby page. Open rooms appear live for anyone visiting the site; click **Join as Seeker** to enter.
4. **Private games:** Use the **Host a private game** / **Join with a room code** cards below the public lobby, or toggle **Public / Private** in the Hider header.
5. **Testing on one PC:** Click **Test both on this PC** in the lobby. Same-PC tabs sync instantly over `BroadcastChannel`.

## Early train booking
While travelling (or viewing any station on the map), click **Book onward from …** or shift the departure board time (`+30m`, `+1h`, `Arrival`) and reserve up to 5 connecting services. When you reach each boarding station, the game automatically boards your reserved train.

## Multi-day mutual pause
Either player can click **Pause** in the header; once the other player clicks **Agree & Pause**, active walks, clocks, curses, time traps, and pending answer deadlines freeze cleanly. If either player is aboard a moving train, tube, or bus, their ride is cut to the **very next stop** and the timer keeps running until they reach that stop, pausing automatically on arrival. Both players can close their browsers and reopen the room on another day (using the saved **Resume Hider** / **Rejoin Seeker** buttons in the lobby) and mutually agree to **Resume**.

## Files
- `index.html`: Public Lobby (live open games, Quick Match, Host public/private, Join by code)
- `hider.html`: Authoritative Hider screen (hiding spot, zone, hand, deck, answering, Public/Private toggle)
- `seeker.html`: Separate Seeker screen (public clues, shading, questions, curses — never receives Hider secrets)
- `js/lobby.js`: Serverless public room discovery (EMQX / HiveMQ MQTT over WSS + `BroadcastChannel`)
- `js/net.js`: Dual-transport room sync (`BroadcastChannel` + PeerJS WebRTC with STUN) and Seeker state sanitizer
- `js/core.js`, `stations.js`, `questions.js`, `cards.js`, `map.js`, `shade.js`, `game.js`: Core rules, map, timetables, deck & UI

Train and bus data: https://transitous.org/sources/ (open-source, non-commercial use only).
