#!/usr/bin/env python3
"""Add school qualifying times from the workbook's Qual Times sheet.

The workbook's adjustment/formula worksheets are drafts. Only its Qual Times
worksheet supplies the published values used here. Values are encoded as
MSScc (for example 14570 = 1:45.70) by the workbook's number format.
"""

import argparse
import json
import pathlib
import xml.etree.ElementTree as ET
import zipfile

NAMESPACE = {"x": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
EVENTS = {
    "200 Free": "Y:200:1",
    "200 I.M.": "Y:200:5",
    "50 Free": "Y:50:1",
    "100 Fly": "Y:100:4",
    "100 Free": "Y:100:1",
    "500/400 M Free": "Y:500:1",
    "100 Back": "Y:100:2",
    "100 Breast": "Y:100:3",
}
TEAM_EVENTS = {"200 Medley Relay", "Diving", "200 Free Relay", "400 Free Relay"}
BLOCKS = [
    ("F", "1A/2A", 4, 15), ("F", "3A", 18, 29), ("F", "4A", 32, 43),
    ("M", "1A/2A", 48, 59), ("M", "3A", 62, 73), ("M", "4A", 76, 87),
]
SOURCES = {
    "state": "https://wiaa-dna4aga5arc0gyeb.westus2-01.azurewebsites.net/results/swim/26-27/Time%20Standards.pdf",
}
LABELS = {
    "state": "State", "district": "District 2", "wildcard": "D2 wildcard", "kingco": "KingCo",
}
COLUMNS = {"state": "B", "district": "C", "wildcard": "D", "kingco": "E"}


def cell_values(path):
    with zipfile.ZipFile(path) as archive:
        strings = []
        if "xl/sharedStrings.xml" in archive.namelist():
            root = ET.fromstring(archive.read("xl/sharedStrings.xml"))
            strings = ["".join(t.text or "" for t in item.findall(".//x:t", NAMESPACE))
                       for item in root.findall("x:si", NAMESPACE)]
        root = ET.fromstring(archive.read("xl/worksheets/sheet2.xml"))
        cells = {}
        for cell in root.findall(".//x:sheetData/x:row/x:c", NAMESPACE):
            value = cell.find("x:v", NAMESPACE)
            if value is None:
                continue
            raw = value.text or ""
            cells[cell.attrib["r"]] = strings[int(raw)] if cell.get("t") == "s" else raw
        return cells


def centiseconds(value):
    if not value or not value.isdigit():
        return None
    digits = value.zfill(4)
    minutes = int(digits[:-4] or "0")
    seconds = int(digits[-4:-2])
    hundredths = int(digits[-2:])
    if seconds >= 60:
        raise ValueError(f"Invalid time in workbook: {value}")
    return minutes * 6000 + seconds * 100 + hundredths


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--workbook", required=True)
    parser.add_argument("--standards", required=True)
    args = parser.parse_args()
    cells = cell_values(args.workbook)
    assert "2026-2027" in cells["A1"] and "2026-2027" in cells["A45"]
    path = pathlib.Path(args.standards)
    document = json.loads(path.read_text())
    document["catalog"] = [entry for entry in document["catalog"] if not entry["id"].startswith("school-")]
    document["cuts"] = {key: cuts for key, cuts in document["cuts"].items() if not key.startswith("school-")}
    school_catalog = []
    for school_class in ["3A", "4A", "1A/2A"]:
        class_id = school_class.lower().replace("/", "-")
        for kind in COLUMNS:
            identifier = f"school-{class_id}-{kind}"
            entry = {
                "id": identifier,
                "shortName": LABELS[kind],
                "name": f"2026–27 {school_class} {LABELS[kind]} — short course yards",
                "schoolClass": school_class,
                "sourceTitle": "Team-provided 2026–27 State, District 2 and KingCo qualifying times workbook, Qual Times sheet",
            }
            if kind in SOURCES:
                entry["source"] = SOURCES[kind]
            school_catalog.append(entry)
            cuts = {}
            for sex, group, first, last in BLOCKS:
                if group != school_class:
                    continue
                for row in range(first, last + 1):
                    event = cells.get(f"A{row}")
                    if event not in EVENTS:
                        continue  # Relays and diving use entry/points rules, not PB times.
                    value = centiseconds(cells.get(f"{COLUMNS[kind]}{row}"))
                    if value is not None:
                        cuts[f"{sex}:{EVENTS[event]}"] = value
            document["cuts"][identifier] = cuts
    document["catalog"] = school_catalog + document["catalog"]
    extras = {}
    for sex, school_class, first, last in BLOCKS:
        rows = {}
        for row in range(first, last + 1):
            event = cells.get(f"A{row}")
            if event not in TEAM_EVENTS:
                continue
            values = {}
            for kind, column in COLUMNS.items():
                raw = cells.get(f"{column}{row}", "")
                numeric = centiseconds(raw)
                values[kind] = numeric if numeric is not None else raw
            rows[event] = values
        extras.setdefault(school_class, {})[sex] = rows
    document["schoolExtras"] = extras
    path.write_text(json.dumps(document, indent=2, ensure_ascii=False) + "\n")
    for entry in school_catalog:
        print(entry["id"], len(document["cuts"][entry["id"]]))


if __name__ == "__main__":
    main()
