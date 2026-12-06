import { RELAYS, optimize, formatTime } from './relay-engine.js';

const $ = selector => document.querySelector(selector);
const create = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
};
let dual, club, standards, relaySplits, rules = [];
const selections = new Map();
const matchStorageKey = 'interlake-relay-club-matches-v1';
let savedMatches = {};
try {
  const stored = JSON.parse(localStorage.getItem(matchStorageKey) || '{}');
  if (stored && typeof stored === 'object' && !Array.isArray(stored)) savedMatches = stored;
} catch { /* Storage is optional. */ }

function pacificDate() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map(p => [p.type, p.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
$('#race-date').value = pacificDate();

function sourceLink(row) {
  const label = `${row.meet || 'Published result'} · ${row.date}${row.sourceType === 'Published PB' ? ' · PB' : ''}`;
  const anchor = create('a', label + ' ↗');
  anchor.title = row.sourceType;
  try {
    const url = new URL(row.sourceUrl, location.href);
    if (url.protocol !== 'https:' && url.origin !== location.origin) return create('span', label);
    if (!['http:', 'https:'].includes(url.protocol)) return create('span', label);
    if (row.page) url.hash = `page=${row.page}`;
    anchor.href = url.href;
    anchor.target = '_blank'; anchor.rel = 'noopener noreferrer';
    return anchor;
  } catch { return create('span', label); }
}

function athletes() {
  return Object.entries(dual.swimmers).map(([id, swimmer]) => {
    const school = dual.meets.flatMap(meet => meet.results.filter(row => row.name === swimmer.name).map(row => ({
      ...row, date: meet.date, meet: meet.title, sourceType: 'Dual meet', sourceUrl: meet.pdf,
    })));
    const mapping = club.mappings[id];
    const profileIds = [...(mapping?.schoolIds || []), selections.get(id)].filter(Boolean);
    const splitHistory = relaySplits.meets.flatMap(meet => meet.relays.flatMap(relay => relay.legs.filter(leg => leg.name === swimmer.name).map(leg => ({
      ...leg, date: meet.date, meet: `${meet.title} · ${relay.name} ${relay.team}, leg ${leg.leg}`, sourceType: 'Dual-meet relay split', sourceUrl: meet.pdf, page: relay.page,
    }))));
    const observations = [...school, ...splitHistory, ...profileIds.flatMap(profileId => club.profiles[profileId]?.observations || [])];
    return { id, name: swimmer.name, observations };
  });
}

function renderMatches() {
  $('#club-matches').replaceChildren();
  for (const [id, swimmer] of Object.entries(dual.swimmers).sort((a, b) => a[1].name.localeCompare(b[1].name))) {
    const mapping = club.mappings[id];
    const label = create('label', null, 'club-match');
    label.append(create('strong', swimmer.name));
    const select = create('select');
    select.setAttribute('aria-label', `${swimmer.name} club profile`);
    const none = create('option', 'No club profile · school results only'); none.value = ''; select.append(none);
    for (const profileId of mapping?.clubOptions || []) {
      const profile = club.profiles[profileId];
      const option = create('option', `${profile.name} · ${profile.team}`); option.value = profileId; select.append(option);
    }
    const saved = savedMatches[id];
    const value = saved === '' || mapping?.clubOptions?.includes(saved) ? saved : mapping?.clubId || '';
    select.value = value; selections.set(id, value);
    select.addEventListener('change', () => {
      selections.set(id, select.value); savedMatches[id] = select.value;
      try { localStorage.setItem(matchStorageKey, JSON.stringify(savedMatches)); } catch { /* Optional. */ }
      staleResults();
    });
    label.append(select, create('span', mapping?.match || 'No club match available'));
    $('#club-matches').append(label);
  }
}

function ruleActions() {
  const relay = RELAYS.find(relay => relay.id === $('#rule-relay').value);
  const select = $('#rule-action'); select.replaceChildren();
  const options = relay ? [['lock', 'Lock in this relay (any leg)'], ['exclude', 'Exclude from this relay'], ...relay.legs.map((leg, index) => [`leg:${index}`, `Lock leg ${index + 1} · ${leg}`]), ...relay.legs.map((leg, index) => [`exclude-leg:${index}`, `Exclude leg ${index + 1} · ${leg}`])] : [['exclude', 'Exclude from all relays']];
  for (const [value, label] of options) { const option = create('option', label); option.value = value; select.append(option); }
}
$('#rule-relay').addEventListener('change', ruleActions);
ruleActions();

function ruleLabel(rule) {
  const swimmer = dual.swimmers[rule.athlete]?.name || 'Swimmer';
  const relay = RELAYS.find(relay => relay.id === rule.relay);
  return `${swimmer} · ${rule.action === 'exclude' ? 'exclude from' : rule.action === 'leg' ? `lock leg ${rule.leg + 1} (${relay.legs[rule.leg]}) in` : rule.action === 'exclude-leg' ? `exclude leg ${rule.leg + 1} (${relay.legs[rule.leg]}) in` : 'lock in'} ${relay?.name || 'all relays'}`;
}
function renderRules() {
  $('#reset-rules').hidden = !$('#creative-mode').checked || rules.length === 0;
  $('#creative-rules').replaceChildren();
  rules.forEach((rule, index) => {
    const item = create('li'); item.append(create('span', ruleLabel(rule)));
    const remove = create('button', '×'); remove.type = 'button'; remove.setAttribute('aria-label', `Remove rule: ${ruleLabel(rule)}`);
    remove.addEventListener('click', () => { rules.splice(index, 1); renderRules(); staleResults(); });
    item.append(remove); $('#creative-rules').append(item);
  });
}
$('#add-rule').addEventListener('click', () => {
  const action = $('#rule-action').value;
  const rule = { athlete: $('#rule-swimmer').value, relay: $('#rule-relay').value, action: action.includes(':') ? action.split(':')[0] : action };
  if (['leg', 'exclude-leg'].includes(rule.action)) rule.leg = Number(action.split(':')[1]);
  if (!rules.some(existing => JSON.stringify(existing) === JSON.stringify(rule))) rules.push(rule);
  renderRules(); staleResults();
});
$('#reset-rules').addEventListener('click', () => { rules = []; renderRules(); staleResults(); });
$('#creative-mode').addEventListener('change', () => { $('#creative-controls').hidden = !$('#creative-mode').checked; renderRules(); staleResults(); });
$('#reset-matches').addEventListener('click', () => {
  savedMatches = {}; try { localStorage.removeItem(matchStorageKey); } catch { /* Optional. */ }
  renderMatches(); staleResults();
});

function staleResults() {
  if ($('#relay-results').children.length) {
    $('#relay-results').replaceChildren();
    $('#relay-status').className = 'relay-status';
    $('#relay-status').textContent = 'Settings changed. Generate again to update the lineups.';
  }
}
$('#relay-form').addEventListener('change', event => { if (!event.target.closest('.creative-builder')) staleResults(); });
$('#relay-form').addEventListener('input', event => { if (event.target.matches('input:not([type=checkbox])')) staleResults(); });

function renderLineups(lineups, options) {
  const target = $('#relay-results'); target.replaceChildren();
  for (const relay of lineups) {
    const card = create('section', null, 'relay-card'); card.setAttribute('aria-label', relay.name);
    const header = create('div', null, 'relay-card-header');
    header.append(create('h2', relay.name));
    const total = create('div', null, 'relay-total'); total.append(create('strong', formatTime(relay.total)), create('small', 'Predicted total'));
    header.append(total); card.append(header);
    const comparison = create('p', null, 'relay-cut');
    const school = standards.schoolExtras?.[options.schoolClass]?.M?.[relay.standard] || {};
    if (typeof school.state === 'number') {
      const difference = relay.total - school.state;
      comparison.append(create('span', `${options.schoolClass} State ${formatTime(school.state)} · ${formatTime(Math.abs(difference))} ${difference <= 0 ? 'under' : 'over'} (estimated)`, difference <= 0 ? 'met' : 'unmet'));
    }
    comparison.append(create('span', `KingCo: ${school.kingco || 'No standard listed'} · District 2: ${school.district || 'No standard listed'} · D2 wildcard: ${school.wildcard || 'N/A'}`));
    card.append(comparison);
    const legs = create('ol', null, 'relay-legs');
    for (const assignment of relay.assignments) {
      const { athlete, slot, prediction, split, gain } = assignment;
      const item = create('li', null, 'relay-leg');
      item.append(create('span', String(slot.leg + 1), 'relay-leg-number'));
      const person = create('div', null, 'relay-leg-person'); person.append(create('strong', athlete.name), create('span', relay.legs[slot.leg])); item.append(person);
      const evidence = create('div', null, 'relay-leg-source');
      const main = create('p'); main.append(document.createTextNode(`Primary: ${formatTime(prediction.primary.centiseconds)} ${prediction.primary.event.split(':')[1]} ${['', 'FR', 'BK', 'BR', 'FL', 'IM'][+prediction.primary.event.split(':')[2]]} · `), sourceLink(prediction.primary));
      evidence.append(main, create('p', prediction.primary.method + (gain ? ` · −${(gain / 100).toFixed(2)}s assumed flying-start gain` : ' · no flying-start gain')));
      const detail = create('details'); detail.append(create('summary', `${prediction.observations.length} contributing swim${prediction.observations.length === 1 ? '' : 's'} · source weights`));
      const list = create('ul'), weight = prediction.observations.reduce((sum, row) => sum + row.weight, 0);
      for (const row of prediction.observations) {
        const share = Math.round(row.weight / weight * 100);
        const point = create('li'); point.append(document.createTextNode(`${share || '<1'}% weight · ${formatTime(row.centiseconds)} · ${row.method} · `), sourceLink(row)); list.append(point);
      }
      detail.append(list); evidence.append(detail); item.append(evidence);
      const timing = create('div', null, 'relay-leg-time'); timing.append(create('strong', formatTime(split)), create('span', `Confidence ${prediction.confidence}%`), create('span', 'evidence score')); item.append(timing);
      legs.append(item);
    }
    card.append(legs); target.append(card);
  }
}

function generate() {
  if (!$('#relay-form').reportValidity() || !dual) return;
  const options = { date: $('#race-date').value, halfLife: Number($('#recency').value), exchangeGain: Number($('#exchange-gain').value),
    sprintRatio: Number($('#sprint-ratio').value), meetRules: $('#meet-rules').checked, schoolClass: $('#relay-class').value };
  const status = $('#relay-status'); status.className = 'relay-status';
  try {
    const chosenRules = $('#creative-mode').checked ? rules : [];
    const lineups = optimize(athletes(), options, chosenRules);
    renderLineups(lineups, options);
    const counts = new Map(); lineups.forEach(relay => relay.assignments.forEach(assignment => counts.set(assignment.athlete.name, (counts.get(assignment.athlete.name) || 0) + 1)));
    status.textContent = `Fastest combined predicted total: ${formatTime(lineups.reduce((sum, relay) => sum + relay.total, 0))} · ${options.meetRules ? 'Two-relay limit applied' : 'No shared relay limit'} · ${counts.size} swimmers · ${chosenRules.length} creative rules applied.`;
  } catch (error) {
    $('#relay-results').replaceChildren(); status.classList.add('error'); status.textContent = error.message;
  }
}
$('#relay-form').addEventListener('submit', event => { event.preventDefault(); generate(); });

const navToggle = $('#nav-toggle');
function closeNavigation() { navToggle.setAttribute('aria-expanded', 'false'); navToggle.setAttribute('aria-label', 'Open navigation'); $('.site-header').classList.remove('nav-open'); }
navToggle.addEventListener('click', () => {
  const open = navToggle.getAttribute('aria-expanded') !== 'true';
  navToggle.setAttribute('aria-expanded', String(open)); navToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation'); $('.site-header').classList.toggle('nav-open', open);
});
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeNavigation(); });
document.addEventListener('click', event => { if (!event.composedPath().includes($('.site-header'))) closeNavigation(); });

async function load() {
  try {
    [dual, club, standards, relaySplits] = await Promise.all(['data/interlake-dual-meets.json', 'data/relay-club-results.json', 'data/best-standards.json', 'data/interlake-relay-splits.json'].map(async url => {
      const response = await fetch(url); if (!response.ok) throw new Error('Relay data could not load. Please refresh.'); return response.json();
    }));
    for (const [id, swimmer] of Object.entries(dual.swimmers).sort((a, b) => a[1].name.localeCompare(b[1].name))) {
      const option = create('option', swimmer.name); option.value = id; $('#rule-swimmer').append(option);
    }
    renderMatches();
    $('#relay-data-status').textContent = `${Object.keys(dual.swimmers).length} Interlake swimmers · ${dual.meets.length} imported dual meet${dual.meets.length === 1 ? '' : 's'} · published club snapshot through ${club.through}. SCY results only.`;
    $('#generate-relays').disabled = false;
    generate();
  } catch (error) { $('#relay-data-status').textContent = error.message || 'Relay data could not load. Please refresh.'; }
}
load();
