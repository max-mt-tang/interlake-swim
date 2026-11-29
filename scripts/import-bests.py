#!/usr/bin/env python3
"""Import compact, public result shards into the existing Firebase project.

Requires an existing local Firebase CLI login. The login token is read only
from Firebase's own config store and is never written to this repository.
"""

import argparse
import json
import os
import pathlib
import time
import urllib.error
import urllib.parse
import urllib.request

PROJECT = "interlake-swim"
CLIENT_ID = "563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com"
CLIENT_SECRET = "j9iVZfS8kkCEFUPaAeJV0sAi"


def access_token():
    config = pathlib.Path.home() / ".config/configstore/firebase-tools.json"
    refresh = json.loads(config.read_text())["tokens"]["refresh_token"]
    body = urllib.parse.urlencode({
        "client_id": CLIENT_ID, "client_secret": CLIENT_SECRET,
        "refresh_token": refresh, "grant_type": "refresh_token",
    }).encode()
    return json.loads(urllib.request.urlopen(
        urllib.request.Request("https://oauth2.googleapis.com/token", data=body), timeout=30,
    ).read())["access_token"]


def post(url, token, body):
    data = json.dumps(body, separators=(",", ":")).encode()
    request = urllib.request.Request(url, data=data, headers={
        "Authorization": "Bearer " + token, "Content-Type": "application/json",
    })
    for attempt in range(4):
        try:
            return json.loads(urllib.request.urlopen(request, timeout=60).read())
        except urllib.error.HTTPError as error:
            if attempt == 3 or error.code not in (429, 500, 503):
                detail = error.read().decode(errors="replace")
                raise RuntimeError(f"Firebase request failed ({error.code}): {detail[:500]}") from error
            time.sleep(2 ** attempt)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--shards", required=True)
    parser.add_argument("--standards")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--standards-only", action="store_true",
                      help="Update the small standards document without reimporting swimmer data")
    mode.add_argument("--details-only", action="store_true",
                      help="Update swimmer profiles without reimporting the search index or standards")
    args = parser.parse_args()
    if not args.details_only and not args.standards:
        parser.error("--standards is required unless --details-only is used")
    root = pathlib.Path(args.shards)
    documents = []
    if not args.standards_only:
        for folder in (("bestDetails",) if args.details_only else ("bestSearch", "bestDetails")):
            for path in sorted((root / folder).glob("*.json")):
                documents.append((folder, path.stem, path.read_text()))
    if not args.details_only:
        documents.append(("bestStandards", "current", pathlib.Path(args.standards).read_text()))
    token = access_token()
    base = f"projects/{PROJECT}/databases/(default)/documents"
    url = f"https://firestore.googleapis.com/v1/{base}:commit"
    for offset in range(0, len(documents), 15):
        writes = []
        for folder, name, payload in documents[offset:offset + 15]:
            writes.append({"update": {
                "name": f"{base}/{folder}/{name}",
                "fields": {"payload": {"stringValue": payload}},
            }})
        post(url, token, {"writes": writes})
        print(f"Imported {min(offset + 15, len(documents))}/{len(documents)} shards", flush=True)


if __name__ == "__main__":
    main()
