import { firebaseConfig } from "./firebase-config.js";

const form = document.querySelector("#best-search-form");
const input = document.querySelector("#swimmer-query");
const status = document.querySelector("#best-status");
const results = document.querySelector("#best-results");
const profile = document.querySelector("#best-profile");
const profileName = document.querySelector("#best-name");
const profileMeta = document.querySelector("#best-meta");
const profileTeam = document.querySelector("#best-team");
const tables = document.querySelector("#best-tables");
const schoolClass = document.querySelector("#school-class");
const roster = document.querySelector("#team-swimmer");
const sources = document.querySelector(".source-switch");
const schoolOnly = document.querySelector("#school-only");
const sourceNote = document.querySelector("#best-data-note");
const initialParams = new URLSearchParams(location.search);
let dataSource = initialParams.get("source") === "pns" || (initialParams.has("swimmer") && !initialParams.has("source")) ? "pns" : "dual";

let dualDataPromise;
let searchSequence = 0;
let profileSequence = 0;

async function dualDatabase() {
  if (!dualDataPromise) dualDataPromise = fetch("data/interlake-dual-meets.json").then(response => {
    if (!response.ok) throw new Error("Interlake dual-meet results could not load.");
    return response.json();
  }).catch(error => { dualDataPromise = null; throw error; });
  return dualDataPromise;
}

function updateSourceNote() {
  for (const button of sources.children) {
    button.setAttribute("aria-pressed", String(button.dataset.source === dataSource));
  }
  roster.hidden = dataSource !== "dual";
  form.hidden = dataSource === "dual";
  sourceNote.textContent = dataSource === "dual"
    ? "Imported Interlake dual-meet finals only. Relay splits excluded. Green = cut met, red = time needed."
    : "Pacific Northwest Swimming (PNS) club results through Dec. 6, 2026. Green = cut met, red = time needed.";
}
updateSourceNote();
const teamRulesBody = document.querySelector("#best-team-rules-body");
const comparison = document.querySelector("#best-comparison");
const compareForm = document.querySelector("#compare-search-form");
const compareInput = document.querySelector("#compare-query");
const compareStatus = document.querySelector("#compare-status");
const compareResults = document.querySelector("#compare-results");
const compareSelected = document.querySelector("#compare-selected");
const strokeNames = { 1: "FR", 2: "BK", 3: "BR", 4: "FL", 5: "IM" };
const courseNames = { Y: "Short course yards", S: "Short course meters", L: "Long course meters" };
const schoolCutOrder = ["kingco", "wildcard", "district", "state"];
const swimmerPalette = ["#102b46", "#006d68", "#985012", "#65459a", "#1e5d9c", "#9a3f66", "#476225"];

function addSearchIcon(button) {
  const label = button.textContent;
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("aria-hidden", "true");
  icon.setAttribute("fill", "none");
  icon.setAttribute("stroke", "currentColor");
  icon.setAttribute("stroke-width", "2");
  icon.setAttribute("stroke-linecap", "round");
  icon.classList.add("icon");
  const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  circle.setAttribute("cx", "10.5");
  circle.setAttribute("cy", "10.5");
  circle.setAttribute("r", "6.5");
  const handle = document.createElementNS("http://www.w3.org/2000/svg", "path");
  handle.setAttribute("d", "m15.5 15.5 5 5");
  icon.append(circle, handle);
  const text = document.createElement("span");
  text.textContent = label;
  button.replaceChildren(icon, text);
}

addSearchIcon(form.querySelector("button"));
addSearchIcon(compareForm.querySelector("button"));

function enableCompareSearch() {
  compareInput.disabled = false;
  compareForm.querySelector("button").disabled = false;
}
enableCompareSearch();
window.addEventListener("pageshow", enableCompareSearch);

let dbPromise;
let standardsPromise;
const shardCache = new Map();
let currentSwimmer = null;
let currentSwimmerId = null;
let currentStandards = null;
let selectedComparison = new Map();
let comparisonColors = new Map();
let bestCompareButton;

function swimmerColor(swimmer) {
  const id = [...selectedComparison].find(([, selected]) => selected === swimmer)?.[0];
  return swimmerPalette[comparisonColors.get(id) ?? 0];
}

function cycleSwimmerColor(id) {
  const current = comparisonColors.get(id) ?? 0;
  const used = new Set([...comparisonColors].filter(([other]) => other !== id).map(([, index]) => index));
  for (let step = 1; step < swimmerPalette.length; step++) {
    const next = (current + step) % swimmerPalette.length;
    if (used.has(next)) continue;
    comparisonColors.set(id, next);
    renderComparison();
    const chip = [...compareSelected.children].find((item) => item.dataset.swimmerId === id);
    chip?.querySelector(".best-compare-color")?.focus();
    return;
  }
}

function normalize(value) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

