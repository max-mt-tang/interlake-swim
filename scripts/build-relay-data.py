#!/usr/bin/env python3
"""Build a public roster-only race history for the relay planner.

Raw SDIF archives remain outside Git. Never publish birth dates or membership
numbers. Profile IDs are the existing opaque public Best Times identifiers.
"""
import argparse
import importlib.util
import json
import pathlib
import urllib.request
import zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('pns', ROOT / 'scripts/build-pns-bests.py')
pns = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pns)


def fetch_candidates(roster):
    base = 'https://firestore.googleapis.com/v1/projects/interlake-swim/databases/(default)/documents/'
    cache = {}
    def shard(collection, key):
        identity = (collection, key)
        if identity not in cache:
            with urllib.request.urlopen(base + collection + '/' + key, timeout=30) as response:
                cache[identity] = json.loads(json.load(response)['fields']['payload']['stringValue'])
        return cache[identity]
    candidates = {}
    for athlete in roster.values():
        words = athlete['name'].lower().split()
        found = [row for row in shard('bestSearch', words[0][:2])
                 if row[3] == 'M' and row[1].lower().split()[0] == words[0]
                 and row[1].lower().split()[-1] == words[-1]]
        candidates[athlete['name']] = [{'id': row[0], **shard('bestDetails', row[0][:2])[row[0]]} for row in found]
    return candidates


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', required=True)
    parser.add_argument('--profiles', help='Optional cache of public profile candidates by roster name; otherwise fetch the public Best Times shards')
    parser.add_argument('--through', required=True)
    parser.add_argument('--output', default=str(ROOT / 'data/relay-club-results.json'))
    args = parser.parse_args()
    roster = json.loads((ROOT / 'data/interlake-dual-meets.json').read_text())['swimmers']
    candidates = json.loads(pathlib.Path(args.profiles).read_text()) if args.profiles else fetch_candidates(roster)
    profiles = {}
    mappings = {}
    # These two otherwise-ambiguous club choices were confirmed by the owner.
    confirmed = {'Kevin Liu': 'a0834f565ed10ea1a0d1be5f', 'Andrew Liang': 'f6666811eb007acd7f9792ac'}
    for athlete_id, athlete in roster.items():
        found = candidates.get(athlete['name'], [])
        school = [item for item in found if item['team'].casefold() == 'interlake']
        # Consolidate old duplicate public identities by full name, retaining
        # the profile with the newest public result. Do not merge different
        # middle initials or athletes from another high school.
        clubs = {}
        for item in found:
            if item['team'].lower() in ['interlake', 'newport', 'todd beamer high school']:
                continue
            key = item['name'].casefold()
            old = clubs.get(key)
            newest = max((best['date'] for best in item['bests'].values()), default='')
            if old is None or newest > max((b['date'] for b in old['bests'].values()), default=''):
                clubs[key] = item
        club_rows = list(clubs.values())
        chosen = confirmed.get(athlete['name'], club_rows[0]['id'] if len(club_rows) == 1 else '')
        mappings[athlete_id] = {'name': athlete['name'], 'clubId': chosen,
            'schoolIds': [item['id'] for item in school], 'clubOptions': [item['id'] for item in club_rows],
            'match': 'Owner confirmed' if athlete['name'] in confirmed else 'Name matched; review club identity'}
        for item in school + club_rows:
            profile = {'name': item['name'], 'team': item['team'], 'observations': []}
            for event, best in item['bests'].items():
                if event.startswith('Y:') and best['date'] <= args.through:
                    profile['observations'].append({**best, 'event': event, 'sourceType': 'Published PB',
                        'sourceUrl': f"best-times.html?source=pns&swimmer={item['id']}"})
            profiles[item['id']] = profile
    cache = pathlib.Path(args.cache)
    manifest = json.loads((cache / 'manifest.json').read_text())
    for archive_path in sorted(cache.glob('*.zip')):
        meta = manifest.get(archive_path.stem, {})
        if not meta.get('files'):
            continue
        url = 'https://www.pns.org' + meta['files'][0]['url']
        with zipfile.ZipFile(archive_path) as archive:
            for member in archive.namelist():
                if not member.lower().endswith(('.cl2', '.sd3')):
                    continue
                meet = meta['event'].replace(' [RESULTS]', '')
                team = ''
                for line in archive.read(member).decode('cp1252', errors='replace').splitlines():
                    if line[:2] == 'B1':
                        meet = line[11:41].strip() or meet
                    elif line[:2] == 'C1':
                        team = line[17:47].strip()
                    elif line[:2] == 'D0' and len(line) >= 124:
                        identity = pns.record_id(line, team)
                        if identity not in profiles or line[71] not in '12345':
                            continue
                        day = pns.date(line[80:88])
                        if not day or day > args.through:
                            continue
                        for start, course_index in [(97, 105), (106, 114), (115, 123)]:
                            value = pns.swim_time(line[start:start + 8])
                            if value is None or line[course_index] != 'Y':
                                continue
                            event = f"Y:{line[67:71].strip()}:{line[71]}"
                            profiles[identity]['observations'].append({'event': event, 'centiseconds': value,
                                'date': day, 'meet': meet, 'sourceType': 'PNS race result', 'sourceUrl': url})
    total = 0
    for profile in profiles.values():
        # Prefer the actual results archive over the PB index for the same swim.
        unique = {}
        for row in profile['observations']:
            unique[(row['event'], row['date'], row['centiseconds'], row['meet'])] = row
        profile['observations'] = sorted(unique.values(), key=lambda row: (row['date'], row['event']))
        total += len(profile['observations'])
    output = {'through': args.through, 'historyStart': '2026-01-01', 'mappings': mappings, 'profiles': profiles,
        'clubAliasSource': 'https://www.gomotionapp.com/team/pnsps/page/news/578786/2627-season-kickoff-information'}
    pathlib.Path(args.output).write_text(json.dumps(output, ensure_ascii=False, separators=(',', ':')) + '\n')
    print(f'{len(roster)} roster athletes, {len(profiles)} linked/candidate profiles, {total} public SCY observations')


if __name__ == '__main__':
    main()
