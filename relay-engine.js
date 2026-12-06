export const RELAYS = [
  { id: 'free200', name: '200 FR relay', standard: '200 Free Relay', legs: ['50 FR', '50 FR', '50 FR', '50 FR'], events: ['Y:50:1', 'Y:50:1', 'Y:50:1', 'Y:50:1'] },
  { id: 'medley200', name: '200 medley relay', standard: '200 Medley Relay', legs: ['50 BK', '50 BR', '50 FL', '50 FR'], events: ['Y:50:2', 'Y:50:3', 'Y:50:4', 'Y:50:1'] },
  { id: 'free400', name: '400 FR relay', standard: '400 Free Relay', legs: ['100 FR', '100 FR', '100 FR', '100 FR'], events: ['Y:100:1', 'Y:100:1', 'Y:100:1', 'Y:100:1'] },
];

export function formatTime(cs) {
  const n = Math.round(cs), seconds = Math.floor(n / 100);
  return `${seconds >= 60 ? Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') : seconds}.${String(n % 100).padStart(2, '0')}`;
}

function ageDays(date, target) {
  return (Date.parse(target + 'T12:00:00Z') - Date.parse(date + 'T12:00:00Z')) / 86400000;
}

// Confidence is an explicit evidence score, NOT a calibrated probability.
export function estimate(athlete, event, options) {
  const target = options.date, halfLife = options.halfLife || 90;
  const [, distance, stroke] = event.split(':');
  const history = (athlete.observations || []).filter(row => row.event.startsWith('Y:') && row.centiseconds > 0 &&
    Number.isFinite(ageDays(row.date, target)) && ageDays(row.date, target) >= 0 && ageDays(row.date, target) <= 730)
    .map(row => ({ ...row, baseline: row.centiseconds + (row.flyingStart ? Math.round((options.exchangeGain || 0) * 100) : 0) }));
  const direct = history.filter(row => row.event === event);
  const hundred = history.filter(row => row.event === `Y:100:${stroke}`);
  const fifty = history.filter(row => row.event === `Y:50:${stroke}`);
  const weighted = rows => {
    const weights = rows.map(row => Math.pow(2, -ageDays(row.date, target) / halfLife));
    return rows.reduce((sum, row, i) => sum + row.baseline * weights[i], 0) / weights.reduce((a, b) => a + b, 0);
  };
  let ratio = options.sprintRatio || 0.46, ratioNote = 'assumed 50/100 ratio';
  // Use this swimmer's recent same-stroke sprint relationship when available.
  const recent50 = fifty.filter(row => ageDays(row.date, target) <= 180);
  const recent100 = hundred.filter(row => ageDays(row.date, target) <= 180);
  if (recent50.length && recent100.length) {
    ratio = Math.max(0.40, Math.min(0.55, weighted(recent50) / weighted(recent100)));
    ratioNote = "swimmer's recent 50/100 ratio";
  }
  let observations = direct.map(row => ({ ...row, factor: 1, method: row.relayLeg ? 'Recorded relay split' : 'Recorded individual time', derived: false }));
  if (distance === '50') observations.push(...hundred.map(row => ({ ...row, factor: ratio, method: `100 ${['', 'FR', 'BK', 'BR', 'FL'][+stroke]} × ${ratio.toFixed(3)} (${ratioNote})`, derived: true })));
  if (distance === '100' && stroke === '1') {
    const twoHundred = history.filter(row => row.event === 'Y:200:1');
    observations.push(...twoHundred.map(row => ({ ...row, factor: 0.47, method: '200 FR × 0.470 (assumed 100/200 ratio)', derived: true })));
    if (!direct.length && !twoHundred.length) observations.push(...fifty.map(row => ({ ...row, factor: 1 / ratio, method: `50 FR ÷ ${ratio.toFixed(3)} (assumed 50/100 ratio)`, derived: true })));
  }
  // Keep the newest six swims per source event. Identical race records are not
  // counted twice when the best-time database also contains that same race.
  const seen = new Set(), counts = new Map();
  observations = observations.sort((a, b) => b.date.localeCompare(a.date)).filter(row => {
    const identity = `${row.date}|${row.event}|${row.centiseconds}|${row.meet}|${row.relayLeg ? 'relay' : 'individual'}`;
    const count = counts.get(row.event) || 0;
    if (seen.has(identity) || count >= 6) return false;
    seen.add(identity); counts.set(row.event, count + 1); return true;
  }).map(row => ({ ...row, method: row.method + (row.flyingStart ? `; +${(options.exchangeGain || 0).toFixed(2)}s flying-start normalization` : ''), age: ageDays(row.date, target), predicted: row.baseline * row.factor,
    weight: Math.pow(2, -ageDays(row.date, target) / halfLife) * (row.derived ? 0.35 : 1) }));
  if (!observations.length) return null;
  const weight = observations.reduce((sum, row) => sum + row.weight, 0);
  const value = observations.reduce((sum, row) => sum + row.predicted * row.weight, 0) / weight;
  const primary = [...observations].sort((a, b) => b.weight - a.weight)[0];
  const spread = Math.sqrt(observations.reduce((sum, row) => sum + row.weight * (row.predicted - value) ** 2, 0) / weight) / value;
  const confidence = Math.round(Math.max(20, Math.min(95, (primary.derived ? 65 : 88) - Math.min(30, primary.age / 10) + Math.min(7, observations.length - 1) - Math.min(20, spread * 150))));
  return { centiseconds: Math.round(value), confidence, primary, observations, ratio, spread };
}