async function findSwimmers(query) {
  const [nameQuery, teamQuery] = normalize(query).split(" from ", 2);
  const words = nameQuery.split(" ");
  const teamWords = teamQuery?.split(" ") || [];
  const matches = (value, terms) => {
    const tokens = normalize(value || "").split(" ");
    return terms.every(term => tokens.some(token => token.startsWith(term)));
  };
  const candidates = dataSource === "dual"
    ? Object.entries((await dualDatabase()).swimmers).map(([id, swimmer]) =>
        [id, swimmer.name, swimmer.team, swimmer.sex])
    : await shard("bestSearch", words[0].slice(0, 2)) || [];
  const rows = candidates.filter(([, name, team]) =>
    matches(name, words) && matches(team, teamWords)
  ).sort((a, b) => a[1].localeCompare(b[1]));
  if (dataSource === "dual") return rows;

  const groups = new Map();
  for (const row of rows) {
    const [id, name, team, sex] = row;
    const key = team && sex ? JSON.stringify([name, team, sex]) : id;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  // The main search displays 80 choices and uses the next one to signal more.
  const choices = await Promise.all([...groups.values()].slice(0, 81).map(latestProfiles));
  return choices.flat();
}

async function latestProfiles(rows) {
  if (rows.length === 1) return rows;
  const profiles = await Promise.all(rows.map(async ([id]) => {
    const bucket = await shard("bestDetails", id.slice(0, 2)).catch(() => null);
    return bucket?.[id];
  }));
  if (profiles.some(p => !p?.ageAtMeetDate || !Number.isInteger(p.ageAtMeet))) return rows;
  // Preserve namesakes when their ages cannot describe the same swimmer.
  const years = profiles.map(p => Number(p.ageAtMeetDate.slice(0, 4)) - p.ageAtMeet);
  if (Math.max(...years) - Math.min(...years) > 1) return rows;
  const latest = profiles.reduce((best, p) => p.ageAtMeetDate > best ? p.ageAtMeetDate : best, "");
  return rows.filter((_, i) => profiles[i].ageAtMeetDate === latest);
}

async function database() {
  if (!dbPromise) {
    dbPromise = Promise.all([
      import("https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore-lite.js"),
    ]).then(([appModule, firestore]) => ({
      db: firestore.getFirestore(appModule.getApps().length ? appModule.getApp() : appModule.initializeApp(firebaseConfig)),
      firestore,
    }));
  }
  return dbPromise;
}

// Merge published meets since the November Firestore import by stable swimmer ID.
let recentPromise;
function recentResults() {
  return recentPromise ??= fetch("pns-dec-2026.json?v=1213mm").then(response => {
    if (!response.ok) throw new Error("Recent club results unavailable");
    return response.json();
  }).catch(error => {
    recentPromise = null;
    throw error;
  });
}

function withRecentResults(collection, prefix, previous, recent) {
  if (collection === "bestSearch") {
    const rows = new Map((previous || []).map(row => [row[0], row]));
    for (const [id, swimmer] of Object.entries(recent)) {
      if (normalize(swimmer.name).split(" ").some(word => word.startsWith(prefix))) {
        rows.set(id, [id, swimmer.name, swimmer.team, swimmer.sex]);
      }
    }
    return [...rows.values()];
  }
  const profiles = { ...previous };
  for (const [id, swimmer] of Object.entries(recent)) {
    if (!id.startsWith(prefix)) continue;
    const old = profiles[id];
    const bests = { ...old?.bests };
    for (const [event, swim] of Object.entries(swimmer.bests)) {
      if (!bests[event] || swim.centiseconds < bests[event].centiseconds) bests[event] = swim;
    }
    profiles[id] = old?.ageAtMeetDate > swimmer.ageAtMeetDate
      ? { ...swimmer, ...old, bests } : { ...old, ...swimmer, bests };
  }
  return profiles;
}

async function shard(collectionName, id) {
  if (collectionName === "bestDetails" && dataSource === "dual") {
    return (await dualDatabase()).swimmers;
  }
  const key = `${collectionName}/${id}`;
  if (!shardCache.has(key)) {
    shardCache.set(key, (async () => {
      const { db, firestore } = await database();
      const snapshot = await firestore.getDoc(firestore.doc(db, collectionName, id));
      const previous = snapshot.exists() ? JSON.parse(snapshot.data().payload) : null;
      if (collectionName === "bestStandards") return previous;
      return withRecentResults(collectionName, id, previous, await recentResults());
    })().catch(error => {
      shardCache.delete(key);
      throw error;
    }));
  }
  return shardCache.get(key);
}

function formattedTime(value) {
  const hundredths = value % 100;
  const totalSeconds = Math.floor(value / 100);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60);
  return minutes ? `${minutes}:${String(seconds).padStart(2, "0")}.${String(hundredths).padStart(2, "0")}` : `${seconds}.${String(hundredths).padStart(2, "0")}`;
}

function formattedDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return value || "";
  return new Date(`${value}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

function compactDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return value || "";
  const [year, month, day] = value.split("-");
  return `${Number(month)}/${Number(day)}/${year.slice(2)}`;
}

function cell(row, tag, content, className = "") {
  const element = document.createElement(tag);
  element.textContent = content;
  if (className) element.className = className;
  row.append(element);
}

function cutCell(row, best, cut, schoolCut) {
  if (cut == null) {
    cell(row, "td", "—", schoolCut ? "school-cut" : "");
    return;
  }
  const difference = best - cut;
  const met = difference <= 0;
  const td = document.createElement("td");
  td.className = `${schoolCut ? "school-cut " : ""}${met ? "cut-met" : "cut-unmet"}`;
  const time = document.createElement("span");
  time.className = "cut-time";
  time.textContent = formattedTime(cut);
  const gap = document.createElement("span");
  gap.className = "cut-gap";
  gap.textContent = `${difference < 0 ? "−" : difference > 0 ? "+" : ""}${formattedTime(Math.abs(difference))}`;
  td.setAttribute("aria-label", `${formattedTime(cut)} cut; ${difference === 0 ? "exactly met" : `${formattedTime(Math.abs(difference))} ${met ? "faster" : "slower"} than the cut`}`);
  td.append(time, gap);
  row.append(td);
}

function bestTimeCell(row, best) {
  const td = document.createElement("td");
  const time = document.createElement("strong");
  time.className = "best-time-value";
  time.textContent = formattedTime(best.centiseconds);
  if (best.meet) td.title = `${best.meet} · ${best.meetDates || formattedDate(best.date)}`;
  const date = document.createElement("time");
  date.className = "best-swim-date";
  if (best.date) date.dateTime = best.date;
  date.textContent = best.provisional ? "12/10–13*" : compactDate(best.date);
  if (best.source) {
    const report = document.createElement("a");
    report.href = best.source;
    report.target = "_blank";
    report.rel = "noopener noreferrer";
    report.title = `View ${best.meet} results${best.page ? `, page ${best.page}` : ""}`;
    report.append(date);
    td.append(time, report);
  } else td.append(time, date);
  row.append(td);
  return td;
}

function stackedBestCell(row, key, swimmers) {
  const td = document.createElement("td");
  td.className = "best-stacked-cell best-stacked-best";
  swimmers.forEach((swimmer, index) => {
    const segment = document.createElement("div");
    segment.className = "best-stack-segment";
    segment.style.setProperty("--swimmer-color", swimmerColor(swimmer));
    const label = document.createElement("span");
    label.className = "best-stack-label";
    label.textContent = `${index + 1} ${swimmer.name.split(" ")[0]}`;
    const best = swimmer.bests?.[key];
    const time = document.createElement("strong");
    time.className = "best-time-value";
    time.textContent = best ? formattedTime(best.centiseconds) : "—";
    segment.setAttribute("aria-label", `${swimmer.name}: ${best ? `${formattedTime(best.centiseconds)} on ${best.meetDates || formattedDate(best.date)}` : "no recorded time"}`);
    segment.append(label, time);
    if (best) {
      const date = document.createElement("time");
      date.className = "best-swim-date";
      if (best.date) date.dateTime = best.date;
      date.textContent = best.provisional ? "12/10–13*" : compactDate(best.date);
      segment.append(date);
    }
    td.append(segment);
  });
  row.append(td);
}

function stackedCutCell(row, key, standard, data, swimmers) {
  const td = document.createElement("td");
  td.className = `best-stacked-cell${standard.schoolClass ? " school-cut" : ""}`;
  swimmers.forEach((swimmer) => {
    const segment = document.createElement("div");
    segment.className = "best-stack-segment";
    const best = swimmer.bests?.[key];
    const cut = standardCut(data, standard, key, swimmer);
    if (cut == null) {
      segment.textContent = "—";
      segment.setAttribute("aria-label", `${swimmer.name}: no cut listed`);
    } else {
      const time = document.createElement("span");
      time.className = "cut-time";
      time.textContent = formattedTime(cut);
      segment.append(time);
      if (best) {
        const difference = best.centiseconds - cut;
        segment.classList.add(difference <= 0 ? "cut-met" : "cut-unmet");
        const gap = document.createElement("span");
        gap.className = "cut-gap";
        gap.textContent = `${difference < 0 ? "−" : difference > 0 ? "+" : ""}${formattedTime(Math.abs(difference))}`;
        segment.append(gap);
        segment.setAttribute("aria-label", `${swimmer.name}: ${formattedTime(cut)} cut; ${difference === 0 ? "exactly met" : `${formattedTime(Math.abs(difference))} ${difference < 0 ? "faster" : "slower"} than the cut`}`);
      } else {
        segment.setAttribute("aria-label", `${swimmer.name}: ${formattedTime(cut)} cut; no recorded time`);
      }
    }
    td.append(segment);
  });
  row.append(td);
}

const usaBand = document.querySelector("#usa-band");
const usaLevels = ["A", "AA", "AAA"].map((shortName, level) => ({
  shortName, level, name: `USA Swimming ${shortName} · 2024–2028`,
  source: "https://www.usaswimming.org/docs/default-source/timesdocuments/time-standards/2025/2028-motivational-standards-age-group.pdf"
}));
let usaPromise;
function usaStandards() {
  return usaPromise ??= fetch("usa-motivational.json").then(response => {
    if (!response.ok) throw new Error();
    return response.json();
  }).catch(() => { usaPromise = null; return null; });
}

function usaGroup(swimmer) {
  const age = swimmer.ageAtMeet;
  return usaBand.value || ageBand(age) || (Number.isInteger(age) && age <= 18 ? (age <= 16 ? "15-16" : "17-18") : null);
}

async function standards() {
  if (!standardsPromise) standardsPromise = fetch("data/best-standards.json").then(response => {
    if (!response.ok) throw new Error("Standards unavailable");
    return response.json();
  }).catch(() => shard("bestStandards", "current")).catch(() => null);
  return standardsPromise;
}

function visibleStandards(data, course) {
  const catalog = data?.catalog || [];
  const school = course === "Y" ? catalog.filter((item) => item.schoolClass === schoolClass.value) : [];
  school.sort((a, b) => schoolCutOrder.indexOf(a.id.split("-").at(-1)) - schoolCutOrder.indexOf(b.id.split("-").at(-1)));
  if (schoolOnly.checked && course === "Y") return school;
  return [...school, ...(data?.usa ? usaLevels : []), ...catalog.filter((item) => !item.schoolClass)];
}

function ageBand(age) {
  if (!Number.isInteger(age)) return null;
  if (age <= 10) return "10u";
  if (age <= 12) return "11-12";
  if (age <= 14) return "13-14";
  return null;
}

function standardCut(data, standard, key, swimmer = currentSwimmer) {
  if (standard.level != null) {
    const group = usaGroup(swimmer);
    return data.usa[`${group}:${swimmer.sex}:${key}`]?.[standard.level];
  }
  const prefix = standard.ageGrouped ? `${ageBand(swimmer?.ageAtMeet) || "unknown"}:` : "";
  return data?.cuts?.[standard.id]?.[`${prefix}${swimmer?.sex}:${key}`];
}

function renderTable(course, entries, data) {
  const swimmers = [...selectedComparison.values()];
  const stacked = !comparison.hidden && swimmers.length > 1;
  const wrap = document.createElement("section");
  wrap.className = "best-table-wrap";
  const title = document.createElement("h3");
  title.textContent = courseNames[course];
  wrap.append(title);
  const table = document.createElement("table");
  table.className = `best-table best-table-${course === "Y" ? "yards" : "meters"}`;
  if (schoolOnly.checked && course === "Y") table.classList.add("school-view");
  const head = document.createElement("thead");
  const header = document.createElement("tr");
  for (const label of ["Event", "Best time"]) cell(header, "th", label);
  for (const item of visibleStandards(data, course)) {
    const th = document.createElement("th");
    if (item.schoolClass) th.className = "school-cut";
    th.title = item.name;
    if (item.source) {
      const link = document.createElement("a");
      link.href = item.source;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      const band = item.level != null ? (stacked ? usaBand.value : usaGroup(currentSwimmer))
        : item.ageGrouped && !stacked ? ageBand(currentSwimmer?.ageAtMeet) : null;
      link.textContent = item.shortName + (band ? ` ${band === "10u" ? "10&U" : band}` : "") + " ↗";
      th.append(link);
    } else {
      th.textContent = item.shortName;
    }
    header.append(th);
  }
  head.append(header);
  table.append(head);
  const body = document.createElement("tbody");
  for (const [key, best] of entries) {
    const [, distance, stroke] = key.split(":");
    const row = document.createElement("tr");
    cell(row, "td", `${distance} ${strokeNames[stroke]}`);
    if (stacked) stackedBestCell(row, key, swimmers);
    else bestTimeCell(row, best);
    for (const standard of visibleStandards(data, course)) {
      if (stacked) stackedCutCell(row, key, standard, data, swimmers);
      else cutCell(row, best.centiseconds, standardCut(data, standard, key), Boolean(standard.schoolClass));
    }
    body.append(row);
  }
  table.append(body);
  wrap.append(table);
  return wrap;
}

function renderTables() {
  if (!currentSwimmer) return;
  tables.replaceChildren();
  teamRulesBody.replaceChildren();
  if (!schoolOnly.checked && currentStandards?.usa && [...selectedComparison.values()].some(s => !usaGroup(s))) {
    const note = document.createElement("p");
    note.className = "muted";
    note.textContent = "Choose a USA age group to see A, AA and AAA cuts for all swimmers. Ages 18 and under only.";
    tables.append(note);
  }
  const teamRules = currentStandards?.schoolExtras?.[schoolClass.value]?.[profile.dataset.sex] || {};
  for (const event of ["200 Medley Relay", "Diving", "200 Free Relay", "400 Free Relay"]) {
    const row = document.createElement("tr");
    cell(row, "td", event.replace("Free Relay", "FR relay").replace("Medley Relay", "medley relay"));
    for (const kind of schoolCutOrder) {
      const value = teamRules[event]?.[kind];
      cell(row, "td", typeof value === "number" ? formattedTime(value) : value || "—");
    }
    teamRulesBody.append(row);
  }
  for (const course of ["Y", "L"]) {
    const entries = Object.entries(currentSwimmer.bests).filter(([key]) => key.startsWith(course + ":"));
    entries.sort(([a], [b]) => {
      const [, ad, as] = a.split(":");
      const [, bd, bs] = b.split(":");
      return Number(as) - Number(bs) || Number(ad) - Number(bd);
    });
    if (schoolOnly.checked && course !== "Y") continue;
    if (entries.length) tables.append(renderTable(course, entries, currentStandards));
  }
}

async function showProfile(id) {
  const sequence = ++profileSequence;
  status.textContent = "Loading personal bests…";
  try {
    const [bucket, cuts, usa] = await Promise.all([shard("bestDetails", id.slice(0, 2)), standards(), usaStandards()]);
    if (sequence !== profileSequence) return;
    const swimmer = bucket?.[id];
    if (!swimmer) throw new Error("This swimmer's results could not be found.");
    profile.dataset.sex = swimmer.sex;
    profileName.textContent = swimmer.name;
    const metadata = [];
    if (swimmer.sex === "M" || swimmer.sex === "F") metadata.push(swimmer.sex === "M" ? "Male" : "Female");
    if (Number.isInteger(swimmer.ageAtMeet) && /^\d{4}-\d{2}-\d{2}$/.test(swimmer.ageAtMeetDate || "")) {
      metadata.push(`Age ${swimmer.ageAtMeet} at last recorded meet (${formattedDate(swimmer.ageAtMeetDate)})`);
    }
    if (Object.values(swimmer.bests).some(best => best.provisional)) {
      metadata.push("* Provisional Meet Mobile times · Dec 10–13, 2026 (meet dates)");
    }
    profileMeta.textContent = metadata.join(" · ");
    profileMeta.hidden = !metadata.length;
    profileTeam.replaceChildren(document.createTextNode(swimmer.team || "Pacific Northwest swimmer"));
    if (dataSource === "dual") {
      const report = document.createElement("a");
      report.href = 'index.html#results';
      report.textContent = " · Meet reports ↗";
      report.target = "_blank";
      report.rel = "noopener noreferrer";
      profileTeam.append(report);
    }
    schoolOnly.checked = false;
    usaBand.disabled = false;
    schoolOnly.parentElement.hidden = !Object.keys(swimmer.bests).some(key => key.startsWith("Y:"));
    currentSwimmer = swimmer;
    currentSwimmerId = id;
    currentStandards = { ...cuts, usa };
    usaBand.value = "";
    usaBand.options[0].textContent = dataSource === "dual" ? "Select for all" : "Use swimmer ages";
    selectedComparison = new Map([[id, swimmer]]);
    comparisonColors = new Map([[id, 0]]);
    ++compareSearchSequence;
    compareInput.value = "";
    compareResults.replaceChildren();
    compareResults.hidden = true;
    compareStatus.textContent = "";
    if (bestCompareButton) toggleComparison(false);
    renderTables();
    results.hidden = true;
    profile.hidden = false;
    status.textContent = usa ? "" : "USA Swimming cuts unavailable. Reload to retry.";
    history.replaceState(null, "", `?source=${dataSource}&swimmer=${encodeURIComponent(id)}`);
    profile.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    if (sequence !== profileSequence) return;
    status.textContent = error.message || "Results could not be loaded. Please try again.";
  }
}

function showResults(matches, truncated = false) {
  profile.hidden = true;
  results.replaceChildren();
  for (const [id, name, team, sex] of matches) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "best-person";
    const title = document.createElement("strong");
    title.textContent = name;
    const subtitle = document.createElement("span");
    subtitle.textContent = `${team || "Pacific Northwest swimmer"}${sex ? ` · ${sex === "M" ? "Male" : "Female"}` : ""}`;
    button.append(title, subtitle);
    button.addEventListener("click", () => { input.value = name; showProfile(id); });
    results.append(button);
  }
  results.hidden = false;
  status.textContent = matches.length ? `${matches.length} swimmer${matches.length === 1 ? "" : "s"} shown.${truncated ? " Add more letters to narrow the search." : ""}` : "No matches. Try another spelling or switch results sources.";
}

function reorderComparison(id, targetId, after) {
  if (id === targetId) return;
  const entries = [...selectedComparison.entries()];
  const oldOrder = entries.map(([entryId]) => entryId);
  const from = entries.findIndex(([entryId]) => entryId === id);
  if (from < 0) return;
  const [moved] = entries.splice(from, 1);
  const target = entries.findIndex(([entryId]) => entryId === targetId);
  if (target < 0) return;
  entries.splice(target + Number(after), 0, moved);
  if (entries.every(([entryId], index) => entryId === oldOrder[index])) return;
  selectedComparison = new Map(entries);
  renderComparison();
  compareStatus.textContent = "";
  [...compareSelected.children].find((chip) => chip.dataset.swimmerId === id)?.focus();
}

function renderComparison() {
  const swimmers = [...selectedComparison.entries()];
  compareSelected.replaceChildren();
  compareSelected.setAttribute("role", "list");
  for (const [index, [id, swimmer]] of swimmers.entries()) {
    const label = `${index + 1} ${swimmer.name}${swimmer.sex === "M" || swimmer.sex === "F" ? ` · ${swimmer.sex}` : ""}${Number.isInteger(swimmer.ageAtMeet) ? ` · age ${swimmer.ageAtMeet}` : ""}`;
    const chip = document.createElement("div");
    chip.className = `best-compare-person${id === currentSwimmerId ? " best-compare-base" : ""}`;
    chip.dataset.swimmerId = id;
    chip.style.setProperty("--swimmer-color", swimmerPalette[comparisonColors.get(id) ?? 0]);
    chip.setAttribute("role", "listitem");
    chip.tabIndex = 0;
    chip.setAttribute("aria-label", `${swimmer.name}, position ${index + 1} of ${swimmers.length}. Drag to reorder or use Alt plus left or right arrow.`);
    const grip = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    grip.setAttribute("viewBox", "0 0 12 18");
    grip.setAttribute("aria-hidden", "true");
    grip.classList.add("best-compare-grip");
    for (const x of [3, 9]) for (const y of [4, 9, 14]) {
      const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      dot.setAttribute("cx", String(x));
      dot.setAttribute("cy", String(y));
      dot.setAttribute("r", "1.3");
      dot.setAttribute("fill", "currentColor");
      grip.append(dot);
    }
    chip.append(grip);
    const name = document.createElement("span");
    name.textContent = label;
    chip.append(name);
    const colorButton = document.createElement("button");
    colorButton.type = "button";
    colorButton.className = "best-compare-color";
    colorButton.setAttribute("aria-label", `Change color for ${swimmer.name}`);
    colorButton.title = `Change color for ${swimmer.name}`;
    const paletteIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    paletteIcon.setAttribute("viewBox", "0 0 24 24");
    paletteIcon.setAttribute("aria-hidden", "true");
    paletteIcon.setAttribute("fill", "none");
    paletteIcon.setAttribute("stroke", "currentColor");
    paletteIcon.setAttribute("stroke-width", "1.8");
    const outline = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    outline.setAttribute("cx", "12");
    outline.setAttribute("cy", "12");
    outline.setAttribute("r", "9");
    paletteIcon.append(outline);
    for (const [cx, cy] of [[8, 9], [12, 7], [16, 10], [9, 15]]) {
      const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      dot.setAttribute("cx", String(cx));
      dot.setAttribute("cy", String(cy));
      dot.setAttribute("r", "1");
      dot.setAttribute("fill", "currentColor");
      dot.setAttribute("stroke", "none");
      paletteIcon.append(dot);
    }
    colorButton.append(paletteIcon);
    colorButton.addEventListener("click", () => cycleSwimmerColor(id));
    chip.append(colorButton);
    if (id !== currentSwimmerId) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "best-compare-remove";
      const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      icon.setAttribute("viewBox", "0 0 24 24");
      icon.setAttribute("aria-hidden", "true");
      icon.setAttribute("fill", "none");
      icon.setAttribute("stroke", "currentColor");
      icon.setAttribute("stroke-width", "2.5");
      icon.setAttribute("stroke-linecap", "round");
      const cross = document.createElementNS("http://www.w3.org/2000/svg", "path");
      cross.setAttribute("d", "M5 5l14 14M19 5 5 19");
      icon.append(cross);
      remove.append(icon);
      remove.setAttribute("aria-label", `Remove ${swimmer.name} from comparison`);
      remove.addEventListener("click", () => {
        selectedComparison.delete(id);
        comparisonColors.delete(id);
        renderComparison();
      });
      chip.append(remove);
    }
    let start = null;
    let dragging = false;
    let hover = null;
    let ghost = null;
    function clearDrag() {
      chip.classList.remove("is-dragging");
      hover?.classList.remove("drop-before", "drop-after");
      ghost?.remove();
      ghost = null;
      hover = null;
      start = null;
      dragging = false;
    }
    chip.addEventListener("pointerdown", (event) => {
      if ((event.pointerType === "mouse" && event.button !== 0) || event.target.closest(".best-compare-color, .best-compare-remove")) return;
      start = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
      chip.setPointerCapture(event.pointerId);
    });
    chip.addEventListener("pointermove", (event) => {
      if (!start || event.pointerId !== start.pointerId) return;
      if (!dragging && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 6) return;
      if (!dragging) {
        dragging = true;
        const rect = chip.getBoundingClientRect();
        chip.classList.add("is-dragging");
        ghost = chip.cloneNode(true);
        ghost.classList.remove("is-dragging");
        ghost.classList.add("best-compare-drag-ghost");
        ghost.setAttribute("aria-hidden", "true");
        ghost.setAttribute("inert", "");
        ghost.tabIndex = -1;
        ghost.style.left = `${rect.left}px`;
        ghost.style.top = `${rect.top}px`;
        ghost.style.width = `${rect.width}px`;
        ghost.style.height = `${rect.height}px`;
        document.body.append(ghost);
      }
      ghost.style.transform = `translate3d(${event.clientX - start.x}px, ${event.clientY - start.y}px, 0) scale(1.05)`;
      hover?.classList.remove("drop-before", "drop-after");
      hover = document.elementFromPoint(event.clientX, event.clientY)?.closest(".best-compare-person");
      if (hover === chip) hover = null;
      if (hover) hover.classList.add(event.clientX < hover.getBoundingClientRect().left + hover.getBoundingClientRect().width / 2 ? "drop-before" : "drop-after");
    });
    chip.addEventListener("pointerup", (event) => {
      if (!start || event.pointerId !== start.pointerId) return;
      const target = dragging ? document.elementFromPoint(event.clientX, event.clientY)?.closest(".best-compare-person") : null;
      const after = target && event.clientX >= target.getBoundingClientRect().left + target.getBoundingClientRect().width / 2;
      clearDrag();
      if (target && target !== chip) reorderComparison(id, target.dataset.swimmerId, after);
    });
    chip.addEventListener("pointercancel", clearDrag);
    chip.addEventListener("keydown", (event) => {
      if (!event.altKey || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      const next = index + (event.key === "ArrowRight" ? 1 : -1);
      if (next >= 0 && next < swimmers.length) reorderComparison(id, swimmers[next][0], next > index);
    });
    compareSelected.append(chip);
  }
  enableCompareSearch();
  compareInput.placeholder = "Search swimmer name";
  renderTables();
}

function setCompareButton(open) {
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("aria-hidden", "true");
  icon.setAttribute("fill", "none");
  icon.setAttribute("stroke", "currentColor");
  icon.setAttribute("stroke-width", "1.8");
  icon.setAttribute("stroke-linecap", "round");
  icon.classList.add("icon");
  const lines = document.createElementNS("http://www.w3.org/2000/svg", "path");
  lines.setAttribute("d", "M3 4h7v16H3zM14 4h7v16h-7zM5 9h3m-3 5h3m8-5h3m-3 5h3");
  icon.append(lines);
  const label = document.createElement("span");
  label.textContent = open ? "Done" : "Compare";
  bestCompareButton.replaceChildren(icon, label);
  bestCompareButton.setAttribute("aria-label", open ? "Done comparing swimmers" : "Compare swimmer times");
}

function toggleComparison(open) {
  comparison.hidden = !open;
  profile.classList.toggle("best-comparing", open);
  setCompareButton(open);
  bestCompareButton.setAttribute("aria-expanded", String(open));
  if (open) {
    renderComparison();
  } else renderTables();
}

let compareSearchSequence = 0;
compareInput.addEventListener("input", () => {
  ++compareSearchSequence;
  compareResults.hidden = true;
  compareStatus.textContent = "";
});
compareForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const query = normalize(compareInput.value);
  if (query.split(" ")[0].length < 2) return;
  if (selectedComparison.size >= swimmerPalette.length) {
    compareStatus.textContent = "Remove a swimmer before adding another.";
    return;
  }
  const sequence = ++compareSearchSequence;
  compareStatus.textContent = "Searching…";
  compareResults.hidden = true;
  try {
    const matches = (await findSwimmers(query)).filter(([id]) => !selectedComparison.has(id));
    if (sequence !== compareSearchSequence) return;
    compareResults.replaceChildren();
    async function addMatch(id, name) {
      const chosenSequence = ++compareSearchSequence;
      compareStatus.textContent = `Adding ${name}…`;
      try {
        const swimmer = (await shard("bestDetails", id.slice(0, 2)))?.[id];
        if (chosenSequence !== compareSearchSequence) return;
        if (!swimmer) throw new Error("Swimmer results could not be loaded.");
        if (selectedComparison.size >= swimmerPalette.length) {
          compareStatus.textContent = "Remove a swimmer before adding another.";
          return;
        }
        selectedComparison.set(id, swimmer);
        const usedColors = new Set(comparisonColors.values());
        const nextColor = swimmerPalette.findIndex((_, index) => !usedColors.has(index));
        comparisonColors.set(id, nextColor < 0 ? 0 : nextColor);
        compareInput.value = "";
        compareResults.hidden = true;
        compareStatus.textContent = "";
        renderComparison();
      } catch (error) {
        compareStatus.textContent = error.message || "Could not add this swimmer.";
      }
    }
    if (matches.length === 1) return addMatch(matches[0][0], matches[0][1]);
    for (const [id, name, team] of matches.slice(0, 12)) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "best-compare-result";
      button.textContent = `${name}${team ? ` · ${team}` : ""}`;
      button.addEventListener("click", () => addMatch(id, name));
      compareResults.append(button);
    }
    compareResults.hidden = !matches.length;
    compareStatus.textContent = matches.length ? "Choose a swimmer to add." : "No matching swimmers found.";
  } catch {
    if (sequence === compareSearchSequence) compareStatus.textContent = "Search is unavailable right now.";
  }
});

let searchTimer;
input.addEventListener("input", () => {
  clearTimeout(searchTimer);
  ++searchSequence;
  ++profileSequence;
  profile.hidden = results.hidden = true;
  history.replaceState(null, "", "?source=pns");
  if (normalize(input.value).length < 2) {
    status.textContent = "Enter at least two letters to search.";
    return;
  }
  status.textContent = "Searching…";
  searchTimer = setTimeout(() => form.requestSubmit(), 300);
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearTimeout(searchTimer);
  const sequence = ++searchSequence;
  ++profileSequence;
  const query = normalize(input.value);
  if (query.length < 2 || !query.split(" ")[0]?.length) {
    status.textContent = "Enter at least two letters.";
    return;
  }
  status.textContent = "Searching published results…";
  profile.hidden = true;
  results.hidden = true;
  try {
    const matches = await findSwimmers(query);
    if (sequence !== searchSequence) return;
    if (matches.length === 1) return showProfile(matches[0][0]);
    showResults(matches.slice(0, 80), matches.length > 80);
    history.replaceState(null, "", `?source=${dataSource}`);
  } catch {
    if (sequence !== searchSequence) return;
    status.textContent = "Search is unavailable right now. Please try again later.";
  }
});

schoolClass.addEventListener("change", renderTables);

async function showDualRoster(selectedId) {
  const sequence = ++searchSequence;
  status.textContent = "Loading Interlake swimmers…";
  roster.disabled = true;
  try {
    const matches = await findSwimmers("");
    if (sequence !== searchSequence) return;
    roster.replaceChildren(new Option("Choose a swimmer", ""));
    for (const [id, name] of matches) roster.add(new Option(name, id));
    roster.disabled = false;
    status.textContent = "";
    if (selectedId) {
      roster.value = selectedId;
      showProfile(selectedId);
    }
  } catch (error) {
    if (sequence === searchSequence) status.textContent = error.message;
  }
}

roster.addEventListener("change", () => {
  ++profileSequence;
  profile.hidden = true;
  status.textContent = "";
  history.replaceState(null, "", "?source=dual");
  if (roster.value) showProfile(roster.value);
});

usaBand.addEventListener("change", renderTables);
schoolOnly.addEventListener("change", () => {
  usaBand.disabled = schoolOnly.checked;
  renderTables();
});
sources.addEventListener("click", event => {
  const next = event.target.dataset.source;
  if (!next || next === dataSource) return;
  clearTimeout(searchTimer);
  dataSource = next;
  ++searchSequence;
  ++profileSequence;
  ++compareSearchSequence;
  profile.hidden = true;
  results.hidden = true;
  currentSwimmer = null;
  currentSwimmerId = null;
  selectedComparison.clear();
  comparisonColors.clear();
  compareResults.replaceChildren();
  compareResults.hidden = true;
  updateSourceNote();
  history.replaceState(null, "", `?source=${dataSource}`);
  status.textContent = "Enter at least two letters to search.";
  if (dataSource === "dual") showDualRoster();
  else if (normalize(input.value).length >= 2) form.requestSubmit();
});

const initial = new URLSearchParams(location.search).get("swimmer");
if (dataSource === "dual") showDualRoster(initial);
else if (/^[a-f0-9]{24}$/.test(initial || "")) showProfile(initial);

// A modal also fills the window on browsers without native fullscreen support.
const bestViewDialog = document.createElement("dialog");
bestViewDialog.id = "best-expanded-dialog";
bestViewDialog.className = "best-expanded-dialog";
bestViewDialog.setAttribute("aria-labelledby", "best-name");
const bestViewMarker = document.createComment("Swimmer profile position");
profile.before(bestViewMarker);
document.body.append(bestViewDialog);
const bestExpandButton = document.createElement("button");
bestExpandButton.type = "button";
bestExpandButton.className = "button button-outline best-expand";
function setBestViewButton(expanded) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("icon");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", expanded ? "M6 6l12 12M18 6 6 18" : "M8 3H3v5M16 3h5v5M21 16v5h-5M8 21H3v-5");
  svg.append(path);
  const label = document.createElement("span");
  label.textContent = expanded ? "Close" : "Expand";
  bestExpandButton.replaceChildren(svg, label);
  bestExpandButton.setAttribute("aria-label", expanded ? "Close table view" : "Expand personal best table");
  bestExpandButton.title = expanded ? "Close table view" : "Expand personal best table";
}
setBestViewButton(false);
bestExpandButton.setAttribute("aria-haspopup", "dialog");
bestExpandButton.setAttribute("aria-controls", bestViewDialog.id);
const bestProfileActions = document.createElement("div");
bestProfileActions.className = "best-profile-actions";
profile.querySelector(".best-profile-header").append(bestProfileActions);
bestCompareButton = document.createElement("button");
bestCompareButton.type = "button";
bestCompareButton.className = "button button-outline best-compare-toggle";
setCompareButton(false);
bestCompareButton.setAttribute("aria-controls", comparison.id);
bestCompareButton.setAttribute("aria-expanded", "false");
bestCompareButton.addEventListener("click", () => toggleComparison(comparison.hidden));
bestProfileActions.append(bestCompareButton, bestExpandButton);
let bestOwnsFullscreen = false;

bestExpandButton.addEventListener("click", () => {
  if (bestViewDialog.open) {
    bestViewDialog.close();
    return;
  }
  bestViewDialog.append(profile);
  document.body.classList.add("best-table-expanded");
  setBestViewButton(true);
  profileName.title = profileName.textContent;
  bestViewDialog.showModal();
  bestExpandButton.focus();
  // Keep the modal usable when Safari or browser policy rejects fullscreen.
  if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
    document.documentElement.requestFullscreen({ navigationUI: "hide" }).then(() => {
      bestOwnsFullscreen = true;
      if (!bestViewDialog.open) document.exitFullscreen().catch(() => {});
    }).catch(() => {});
  }
});

bestViewDialog.addEventListener("close", () => {
  bestViewMarker.after(profile);
  document.body.classList.remove("best-table-expanded");
  setBestViewButton(false);
  if (bestOwnsFullscreen && document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  }
  bestOwnsFullscreen = false;
  (profile.hidden ? input : bestExpandButton).focus({ preventScroll: true });
});

document.addEventListener("fullscreenchange", () => {
  if (bestOwnsFullscreen && !document.fullscreenElement) {
    bestOwnsFullscreen = false;
    if (bestViewDialog.open) bestViewDialog.close();
  }
});
