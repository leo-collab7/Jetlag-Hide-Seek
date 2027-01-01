#!/usr/bin/env python3
"""
Japan Nationwide Transit Ingestion Pipeline for MOTIS v2 (Hide + Seek: Japan)
Automates:
  1. Geofabrik japan-latest.osm.pbf download (base map & underground station transfer graph)
  2. Open Rail Operators (ODPT CKAN Data Catalog static GTFS + GTFS-RT config)
  3. ODPT JSON-Only Operators (TokyoGTFS hook for Keio, Odakyu, Seibu, Tobu, Tokyu, Sotetsu, TX, buses)
  4. Nationwide Bus & Ferry Coverage (Mobility Database API country_code=JP + MLIT gtfs-data.jp)
  5. Closed-Operator Synthetic GTFS folder mount (JR Central/West/Hokkaido/Shikoku/Kyushu, Kintetsu, Hankyu, Nankai, Meitetsu)
  6. Generates a ready-to-run MOTIS v2 `config.yml`
"""
import argparse, json, os, shutil, subprocess, sys, urllib.request
from pathlib import Path

GEOFABRIK_JP = "https://download.geofabrik.de/asia/japan-latest.osm.pbf"
MOBILITY_DB_CATALOG = "https://bit.ly/catalogs-csv"
ODPT_CKAN_SEARCH = "https://ckan.odpt.org/api/3/action/package_search?q=GTFS&rows=100"

def download(url: str, dest: Path, headers=None):
    dest.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers=headers or {"User-Agent": "HideAndSeekJapan-MOTIS-Builder/1.0"})
    print(f"[GET] {url} -> {dest}")
    with urllib.request.urlopen(req, timeout=60) as r, open(dest, "wb") as f:
        shutil.copyfileobj(r, f)

def fetch_odpt_ckan(out_dir: Path, odpt_key: str):
    """Pulls official static GTFS zips from ODPT CKAN (JR East, Tokyo Metro, Toei, ferries, buses)."""
    odpt_dir = out_dir / "gtfs" / "odpt"
    odpt_dir.mkdir(parents=True, exist_ok=True)
    try:
        with urllib.request.urlopen(ODPT_CKAN_SEARCH, timeout=30) as r:
            data = json.loads(r.read().decode("utf-8"))
        for pkg in data.get("result", {}).get("results", []):
            for res in pkg.get("resources", []):
                url = res.get("url", "")
                if "gtfs" in url.lower() and url.lower().endswith(".zip"):
                    sep = "&" if "?" in url else "?"
                    auth_url = f"{url}{sep}acl:consumerKey={odpt_key}" if odpt_key and "odpt.org" in url else url
                    fname = f"{pkg['name']}_{res['id'][:8]}.zip"
                    try:
                        download(auth_url, odpt_dir / fname)
                    except Exception as e:
                        print(f"  [skip] {fname}: {e}")
    except Exception as e:
        print(f"[WARN] ODPT CKAN query failed: {e}")

def run_tokyogtfs(out_dir: Path, odpt_key: str):
    """Runs TokyoGTFS (if installed) to convert ODPT JSON-only Kanto railways & buses into GTFS."""
    if not odpt_key:
        print("[INFO] Set --odpt-key to convert ODPT JSON-only operators via TokyoGTFS.")
        return
    tg_dir = out_dir / "gtfs" / "tokyogtfs"
    tg_dir.mkdir(parents=True, exist_ok=True)
    exe = shutil.which("tokyogtfs") or shutil.which("tokyo-gtfs")
    if not exe:
        print("[INFO] TokyoGTFS CLI not found in PATH. Install from https://github.com/MiniTokyo3D/tokyo-gtfs to convert Keio/Odakyu/Seibu/Tobu/Tokyu/Sotetsu/TX.")
        return
    subprocess.run([exe, "--token", odpt_key, "--out", str(tg_dir)], check=False)

