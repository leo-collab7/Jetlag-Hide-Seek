# Self-Hosted Japan MOTIS v2 Pipeline (Optional)

Japan Mode works **out of the box** in the browser using Transitous, public ODPT, real published Shinkansen/JR/private rail & ferry timetables, and OpenStreetMap.

If you want **100% live nationwide Japan timetable routing** (every JR line, Tokyo Metro, Toei, private railways, municipal GTFS-JP buses, underground station transfer graphs, and domestic ferries), run the included `ingest_japan_gtfs.py` script to build a local or cloud **MOTIS v2** server:

## 1. Run the ingestion script
```bash
export ODPT_CONSUMER_KEY="your_free_key_from_developer.odpt.org"
python3 ingest_japan_gtfs.py --out ./japan-motis-data
```

This pulls:
- **Base Map & Station Transfer Graph:** `japan-latest.osm.pbf` from Geofabrik (indoor pathways & station exits).
- **Open Rail & Buses (ODPT CKAN):** Static GTFS for JR East, Tokyo Metro, Toei Subway/Bus, and participating operators.
- **ODPT JSON-Only Operators (TokyoGTFS):** Hook for Keio, Odakyu, Seibu, Tobu, Tokyu, Sotetsu, Tsukuba Express, and Kanto buses.
- **Nationwide Buses & Ferries (Mobility Database `country_code=JP` + MLIT `gtfs-data.jp`):** Municipal GTFS-JP feeds (Kyoto, Osaka, Yokohama, Sapporo, Fukuoka Nishitetsu, etc.).
- **Closed Operators Folder (`gtfs/closed_operators/`):** Drop in personal/research synthetic GTFS zips for JR Central, JR West, JR Hokkaido, JR Shikoku, JR Kyushu, Kintetsu, Hankyu, Nankai, and Meitetsu.

## 2. Import & Launch MOTIS v2
```bash
motis import -c ./japan-motis-data/config.yml
motis server -c ./japan-motis-data/config.yml
```

## 3. Connect to the Game
Open `index.html` → expand **Japan transit & MOTIS / ODPT APIs** → paste your MOTIS API base URL (e.g. `https://your-motis-host/api/v6`) and/or your free ODPT API key → click **Save**.
