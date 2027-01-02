> **Unofficial Fan App:** *Jet-lag online* is a free, open-source, community-made fan project inspired by *Jet Lag: The Game*. It is not affiliated with, endorsed by, or sponsored by *Jet Lag: The Game*, Wendover Productions, or Nebula.

## v69 — Connect 4 Strict Fog of War (Hidden Opponent Location, Flights & Activity)
* **Zero Opponent Tracking or Leakage (`js/c4-game.js`):**
  * **Network-Level Split (`privR`/`privY` vs `pubR`/`pubY`):** Each team’s private doc (position, active flights/trains/drives/Ubers, budget, vetoes, deck, active challenges, buried treasures, and private Race Log) is synced ONLY on `privR`/`privY` for teammates on the same team. Opposing teams never subscribe to or fetch the other team’s private slot — even in network traffic.
  * **Strictly Claim-Only Public Sync:** `pubR`/`pubY` transmits ONLY claimed state codes (without revealing which challenge card was used), state-claim log lines, and mutual clock intents (pause / speed-up / skip night).
  * **Map, Scoreboard & Race Log Scrubbed:** Removed the opposing team’s map dot, active flight arcs/layover pins, driving routes, buried treasure markers, remaining budget from the scoreboard, and all non-claim opponent activity from the Race Log.
  * **Instant State-Claim Notification (`#c4Toast`):** Added a floating toast notification banner (`Team X claimed State (ST)!`) and Race Log entry whenever the opposing team claims a state — and nothing else.

## v68 — Upfront Unofficial Fan App Label
* Added a prominent **UNOFFICIAL FAN APP** notice banner at the top of the Lobby (`index.html`), **UNOFFICIAL** badges in the headers of all game screens (`index.html`, `hider.html`, `seeker.html`, `connect4.html`), and an upfront disclaimer at the top of `README.md`.

## v67 — Fixed Live Flights ("No Live Flights" Bug) + Connecting Flights in Manual Entry (Connect 4)
* **Fixed Live Flights Returning 0 Results (`js/c4-data.js`):**
  * **AviationStack Timezone Bug Fixed (`_parseAvstackTimeToMs`):** AviationStack puts airport local wall-clock time in `departure.scheduled` / `arrival.scheduled` with a misleading `+00:00` suffix. Previously `Date.parse()` treated US departures as UTC (5–8 hours in the past, and westward arrivals as negative durations), filtering out 100% of upcoming US flights. Now stripped and converted using the exact airport IANA timezone (`departure.timezone` / `arrival.timezone`).
  * **Upcoming Scheduled Query & Codeshare Dedup:** Switched AviationStack to `flight_status=scheduled&limit=100` (with automatic fallback for specific pairs) and replaced the blind codeshare drop (which hid ~40% of US regional flights like United Express / American Eagle / Delta Connection) with smart operating-flight deduplication that keeps mainline flight numbers.
  * **Local CORS Proxy Launcher (`serve_c4.py`):** Added a zero-dependency Python 3 server (`python3 serve_c4.py`) that auto-unlocks **Bright Data SERP** live Google Flights prices and **AviationStack** on same-origin `/api/brightdata` & `/api/aviationstack` with zero browser CORS blocks. Without `serve_c4.py`, direct browser mode skips the CORS-blocked Bright Data call cleanly and loads AviationStack immediately.
  * **Smarter Flight Cache:** Empty/error responses are no longer locked into the 15-minute cache.
* **Connecting Flights in Manual Entry (`js/c4-game.js`):**
  * Upgraded **+ Book Real Flight** to support **1 to 4 legs** (`+ Add Connecting Leg`, e.g. `ORD → DEN → BOI`) on a single real ticket price, auto-chaining each leg's origin to the previous leg's destination, validating layover times (min 15 min) across timezones, linking directly to Google Flights with stops enabled, drawing multi-leg flight arcs + layover hub pins on the map, and showing live **On Layover** / **Leg X/Y** status in the Active Trip banner.

