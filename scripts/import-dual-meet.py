#!/usr/bin/env python3
"""Import individual Interlake finals from a three-column HY-TEK results PDF.

Requires PyMuPDF. Keeps the original swims and recomputes dual-meet PBs across
all imported meets. Relay legs, DQ, NS and other non-finishes are not PBs.
"""
import argparse
import hashlib
import json
import pathlib
import re

STROKES = {"Free": "1", "Back": "2", "Breast": "3", "Fly": "4", "IM": "5"}


def parse_columns(columns):
    event = None
    results = []
    for page, text in columns:
        for line in text.splitlines():
            line = line.strip()
            heading = re.match(r"#(\d+) Boys (\d+) Yard (.+)", line)
            if heading:
                number, distance, stroke = heading.groups()
                event = (number, distance, STROKES.get(stroke.strip()))
                continue
            if line.startswith('#'):
                event = None
                continue
            if not event or not event[2]:
                continue
            match = re.match(r"(?:\d+|---)\s+(.+?,\s*.+?)\s+(FR|SO|JR|SR|\d{1,2})\s+INT\s+(X?)(\d+:\d{2}\.\d{2}|\d+\.\d{2})(?:\s|$)", line)
            if not match:
                continue
            name, grade, exhibition, value = match.groups()
            last, first = name.split(",", 1)
            name = " ".join((first.strip() + " " + last.strip()).split())
            parts = value.split(":")
            seconds, hundredths = parts[-1].split(".")
            centiseconds = (int(parts[0]) * 6000 if len(parts) == 2 else 0) + int(seconds) * 100 + int(hundredths)
            results.append({"name": name, "grade": grade, "event": f"Y:{event[1]}:{event[2]}",
                            "centiseconds": centiseconds, "exhibition": bool(exhibition), "page": page,
                            "eventNumber": int(event[0])})
    return results


def extract(pdf):
    import fitz
    columns = []
    with fitz.open(pdf) as document:
        # HY-TEK's three columns continue events across columns and pages.
        starts = sorted({round(word[0], 1) for page in document for word in page.get_text("words")
                         if re.fullmatch(r"#\d+", word[4])})
        if len(starts) != 3:
            raise ValueError("Expected three HY-TEK result columns; review this PDF layout before importing")
        for number, page in enumerate(document, 1):
            for index, start in enumerate(starts):
                end = starts[index + 1] - 6 if index < 2 else page.rect.width
                columns.append((number, page.get_text(clip=fitz.Rect(start - 6, 68, end, page.rect.height - 10), sort=True)))
    return parse_columns(columns)


def rebuild(meets):
    swimmers = {}
    for meet in sorted(meets, key=lambda item: item["date"]):
        for result in meet["results"]:
            identity = hashlib.sha256(("interlake:" + result["name"].casefold()).encode()).hexdigest()[:24]
            swimmer = swimmers.setdefault(identity, {"name": result["name"], "sex": "M",
                "team": "Interlake High School · Dual meets", "source": "Interlake dual-meet results", "bests": {}})
            key = result["event"]
            old = swimmer["bests"].get(key)
            if old is None or result["centiseconds"] < old["centiseconds"]:
                swimmer["bests"][key] = {"centiseconds": result["centiseconds"], "date": meet["date"],
                    "meet": meet["title"], "meetId": meet["id"], "source": meet["pdf"], "page": result["page"]}
    return swimmers


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("pdf", "database", "meet-id", "date", "title", "source-url"):
        parser.add_argument("--" + name, required=True)
    args = parser.parse_args()
    path = pathlib.Path(args.database)
    data = json.loads(path.read_text()) if path.exists() else {"version": 1, "meets": []}
    results = extract(args.pdf)
    if not results:
        raise ValueError("No individual Interlake finals found; database was not changed")
    meet = {"id": args.meet_id, "date": args.date, "title": args.title, "pdf": args.source_url,
            "sha256": hashlib.sha256(pathlib.Path(args.pdf).read_bytes()).hexdigest(), "results": results}
    data["meets"] = [item for item in data["meets"] if item["id"] != meet["id"]] + [meet]
    data["swimmers"] = rebuild(data["meets"])
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    print(f"Imported {len(results)} individual swims; {len(data['swimmers'])} Interlake swimmers across {len(data['meets'])} meet(s)")


if __name__ == "__main__":
    main()
