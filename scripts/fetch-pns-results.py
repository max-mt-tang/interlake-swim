#!/usr/bin/env python3
"""Download published Pacific Northwest Swimming meet-result ZIPs.

The source files are cached outside Git. Run with --cache to choose a directory.
"""

import argparse
import concurrent.futures
import json
import pathlib
import time
import urllib.error
import urllib.request

BASE = "https://www.pns.org"
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; InterlakeSwimResults/1.0)"}


def request(path, body=None):
    headers = dict(HEADERS)
    if body is not None:
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(
        BASE + path,
        data=json.dumps(body).encode() if body is not None else None,
        headers=headers,
    )
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=45) as response:
                return response.read()
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError):
            if attempt == 3:
                raise
            time.sleep(2 ** attempt)


def files_for_event(event):
    event_id = event["event_id"]["value"]
    files = json.loads(request(f"/rest/ondeck/v2/meetfile/{event_id}/teamEventFile/list", {}))
    candidates = [
        file for file in files
        if file["name"].lower().endswith(".zip")
        and "result" in file["name"].lower()
        and "backup" not in file["name"].lower()
    ]
    return event_id, {
        "event": event["title"]["value"],
        "date": event["event_start"]["displayValueISO"],
        "files": candidates[:1],
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--cache", required=True)
    parser.add_argument("--start", default="2021-01-01")
    parser.add_argument("--end", default="2027-01-01")
    args = parser.parse_args()
    cache = pathlib.Path(args.cache)
    cache.mkdir(parents=True, exist_ok=True)
    events = json.loads(request("/rest/calendar/rawData", {
        "startDate": args.start + "T00:00:00.000Z",
        "endDate": args.end + "T00:00:00.000Z",
        "timezone": "America/Los_Angeles",
        "includeOnDeck": True,
        "eventType": 5,
        "eventTypes": [5],
    }))
    events = [event for event in events if "[RESULTS]" in event["title"]["value"].upper()]
    print(f"Found {len(events)} events marked with results", flush=True)
    manifest_path = cache / "manifest.json"
    manifest = json.loads(manifest_path.read_text()) if manifest_path.exists() else {}
    missing = [e for e in events if str(e["event_id"]["value"]) not in manifest]
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        futures = [pool.submit(files_for_event, event) for event in missing]
        for i, future in enumerate(concurrent.futures.as_completed(futures), 1):
            try:
                event_id, result = future.result()
                manifest[str(event_id)] = result
            except Exception as error:
                print(f"Metadata error: {error}", flush=True)
            if i % 50 == 0:
                manifest_path.write_text(json.dumps(manifest, indent=2))
                print(f"Checked {i}/{len(missing)} event files", flush=True)
    manifest_path.write_text(json.dumps(manifest, indent=2))
    downloads = [(event_id, value["files"][0]) for event_id, value in manifest.items() if value["files"]]
    def download(item):
        event_id, file = item
        target = cache / f"{event_id}.zip"
        if not target.exists():
            target.write_bytes(request(file["url"]))
        return target
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        futures = [pool.submit(download, item) for item in downloads]
        for i, future in enumerate(concurrent.futures.as_completed(futures), 1):
            try:
                future.result()
            except Exception as error:
                print(f"Download error: {error}", flush=True)
            if i % 50 == 0:
                print(f"Downloaded {i}/{len(downloads)} results files", flush=True)
    print(f"Cached {sum(1 for _ in cache.glob('*.zip'))} results ZIPs", flush=True)


if __name__ == "__main__":
    main()