## v66 — Zero Estimated Schedules, Prices, or Drive Times + Live API Quota Alerts (Connect 4)
* **Zero Estimates Anywhere:** Completely deleted all formula-estimated flight schedules (`c4EstimatedFlights`, `EST` placeholders), estimated flight durations (`c4EstimateBlockMins`), estimated walk-up flight fares (`c4EstimateWalkupFare`), free-flow OSRM drive-time suggestions, and interval-based Amtrak timetables/fares (`C4_AMTRAK_CORRIDORS`, `farePerMi`).
* **Pre-Configured Live APIs:** Wired up **TomTom Routing API** (live traffic driving & pedestrian routing), **Bright Data SERP API** (Google Flights JSON extraction), and **AviationStack** (HTTPS live departures & flight # tracker), plus live **Amtraker** station timetables and blank verified manual booking dialogs whenever a feed omits prices or times.
* **Automatic Request-Limit Alerts:** Monitors HTTP `429`/`402`/`403` and provider-specific quota codes (`usage_limit_reached`, `rate_limit_reached`, `daily_usage_limit_reached`, `x-brd-err-code`) across all APIs—immediately showing a toast alert, a persistent top panel banner, a Race Log warning, and session request counts inside **🔑 API Keys**. Flight results cache for 15 minutes (with a manual **↻ Refresh** button) to conserve API quota.

## v65 — Zero Fabricated Uber Fares, Rental Fees, or Drive Times (Connect 4)
* **No Fabricated Uber Fares or Rental Prices:** Deleted `c4EstimateUber()` (`$2.75 + $1.55/mi`), `c4EstimateRental()` (`$68/day + $0.18/mi`), and the hardcoded `$55` rental drop-off fee. Connect 4 now integrates live **Custom Uber Estimate API** endpoints (`hideseek_uber_api`) and provides a **Verified Ground Trip** booking dialog linked directly to the **Uber app** and **Google Maps** so players enter real Uber fares, pickup ETAs, and real rental car / drop-off quotes.
* **No Fabricated Drive or Walk Times:** Removed the straight-line `directMi * 1.24 / 60 mph` drive-time fallback and highway-based walking fallback. Added real-time traffic-aware routing via **TomTom Routing API** (free 2,500 req/day, CORS-enabled) and **Mapbox Directions (`driving-traffic`)**, plus **OpenRouteService** and **OSRM / OpenStreetMap** road & footpath routing (`routed-foot`). Free-flow OSRM times are explicitly labeled as *(no live traffic)* and never silently disguised as real traffic times.

## v64 — Complete US Commercial Airport Network & Proper Real-Data Flight System (Connect 4)
* **ALL Commercial US Airports (421 Built-In + Live OurAirports Hydration up to ~699):** Replaced the 44-airport stub with 421 built-in FAA commercial service US airports across all 50 states plus automatic 14-day cached hydration from OurAirports (`davidmegginson.github.io/ourairports-data/airports.csv`, `scheduled_service=yes`). Includes searchable origin/destination pickers, a `West+CHI` vs `All US` toggle, and zoom-aware canvas rendering on the map.
* **No More Fake Flight Numbers:** Eliminated the synthetic flight-number generator that fabricated bogus flights (like fake `UA2488 -> BOI` entries). Estimated fallback placeholders are now honestly marked `EST` with `~$` fares and airport-local timezones (`10:25 AM CST → 1:14 PM PST`).
* **Real Live Flight APIs & Real Pricing:** Added multi-provider browser integration (configurable inside Connect 4 via **🔑 API Keys** or in the Lobby) for **Amadeus Self-Service** (real live flights + real USD prices), **SerpApi Google Flights** (real live flights + USD prices), **AirLabs** (free 1,000 req/mo live schedules & flight tracking), **AeroDataBox (RapidAPI)** (live airport FIDS), and **AviationStack**.
* **Live Flight # Tracker & Verified Real-Flight Booking:** Track any real flight # (e.g., `UA2488`) via live schedule APIs + free keyless **OpenSky ADS-B** radar (with automatic IATA→ICAO mapping like `UA2488 → UAL2488`) + direct FlightAware & FlightRadar24 links, or click **+ Book Real Flight (Google Flights)** to book any exact real commercial flight & USD fare across all US airports with automatic timezone conversion.

## v63 — Connect 4 Across America Fixes (No Diagonals + Blank Screen Fix)
* **Fixed Connect 4 Blank Screen Crash:** Resolved the fatal global identifier collision (`SyntaxError: Identifier 'nowMs' has already been declared` between `js/core.js` and `js/c4-game.js`), moved `km()` into `js/core.js` so `connect4.html` never hits `ReferenceError: km is not defined`, added a null-safe team-state guard on reconnect/co-op join, and added automatic MapLibre GL → OpenStreetMap tile fallback if WebGL fails.
* **Removed Diagonal Wins in Connect 4 Across America:** Updated `c4CheckWin()` in `js/c4-data.js` and lobby/game text so only **North–South (vertical)** and **East–West (horizontal)** 4-in-a-row straight lines win — matching official *Connect 4 Across America* rules.

## v62 — Multi-Player Teams & Dual-Channel Cloud Chat (Hide + Seek & Connect 4)
* **Teams in Hide + Seek & Connect 4:** Multiple players can team up on the **Hider Team** or **Seeker Team** (and on **Team Red** or **Team Yellow** in Connect 4 Across America) with live online team rosters, customizable **Player Display Names**, and one-click **Invite teammate** links.
* **Dual-Channel Cloud Chat (`js/chat.js`):** Non-blocking floating **Team & Chat** drawer with unread counters and two channels:
  * **Private Team Chat:** Only visible to teammates on your side (**AES-256-GCM encrypted** with the Hider PIN for Hide + Seek Hiders).
  * **All Chat:** Room-wide chat between both teams.
  * Syncs in real time across HiveMQ + EMQX MQTT, optional Firebase Realtime Database, and same-PC `BroadcastChannel`.

# Jet-lag online

Plain HTML, CSS, and JavaScript multiplayer travel game suite with zero build step and built-in async cloud sync.

## Game Modes
1. **Hide + Seek** (Great Britain, Switzerland, Japan, New York City) — real transit feeds, auto map shading, PIN encryption, and mutual 1×–60× speed-up.
2. **Connect 4 Across America (`connect4.html`)** — race across the **22 contiguous US states west of the Mississippi River** starting from **Chicago O'Hare (ORD)** with a **$5,000 budget** for each team:
   - **Flights & Radar:** Built-in Western US commercial flight network (40 airports) with dynamic walk-up pricing, live **OpenSky** aircraft radar, direct **Google Flights** & **FlightRadar24** links, and optional **SerpApi (Google Flights)** / **AviationStack** API keys.
   - **Car Routing & Pricing:** Real highway routing via **OSRM / OpenStreetMap** with **UberX** pricing (allowed during No Driving debuffs) vs **Rental Car** ($68/day + fuel, $55 one-way drop-off) + **Google Maps** & **Uber** deep links.
   - **Western US Amtrak:** Live GPS tracking via CORS-enabled **`amtrak.io` / `Amtraker`** feeds + published timetables strictly for Western US Amtrak routes (Empire Builder, California Zephyr, Southwest Chief, Texas Eagle, Sunset Limited, Coast Starlight, Cascades, Capitol Corridor, Pacific Surfliner, Missouri River Runner, Heartland Flyer).
   - **18-Card Capitol Challenge Deck (same deck for each player, 2 Vetoes):** Travel to any unclaimed State Capitol building to draw a card, detour to a real OSM venue, and complete browser-enforced mini-games (Canvas Bowling, Bug Catching, State Song Rhythm, Busking, Newspaper Wordle with 15% auto-redraw, State Museum Quiz, Face/Landscape Painting Canvas, Spicy Meter, Buried $50 Treasure pins, Get Intoxicated 3h no-driving debuff, etc.).
   - **Geographic Connect 4 Win Detection:** Real straight-line North–South (vertical) and East–West (horizontal) line detection across all 22 state polygons (no diagonal lines), plus 3-in-a-row threat alerts, overnight Rest Period (with mutual Skip Night), Mutual Pause, and Mutual Speed-Up up to 60×.

## v59 — Mutual Speed-Up (1× Live or 2×–60× Timetable-Only)
* **1× Live runs 100% as normal:** By default every match runs at `1× Live` with real-time departures, live delays, MTA Bus Time / GTFS-RT live feeds, and standard pause/resume.
* **Mutual Speed-Up (up to 60×):** Either player can click **1× Live** in the top header to propose `2×`, `5×`, `10×`, `15×`, `30×`, `60×`, or any custom speed `1–60×`. Speed only changes once **both Hider and Seeker agree**.
* **Timetable-Only Mode:** Enabling speed `>1×` switches the match strictly to scheduled timetables (disabling live delay polling and live vehicle feeds) on a drift-free virtual clock synced across devices, while keeping question reply timers on real wall-clock time.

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

## Hider & Seeker PIN security
- **Hider PIN (AES-256-GCM encryption):** Private Hider state (`hider` cloud document — hiding spot, zone, hand, deck, and secret Hangman words) is encrypted in-browser with **AES-256-GCM** (PBKDF2-SHA256) using a private **Hider PIN**. Anyone opening `hider.html` without the PIN is blocked and cannot decrypt your game.
- **Backup Access & Lost PIN Recovery:** Set a personal **Master Recovery Key** (in the Lobby, inside any room’s `PIN` modal, or via `DEFAULT_MASTER_KEY` in `js/net.js`) so every room you host or join automatically wraps its room PIN with AES-256-GCM; enter your Master Key on any locked room to recover the PIN and unlock immediately. Also includes copyable `HSREC-…` Recovery Codes, a local Saved Room PIN Vault with `.json` backup Export/Import, a Hider **Reset Seeker PIN lock** button (lets a locked-out Seeker set a new PIN without losing progress), and an emergency room reset option.
- **Seeker PIN (ECDSA P-256 signed updates):** When the Seeker joins a room, an **ECDSA P-256** signing keypair is created and its private key is backed up to the cloud encrypted with the **Seeker PIN**. Every Seeker move, booking, curse update, and question is signed, and the Hider anchors the Seeker’s public key — blocking the Hider or anyone else from opening `seeker.html` or forging Seeker updates while letting the Seeker switch devices freely using their PIN or private `#pin=` resume link.

## 10-hour max hiding time
When hosting a room, choose a maximum hiding period from **1 to 10 hours** (default: **10 hours**) so you can reach anywhere across Great Britain, Northern Ireland, or UK islands (and finish hiding early whenever you settle).

## Hiding stations, ferries & travelling abroad
- **Travelling abroad is allowed for transit:** Both Hider and Seeker can ride ferries, trains, trams, and buses through Ireland or continental Europe (for example, Holyhead → Dublin Port → Dublin Connolly → Enterprise train to Belfast, or Fishguard/Pembroke → Rosslare → Dublin → Northern Ireland).
- **Hiding is strictly real UK only:** Only **England, Scotland, Wales, and Northern Ireland** count as the UK. British Crown Dependencies (**Isle of Man, Jersey, Guernsey / Channel Islands**), Republic of Ireland, and continental Europe are all treated as **Outside UK** (allowed for transit, never for hiding).
- Includes **32 Northern Ireland Railways (Translink)** stations, **56 ferry ports** (`PORTS`: 51 UK ports across England, Scotland, Wales & NI + 5 international transit ports in Ireland & France; Crown Dependency ports removed), and **13 abroad rail transit hubs** (`TRANSIT_HUBS`).
- **Real published ferry timetables (no anytime boarding):** The **Ferries** tab displays a chronological UTC departure board combining **real published operator timetables** (Stena Line, P&O Ferries, Irish Ferries, Wightlink, Red Funnel, CalMac, NorthLink, Pentland Ferries, DFDS, Brittany Ferries, and Isles of Scilly Travel — with day-of-week schedules and crossing durations), **Transitous** timetabled ferries, and **OpenStreetMap `route=ferry`** routes that have real timetable/interval tags. You can board scheduled sailings at the port or **early-book** them in advance; crossings without a real timetable cannot be boarded on demand.

## Early train booking
While travelling (or viewing any station on the map), click **Book onward from …** or shift the departure board time (`+30m`, `+1h`, `Arrival`) and reserve up to 5 connecting services. When you reach each boarding station, the game automatically boards your reserved train — even if you closed your browser or switched devices mid-journey, the game chronologically replays every completed leg and onward connection up to the current UTC time.

## Multi-day mutual pause
Either player can click **Pause** in the header; once the other player clicks **Agree & Pause**, active walks, clocks, curses, time traps, and pending answer deadlines freeze cleanly in the cloud. If either player is aboard a moving train, tube, or bus, their ride is cut to the **very next stop** and the timer keeps running until they reach that stop, pausing automatically on arrival.

## Online curses & Photo questions
- All 24 curses in the 100-card Hider deck are browser-enforced with browser-enforced casting costs and time limits — including Hider-picked 500 m **Unguided Tourist** Street View hunts (coordinates hashed, never leaked), forced street-junction rolls for 60 min under **Impenetrable Fog**, **Mediocre Travel Agent** 10-min stays, **Long Shot** 5-min guess / 45-min freeze, **Void**, **Chasm**, **Freewheeler**, **Urban Explorer**, **Bridge Troll**, **Grass-Toucher**, **U-Turn**, **Spotty Memory**, **Overflowing Chalice**, **Empty Mind**, **Hidden Hangman** (7 wrong / 3 losses + 10 min), and **Rewind** (endgame-only).
- Street View-friendly Photo questions plus one-click auto-generated north-up road trace canvases for **Trace nearest street or path** and **1 km of streets traced**.

## Files
- `index.html`: Public Lobby, cross-device room resume, and optional Firebase Cloud DB settings
- `hider.html`: Authoritative Hider screen (private hiding spot, zone, hand, deck, answering)
- `seeker.html`: Self-sufficient Seeker screen (public clues, shading, travel, bookings, questions, curses — never receives Hider secrets)
- `js/lobby.js`: Serverless public room discovery (MQTT over WSS + `BroadcastChannel`)
- `js/net.js`: Cloud-first async sync engine (MQTT Retained / Firebase RTDB + `BroadcastChannel` + compact path serialization)
- `js/core.js`, `stations.js`, `questions.js`, `cards.js`, `map.js`, `shade.js`, `game.js`: Core rules, map, timetables, deck & UI

Train and bus data: https://transitous.org/sources/ (open-source, non-commercial use only).

## Switzerland Mode (Metric & Browser-Enforced)
Select **Switzerland** on the lobby or Hider setup screen to play across Switzerland using live Transitous timetables (SBB, BLS, RhB, MGB, PostAuto, trams, cable cars, and Swiss lake boats):
- **Start & Zone:** Starts at **Luzern** (or Zürich HB, Bern, Basel SBB, Genève), 3-hour default hiding time (1–6 hours selectable), and an **800 m** hiding zone strictly inside Switzerland.
- **Combined Question Menu (Coins & Metric):** Relative (40 Coins), Radar + Thermometers (30 Coins), Photos (15 Coins, disabled inside 800 m zone), Oddball + 800 m Trace + Tentacles (10 Coins, disabled inside 800 m zone), and Precision (10 Coins).
- **Coin Shop:** Spend earned coins directly on `+5 / +10 / +15 / +20 / +30 Min` time bonuses, `Randomize Question` (50), `Veto Question` (60), `Double Next Payout` (75), and `Relocate Hiding Zone (30 min)` (250).
- **30-Spot Curse Dice Table (50 Coins/Die, 1–5 Dice):** Roll 1d6–5d6 to trigger the exact sum across all 30 browser-enforced metric curses (including blind 15.0 s Swiss Clock stopwatch, 3 m William Tell target, 5×5 Swiss Cheese memory puzzle, OSM-verified landmarks, Blackout, Change Location 15–60 min, Ransom Note, and more).

## Complete Swiss Rail Network & End-of-Game Role Switch (Carry & Release)
- **Full ~1,700-station Swiss network:** Switzerland mode automatically hydrates the entire Swiss railway station & halt network from the official SBB / opentransportdata.swiss DiDok dataset (with OSM Overpass and Transitous fallbacks) and caches it in `localStorage` for instant zero-latency reloads on the map and in distance/zone calculations.
- **Role Switch with Carry & Release (GB & Switzerland):** At the end of any round, either player can click **Switch roles** to start the next round in a fresh linked room with swapped Hider/Seeker roles starting from the previous Hider’s ending location. The hiding clock does **not** start immediately — instead, the new Hider carries the new Seeker with them via train, bus, ferry, or walking to leave remote areas, and the hiding clock starts only once the new Hider clicks **Let go of Seeker here**.

## Japan Mode (62 Questions & 100 Cards)
Select **Japan** on the lobby or Hider setup screen to play across all **47 Japanese prefectures** on **Japan Standard Time (JST, UTC+9)**:
- **Start, Time, Zone & Complete Rail Network:** Starts at **Tokyo Station** (or Shinjuku, Shin-Osaka, Kyoto, Nagoya, Hakata, Sendai, Sapporo), **3.5-hour** default hiding time (1–10 hours selectable), and a **2 km** hiding zone strictly inside Japan (matching UK). Automatically hydrates and caches **all ~8,500–9,300 Japanese railway stations nationwide** (Ekidata + 2024 MLIT N02 + OpenStreetMap fallback, cached in IndexedDB for instant reloads with viewport-culled canvas rendering).
- **62 Questions:** Matching (17, including **High-speed train line (Shinkansen)**, **Prefecture’s last letter**, and all 4 administrative tiers), Measuring (13), Thermometer (4 — `0.5 / 3 / 10 / 50 mi`), Radar (10 — `0.25 mi` to `100 mi` + Choose), Tentacles (8 — `1 mi` local + `15 mi` **Metro lines**, Zoos, Aquariums, Amusement parks), and Photos (10 — 20 min, including **1/2 Mile (800 m) of streets traced** and **Tallest mountain visible from station**).
- **100-Card Deck:** **55 Time Bonuses** (`25×5m, 15×10m, 10×15m, 3×20m, 2×30m`), **21 Power Ups** (`4×Randomize, 4×Veto, 2×Duplicate, 1×Move, 4×Discard 1 Draw 2, 4×Discard 2 Draw 3, 2×Expand +1 Draw 1`), and **24 Browser-Enforced Curses** including Japan-exclusive **Curse of the Census Taker** (town/city hall visit + ±25% population guess or +30 min Hider bonus) and **Curse of the Frozen Dot** (pin ≥ 1,000 ft away; 15-min check freezes Seeker 30 min if within 250 ft).
- **Multi-Pipeline Japan Transit & Ferries:** Works out of the box with Transitous, public ODPT, real published Shinkansen / JR / Private intercity rail & Japanese domestic ferry timetables (Tsugaru Kaikyo, Seikan, Shin Nihonkai, MOL Sunflower, Taiheiyo, Sado Kisen, Tokai Kisen, Hankyu, Meimon Taiyo, Ocean Tokyu, Miyajima, Shikoku, Sakurajima, plus OpenFerry links). Optionally connect your own **ODPT API key** or **self-hosted MOTIS v2** server (builder script included in `tools/japan-motis/`).

## New York City Mode (5 Boroughs, 72 Questions & 100 Cards)
Select **New York City** on the lobby or Hider setup screen to play within official **NYC municipal borders** (Manhattan, Brooklyn, Queens, The Bronx, and Staten Island) on **Eastern Time (ET)**:
- **Start, Time & Zone:** Starts at **Grand Central Terminal** (or Times Sq–42 St, Penn Station, Fulton St, Atlantic Ave–Barclays Ctr, Jamaica, 161 St–Yankee Stadium, St. George), **60-minute** default hiding time (30 min–3 hr selectable), and a **1/4 mile (402 m)** hiding zone strictly inside NYC’s five boroughs.
- **Complete NYC Public Transit Integration:**
  - **MTA Subway & Staten Island Railway (SIR):** Hydrates all ~496 NYC Subway & SIR stations from NY State Open Data (`data.ny.gov`), with official circular line bullets (`1–7`, `A–G`, `J/Z`, `L`, `M`, `N/Q/R/W`, `S`, `SIR`) and live MTA GTFS-RT + Transitous departures.
  - **MTA Bus Time API:** Built-in real-time NYC bus stop discovery (`stops-for-location.json`) and live bus departures (`stop-monitoring.json` with JSONP fallback) powered by your MTA Bus Time API key.
  - **LIRR, Metro-North & Roosevelt Island Tram:** All 25 LIRR stations inside NYC (Manhattan/Brooklyn/Queens), all 15 Metro-North stations inside NYC (Manhattan/The Bronx), and Roosevelt Island Tramway.
  - **NYC Ferry & Staten Island Ferry:** All 24 landings across all five boroughs with published 24/7 Staten Island Ferry and NYC Ferry schedules (East River, Astoria, South Brooklyn, Rockaway–Soundview, St. George).
- **72 Questions & 100-Card Deck:** Matching (20), Measuring (21), Thermometer (3 — `0.5 / 3 / 10 mi`), Radar (10 — `0.25–100 mi + Choose`), Tentacles (4 — `1 mi`), Photos (14 — 10 min), plus the 100-card deck (`55 Time Bonuses [3/6/9/12/18m] + 21 Power Ups [20-min Move] + 24 browser-enforced Curses`).
