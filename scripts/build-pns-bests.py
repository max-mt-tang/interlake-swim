#!/usr/bin/env python3
"""Build public personal bests from published PNS SDIF meet-result files.

Never export birth dates or USA Swimming member numbers. Local output is JSON
for review/import; only the public projection should be hosted.
"""

import argparse
import hashlib
import json
import pathlib
import re
import zipfile
from collections import Counter


def swim_time(value):
    value = value.strip()
    if not value or value in {"NT", "NS", "DNF", "DQ", "SCR", "DFS"}:
        return None
    if not re.fullmatch(r"\d{1,2}:\d{2}\.\d{2}|\d{1,3}\.\d{2}", value):
        return None
    if ":" in value:
        minutes, seconds = value.split(":")
        return int(minutes) * 6000 + round(float(seconds) * 100)
    return round(float(value) * 100)


def date(value):
    if len(value) != 8 or not value.isdigit():
        return None
    month, day, year = value[:2], value[2:4], value[4:]
    if not (1 <= int(month) <= 12 and 1 <= int(day) <= 31):
        return None
    return f"{year}-{month}-{day}"


def normalize_name(value):
    if "," in value:
        last, first = value.split(",", 1)
        value = f"{first.strip()} {last.strip()}"
    return " ".join(value.split())


def record_id(line, team):
    # The 12-character field is stable across the result files we inspected,
    # including club changes. Hash it so the public ID does not reveal the
    # underlying membership identifier, which can encode a birth date.
    old_id = line[39:51].strip()
    if old_id:
        identity = "member:" + old_id
    elif line[55:63].strip():
        identity = "birth:" + "|".join((line[11:39].strip().casefold(), line[65:66], line[55:63]))
    else:
        identity = "team:" + "|".join((line[11:39].strip().casefold(), line[65:66], team.casefold()))
    return hashlib.sha256(identity.encode()).hexdigest()[:24]


def process_file(path, swimmers, counters):
    try:
        archive = zipfile.ZipFile(path)
    except zipfile.BadZipFile:
        counters["bad_zip"] += 1
        return
    members = [n for n in archive.namelist() if n.lower().endswith((".cl2", ".sd3"))]
    if not members:
        counters["no_cl2"] += 1
        return
    for member in members:
        lines = archive.read(member).decode("cp1252", errors="replace").splitlines()
        meet = ""
        team = ""
        for index, line in enumerate(lines):
            kind = line[:2]
            if kind == "B1":
                meet = line[11:41].strip()
            elif kind == "C1":
                team = line[17:47].strip()
            elif kind == "D0":
                counters["d0"] += 1
                if len(line) < 124 or line[71] not in "12345":
                    continue
                name = normalize_name(line[11:39].strip())
                if not name:
                    continue
                swimmer_id = record_id(line, team)
                swimmer = swimmers.setdefault(swimmer_id, {
                    "name": name, "sex": line[65:66].strip(), "team": team,
                    "teamDate": "", "bests": {}, "source": "Pacific Northwest Swimming published meet results",
                })
                distance = line[67:71].strip()
                swim_date = date(line[80:88])
                if not distance or not swim_date:
                    continue
                age = line[63:65].strip()
                if age.isdigit() and 5 <= int(age) <= 99 and swim_date >= swimmer.get("ageAtMeetDate", ""):
                    swimmer["ageAtMeet"] = int(age)
                    swimmer["ageAtMeetDate"] = swim_date
                if team and swim_date > swimmer["teamDate"]:
                    swimmer["team"] = team
                    swimmer["teamDate"] = swim_date
                for start, course_index in [(97, 105), (106, 114), (115, 123)]:
                    centiseconds = swim_time(line[start:start + 8])
                    course = line[course_index]
                    if centiseconds is None or course not in "YLS":
                        continue
                    key = f"{course}:{distance}:{line[71]}"
                    old = swimmer["bests"].get(key)
                    if old is None or centiseconds < old["centiseconds"]:
                        swimmer["bests"][key] = {
                            "centiseconds": centiseconds, "date": swim_date, "meet": meet,
                        }
                        counters["new_best"] += 1


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--cache", required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    cache = pathlib.Path(args.cache)
    swimmers = {}
    counters = Counter()
    files = sorted(cache.glob("*.zip"))
    for index, path in enumerate(files, 1):
        process_file(path, swimmers, counters)
        if index % 100 == 0:
            print(f"Parsed {index}/{len(files)} result files", flush=True)
    public = {key: value for key, value in swimmers.items() if value["bests"]}
    for swimmer in public.values():
        del swimmer["teamDate"]
    output = pathlib.Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(public, ensure_ascii=False, separators=(",", ":")))
    print(json.dumps({"files": len(files), "swimmers": len(public), **counters}, indent=2))


if __name__ == "__main__":
    main()
