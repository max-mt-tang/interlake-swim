import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { RELAYS, estimate, optimize } from '../relay-engine.js';

const options = { date: '2026-12-05', halfLife: 90, exchangeGain: 0, sprintRatio: 0.46, meetRules: true };
const race = (event, centiseconds, date = options.date, extra = {}) => ({ event, centiseconds, date, meet: 'Test meet', ...extra });
const swimmers = Array.from({ length: 6 }, (_, i) => ({ id: String(i), name: `Swimmer ${i}`, observations: [
  race('Y:50:1', 2200 + i * 110), race('Y:100:1', 4800 + (5 - i) * 170),
  race('Y:50:2', 2600 + ((i + 2) % 6) * 100), race('Y:50:3', 2800 + ((i + 4) % 6) * 90), race('Y:50:4', 2400 + ((i + 1) % 6) * 100),
] }));
const total = relays => relays.reduce((sum, relay) => sum + relay.total, 0);
function assertLegal(relays, cap = 2) {
  const counts = new Map();
  for (const relay of relays) {
    assert.equal(relay.assignments.length, 4);
    assert.equal(new Set(relay.assignments.map(leg => leg.athlete.id)).size, 4);
    assert.equal(relay.total, relay.assignments.reduce((sum, leg) => sum + leg.split, 0));
    relay.assignments.forEach(leg => counts.set(leg.athlete.id, (counts.get(leg.athlete.id) || 0) + 1));
  }
  assert.ok([...counts.values()].every(count => count <= cap));
}

test('exact global minimum agrees with exhaustive enumeration of six swimmers', () => {
  const costs = swimmers.map(swimmer => Object.fromEntries(['Y:50:1', 'Y:100:1', 'Y:50:2', 'Y:50:3', 'Y:50:4'].map(event => [event, estimate(swimmer, event, options).centiseconds])));
  const ids = swimmers.map((_, i) => i), subsets = [];
  for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) for (let c = b + 1; c < 6; c++) for (let d = c + 1; d < 6; d++) subsets.push([a, b, c, d]);
  let best = Infinity;
  for (const a of ids) for (const b of ids) for (const c of ids) for (const d of ids) {
    const medley = [a, b, c, d]; if (new Set(medley).size !== 4) continue;
    const medleyCost = medley.reduce((sum, id, i) => sum + costs[id][RELAYS[1].events[i]], 0);
    for (const sprint of subsets) for (const distance of subsets) {
      if (ids.some(id => Number(medley.includes(id)) + Number(sprint.includes(id)) + Number(distance.includes(id)) > 2)) continue;
      best = Math.min(best, medleyCost + sprint.reduce((sum, id) => sum + costs[id]['Y:50:1'], 0) + distance.reduce((sum, id) => sum + costs[id]['Y:100:1'], 0));
    }
  }
  const result = optimize(swimmers, options);
  assertLegal(result);
  assert.equal(total(result), best);
  const unlimited = optimize(swimmers, { ...options, meetRules: false });
  assertLegal(unlimited, 3);
  assert.ok(total(unlimited) <= best);
});

test('membership locks, exact leg locks, and leg exclusions all hold', () => {
  const rules = [{ athlete: '5', relay: 'medley200', action: 'leg', leg: 1 },
    { athlete: '4', relay: 'free200', action: 'lock' }, { athlete: '0', relay: 'medley200', action: 'exclude-leg', leg: 0 }];
  const result = optimize(swimmers, options, rules);
  assertLegal(result);
  assert.equal(result[1].assignments[1].athlete.id, '5');
  assert.ok(result[0].assignments.some(leg => leg.athlete.id === '4'));
  assert.notEqual(result[1].assignments[0].athlete.id, '0');
});

test('contradictory and infeasible rules give errors instead of illegal partial lineups', () => {
  assert.throws(() => optimize(swimmers, options, [{ athlete: '0', relay: 'all', action: 'exclude' }]), /No complete lineup/);
  assert.throws(() => optimize(swimmers, options, [{ athlete: '0', relay: 'free200', action: 'lock' }, { athlete: '0', relay: 'free200', action: 'exclude' }]), /both locked/);
  assert.throws(() => optimize(swimmers, options, [{ athlete: '0', relay: 'medley200', action: 'leg', leg: 0 }, { athlete: '1', relay: 'medley200', action: 'leg', leg: 0 }]), /No complete lineup/);
  assert.throws(() => optimize(swimmers, options, RELAYS.map(relay => ({ athlete: '0', relay: relay.id, action: 'lock' }))), /No complete lineup/);
});

test('newer swims outweigh older PBs and future swims are ignored', () => {
  const athlete = { observations: [race('Y:50:1', 2000, '2026-06-01'), race('Y:50:1', 2500), race('Y:50:1', 1000, '2026-12-06')] };
  const prediction = estimate(athlete, 'Y:50:1', options);
  assert.ok(prediction.centiseconds > 2300);
  assert.equal(prediction.primary.centiseconds, 2500);
  assert.equal(prediction.observations.length, 2);
});

test('same-stroke distance estimate cites its actual source; meters and unrelated strokes are excluded', () => {
  const athlete = { observations: [race('Y:100:4', 5400), race('L:50:4', 2100), race('Y:200:5', 12000)] };
  const prediction = estimate(athlete, 'Y:50:4', options);
  assert.equal(prediction.centiseconds, 2484);
  assert.equal(prediction.primary.event, 'Y:100:4');
  assert.equal(prediction.confidence, 65);
  assert.equal(estimate(athlete, 'Y:50:3', options), null);
});

test('flying-start relay observations do not receive the assumed gain twice', () => {
  const athlete = { observations: [race('Y:50:1', 2500, options.date, { relayLeg: true, flyingStart: true })] };
  const prediction = estimate(athlete, 'Y:50:1', { ...options, exchangeGain: 0.3 });
  assert.equal(prediction.centiseconds, 2530);
  assert.equal(prediction.centiseconds - 30, 2500);
});

test('reviewed PDF relay leg sums and owner-confirmed club identities remain intact', () => {
  const splits = JSON.parse(fs.readFileSync(new URL('../data/interlake-relay-splits.json', import.meta.url)));
  let count = 0;
  for (const meet of splits.meets) for (const relay of meet.relays) {
    assert.equal(relay.legs.reduce((sum, leg) => sum + leg.centiseconds, 0), relay.centiseconds);
    assert.equal(relay.legs[3].cumulativeCentiseconds, relay.centiseconds);
    count += relay.legs.length;
  }
  assert.equal(count, 20);
  const club = JSON.parse(fs.readFileSync(new URL('../data/relay-club-results.json', import.meta.url)));
  for (const [name, team] of [['Kevin Liu', 'Pacific Dragons Swim Team'], ['Andrew Liang', 'Bayclub Aquatic Swim Team']]) {
    const mapping = Object.values(club.mappings).find(mapping => mapping.name === name);
    assert.equal(club.profiles[mapping.clubId].team, team);
    assert.equal(mapping.match, 'Owner confirmed');
  }
});