// Exact minimum-cost circulation: each athlete can occupy one leg per relay,
// with optional global capacity 2. Lower bounds encode compulsory assignments.
export function optimize(athletes, options = {}, rules = []) {
  const active = athletes.filter(athlete => !rules.some(rule => rule.athlete === athlete.id && rule.action === 'exclude' && rule.relay === 'all'));
  if (active.length < 4) throw new Error('At least four available swimmers are needed.');
  const slots = RELAYS.flatMap(relay => relay.events.map((event, leg) => ({ relay, event, leg })));
  const graph = [], balance = [];
  const node = () => { graph.push([]); balance.push(0); return graph.length - 1; };
  const source = node(), sink = node();
  const edge = (from, to, upper, cost = 0, lower = 0) => {
    const forward = { to, rev: graph[to].length, cap: upper - lower, cost, lower };
    const backward = { to: from, rev: graph[from].length, cap: 0, cost: -cost, lower: 0 };
    graph[from].push(forward); graph[to].push(backward);
    balance[from] -= lower; balance[to] += lower;
    return { from, forward };
  };
  const slotNodes = slots.map(() => node());
  slotNodes.forEach(slot => edge(slot, sink, 1));
  const assignments = [];
  for (const rule of rules) {
    if (!athletes.some(athlete => athlete.id === rule.athlete)) throw new Error('A creative rule refers to an unknown swimmer.');
    if (rule.relay === 'all' && rule.action !== 'exclude') throw new Error('Choose a specific relay when locking a swimmer.');
    if (rule.relay !== 'all' && !RELAYS.some(relay => relay.id === rule.relay)) throw new Error('Choose a valid relay for every rule.');
    if (['leg', 'exclude-leg'].includes(rule.action) && (!Number.isInteger(rule.leg) || rule.leg < 0 || rule.leg > 3)) throw new Error('Choose a valid leg.');
    if (!['exclude', 'lock', 'leg', 'exclude-leg'].includes(rule.action)) throw new Error('Choose a valid creative rule.');
  }
  for (const athlete of active) {
    const swimmer = node();
    edge(source, swimmer, options.meetRules ? 2 : 3);
    for (const relay of RELAYS) {
      const relevant = rules.filter(rule => rule.athlete === athlete.id && rule.relay === relay.id);
      const required = relevant.some(rule => rule.action === 'lock' || rule.action === 'leg');
      const excluded = relevant.some(rule => rule.action === 'exclude');
      if (required && excluded) throw new Error(`${athlete.name} is both locked into and excluded from ${relay.name}.`);
      if (excluded) continue;
      const legs = [...new Set(relevant.filter(rule => rule.action === 'leg').map(rule => rule.leg))];
      const blockedLegs = relevant.filter(rule => rule.action === 'exclude-leg').map(rule => rule.leg);
      if (legs.length > 1) throw new Error(`${athlete.name} cannot swim two legs of the same relay.`);
      if (legs.length && blockedLegs.includes(legs[0])) throw new Error(`${athlete.name} is both locked into and excluded from the same leg.`);
      const relayNode = node();
      edge(swimmer, relayNode, 1, 0, required ? 1 : 0);
      slots.forEach((slot, index) => {
        if (slot.relay.id !== relay.id || (legs.length && legs[0] !== slot.leg) || blockedLegs.includes(slot.leg)) return;
        const prediction = estimate(athlete, slot.event, options);
        if (!prediction) return;
        const gain = slot.leg === 0 ? 0 : Math.round((options.exchangeGain || 0) * 100);
        const split = Math.max(1, prediction.centiseconds - gain);
        const ref = edge(relayNode, slotNodes[index], 1, split);
        assignments.push({ ...ref, athlete, slot, prediction, split, gain });
      });
    }
  }
  // A global exclusion cannot silently override a lock on the same athlete.
  for (const rule of rules.filter(rule => ['lock', 'leg'].includes(rule.action))) {
    if (!active.some(athlete => athlete.id === rule.athlete)) throw new Error('A globally excluded swimmer is also locked into a relay.');
  }
  edge(sink, source, 12, 0, 12);
  const superSource = node(), superSink = node();
  let requiredFlow = 0;
  for (let i = 0; i < superSource; i++) {
    if (balance[i] > 0) { edge(superSource, i, balance[i]); requiredFlow += balance[i]; }
    else if (balance[i] < 0) edge(i, superSink, -balance[i]);
  }
  let flow = 0;
  while (flow < requiredFlow) {
    const distances = graph.map(() => Infinity), previous = graph.map(() => null);
    const queue = [superSource], queued = new Set(queue);
    distances[superSource] = 0;
    for (let head = 0; head < queue.length; head++) {
      const from = queue[head]; queued.delete(from);
      graph[from].forEach((connection, index) => {
        if (connection.cap > 0 && distances[connection.to] > distances[from] + connection.cost) {
          distances[connection.to] = distances[from] + connection.cost;
          previous[connection.to] = [from, index];
          if (!queued.has(connection.to)) { queue.push(connection.to); queued.add(connection.to); }
        }
      });
    }
    if (!previous[superSink]) throw new Error('No complete lineup fits these settings. Check locks, exclusions, available stroke data, and the two-relay limit (at least six swimmers are needed with that limit).');
    for (let to = superSink; to !== superSource;) {
      const [from, index] = previous[to], connection = graph[from][index];
      connection.cap--; graph[to][connection.rev].cap++; to = from;
    }
    flow++;
  }
  const selected = assignments.filter(item => graph[item.forward.to][item.forward.rev].cap > 0);
  return RELAYS.map(relay => {
    const legs = selected.filter(item => item.slot.relay.id === relay.id).sort((a, b) => a.slot.leg - b.slot.leg);
    return { ...relay, assignments: legs, total: legs.reduce((sum, item) => sum + item.split, 0) };
  });
}
