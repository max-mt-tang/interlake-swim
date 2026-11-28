import { firebaseConfig } from "./firebase-config.js";

const form = document.querySelector("#best-search-form");
const input = document.querySelector("#swimmer-query");
const status = document.querySelector("#best-status");
const results = document.querySelector("#best-results");
const profile = document.querySelector("#best-profile");
const profileName = document.querySelector("#best-name");
const profileTeam = document.querySelector("#best-team");
const tables = document.querySelector("#best-tables");
const strokeNames = { 1: "Freestyle", 2: "Backstroke", 3: "Breaststroke", 4: "Butterfly", 5: "Individual medley" };
const courseNames = { Y: "Short course yards", S: "Short course meters", L: "Long course meters" };
let dbPromise;
let standardsPromise;
const shardCache = new Map();
let currentResults = [];

function normalize(value) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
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

async function shard(collectionName, id) {
  const key = `${collectionName}/${id}`;
  if (!shardCache.has(key)) {
    shardCache.set(key, (async () => {
      const { db, firestore } = await database();
      const snapshot = await firestore.getDoc(firestore.doc(db, collectionName, id));
      return snapshot.exists() ? JSON.parse(snapshot.data().payload) : null;
    })());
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

function cell(row, tag, content, className = "") {
  const element = document.createElement(tag);
  element.textContent = content;
  if (className) element.className = className;
  row.append(element);
}

async function standards() {
  if (!standardsPromise) standardsPromise = shard("bestStandards", "current").catch(() => null);
  return standardsPromise;
}

function renderTable(course, entries, data) {
  const wrap = document.createElement("section");
  wrap.className = "best-table-wrap";
  const title = document.createElement("h3");
  title.textContent = courseNames[course];
  wrap.append(title);
  const table = document.createElement("table");
  table.className = "best-table";
  const head = document.createElement("thead");
  const header = document.createElement("tr");
  for (const label of ["Event", "Best time", "Date"]) cell(header, "th", label);
  for (const item of data?.catalog || []) {
    const th = document.createElement("th");
    const link = document.createElement("a");
    link.href = item.source;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = item.shortName + " ↗";
    link.title = item.name;
    th.append(link);
    header.append(th);
  }
  head.append(header);
  table.append(head);
  const body = document.createElement("tbody");
  for (const [key, best] of entries) {
    const [, distance, stroke] = key.split(":");
    const row = document.createElement("tr");
    cell(row, "td", `${distance} ${strokeNames[stroke]}`);
    cell(row, "td", formattedTime(best.centiseconds));
    cell(row, "td", best.date);
    for (const standard of data?.catalog || []) {
      const cut = data.cuts?.[standard.id]?.[`${profile.dataset.sex}:${key}`];
      if (cut == null) cell(row, "td", "—");
      else cell(row, "td", `${best.centiseconds <= cut ? "✓ " : ""}${formattedTime(cut)}`, best.centiseconds <= cut ? "met" : "unmet");
    }
    body.append(row);
  }
  table.append(body);
  wrap.append(table);
  return wrap;
}

async function showProfile(id) {
  status.textContent = "Loading personal bests…";
  try {
    const [bucket, cuts] = await Promise.all([shard("bestDetails", id.slice(0, 2)), standards()]);
    const swimmer = bucket?.[id];
    if (!swimmer) throw new Error("This swimmer's results could not be found.");
    profile.dataset.sex = swimmer.sex;
    profileName.textContent = swimmer.name;
    profileTeam.textContent = swimmer.team || "Pacific Northwest swimmer";
    tables.replaceChildren();
    for (const course of ["Y", "S", "L"]) {
      const entries = Object.entries(swimmer.bests).filter(([key]) => key.startsWith(course + ":"));
      entries.sort(([a], [b]) => {
        const [, ad, as] = a.split(":");
        const [, bd, bs] = b.split(":");
        return Number(as) - Number(bs) || Number(ad) - Number(bd);
      });
      if (entries.length) tables.append(renderTable(course, entries, cuts));
    }
    results.hidden = true;
    profile.hidden = false;
    status.textContent = "";
    history.replaceState(null, "", `?swimmer=${encodeURIComponent(id)}`);
    profile.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    status.textContent = error.message || "Results could not be loaded. Please try again.";
  }
}

function showResults(matches, truncated = false) {
  profile.hidden = true;
  results.replaceChildren();
  currentResults = matches;
  for (const [id, name, team, sex] of matches) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "best-person";
    const title = document.createElement("strong");
    title.textContent = name;
    const subtitle = document.createElement("span");
    subtitle.textContent = `${team || "Pacific Northwest swimmer"}${sex ? ` · ${sex === "M" ? "Male" : "Female"}` : ""}`;
    button.append(title, subtitle);
    button.addEventListener("click", () => showProfile(id));
    results.append(button);
  }
  results.hidden = false;
  status.textContent = matches.length ? `${matches.length} swimmer${matches.length === 1 ? "" : "s"} shown.${truncated ? " Add more letters to narrow the search." : ""}` : "No swimmers found in the published results. Try another spelling.";
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const query = normalize(input.value);
  if (query.length < 2 || !query.split(" ")[0]?.length) {
    status.textContent = "Enter at least two letters.";
    return;
  }
  status.textContent = "Searching published results…";
  profile.hidden = true;
  results.hidden = true;
  try {
    const queryTokens = query.split(" ");
    const prefix = queryTokens[0].slice(0, 2);
    const candidates = await shard("bestSearch", prefix) || [];
    const matches = candidates.filter(([, name]) => {
      const tokens = normalize(name).split(" ");
      return queryTokens.every((word) => tokens.some((token) => token.startsWith(word)));
    }).sort((a, b) => a[1].localeCompare(b[1]));
    showResults(matches.slice(0, 80), matches.length > 80);
    history.replaceState(null, "", location.pathname);
  } catch {
    status.textContent = "Search is unavailable right now. Please try again later.";
  }
});

document.querySelector("#best-back").addEventListener("click", () => {
  showResults(currentResults);
  history.replaceState(null, "", location.pathname);
});

const initial = new URLSearchParams(location.search).get("swimmer");
if (/^[a-f0-9]{24}$/.test(initial || "")) showProfile(initial);