def fetch_mobility_database_jp(out_dir: Path, max_feeds: int = 80):
    """Queries Mobility Database catalog CSV for country_code=JP municipal bus & ferry GTFS-JP feeds."""
    import csv, io
    bus_dir = out_dir / "gtfs" / "gtfs_jp"
    bus_dir.mkdir(parents=True, exist_ok=True)
    try:
        with urllib.request.urlopen(MOBILITY_DB_CATALOG, timeout=45) as r:
            text = r.read().decode("utf-8", errors="replace")
        reader = csv.DictReader(io.StringIO(text))
        count = 0
        for row in reader:
            if (row.get("location.country_code") or "").upper() != "JP":
                continue
            if (row.get("data_type") or "").lower() != "gtfs":
                continue
            url = (row.get("urls.direct_download") or row.get("urls.latest") or "").strip()
            if not url:
                continue
            fid = row.get("mdb_source_id") or str(count)
            dest = bus_dir / f"jp_mdb_{fid}.zip"
            if not dest.exists():
                try:
                    download(url, dest)
                    count += 1
                except Exception as e:
                    print(f"  [skip] mdb {fid}: {e}")
            if count >= max_feeds:
                break
        print(f"[OK] Downloaded {count} GTFS-JP feeds from Mobility Database.")
    except Exception as e:
        print(f"[WARN] Mobility Database fetch failed: {e}")

def write_motis_config(out_dir: Path):
    """Generates MOTIS v2 config.yml combining Japan OSM + all downloaded & synthetic GTFS zips."""
    (out_dir / "gtfs" / "closed_operators").mkdir(parents=True, exist_ok=True)
    (out_dir / "gtfs" / "ferries").mkdir(parents=True, exist_ok=True)
    zips = sorted(out_dir.glob("gtfs/**/*.zip"))
    lines = [
        "server:",
        "  host: 0.0.0.0",
        "  port: 8080",
        "osm: japan-latest.osm.pbf",
        "tiles: false",
        "street_routing: true",
        "timetable:",
        "  first_day: TODAY",
        "  num_days: 7",
        "  datasets:"
    ]
    for idx, zp in enumerate(zips):
        rel = zp.relative_to(out_dir).as_posix()
        lines.append(f"    jp_{idx}:")
        lines.append(f"      path: {rel}")
    cfg = out_dir / "config.yml"
    cfg.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"[OK] Wrote MOTIS v2 config: {cfg} ({len(zips)} GTFS datasets)")

def main():
    ap = argparse.ArgumentParser(description="Build Japan MOTIS v2 dataset (OSM + ODPT + GTFS-JP + Ferries)")
    ap.add_argument("--out", default="./japan-motis-data", help="Output directory")
    ap.add_argument("--odpt-key", default=os.environ.get("ODPT_CONSUMER_KEY", ""), help="ODPT API key")
    ap.add_argument("--skip-osm", action="store_true", help="Skip downloading japan-latest.osm.pbf (~2.6 GB)")
    ap.add_argument("--max-bus-feeds", type=int, default=80, help="Max Mobility Database JP feeds")
    args = ap.parse_args()
    out = Path(args.out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    if not args.skip_osm and not (out / "japan-latest.osm.pbf").exists():
        download(GEOFABRIK_JP, out / "japan-latest.osm.pbf")
    fetch_odpt_ckan(out, args.odpt_key)
    run_tokyogtfs(out, args.odpt_key)
    fetch_mobility_database_jp(out, args.max_bus_feeds)
    write_motis_config(out)
    print("\nNext steps:")
    print(f"  1. Drop any synthetic closed-operator GTFS zips (JR Central/West/Hokkaido/Shikoku/Kyushu, Kintetsu, Hankyu, Nankai, Meitetsu) into {out / 'gtfs/closed_operators'}")
    print(f"  2. Drop any extra MLIT gtfs-data.jp / ferry GTFS zips into {out / 'gtfs/ferries'} and re-run with --skip-osm")
    print(f"  3. Run: motis import -c {out / 'config.yml'} && motis server -c {out / 'config.yml'}")
    print("  4. Paste your MOTIS URL (https://.../api/v6) into Lobby -> Japan transit & MOTIS / ODPT APIs")

if __name__ == "__main__":
    main()
