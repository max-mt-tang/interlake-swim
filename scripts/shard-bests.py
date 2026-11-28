#!/usr/bin/env python3
"""Pack public bests into small Firestore documents for low-cost prefix search."""

import argparse
import collections
import json
import pathlib
import re
import unicodedata


def clean(value):
    ascii_text = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", " ", ascii_text.lower()).strip()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    swimmers = json.loads(pathlib.Path(args.input).read_text())
    index = collections.defaultdict(list)
    details = collections.defaultdict(dict)
    for swimmer_id, swimmer in swimmers.items():
        details[swimmer_id[:2]][swimmer_id] = swimmer
        tokens = clean(swimmer["name"]).split()
        for prefix in {token[:2] for token in tokens if len(token) >= 2}:
            index[prefix].append([swimmer_id, swimmer["name"], swimmer["team"], swimmer["sex"]])
    out = pathlib.Path(args.output)
    out.mkdir(parents=True, exist_ok=True)
    for group, shards in [("bestSearch", index), ("bestDetails", details)]:
        folder = out / group
        folder.mkdir(exist_ok=True)
        for shard_id, payload in shards.items():
            (folder / (shard_id + ".json")).write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")))
    sizes = [(p.stat().st_size, str(p)) for p in out.rglob("*.json")]
    print(f"{len(swimmers)} swimmers, {len(index)} search shards, {len(details)} detail shards")
    print("Largest JSON shard:", max(sizes))


if __name__ == "__main__":
    main()
