"use strict";
{
/* ---------- helpers ---------- */
const $ = i => document.getElementById(i);
const norm = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const lg = (a, b, t) => Math.exp(lerp(Math.log(a), Math.log(b), t));
const e3 = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, e5 = t => t < .5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2;
const fmtN = n => Math.round(n).toLocaleString("en-US");
const regionName = (() => { let dn; try { dn = new Intl.DisplayNames(["en"], { type: "region" }) } catch (e) {} return cc => { if (!cc) return ""; try { return dn ? dn.of(cc) : cc } catch (e) { return cc } } })();
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const LL = c => [c.lon, c.lat];

/* ---------- analytics (Umami, cookieless; never sends trips, cities or the #link data) ---------- */
const AN = (() => {
  const cfg = window.SITE || {}, id = String(cfg.umami || ""), dom = String(cfg.domain || "").replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  const on = /^[0-9a-f-]{36}$/i.test(id) && dom && location.hostname === dom, q = [];
  let utmQ = ""; try { const sp = new URLSearchParams(location.search), keep = new URLSearchParams(); for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "ref"]) { const v = sp.get(k); if (v && /^[\w.\-]{1,60}$/.test(v)) keep.set(k, v) } if ([...keep].length) utmQ = "?" + keep.toString() } catch (e) {}
  const send = f => { if (!on) return; if (window.umami && window.umami.track) { try { f(window.umami) } catch (e) {} } else q.push(f) };
  if (on) {
    const sc = document.createElement("script"); sc.defer = true; sc.src = "https://cloud.umami.is/script.js";
    sc.setAttribute("data-website-id", id); sc.setAttribute("data-auto-track", "false"); sc.setAttribute("data-exclude-hash", "true"); sc.setAttribute("data-exclude-search", "true"); sc.setAttribute("data-do-not-track", "true");
    sc.onload = () => { while (q.length) { try { q.shift()(window.umami) } catch (e) {} } }; document.head.append(sc);
  }
  return {
    page: path => { const utm = utmQ; utmQ = ""; send(u => u.track(p => ({ ...p, url: path + utm, referrer: (p.referrer || "").split("#")[0], title: "Travel Wrapped" }))) },
    event: (name, data) => send(u => u.track(name, data || {}))
  };
})();

/* ---------- modes ---------- */
const ICON = {
  plane: "M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z",
  car: "M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11h1a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-1v1.5a1.5 1.5 0 0 1-3 0V18H8v1.5a1.5 1.5 0 0 1-3 0V18H4a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1zm2.1 0h9.8l-1-3.2a1 1 0 0 0-1-.8H9.1a1 1 0 0 0-1 .8zM6.5 15.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm11 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z",
  bus: "M6 3h12a2 2 0 0 1 2 2v12a1 1 0 0 1-1 1v1.5a1.5 1.5 0 0 1-3 0V18H8v1.5a1.5 1.5 0 0 1-3 0V18a1 1 0 0 1-1-1V5a2 2 0 0 1 2-2zm0 3v5h12V6zm1.5 9.5a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4zm9 0a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4z",
  train: "M7 2h10a3 3 0 0 1 3 3v10a3 3 0 0 1-2.2 2.9L19.5 21h-2.3l-1.5-3H8.3l-1.5 3H4.5l1.7-3.1A3 3 0 0 1 4 15V5a3 3 0 0 1 3-3zm-1 4v4h12V6zm2 9.5a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6zm8 0a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6z",
  boat: "M11 2h2v3h4l1 5 3 1-2.5 7.5c-1.3 0-2.5-.6-3.5-1.5-1 .9-2.2 1.5-3.5 1.5S9 17.9 8 17c-1 .9-2.2 1.5-3.5 1.5L2 11l3-1 1-5h5zM8 7l-.6 2.6L12 8l4.6 1.6L16 7z"
};
const MODES = ["plane", "car", "bus", "train", "boat"];
const HL_ICON = { city: new Path2D("M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"), food: new Path2D("M7 2v7a2 2 0 0 0 1.5 1.94V22h2V10.94A2 2 0 0 0 12 9V2h-1.5v6h-1V2h-1v6h-1V2zm9.5 0C14.6 2 13 4.5 13 8v5h2.5v9h2V2z"), exp: new Path2D("M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z") };
const HL_LABEL = { city: "Best city", food: "Best food", exp: "Best experience" };
const MODE_LABEL = { plane: "Plane", car: "Car", bus: "Bus", train: "Train", boat: "Boat" };
const BY = { plane: "by plane", car: "by car", bus: "by bus", train: "by train", boat: "by boat" };
const PATHS = {}; for (const k in ICON) PATHS[k] = new Path2D(ICON[k]);
const svg = m => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[m]}"/></svg>`;

/* ---------- cities ---------- */
const EXTRA = [["Bali", "ID", -8.409, 115.189], ["Santorini", "GR", 36.393, 25.461], ["Machu Picchu", "PE", -13.163, -72.545], ["Jericoacoara", "BR", -2.795, -40.513], ["Fernando de Noronha", "BR", -3.854, -32.424], ["Saigon", "VN", 10.823, 106.63], ["Phi Phi Islands", "TH", 7.74, 98.77], ["Maldives", "MV", 4.175, 73.509], ["Mykonos", "GR", 37.446, 25.329], ["Capri", "IT", 40.551, 14.243], ["Zermatt", "CH", 46.02, 7.749], ["Tulum", "MX", 20.211, -87.465], ["Cappadocia", "TR", 38.643, 34.828]];
const ALIAS = { "lisboa": "Lisbon", "londres": "London", "nova york": "New York City", "new york": "New York City", "nyc": "New York City", "nova iorque": "New York City", "roma": "Rome", "milao": "Milan", "milano": "Milan", "veneza": "Venice", "florenca": "Florence", "napoles": "Naples", "cidade do mexico": "Mexico City", "toquio": "Tokyo", "tokio": "Tokyo", "pequim": "Beijing", "xangai": "Shanghai", "nova delhi": "New Delhi", "munique": "Munich", "viena": "Vienna", "praga": "Prague", "atenas": "Athens", "istambul": "Istanbul", "ho chi minh": "Ho Chi Minh City", "bombay": "Mumbai", "madri": "Madrid", "sevilha": "Seville", "genebra": "Geneva", "zurique": "Zurich", "bruxelas": "Brussels", "amsterda": "Amsterdam", "berlim": "Berlin", "copenhague": "Copenhagen", "estocolmo": "Stockholm", "moscou": "Moscow", "seul": "Seoul", "singapura": "Singapore", "cidade do cabo": "Cape Town", "varsovia": "Warsaw", "budapeste": "Budapest", "edimburgo": "Edinburgh", "marselha": "Marseille", "montevideu": "Montevideo", "assuncao": "Asunción", "jerusalem": "Jerusalem", "cairo": "Cairo", "dublim": "Dublin", "bangcoc": "Bangkok", "banguecoque": "Bangkok", "hanoi": "Hanoi", "pnom penh": "Phnom Penh", "phnom phen": "Phnom Penh" };
let CITIES = null, NAMES = null, IDX = null, BYCC = null, citiesP = null;
function loadCities() {
  if (citiesP) return citiesP;
  citiesP = fetch("data/cities.txt").then(r => r.text()).then(txt => {
    const rows = EXTRA.map(([n, c, lat, lon]) => ({ n, c, lat, lon }));
    for (const line of txt.split("\n")) { const p = line.split("|"); if (p.length === 4) rows.push({ n: p[0], c: p[1], lat: +p[2], lon: +p[3] }) }
    CITIES = rows; NAMES = rows.map(r => norm(r.n)); IDX = new Map(); BYCC = new Map();
    rows.forEach((r, i) => { if (!IDX.has(NAMES[i])) IDX.set(NAMES[i], r); if (!BYCC.has(r.c)) BYCC.set(r.c, []); const a = BYCC.get(r.c); if (a.length < 4) a.push(r) });
    for (const a in ALIAS) { const r = IDX.get(norm(ALIAS[a])); if (r) IDX.set(a, r) }
    const ccNames = new Map(); for (const cc of BYCC.keys()) ccNames.set(cc, norm(regionName(cc)));
    loadCities.cc = ccNames;
    return rows;
  });
  return citiesP;
}
function search(q) {
  q = norm(q); if (!q || !CITIES) return [];
  let [name, ctry] = q.split(/ ?,/).map(s => (s || "").trim());
  const out = [], seen = new Set(), push = r => { const k = r.n + r.c + r.lat; if (!seen.has(k)) { seen.add(k); out.push(r) } };
  const okC = r => !ctry || norm(regionName(r.c)).startsWith(ctry) || r.c.toLowerCase() === ctry;
  if (ALIAS[name] && IDX.has(name)) push(IDX.get(name));
  if (name.length >= 3) for (const [cc, cn] of loadCities.cc) if (cn.startsWith(name)) push(BYCC.get(cc)[0]);
  for (let i = 0; i < CITIES.length && out.length < 8; i++) if (NAMES[i].startsWith(name) && okC(CITIES[i])) push(CITIES[i]);
  if (out.length < 8 && name.length >= 3) for (const [cc, cn] of loadCities.cc) if (cn.startsWith(name)) for (const r of BYCC.get(cc)) push(r);
  if (out.length < 8 && name.length >= 3) for (let i = 0; i < CITIES.length && out.length < 8; i++) if (NAMES[i].includes(" " + name) && okC(CITIES[i])) push(CITIES[i]);
  return out.slice(0, 8);
}
const exact = s => { s = norm(s); if (!IDX) return null; if (IDX.has(s)) return IDX.get(s); for (const [cc, cn] of loadCities.cc) if (cn === s) return BYCC.get(cc)[0]; return null };
const lookup = s => { s = norm(s); if (!IDX) return null; if (IDX.has(s)) return IDX.get(s); const r = search(s); return r[0] || null };
const label = c => regionName(c.c) ? `${c.n}, ${regionName(c.c)}` : c.n;

/* ---------- state ---------- */
const SAMPLE = [["Lisbon", "PT", 38.717, -9.133], ["Barcelona", "ES", 41.389, 2.159], ["Paris", "FR", 48.853, 2.349], ["London", "GB", 51.509, -0.126], ["New York City", "US", 40.714, -74.006], ["Boston", "US", 42.358, -71.06], ["Mexico City", "MX", 19.428, -99.128], ["Cancún", "MX", 21.174, -86.847]];
const SM = ["plane", "train", "train", "plane", "bus", "plane", "plane"];
const sc = i => ({ n: SAMPLE[i][0], c: SAMPLE[i][1], lat: SAMPLE[i][2], lon: SAMPLE[i][3] });
const DEMO = SM.map((m, i) => ({ from: sc(i), to: sc(i + 1), mode: m }));
let S = { title: "2026 Travel Wrapped", fmt: "h", speed: 1.4, unit: "km", music: "chill", hl: { city: "", food: "", foodCity: "", exp: "", expCity: "" }, legs: [{ from: null, to: null, mode: "plane" }] };
const KM_MI = 0.621371;
const unitOf = () => view === "home" ? "km" : S.unit;
const dist = km => unitOf() === "mi" ? km * KM_MI : km;
const unitLong = () => unitOf() === "mi" ? "miles" : "kilometers";
let view = "home";

function encodeTrip() {
  const o = { t: S.title, f: S.fmt, s: S.speed, u: S.unit, mu: S.music, h: S.hl, l: S.legs.map(l => [l.from && [l.from.n, l.from.c, l.from.lat, l.from.lon], l.to && [l.to.n, l.to.c, l.to.lat, l.to.lon], MODES.indexOf(l.mode)]) };
  const b = new TextEncoder().encode(JSON.stringify(o)); let s = ""; b.forEach(x => s += String.fromCharCode(x));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function decodeTrip(str) {
  try {
    const s = atob(str.replace(/-/g, "+").replace(/_/g, "/")), b = Uint8Array.from(s, c => c.charCodeAt(0)), o = JSON.parse(new TextDecoder().decode(b));
    const C = a => Array.isArray(a) && a.length === 4 && isFinite(a[2]) && isFinite(a[3]) && Math.abs(+a[2]) <= 90 && Math.abs(+a[3]) <= 180 ? { n: cleanTxt(a[0], 60) || "?", c: /^[A-Z]{2}$/.test(a[1]) ? a[1] : "", lat: +a[2], lon: +a[3] } : null;
    const legs = (o.l || []).slice(0, 80).map(x => ({ from: C(x[0]), to: C(x[1]), mode: MODES[x[2]] || "plane" }));
    if (!legs.length) return null;
    return { title: cleanTxt(o.t, 40) || "Travel Wrapped", fmt: ["h", "v", "s"].includes(o.f) ? o.f : "h", speed: clamp(+o.s || 1.4, .6, 3), unit: o.u === "mi" ? "mi" : "km", music: ["chill", "upbeat", "off"].includes(o.mu) ? o.mu : "chill", hl: cleanHl(o.h), legs };
  } catch (e) { return null }
}
function cleanTxt(v, n) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "").trim().slice(0, n) }
function cleanHl(h) { h = h && typeof h === "object" ? h : {}; const t = v => cleanTxt(v, 40), k = v => /^-?[\d.]+,-?[\d.]+$/.test(String(v || "")) ? String(v) : ""; return { city: k(h.city), food: t(h.food), foodCity: k(h.foodCity), exp: t(h.exp), expCity: k(h.expCity) } }
function save() { if (view === "viewer") return; try { localStorage.setItem("travel-wrapped", JSON.stringify(S)) } catch (e) {} }
function restore() {
  try { const t = JSON.parse(localStorage.getItem("travel-wrapped") || "null"); if (t && !t.sample && Array.isArray(t.legs) && t.legs.length) { delete t.pace; S = Object.assign(S, t); S.title = cleanTxt(S.title, 40) || "2026 Travel Wrapped"; S.fmt = ["h", "v", "s"].includes(S.fmt) ? S.fmt : "h"; const cc = o => o && isFinite(o.lat) && isFinite(o.lon) && Math.abs(o.lat) <= 90 && Math.abs(o.lon) <= 180 ? { n: cleanTxt(o.n, 60) || "?", c: /^[A-Z]{2}$/.test(o.c) ? o.c : "", lat: +o.lat, lon: +o.lon } : null; S.legs = S.legs.slice(0, 80).map(l => ({ from: cc(l && l.from), to: cc(l && l.to), mode: MODES.includes(l && l.mode) ? l.mode : "plane" })); S.speed = clamp(+S.speed || 1.4, .6, 3); if (!["km", "mi"].includes(S.unit)) S.unit = "km"; if (!["chill", "upbeat", "off"].includes(S.music)) S.music = "chill"; S.hl = cleanHl(S.hl) } } catch (e) {}
}

/* ---------- builder UI ---------- */
function renderLegs() {
  const ol = $("legs");
  ol.innerHTML = S.legs.map((l, i) => `<li class="leg" data-i="${i}">
    <div class="leghead"><span><b>Trip ${i + 1}</b>${l.from && l.to ? `<span class="kmtag">${fmtN(dist(d3.geoDistance(LL(l.from), LL(l.to)) * 6371))} ${unitOf()}</span>` : ""}</span>${S.legs.length > 1 ? `<button class="del" type="button" data-del="${i}" aria-label="Remove trip ${i + 1}">Remove</button>` : ""}</div>
    <div class="places">
      <div class="ac"><input data-k="from" aria-label="Trip ${i + 1} from" placeholder="From" autocomplete="off" spellcheck="false" value="${l.from ? esc(label(l.from)) : ""}" class="${l.from ? "ok" : ""}"></div>
      <span class="arrow" aria-hidden="true">→</span>
      <div class="ac"><input data-k="to" aria-label="Trip ${i + 1} to" placeholder="To" autocomplete="off" spellcheck="false" value="${l.to ? esc(label(l.to)) : ""}" class="${l.to ? "ok" : ""}"></div>
    </div>
    <div class="modes" role="group" aria-label="Trip ${i + 1} transport">${MODES.map(m => `<button type="button" data-mode="${m}" aria-pressed="${l.mode === m}" title="${MODE_LABEL[m]}" aria-label="${MODE_LABEL[m]}">${svg(m)}</button>`).join("")}</div>
  </li>`).join("");
  $("title").value = S.title;
  for (const g of ["fmt", "unit", "music"]) for (const b of $(g).children) b.setAttribute("aria-pressed", String(b.dataset.v == S[g]));
  renderHl();
  $("speed").value = S.speed; $("speedv").textContent = S.speed.toFixed(1) + "×";
}
function tripCities() { const seen = new Map(); for (const l of S.legs) for (const c of [l.from, l.to]) if (c) { const k = c.lat + "," + c.lon; if (!seen.has(k)) seen.set(k, c) } return seen }
function renderHl() {
  const cs = tripCities();
  for (const id of ["hlCity", "hlFoodCity", "hlExpCity"]) {
    const sel = $(id), key = { hlCity: "city", hlFoodCity: "foodCity", hlExpCity: "expCity" }[id]; sel.textContent = "";
    const o0 = document.createElement("option"); o0.value = ""; o0.textContent = id === "hlCity" ? "Pick a city" : "Where? (optional)"; sel.append(o0);
    for (const [k, c] of cs) { const o = document.createElement("option"); o.value = k; o.textContent = c.n; sel.append(o) }
    sel.value = cs.has(S.hl[key]) ? S.hl[key] : "";
  }
  $("hlFood").value = S.hl.food; $("hlExp").value = S.hl.exp;
}
let tripAdded = false;
function changed(restart = true) {
  if (!tripAdded && S.legs.some(l => l.from && l.to)) { tripAdded = true; AN.event("trip_added") }
  save(); renderHl();
  if (location.hash !== "#create") history.replaceState(null, "", "#create");
  build(); if (restart) schedule();
}
let restartT;
function schedule() { clearTimeout(restartT); restartT = setTimeout(() => { if (!exporting) startPlay() }, 500) }

$("legs").addEventListener("click", e => {
  const li = e.target.closest(".leg"); if (!li) return; const i = +li.dataset.i;
  const mb = e.target.closest("[data-mode]");
  if (mb) { S.legs[i].mode = mb.dataset.mode; for (const b of li.querySelectorAll("[data-mode]")) b.setAttribute("aria-pressed", String(b === mb)); changed(); return }
  const del = e.target.closest("[data-del]");
  if (del) { S.legs.splice(i, 1); renderLegs(); changed() }
});
$("add").onclick = () => {
  const last = S.legs[S.legs.length - 1];
  S.legs.push({ from: last ? last.to : null, to: null, mode: last ? last.mode : "plane" });
  renderLegs(); changed(false);
  const inp = $("legs").lastElementChild.querySelector(last && last.to ? '[data-k="to"]' : '[data-k="from"]'); inp.focus();
};
$("clear").onclick = () => { S.legs = [{ from: null, to: null, mode: "plane" }]; renderLegs(); changed(false); $("legs").querySelector("input").focus() };
$("title").addEventListener("input", e => { S.title = e.target.value; save(); if (!playing && !exporting) draw(0) });
for (const [id, key] of [["hlCity", "city"], ["hlFoodCity", "foodCity"], ["hlExpCity", "expCity"], ["hlFood", "food"], ["hlExp", "exp"]]) $(id).addEventListener(id.endsWith("y") && id !== "hlCity" || id === "hlCity" ? "change" : "input", e => { S.hl[key] = e.target.value.slice(0, 40); save(); build(); schedule() });
$("speed").addEventListener("input", e => { S.speed = clamp(+e.target.value, .6, 3); $("speedv").textContent = S.speed.toFixed(1) + "×"; save(); build(); schedule() });
for (const g of ["fmt", "unit", "music"]) $(g).addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  S[g] = b.dataset.v; if (g === "unit") renderLegs();
  for (const x of $(g).children) x.setAttribute("aria-pressed", String(x === b));
  if (g === "fmt") setFmt();
  save(); build(); schedule();
});

/* autocomplete */
let acList = null, acSel = -1, acRes = [];
function closeAc() { if (acList) acList.remove(); acList = null; acSel = -1; acRes = [] }
function showAc(inp) {
  closeAc(); acRes = search(inp.value); if (!acRes.length) return;
  acList = document.createElement("ul"); acList.setAttribute("role", "listbox");
  acRes.forEach((r, k) => { const li = document.createElement("li"); li.setAttribute("role", "option"); li.dataset.k = k; li.textContent = r.n; const s = document.createElement("small"); s.textContent = regionName(r.c); li.append(s); acList.append(li) });
  acList.addEventListener("mousedown", e => { const li = e.target.closest("li"); if (li) { e.preventDefault(); pick(inp, acRes[+li.dataset.k]) } });
  inp.parentNode.append(acList);
}
function pick(inp, city) {
  const li = inp.closest(".leg"), i = +li.dataset.i, k = inp.dataset.k;
  S.legs[i][k] = city; inp.value = label(city); inp.classList.add("ok"); closeAc();
  if (k === "to" && S.legs[i + 1] && !S.legs[i + 1].from) { S.legs[i + 1].from = city }
  renderLegs(); changed();
  const next = $("legs").children[i]?.querySelector(k === "from" ? '[data-k="to"]' : null);
  if (next && !S.legs[i].to) next.focus();
}
$("legs").addEventListener("focusin", e => { if (e.target.matches("input")) loadCities() });
$("legs").addEventListener("input", async e => {
  const inp = e.target; if (!inp.matches("input")) return;
  inp.classList.remove("ok"); await loadCities(); if (document.activeElement === inp) showAc(inp);
});
$("legs").addEventListener("keydown", e => {
  const inp = e.target; if (!inp.matches("input") || !acList) return;
  const items = acList.children;
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); acSel = (acSel + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length; [...items].forEach((x, k) => x.setAttribute("aria-selected", String(k === acSel))); items[acSel].scrollIntoView({ block: "nearest" }) }
  else if (e.key === "Enter") { e.preventDefault(); pick(inp, acRes[Math.max(0, acSel)]) }
  else if (e.key === "Escape") closeAc();
});
$("legs").addEventListener("focusout", e => { if (e.target.matches("input")) setTimeout(() => { if (acList && !acList.parentNode.contains(document.activeElement)) closeAc(); const i = +e.target.closest(".leg")?.dataset.i, l = S.legs[i]; if (l && l[e.target.dataset.k]) { e.target.value = label(l[e.target.dataset.k]); e.target.classList.add("ok") } }, 150) });

/* paste import */
const MODE_WORDS = { plane: "plane|flight|fly|flew|air|aviao|avião|voo", car: "car|drive|drove|road|carro", bus: "bus|coach|onibus|ônibus", train: "train|rail|trem", boat: "boat|ferry|ship|cruise|barco|navio" };
$("import").onclick = async () => {
  await loadCities();
  const bad = [], legs = [];
  for (const raw of $("paste").value.split("\n")) {
    let line = raw.trim(); if (!line) continue;
    let mode = "plane";
    for (const m in MODE_WORDS) { const re = new RegExp(`[\\s(\\[,-]*\\(?\\b(${MODE_WORDS[m]})\\b\\)?\\]?\\s*$`, "i"); if (re.test(line)) { mode = m; line = line.replace(re, "").trim(); break } }
    let got = null; const parts = line.split(/\s*(?:→|->|>|–|—|\s-\s|\bto\b|\bpara\b)\s*/i).filter(Boolean);
    if (parts.length === 2) { const a = lookup(parts[0]), b = lookup(parts[1]); if (a && b) got = [a, b] }
    if (!got) { const w = line.split(/\s+/); for (let i = 1; i < w.length && !got; i++) { const a = exact(w.slice(0, i).join(" ")), b = exact(w.slice(i).join(" ")); if (a && b) got = [a, b] } }
    if (!got) { bad.push(raw.trim()); continue }
    legs.push({ from: got[0], to: got[1], mode });
  }
  if (!legs.length) { msg("Couldn't read that list. Try one trip per line, like: Lisbon > Doha"); return }
  S.legs = legs; renderLegs(); changed();
  msg(bad.length ? "Skipped lines I couldn't match: " + bad.join(", ") + ". Add those trips with the boxes above." : "");
  $("paste").closest("details").open = false;
};
function msg(t) { $(view === "viewer" ? "vMsg" : "msg").textContent = t }

$("link").onclick = async () => {
  const url = location.origin + location.pathname + "#view=" + encodeTrip(), b = $("link");
  if (navigator.share && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) { try { await navigator.share({ title: S.title, text: "Check out my " + S.title, url }); AN.event("share", { method: "native" }); return } catch (e) { if (e && e.name === "AbortError") return } }
  try { await navigator.clipboard.writeText(url); b.textContent = "Link copied, paste it anywhere"; AN.event("share", { method: "copy" }) } catch (e) { prompt("Copy this link:", url) }
  setTimeout(() => b.textContent = "Share your trip", 2500);
};

/* ---------- renderer ---------- */
const cv = $("cv"), ctx = cv.getContext("2d");
const C = { space: "#03080e", oceanA: "#0f4466", oceanB: "#06213a", land: "#efe8d8", visit: "#ffb39e", border: "rgba(5,20,35,.28)", route: "#ff4d2e", past: "rgba(255,140,110,.85)", ink: "#ffffff", soft: "#ffcfc2", D: "Unbounded, sans-serif", B: "Inter, sans-serif" };
let world50, world110, borders50, borders110, stars = [], stops = [], legs = [], tl = null, countries = new Set(), totalKm = 0, byMode = {};
const proj = d3.geoOrthographic().precision(.5), path = d3.geoPath(proj, ctx), grat = d3.geoGraticule10();
let tlSpin = 0;
const S0x = () => Math.min(cv.width, cv.height) * .4;
const sz = () => { const W = cv.width, H = cv.height, m = Math.min(W, H); return { W, H, m, S0: m * .4 } };
const hOf = L => L.mode === "plane" ? (.05 + .12 * Math.sqrt(L.d / Math.PI)) * .55 : 0;
const featCache = new Map(), META = new WeakMap();
function metaOf(f) {
  let k = META.get(f); if (k) return k;
  const c = d3.geoCentroid(f), b = d3.geoBounds(f); let r = Math.PI;
  if (b[0][0] <= b[1][0]) { r = 0; for (const lon of [b[0][0], (b[0][0] + b[1][0]) / 2, b[1][0]]) for (const lat of [b[0][1], (b[0][1] + b[1][1]) / 2, b[1][1]]) r = Math.max(r, d3.geoDistance(c, [lon, lat])) }
  k = { c, r: r + .02 }; META.set(f, k); return k;
}
function visibleFeats(fc, R, W, H, cen) {
  const half = Math.hypot(W, H) / 2, va = R > half ? Math.asin(half / R) : Math.PI / 2;
  return fc.features.filter(f => { const k = metaOf(f); return d3.geoDistance(k.c, cen) - k.r < va + .03 });
}
function featOf(c) {
  const k = c.lat + "," + c.lon; if (featCache.has(k)) return featCache.get(k); if (!world50) return null;
  let f = null;
  outer: for (const r of [0, .15, .35, .7]) for (const [dx, dy] of r ? [[r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, -r], [r, -r], [-r, r]] : [[0, 0]]) for (const g of world50.features) if (d3.geoContains(g, [c.lon + dx, c.lat + dy])) { f = g; break outer }
  featCache.set(k, f); return f;
}
function build() {
  const sp = 1 / (view === "home" ? 1.4 : S.speed), { m } = sz();
  stops = []; legs = []; totalKm = 0; byMode = {}; countries = new Set();
  const valid = (view === "home" ? DEMO : S.legs).filter(l => l.from && l.to);
  const same = (a, b) => a && b && a.lat === b.lat && a.lon === b.lon;
  for (const l of valid) {
    if (!stops.length || !same(stops[stops.length - 1], l.from)) { if (stops.length) legs.push({ jump: true }); stops.push({ ...l.from }) }
    if (same(l.from, l.to)) continue;
    stops.push({ ...l.to }); legs.push({ mode: l.mode });
  }
  for (let i = 1; i < stops.length; i++) {
    const L = legs[i - 1], d = d3.geoDistance(LL(stops[i - 1]), LL(stops[i]));
    Object.assign(L, { d, km: L.jump ? 0 : d * 6371, ip: d3.geoInterpolate(LL(stops[i - 1]), LL(stops[i])) });
    if (L.jump) L.mode = "jump"; else { totalKm += L.km; byMode[L.mode] = (byMode[L.mode] || 0) + L.km }
    L.cum = totalKm;
  }
  for (const s of stops) { s.cc = s.c; countries.add(s.c); s.f = featOf(s) }
  stops.forEach((s, i) => { const ds = [legs[i - 1]?.d, legs[i]?.d].filter(x => x != null && x > 0); const dm = Math.min(...ds, 1); s.z = clamp(m * .3 / dm, m * 2, m * 3.8) });
  const seg = []; let T = 0; const add = (type, d, o, fixed) => { const dd = fixed ? d : d * sp; seg.push({ type, t: T, d: dd, ...o }); T += dd };
  if (stops.length > 1) {
    add("intro", 3.2); add("zoomin", 1.6); add("hold", 1.7, { i: 0 });
    legs.forEach((g, k) => { add("fly", g.jump ? 2 : 2.3 + 2.7 * Math.sqrt(g.d / Math.PI), { i: k + 1, g }); add("hold", 1.7, { i: k + 1 }) });
    add("zoomout", 2);
    const last = stops[stops.length - 1], byKey = k => stops.find(x => x.lat + "," + x.lon === k), hls = [];
    if (view !== "home") {
      const h = S.hl, c = byKey(h.city); if (c) hls.push({ k: "city", text: c.n, sub: regionName(c.c), city: c });
      if (h.food.trim()) { const fc = byKey(h.foodCity); hls.push({ k: "food", text: h.food.trim(), sub: fc ? fc.n : "", city: fc }) }
      if (h.exp.trim()) { const ec = byKey(h.expCity); hls.push({ k: "exp", text: h.exp.trim(), sub: ec ? ec.n : "", city: ec }) }
    }
    tlSpin = last.lon; add("spin", 5, { rot: 280 });
    if (hls.length) add("hls", 0.9 + (hls.length - 1) * 1.6 + 0.6 + 2.2 + 0.5, { hls }, true);
    add("end", 7, {}, true); add("outro", 3.2, {}, true);
  }
  tl = { seg, T };
  const n = valid.length, miss = S.legs.length - n;
  $("export").disabled = stops.length < 2;
  $("replay").hidden = stops.length < 2;
  if (world110 && view === "create") { const st = $("status"); st.textContent = ""; const parts = stops.length < 2 ? ["Add at least one trip with a start and an end"] : [(k => k + (k === 1 ? " trip" : " trips"))(legs.filter(l => !l.jump).length), fmtN(dist(totalKm)) + " " + unitOf(), Math.round(T) + " s video", ...(miss ? [miss + " unfinished"] : [])]; for (const t of parts) { const e = document.createElement("span"); e.textContent = t; st.append(e) } }
}
function state(t) {
  const { S0 } = sz();
  if (!tl || !tl.seg.length) return { lon: -(t * 7) % 360 + 20, lat: -10, scale: S0, done: -1, idle: 1 };
  t = clamp(t, 0, tl.T - 1e-6);
  const g = tl.seg.find(s => t >= s.t && t < s.t + s.d) || tl.seg[tl.seg.length - 1], u = clamp((t - g.t) / g.d, 0, 1), s0 = stops[0];
  if (g.type === "intro") { const e = e3(u); return { lon: s0.lon + lerp(110, 0, e), lat: lerp(0, s0.lat * .7, e), scale: S0, done: -1, title: Math.min(1, u * 4, (1 - u) * 5) } }
  if (g.type === "zoomin") { const e = e5(u); return { lon: s0.lon, lat: lerp(s0.lat * .7, s0.lat, e), scale: lg(S0, s0.z, e), done: -1, km: 0, kmA: u } }
  if (g.type === "hold") { const s = stops[g.i]; return { lon: s.lon, lat: s.lat, scale: s.z * (1 + .06 * u), done: g.i, card: g.i, cardA: Math.min(1, u * 5, (1 - u) * 7), km: g.i ? legs[g.i - 1].cum : 0 } }
  if (g.type === "fly") {
    const a = stops[g.i - 1], b = stops[g.i], L = g.g, pe = e3(u), ce = e5(u) * .75 + pe * .25, c = L.ip(ce), p = L.ip(pe), p2 = L.ip(Math.min(1, pe + .003));
    const k = L.mode === "plane" || L.mode === "jump" ? 9 : 5, out = clamp(Math.min(a.z, b.z) / (1 + L.d * k), S0 * .95, Math.min(a.z, b.z)), bump = Math.sin(Math.PI * u);
    const sc = lg(lg(a.z * 1.06, b.z, e3(u)), out, bump ** .9);
    return { lon: c[0], lat: c[1], scale: sc, done: g.i - 1, fly: { i: g.i, e: pe, p, p2 }, km: (L.cum - L.km) + L.km * pe }
  }
  const last = stops[stops.length - 1];
  if (g.type === "zoomout") { const e = e5(u); return { lon: last.lon, lat: lerp(last.lat, 10, e), scale: lg(last.z * 1.06, S0 * .86, e), done: stops.length - 1, km: totalKm } }
  const spinSeg = tl.seg.find(x => x.type === "spin"), rot = spinSeg ? spinSeg.rot : 280, hSeg = tl.seg.find(x => x.type === "hls");
  if (g.type === "spin") return { lon: tlSpin - e3(u) * rot, lat: 10, scale: S0 * .86, done: stops.length - 1, spin: 1 };
  if (g.type === "hls") { const e = e3(Math.min(1, u * 4)); return { lon: tlSpin - rot - u * 30, lat: 10, scale: S0 * lerp(.86, .62, e), done: stops.length - 1, spin: 1, fade: e, hls: { list: g.hls, u, dur: g.d } } }
  if (g.type === "outro") return { lon: tlSpin - rot - (hSeg ? 30 : 0) - 40 - u * 15, lat: 10, scale: S0 * .62, done: stops.length - 1, spin: 1, fade: 1, outro: u };
  const e = hSeg ? 1 : e3(Math.min(1, u * 2.2)); return { lon: tlSpin - rot - (hSeg ? 30 : 0) - u * 40, lat: 10, scale: S0 * lerp(.86, .62, e), done: stops.length - 1, spin: 1, fade: e, end: u }
}
function lift(ll, h) { const p = proj(ll), [cx, cy] = proj.translate(); return [cx + (p[0] - cx) * (1 + h), cy + (p[1] - cy) * (1 + h)] }
const front = (ll, cen, pad = 0) => d3.geoDistance(ll, cen) < Math.PI / 2 + pad;
function arc(L, e0, e1, hmax, cen, n = 90) {
  ctx.beginPath(); let pen = false;
  for (let k = 0; k <= n; k++) { const e = lerp(e0, e1, k / n), ll = L.ip(e), h = hmax * Math.sin(Math.PI * e); if (!front(ll, cen, .05)) { pen = false; continue } const q = lift(ll, h); pen ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); pen = true }
}
function dashFor(mode, lw) { return mode === "car" || mode === "bus" ? [lw * 2.4, lw * 1.8] : mode === "train" ? [lw * .1, lw * 1.9] : mode === "boat" ? [lw * 5, lw * 2.5] : [] }
const P = { bg: "#ff4f9e", ocean: "#2340ff", land: "#d6ff3d", visit: "#ffffff", ink: "#111111", lime: "#d6ff3d", blue: "#2340ff", white: "#ffffff", orange: "#ff8a1f" };
function plane(x, y, ang, s, shadow) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(s / 24, s / 24); ctx.beginPath();
  ctx.moveTo(0, -12); ctx.bezierCurveTo(1.6, -12, 1.8, -9, 1.8, -6); ctx.lineTo(1.8, -2.5); ctx.lineTo(11, 3); ctx.lineTo(11, 5.5); ctx.lineTo(1.8, 2.8); ctx.lineTo(1.6, 8); ctx.lineTo(4.5, 10.5); ctx.lineTo(4.5, 12.3); ctx.lineTo(0, 11);
  ctx.lineTo(-4.5, 12.3); ctx.lineTo(-4.5, 10.5); ctx.lineTo(-1.6, 8); ctx.lineTo(-1.8, 2.8); ctx.lineTo(-11, 5.5); ctx.lineTo(-11, 3); ctx.lineTo(-1.8, -2.5); ctx.lineTo(-1.8, -6); ctx.bezierCurveTo(-1.8, -9, -1.6, -12, 0, -12); ctx.closePath();
  if (shadow) { ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.fill() } else { ctx.lineJoin = "round"; ctx.lineWidth = 2.4; ctx.strokeStyle = P.ink; ctx.stroke(); ctx.fillStyle = "#fff"; ctx.fill() }
  ctx.restore();
}
function badge(x, y, mode, r, flip) {
  ctx.save(); ctx.fillStyle = P.ink; ctx.beginPath(); ctx.arc(x + r * .12, y + r * .16, r, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = P.lime; ctx.fill(); ctx.lineWidth = r * .14; ctx.strokeStyle = P.ink; ctx.stroke();
  ctx.translate(x, y); if (flip) ctx.scale(-1, 1); const s = r * 1.2 / 24; ctx.scale(s, s); ctx.translate(-12, -12); ctx.fillStyle = P.ink; ctx.fill(PATHS[mode], "evenodd"); ctx.restore();
}
const fnt = (size, f) => f === "D" ? `400 ${size}px Anton, Impact, sans-serif` : `600 ${size}px ${C.B}`;
function txt(s, x, y, size, f, col, al = "left", a = 1, halo) { ctx.globalAlpha = a; ctx.font = fnt(size, f); ctx.textAlign = al; ctx.textBaseline = "alphabetic"; if (halo) { ctx.lineJoin = "round"; ctx.lineWidth = size / 3.2; ctx.strokeStyle = halo; ctx.strokeText(s, x, y) } ctx.fillStyle = col; ctx.fillText(s, x, y); ctx.globalAlpha = 1 }
function fit(s, size, f, maxW) { ctx.font = fnt(size, f); const w = ctx.measureText(s).width; return w > maxW ? size * maxW / w : size }
function rr(x, y, w, h, r) { r = Math.min(r, h / 2, w / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath() }
/* big poster text: white Anton with black outline and a hard shadow */
function big(str, x, y, size, al = "left", a = 1, fill = "#fff", maxW = 1e9) {
  str = String(str).toUpperCase(); size = fit(str, size, "D", maxW);
  ctx.save(); ctx.globalAlpha = a; ctx.font = fnt(size, "D"); ctx.textAlign = al; ctx.textBaseline = "alphabetic"; ctx.lineJoin = "round";
  const o = size * .055; ctx.lineWidth = size * .1; ctx.strokeStyle = P.ink; ctx.fillStyle = P.ink;
  ctx.strokeText(str, x + o, y + o); ctx.fillText(str, x + o, y + o); ctx.strokeText(str, x, y); ctx.fillStyle = fill; ctx.fillText(str, x, y); ctx.restore(); return size;
}
/* sticker: rounded pill with thick black border and a hard offset shadow */
function stickerW(str, size, icon) { ctx.font = fnt(size, "D"); return ctx.measureText(String(str).toUpperCase()).width + size * 1.1 + (icon ? size * 1.15 : 0) }
function sticker(str, x, y, size, o = {}) {
  str = String(str).toUpperCase(); const bg = o.bg || P.white, fg = o.fg || P.ink, w = stickerW(str, size, o.icon), h = size * 1.55, al = o.align || "left";
  ctx.save(); ctx.globalAlpha = o.a ?? 1; ctx.translate(x, y); ctx.rotate((o.rot || 0) * Math.PI / 180);
  const x0 = al === "center" ? -w / 2 : al === "right" ? -w : 0, sh = size * .14;
  ctx.fillStyle = P.ink; rr(x0 + sh, -h / 2 + sh, w, h, h / 2); ctx.fill();
  ctx.fillStyle = bg; rr(x0, -h / 2, w, h, h / 2); ctx.fill(); ctx.lineWidth = size * .11; ctx.strokeStyle = P.ink; ctx.stroke();
  let tx = x0 + size * .55;
  if (o.icon) { const is = size * 1.0; ctx.save(); ctx.translate(tx, -is / 2); ctx.scale(is / 24, is / 24); ctx.fillStyle = fg; ctx.fill(o.icon, "evenodd"); ctx.restore(); tx += size * 1.15 }
  ctx.font = fnt(size, "D"); ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillStyle = fg; ctx.fillText(str, tx, size * .05); ctx.restore(); return w;
}
let dotPat = null, dotPatM = 0;
function dots(W, H, m) {
  if (!dotPat || dotPatM !== m) { const d = Math.max(8, Math.round(m * .028)), c = document.createElement("canvas"); c.width = c.height = d; const g = c.getContext("2d"); g.fillStyle = "rgba(0,0,0,.07)"; g.beginPath(); g.arc(d / 2, d / 2, d * .13, 0, 7); g.fill(); dotPat = ctx.createPattern(c, "repeat"); dotPatM = m }
  ctx.fillStyle = dotPat; ctx.fillRect(0, 0, W, H);
}

function draw(t) {
  const { W, H, m, S0 } = sz(), st = state(t), vert = H > W, cen = [st.lon, st.lat];
  const cy = H / 2 + (vert ? -H * .03 : 0);
  proj.translate([W / 2, cy]).scale(st.scale).rotate([-st.lon, -st.lat]);
  const R = st.scale, hi = R > S0 * 1.5, world = hi ? world50 || world110 : world110, borders = hi ? borders50 || borders110 : borders110;
  ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H); dots(W, H, m);
  const full = R < Math.hypot(W, H) / 2;
  if (full) { ctx.fillStyle = P.ink; ctx.beginPath(); ctx.arc(W / 2 + m * .018, cy + m * .024, R, 0, 7); ctx.fill() }
  ctx.beginPath(); path({ type: "Sphere" }); ctx.fillStyle = P.ocean; ctx.fill();
  ctx.beginPath(); path(grat); ctx.strokeStyle = "rgba(255,255,255,.13)"; ctx.lineWidth = Math.max(1, m / 900); ctx.stroke();
  if (world) {
    const feats = visibleFeats(world, R, W, H, cen); ctx.beginPath(); for (const f of feats) path(f); ctx.fillStyle = P.land; ctx.fill();
    const upto = st.done + (st.fly && st.fly.e > .97 ? 1 : 0), vis = new Set(); for (let i = 0; i <= upto && i < stops.length; i++) if (stops[i].f) vis.add(stops[i].f);
    if (vis.size) { ctx.beginPath(); for (const f of vis) path(f); ctx.fillStyle = P.visit; ctx.fill() }
    ctx.beginPath(); if (hi) { for (const f of feats) path(f) } else path(borders); ctx.strokeStyle = "rgba(17,17,17,.55)"; ctx.lineWidth = Math.max(1, m / 700); ctx.stroke();
  }
  if (full) { ctx.beginPath(); path({ type: "Sphere" }); ctx.strokeStyle = P.ink; ctx.lineWidth = m / 95; ctx.stroke() }
  const lw = m / 230; ctx.lineCap = "round"; ctx.lineJoin = "round";
  const stroke2 = (w, dash) => { ctx.setLineDash([]); ctx.strokeStyle = P.ink; ctx.lineWidth = w * 2.1; ctx.stroke(); ctx.setLineDash(dash); ctx.strokeStyle = "#fff"; ctx.lineWidth = w; ctx.stroke(); ctx.setLineDash([]) };
  for (let k = 0; k < st.done && k < legs.length; k++) { const L = legs[k]; if (L.jump) continue; arc(L, 0, 1, hOf(L), cen); stroke2(lw * .8, dashFor(L.mode, lw * .8)) }
  if (st.fly) { const L = legs[st.fly.i - 1]; if (!L.jump) { arc(L, 0, st.fly.e, hOf(L), cen); stroke2(lw * 1.2, dashFor(L.mode, lw * 1.2)) } }
  const drawn = new Set(), shown = Math.max(st.done, st.fly ? st.fly.i - 1 : -1), wide = st.scale < S0 * 1.3, labels = st.spin && !st.end;
  for (let i = Math.min(shown, stops.length - 1); i >= 0; i--) {
    const s = stops[i], key = s.lat + "," + s.lon; if (drawn.has(key)) continue; drawn.add(key);
    if (!front(LL(s), cen)) continue; const p = proj(LL(s)), cur = st.card === i, r = m / (cur ? 62 : 105);
    if (cur) { const pulse = (t * 1.2) % 1; ctx.beginPath(); ctx.arc(p[0], p[1], r + pulse * m / 20, 0, 7); ctx.strokeStyle = `rgba(17,17,17,${.6 * (1 - pulse)})`; ctx.lineWidth = m / 300; ctx.stroke() }
    ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fillStyle = cur ? P.lime : "#fff"; ctx.fill(); ctx.lineWidth = m / 260; ctx.strokeStyle = P.ink; ctx.stroke();
    if (!cur && (!wide || labels)) txt(s.n, p[0] + m / 70, p[1] - m / 80, m / (labels ? 56 : 42), "B", P.ink, "left", 1, "rgba(255,255,255,.95)");
  }
  if (st.fly && !legs[st.fly.i - 1].jump) {
    const f = st.fly, L = legs[f.i - 1], hm = hOf(L), alt = Math.sin(Math.PI * f.e);
    const p = lift(f.p, hm * alt), q = lift(f.p2, hm * Math.sin(Math.PI * Math.min(1, f.e + .003))), g = proj(f.p);
    if (L.mode === "plane") { const ang = Math.atan2(q[1] - p[1], q[0] - p[0]) + Math.PI / 2, ps = m * .075 * (1 + alt * .35); plane(g[0] + alt * m * .035, g[1] + alt * m * .05, ang, ps * .9, true); plane(p[0], p[1], ang, ps, false) }
    else badge(p[0], p[1], L.mode, m * .045, q[0] < p[0]);
  }
  const pad = m * .065, ttl = view === "home" ? "2026 Travel Wrapped" : (S.title || "").trim() || "Travel Wrapped";
  if (st.idle && view === "create") sticker("Add your first trip to see it fly", W / 2, H - pad - m * .07, m / 30, { align: "center", bg: P.lime, rot: -2 });
  const tripsN = legs.filter(l => !l.jump).length, cities = new Set(stops.map(s => s.lat + "," + s.lon)).size;
  const allPlane = legs.every(l => l.jump || l.mode === "plane"), tripWord = allPlane ? (tripsN === 1 ? "flight" : "flights") : (tripsN === 1 ? "trip" : "trips");
  if (st.title > 0) {
    const a = st.title, up = (1 - a) * m * .03;
    big(ttl, W / 2, H - pad - m * .13 + up, m / 7.5, "center", a, "#fff", W - pad * 2);
    const s1 = `${tripsN} ${tripWord}`, s2 = `${cities} ${cities === 1 ? "city" : "cities"}`, ss = m / 30, w1 = stickerW(s1, ss), w2 = stickerW(s2, ss), gap = m * .03, x0 = W / 2 - (w1 + w2 + gap) / 2, y = H - pad - m * .035 + up;
    sticker(s1, x0, y, ss, { bg: P.lime, rot: -3, a }); sticker(s2, x0 + w1 + gap, y, ss, { bg: P.blue, fg: "#fff", rot: 2.5, a });
  }
  const story = st.km != null && !st.spin;
  if (story && legs.length) {
    const n = legs.length, gap = m * .008, bw = (W - pad * 2 - gap * (n - 1)) / n, bh = Math.max(3, m * .009), by = m * .03, a = st.kmA ?? 1;
    for (let k = 0; k < n; k++) {
      const x = pad + k * (bw + gap), f = k < st.done ? 1 : st.fly && k === st.fly.i - 1 ? st.fly.e : 0;
      ctx.globalAlpha = a; ctx.fillStyle = "rgba(17,17,17,.25)"; rr(x, by, bw, bh, bh / 2); ctx.fill();
      if (f > 0) { ctx.fillStyle = "#fff"; rr(x, by, Math.max(bh, bw * f), bh, bh / 2); ctx.fill(); ctx.lineWidth = Math.max(1, m / 700); ctx.strokeStyle = P.ink; ctx.stroke() } ctx.globalAlpha = 1;
    }
  }
  if (story) {
    const a = st.kmA ?? 1, ss = m / 22, txtKm = fmtN(dist(st.km)) + " " + unitOf();
    if (vert) sticker(txtKm, W / 2, m * .13, ss, { align: "center", rot: -2.5, a });
    else sticker(txtKm, W - pad, m * .12, ss, { align: "right", rot: -2.5, a });
  }
  if (st.card != null) {
    const s = stops[st.card], a = st.cardA, rise = (1 - Math.min(1, a * 1.4)) * m * .04, al = vert ? "center" : "left", xa = vert ? W / 2 : pad;
    const prev = st.card ? stops[st.card - 1] : null, leg = st.card ? legs[st.card - 1] : null;
    const rowY = H - pad - m * .06 + rise, ss = m / 32;
    if (leg && !leg.jump) sticker(`+${fmtN(dist(leg.km))} ${unitOf()} from ${prev.n}`, xa, rowY, ss, { align: al, bg: P.lime, rot: 1.5, icon: PATHS[leg.mode], a });
    else sticker(st.card ? "Next adventure" : "Where it all began", xa, rowY, ss, { align: al, bg: P.lime, rot: 1.5, a });
    const nameBase = rowY - ss * 1.4, fs = big(s.n, xa, nameBase, m / 6.2, al, a, "#fff", W - pad * 2);
    const cn = regionName(s.c), eb = [cn && cn !== s.n ? cn : "", st.card ? `Stop ${st.card + 1}/${stops.length}` : "Departure"].filter(Boolean);
    const ey = nameBase - fs * .95 - m * .03, es = m / 40;
    if (vert) { const ws = eb.map(x => stickerW(x, es)), tot = ws.reduce((p, q) => p + q, 0) + m * .02 * (eb.length - 1); let x = W / 2 - tot / 2; eb.forEach((e, k) => { sticker(e, x, ey, es, { bg: k ? "#fff" : P.blue, fg: k ? P.ink : "#fff", rot: k ? 2 : -2, a }); x += ws[k] + m * .02 }) }
    else { let x = pad; eb.forEach((e, k) => { x += sticker(e, x, ey, es, { bg: k ? "#fff" : P.blue, fg: k ? P.ink : "#fff", rot: k ? 2 : -2, a }) + m * .02 }) }
  }
  if (st.fade) { ctx.globalAlpha = .93 * st.fade; ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = st.fade; dots(W, H, m); ctx.globalAlpha = 1 }
  if (st.hls) hlScreen(st.hls.list, st.hls.u * st.hls.dur, st.hls.dur, W, H, m, vert, pad);
  if (st.end != null) endCard(st.end, W, H, m, vert, pad, ttl, tripsN, tripWord, cities);
  if (st.outro != null) outro(st.outro, W, H, m, pad, ttl, tripsN, tripWord, cities, vert);
  else watermark(W, H, m);
}
const LOGO = { sea: new Path2D("M30 16a14 14 0 1 1-28 0 14 14 0 0 1 28 0z"), land: new Path2D("M6 13c4-3 7 1 10-1s3-6 8-4c2 1 3 4 2 7-2 0-4 2-6 1s-4 1-5 3-4 4-6 2-4-4-3-8z"), arc: new Path2D("M4 24C10 10 22 6 29 9") };
function logo(x, y, s, a = 1) {
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(s / 32, s / 32);
  ctx.save(); ctx.translate(1.2, 1.6); ctx.fillStyle = P.ink; ctx.fill(LOGO.sea); ctx.restore();
  ctx.fillStyle = P.ocean; ctx.fill(LOGO.sea); ctx.fillStyle = P.land; ctx.fill(LOGO.land); ctx.lineWidth = 1.6; ctx.strokeStyle = P.ink; ctx.stroke(LOGO.sea);
  ctx.lineCap = "round"; ctx.strokeStyle = P.ink; ctx.lineWidth = 4; ctx.stroke(LOGO.arc); ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke(LOGO.arc); ctx.restore();
}
const domainStr = () => String((window.SITE && window.SITE.domain) || "").replace(/^https?:\/\//, "").replace(/\/$/, "");
function watermark(W, H, m) {
  const dom = domainStr() || "Travel Wrapped", s = m * .045, x = m * .035, y = H - m * .035 - s;
  logo(x, y, s); txt(dom.toUpperCase(), x + s + m * .014, y + s * .68, m / 40, "D", P.ink, "left", .9);
}
function outro(u, W, H, m, pad, ttl, tripsN, tripWord, cities, vert) {
  endCard(1, W, H, m, vert, pad, ttl, tripsN, tripWord, cities);
  ctx.globalAlpha = e3(clamp(u / .22, 0, 1)); ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H); dots(W, H, m); ctx.globalAlpha = 1;
  const a = e3(clamp((u - .2) / .18, 0, 1)), ls = m * .17 * (.85 + .15 * a), cy = H / 2 - m * .12;
  logo(W / 2 - ls / 2, cy - ls / 2, ls, a);
  const b = e3(clamp((u - .3) / .18, 0, 1));
  big("Travel Wrapped", W / 2, cy + ls * .5 + m * .14 + (1 - b) * m * .02, m / 8, "center", b, "#fff", W - pad * 2);
  const c = e3(clamp((u - .42) / .18, 0, 1)), dom = domainStr();
  if (dom) { sticker("Make yours at", W / 2, cy + ls * .5 + m * .22, m / 40, { align: "center", bg: P.lime, rot: -2, a: c }); sticker(dom, W / 2, cy + ls * .5 + m * .3, m / 30, { align: "center", bg: "#fff", rot: 1.5, a: c }) }
}
function hlScreen(list, t, dur, W, H, m, vert, pad) {
  const ap = k => clamp((t - k) / .5, 0, 1), out = clamp((dur - t) / .5, 0, 1), up = k => (1 - e3(ap(k))) * m * .04;
  const ty = H * (vert ? .27 : .19) + up(.2);
  big("Your highlights", W / 2, ty, m / (vert ? 8 : 10), "center", ap(.2) * out, "#fff", W - pad * 2);
  const colW = Math.min(W - pad * 2, m * (vert ? .92 : 1.3)), x0 = W / 2 - colW / 2, ch = m * (vert ? .16 : .17), gap = m * .04, y0 = ty + m * .08;
  const bgs = [P.lime, "#fff", P.blue], fgs = [P.ink, P.ink, "#fff"], rots = [-1.5, 1.2, -1];
  list.forEach((h, i) => {
    const k = .9 + i * 1.6, a = ap(k) * out, y = y0 + i * (ch + gap) + up(k), bg = bgs[i % 3], fg = fgs[i % 3];
    ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, y + ch / 2); ctx.rotate(rots[i % 3] * Math.PI / 180); ctx.translate(-W / 2, -(y + ch / 2));
    const sh = m * .012; ctx.fillStyle = P.ink; rr(x0 + sh, y + sh, colW, ch, m * .03); ctx.fill();
    ctx.fillStyle = bg; rr(x0, y, colW, ch, m * .03); ctx.fill(); ctx.lineWidth = m / 160; ctx.strokeStyle = P.ink; ctx.stroke();
    const r = ch * .3, cx = x0 + m * .035 + r, cyy = y + ch / 2;
    ctx.beginPath(); ctx.arc(cx, cyy, r, 0, 7); ctx.fillStyle = fg === "#fff" ? "#fff" : P.ink; ctx.fill();
    const is = r * 1.1; ctx.save(); ctx.translate(cx - is / 2, cyy - is / 2); ctx.scale(is / 24, is / 24); ctx.fillStyle = bg; ctx.fill(HL_ICON[h.k], "evenodd"); ctx.restore();
    const tx = cx + r + m * .03, maxT = x0 + colW - tx - m * .03;
    ctx.font = fnt(ch * .2, "D"); ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = fg; ctx.globalAlpha = a * .8; ctx.fillText(HL_LABEL[h.k].toUpperCase(), tx, y + ch * .33); ctx.globalAlpha = a;
    const vs = fit(h.text.toUpperCase(), ch * .36, "D", maxT); ctx.font = fnt(vs, "D"); ctx.fillText(h.text.toUpperCase(), tx, y + ch * .7);
    const sub = h.sub ? (h.k === "city" ? h.sub : "in " + h.sub) : ""; if (sub) { ctx.font = `600 ${ch * .14}px ${C.B}`; ctx.globalAlpha = a * .8; ctx.fillText(sub, tx, y + ch * .9) }
    ctx.restore();
  });
}
function endCard(u, W, H, m, vert, pad, ttl, tripsN, tripWord, cities) {
  const ap = k => clamp((u - k) / .1, 0, 1), up = k => (1 - e3(ap(k))) * m * .04, cnt = (n, k) => n * e3(clamp((u - k) / .28, 0, 1));
  const L = vert ? { t: .2, h: .38, l: .45, s: .58, c: .7 } : { t: .16, h: .42, l: .52, s: .7, c: .86 };
  big(ttl, W / 2, H * L.t + up(.06), m / (vert ? 9 : 11), "center", ap(.06), "#fff", W - pad * 2);
  const D = dist(totalKm);
  big(fmtN(cnt(D, .16)), W / 2, H * L.h + up(.16), m / (vert ? 3.6 : 4.4), "center", ap(.16), P.lime, W - pad * 2);
  sticker(unitLong() + " traveled", W / 2, H * L.l + up(.22), m / 34, { align: "center", bg: P.blue, fg: "#fff", rot: -2, a: ap(.22) });
  const laps = totalKm / 40075, lapTxt = laps >= 1 ? `${laps.toFixed(1)}× around the Earth` : laps >= .05 ? `${Math.round(laps * 100)}% of the way around the Earth` : "";
  if (lapTxt) { ctx.save(); ctx.globalAlpha = ap(.3); ctx.font = `600 ${m / 36}px ${C.B}`; ctx.textAlign = "center"; ctx.fillStyle = P.ink; ctx.fillText(lapTxt, W / 2, H * L.l + m * .075 + up(.3)); ctx.restore() }
  const stats = [[countries.size, countries.size === 1 ? "country" : "countries", P.lime, P.ink, -3], [cities, cities === 1 ? "city" : "cities", "#fff", P.ink, 2], [tripsN, tripWord, P.blue, "#fff", -2]];
  const ss = m / 24, items = stats.map(([n, l, bg, fg, rot]) => ({ t: `${fmtN(n)} ${l}`, bg, fg, rot })), ws = items.map(it => stickerW(it.t, ss)), gap = m * .03, tot = ws.reduce((p, q) => p + q, 0) + gap * 2;
  if (!vert && tot < W - pad * 2) { let x = W / 2 - tot / 2; items.forEach((it, i) => { const k = .36 + i * .05; sticker(it.t, x, H * L.s + up(k), ss, { bg: it.bg, fg: it.fg, rot: it.rot, a: ap(k) }); x += ws[i] + gap }) }
  else items.forEach((it, i) => { const k = .36 + i * .05; sticker(it.t, W / 2, H * L.s + i * ss * 2.1 + up(k), ss, { align: "center", bg: it.bg, fg: it.fg, rot: it.rot, a: ap(k) }) });
  const modes = Object.keys(byMode).sort((a, b) => byMode[b] - byMode[a]);
  if (modes.length > 1) {
    const cs = m / 40, its = modes.map(k => ({ k, t: fmtN(dist(byMode[k])) + " " + unitOf() })), wws = its.map(it => stickerW(it.t, cs, true)), g2 = m * .02, tw = wws.reduce((p, q) => p + q, 0) + g2 * (its.length - 1);
    let x = W / 2 - tw / 2; const y = H * L.c + (vert ? ss * 4.2 : 0) + up(.55);
    its.forEach((it, i) => { sticker(it.t, x, y, cs, { bg: "#fff", icon: PATHS[it.k], rot: i % 2 ? 1.5 : -1.5, a: ap(.55) }); x += wws[i] + g2 });
  }
}

/* ---------- music (original, generated in the browser) ---------- */
const PROG = [[53, 57, 60, 64], [55, 59, 62, 67], [52, 55, 59, 62], [57, 60, 64, 67]], ROOT = [41, 43, 40, 45];
const mtof = n => 440 * 2 ** ((n - 69) / 12);
function noiseBuf(ac) { const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); let x = 12345; for (let i = 0; i < d.length; i++) { x = (x * 1103515245 + 12345) >>> 0; d[i] = (x / 4294967296) * 2 - 1 } return b }
function music(ac, out, T, mood, t0) {
  const up = mood === "upbeat", bpm = up ? 116 : 90, bt = 60 / bpm, bar = bt * 4, end = t0 + T;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = .01; comp.release.value = .2;
  const master = ac.createGain(); master.gain.setValueAtTime(0, t0); master.gain.linearRampToValueAtTime(.85, t0 + 1.2); master.gain.setValueAtTime(.85, Math.max(t0 + 1.3, end - 2.8)); master.gain.linearRampToValueAtTime(0, end);
  comp.connect(master); master.connect(out);
  const delay = ac.createDelay(2); delay.delayTime.value = bt * .75; const fb = ac.createGain(); fb.gain.value = .32; const wet = ac.createGain(); wet.gain.value = .28;
  delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(comp);
  const nb = noiseBuf(ac);
  const env = (g, t, a, peak, d, sus, rel, len) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(peak * sus, t + a, d); g.gain.setTargetAtTime(0, t + len, rel) };
  const tone = (type, f, t, len, peak, dest, a = .01, d = .1, sus = .6, rel = .08, detune = 0) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; o.detune.value = detune; env(g, t, a, peak, d, sus, rel, len); o.connect(g); g.connect(dest); o.start(t); o.stop(t + len + rel * 6) };
  for (let b = 0, t = t0; t < end; b++, t += bar) {
    const ci = b % 4, ch = PROG[ci];
    // pad
    const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = up ? 1500 : 1100; lp.Q.value = .4; lp.connect(comp);
    for (const n of ch) for (const dt of [-7, 7]) tone("sawtooth", mtof(n), t, bar * .96, up ? .018 : .022, lp, .35, .6, .75, .5, dt);
    // bass
    const bl = ac.createBiquadFilter(); bl.type = "lowpass"; bl.frequency.value = 500; bl.connect(comp);
    const bh = up ? [0, 1.5, 2, 3.5] : [0, 2, 3.5];
    for (const k of bh) tone("triangle", mtof(ROOT[ci]), t + k * bt, bt * (up ? .45 : .8), .22, bl, .005, .15, .5, .06);
    // arp
    if (b >= 1 || !up) { const pat = up ? [0, 1, 2, 3, 2, 1, 2, 3] : [0, 2, 1, 3, 2, 1, 3, 2]; for (let k = 0; k < 8; k++) { const tt = t + k * bt / 2; if (tt >= end) break; const g = ac.createGain(); g.gain.value = 1; g.connect(comp); g.connect(delay); tone(up ? "square" : "triangle", mtof(ch[pat[k]] + 12), tt, bt * .22, up ? .028 : .05, g, .004, .07, .25, .07) } }
    // drums
    const dStart = up ? 1 : 2; if (b < dStart) continue;
    for (let k = 0; k < 4; k++) {
      const tt = t + k * bt; if (tt >= end) break;
      if (up || k % 2 === 0) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(150, tt); o.frequency.exponentialRampToValueAtTime(45, tt + .12); g.gain.setValueAtTime(up ? .6 : .38, tt); g.gain.exponentialRampToValueAtTime(.001, tt + .32); o.connect(g); g.connect(comp); o.start(tt); o.stop(tt + .35) }
      if (up && (k === 1 || k === 3)) { const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = nb; f.type = "bandpass"; f.frequency.value = 1700; f.Q.value = .7; g.gain.setValueAtTime(.3, tt); g.gain.exponentialRampToValueAtTime(.001, tt + .18); n.connect(f); f.connect(g); g.connect(comp); n.start(tt, (k * .13) % .8); n.stop(tt + .2) }
      for (const h of [0, .5]) { const th = tt + h * bt; const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = nb; f.type = "highpass"; f.frequency.value = 7500; const lv = (h ? (up ? .09 : .05) : (up ? .04 : .025)); g.gain.setValueAtTime(lv, th); g.gain.exponentialRampToValueAtTime(.0008, th + .05); n.connect(f); f.connect(g); g.connect(comp); n.start(th, ((b * 4 + k) * .07 + h) % .9); n.stop(th + .06) }
    }
  }
}
let live = null;
function stopMusic() { if (live) { try { live.close() } catch (e) {} live = null } }
function startMusic() {
  stopMusic(); if (view === "home" || S.music === "off" || !window.AudioContext || !tl.seg.length) return;
  try { live = new AudioContext(); music(live, live.destination, tl.T, S.music, live.currentTime + .05) } catch (e) { live = null }
}
async function renderMusic(T) {
  if (S.music === "off" || !window.OfflineAudioContext) return null;
  const sr = 48000, oac = new OfflineAudioContext(2, Math.ceil(sr * T), sr); music(oac, oac.destination, T, S.music, 0); return oac.startRendering();
}
async function pickAudio(sr) {
  if (!window.AudioEncoder) return null;
  for (const [codec, mux] of [["mp4a.40.2", "aac"], ["opus", "opus"]]) { const cfg = { codec, sampleRate: sr, numberOfChannels: 2, bitrate: 160000 }; try { const r = await AudioEncoder.isConfigSupported(cfg); if (r.supported) return { cfg, mux } } catch (e) {} }
  return null;
}

/* ---------- playback ---------- */
let playing = false, t0 = 0, exporting = false, idleT0 = performance.now();
function setFmt() {
  const f = view === "home" ? "s" : S.fmt, [bw, bh] = f === "v" ? [1080, 1920] : f === "s" ? [1080, 1080] : [1920, 1080];
  let sc = 1;
  if (!exporting) { const el = cv.parentNode, w = (el && el.clientWidth) || 800, disp = view === "home" ? w : Math.min(w, innerHeight * .78 * bw / bh); sc = clamp(disp * Math.min(devicePixelRatio || 1, 2) / bw, .4, 1) }
  cv.width = Math.round(bw * sc / 2) * 2; cv.height = Math.round(bh * sc / 2) * 2; build();
}
let rsT; addEventListener("resize", () => { clearTimeout(rsT); rsT = setTimeout(() => { if (exporting) return; setFmt(); if (!playing && tl && tl.seg.length) draw(Math.max(0, tl.T - .01)) }, 200) });
function startPlay() { build(); if (!tl.seg.length) { stopMusic(); return } playing = true; t0 = performance.now(); $("replay").textContent = "↺ Restart preview"; startMusic() }
$("replay").onclick = () => startPlay();
function loop(now) {
  if (!exporting) {
    if (playing) { const t = (now - t0) / 1000; draw(t); if (t >= tl.T) { playing = false; $("replay").textContent = "▶ Play preview"; if (view === "viewer") { $("vPlay").hidden = false; $("vPlay").setAttribute("aria-label", "Replay video") } if (view === "home") setTimeout(() => { if (view === "home" && !playing) startPlay() }, 1500) } }
    else if (!tl || !tl.seg.length) draw((now - idleT0) / 1000);
  }
  requestAnimationFrame(loop);
}

/* ---------- export ---------- */
const sleep = ms => new Promise(r => setTimeout(r, ms));
function fileName() { return "my2026travelwrapped" }
async function pickCodec(W, H) {
  if (!window.VideoEncoder || !window.Mp4Muxer) return null;
  for (const codec of ["avc1.640028", "avc1.4d0028", "avc1.42e028", "avc1.640033"]) {
    const cfg = { codec, width: W, height: H, bitrate: 6e6, framerate: 30 };
    try { const r = await VideoEncoder.isConfigSupported(cfg); if (r.supported) return cfg } catch (e) {}
  }
  return null;
}
async function exportVideo() {
  if (exporting) return; build(); if (!tl.seg.length) return;
  const vw = view === "viewer", btn = $(vw ? "vExport" : "export"), bar = $(vw ? "vBar" : "bar"), fill = bar.firstElementChild, btnText = btn.textContent;
  exporting = true; playing = false; stopMusic(); msg(""); $(vw ? "vResult" : "result").textContent = ""; if (vw) $("vPlay").hidden = true;
  btn.disabled = true; bar.hidden = false; fill.style.width = "0";
  try { await document.fonts.ready } catch (e) {}
  setFmt();
  const { W, H } = sz(), fps = 30, N = Math.ceil(tl.T * fps);
  let blob = null, ext = "mp4", noMusic = false;
  const cfg = await pickCodec(W, H);
  try {
    if (cfg) {
      const target = new Mp4Muxer.ArrayBufferTarget();
      let abuf = null, acfg = null;
      if (S.music !== "off") { btn.textContent = "Mixing music…"; acfg = await pickAudio(48000); if (acfg) abuf = await renderMusic(tl.T); if (!abuf) noMusic = true }
      const muxer = new Mp4Muxer.Muxer({ target, video: { codec: "avc", width: W, height: H, frameRate: fps }, ...(abuf ? { audio: { codec: acfg.mux, numberOfChannels: 2, sampleRate: 48000 } } : {}), fastStart: "in-memory" });
      let err = null;
      if (abuf) {
        const aenc = new AudioEncoder({ output: (c, meta) => muxer.addAudioChunk(c, meta), error: e => err = e }); aenc.configure(acfg.cfg);
        const L0 = abuf.getChannelData(0), L1 = abuf.getChannelData(1), step = 4800;
        for (let off = 0; off < abuf.length; off += step) {
          const n = Math.min(step, abuf.length - off), d = new Float32Array(n * 2); d.set(L0.subarray(off, off + n), 0); d.set(L1.subarray(off, off + n), n);
          const ad = new AudioData({ format: "f32-planar", sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(off / 48000 * 1e6), data: d });
          aenc.encode(ad); ad.close(); if (aenc.encodeQueueSize > 20) await sleep(2);
        }
        await aenc.flush(); aenc.close(); if (err) throw err;
      }
      const enc = new VideoEncoder({ output: (c, meta) => muxer.addVideoChunk(c, meta), error: e => err = e });
      enc.configure(cfg);
      for (let i = 0; i < N; i++) {
        if (err) throw err;
        draw(i / fps);
        const vf = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
        enc.encode(vf, { keyFrame: i % 60 === 0 }); vf.close();
        while (enc.encodeQueueSize > 6) await sleep(4);
        if (i % 15 === 0) { fill.style.width = (i / N * 100).toFixed(1) + "%"; btn.textContent = `Creating video… ${Math.round(i / N * 100)}%`; await sleep(0) }
      }
      await enc.flush(); if (err) throw err; enc.close(); muxer.finalize();
      blob = new Blob([target.buffer], { type: "video/mp4" });
    } else {
      if (!cv.captureStream || !window.MediaRecorder) throw new Error("unsupported");
      const type = ["video/mp4;codecs=avc1.640028", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find(x => MediaRecorder.isTypeSupported(x)) || "";
      ext = type.includes("mp4") ? "mp4" : "webm";
      const stream = cv.captureStream(fps); let rac = null;
      if (S.music !== "off" && window.AudioContext) { rac = new AudioContext(); const dst = rac.createMediaStreamDestination(); music(rac, dst, tl.T, S.music, rac.currentTime + .05); dst.stream.getAudioTracks().forEach(t => stream.addTrack(t)) }
      const chunks = [], r = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12e6 });
      r.ondataavailable = e => e.data.size && chunks.push(e.data);
      const done = new Promise(res => r.onstop = res);
      btn.textContent = "Recording… keep this tab open"; r.start(500);
      const start = performance.now();
      await new Promise(res => { const step = () => { const t = (performance.now() - start) / 1000; draw(t); fill.style.width = Math.min(100, t / tl.T * 100) + "%"; if (t >= tl.T) res(); else requestAnimationFrame(step) }; requestAnimationFrame(step) });
      r.stop(); await done; if (rac) rac.close(); blob = new Blob(chunks, { type: type || "video/webm" });
    }
    fill.style.width = "100%"; showResult(blob, `${fileName()}.${ext}`);
    { const n = legs.filter(l => !l.jump).length; AN.event(vw ? "shared_video_created" : "video_created", { format: S.fmt, music: S.music, unit: S.unit, speed: S.speed < 1.2 ? "slow" : S.speed < 2 ? "normal" : "fast", trips: n <= 3 ? "1-3" : n <= 10 ? "4-10" : n <= 25 ? "11-25" : "26+", highlights: [S.hl.city, S.hl.food, S.hl.exp].filter(Boolean).length, codec: noMusic ? "no-music" : ext }) }
    if (noMusic) msg("This browser can't add music to the video, so it was saved without music. Chrome or Edge on a computer can add it.");
  } catch (e) {
    console.error(e); msg("This browser couldn't create the video. Try the latest Chrome, Edge or Safari on a computer.");
  } finally { exporting = false; setFmt(); draw(Math.max(0, tl.T - .01)); btn.disabled = false; btn.textContent = btnText; setTimeout(() => bar.hidden = true, 800); if (vw) $("vPlay").hidden = false }
}
function showResult(blob, name) {
  const vw = view === "viewer", box = $(vw ? "vResult" : "result"); box.textContent = "";
  const url = URL.createObjectURL(blob), v = document.createElement("video"); v.src = url; v.controls = true; v.playsInline = true;
  const a = document.createElement("a"); a.href = url; a.download = name; a.addEventListener("click", () => AN.event(vw ? "shared_download" : "download", { format: S.fmt })); a.className = "light"; a.textContent = "Download video";
  a.style.cssText = "display:flex;align-items:center;justify-content:center;min-height:48px;border-radius:10px;text-decoration:none;background:#f6f1e7;color:#050d16;font:600 15px Unbounded,system-ui,sans-serif";
  if (vw) box.append(a); else box.append(v, a);
  if (window.claude && window.claude.use) a.addEventListener("click", e => { e.preventDefault(); window.claude.use("downloads").then(d => d ? d.save({ filename: name, data: blob }) : msg("Downloads aren't available in this preview.")).catch(() => {}) });
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    const b = document.createElement("button"); b.type = "button"; b.textContent = "Share…";
    b.onclick = () => navigator.share({ files: [file], title: S.title }).catch(() => {}); box.append(b);
  }
  const mb = (blob.size / 1048576).toFixed(1); const s = document.createElement("small"); s.textContent = `${name} (${mb} MB)`; box.append(s);
  if (SITE.coffee || SITE.ig) {
    const t = document.createElement("div"); t.className = "thanks";
    const h = document.createElement("b"); h.textContent = "Your video is ready!"; t.append(h);
    const p = document.createElement("small"); p.textContent = SITE.coffee && SITE.ig ? "If it made you smile, buy me a coffee or follow along on Instagram." : SITE.coffee ? "If it made you smile, you can buy me a coffee." : "Follow along on Instagram for more."; t.append(p);
    for (const id of ["coffee", "insta"]) { const src = $(id); if (!src.hidden) { const c = src.cloneNode(true); c.removeAttribute("id"); t.append(c) } }
    box.append(t);
  }
}
$("export").onclick = exportVideo; $("vExport").onclick = exportVideo;

/* ---------- support links ---------- */
const SITE = (() => {
  const c = window.SITE || {}, ok = u => /^https:\/\/[^\s"'<>]+$/.test(u) && !/SEU_USUARIO|YOUR_/i.test(u);
  const coffee = ok(c.coffee || "") ? c.coffee : "";
  const ig = String(c.instagram || "").replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/\/.*$/, "");
  return { coffee, ig: /^[A-Za-z0-9._]{1,30}$/.test(ig) && !/SEU_USUARIO|YOUR_/i.test(ig) ? ig : "" };
})();
if (SITE.coffee) { $("coffee").href = SITE.coffee; $("coffee").hidden = false }
if (SITE.ig) {
  const url = "https://instagram.com/" + SITE.ig;
  $("insta").href = url; $("insta").querySelector("span").textContent = "Follow @" + SITE.ig; $("insta").hidden = false;
  $("navig").href = url; $("navig").querySelector("span").textContent = "@" + SITE.ig; $("navig").hidden = false;
}
$("support").hidden = !(SITE.coffee || SITE.ig);
document.addEventListener("click", e => {
  const a = e.target.closest("a"); if (!a) return;
  if (a.classList.contains("vmake")) AN.event("make_your_own");
  else if (/buymeacoffee\.com/.test(a.href)) AN.event("coffee_click");
  else if (/instagram\.com/.test(a.href)) AN.event("instagram_click");
}, true);
{
  const f = $("footlinks"), parts = [];
  if (SITE.ig) parts.push(["Instagram @" + SITE.ig, "https://instagram.com/" + SITE.ig]);
  if (SITE.coffee) parts.push(["Buy me a coffee", SITE.coffee]);
  parts.forEach(([t, u], i) => {  const a = document.createElement("a"); a.href = u; a.target = "_blank"; a.rel = "noopener"; a.textContent = t; f.append(a) });
}

/* ---------- boot ---------- */
for (let i = 0; i < 300; i++) stars.push({ x: Math.random(), y: Math.random(), r: Math.random() < .85 ? 1.4 : 2.4, a: .15 + Math.random() * .6 });
let ownS = null, routed = false;
function route() {
  const hm = location.hash.length < 20000 ? location.hash.match(/^#(?:view|trip)=([\w-]+)$/) : null, shared = hm && decodeTrip(hm[1]);
  const v = shared ? "viewer" : /^#create/.test(location.hash) ? "create" : "home";
  if (v === "viewer") { if (view !== "viewer") ownS = S; S = shared }
  else if (view === "viewer" && ownS) { S = ownS; ownS = null; renderLegs() }
  const changedView = v !== view; view = v;
  $("home").hidden = v !== "home"; $("make").hidden = $("makehead").hidden = v !== "create"; $("viewer").hidden = v !== "viewer";
  (v === "home" ? $("heroStage") : v === "viewer" ? $("vStage") : $("stage")).append(cv);
  setFmt(); playing = false; stopMusic();
  if (v === "viewer") showViewer();
  if (changedView || !routed) { AN.page(v === "home" ? "/" : "/" + v); if (v === "viewer") AN.event("shared_view") } routed = true;
  if (world110) { build(); if (v === "viewer") viewerPoster(); else if (tl.seg.length) startPlay() }
  if (changedView) window.scrollTo(0, 0);
}
function showViewer() {
  $("vTitle").textContent = S.title || "Travel Wrapped"; $("vResult").textContent = ""; $("vMsg").textContent = ""; $("vPlay").hidden = false; $("vPlay").setAttribute("aria-label", "Play video");
}
function viewerPoster() {
  const ul = $("vStats"); ul.textContent = "";
  const items = [fmtN(dist(totalKm)) + " " + unitOf(), countries.size + (countries.size === 1 ? " country" : " countries"), new Set(stops.map(s => s.lat + "," + s.lon)).size + " cities", legs.filter(l => !l.jump).length + " trips"];
  for (const t of items) { const li = document.createElement("li"); li.textContent = t; ul.append(li) }
  draw(tl.seg.length ? tl.seg[0].d * .55 : 0);
}
$("vPlay").onclick = () => { $("vPlay").hidden = true; startPlay() };
addEventListener("hashchange", route);
restore(); renderLegs(); route(); requestAnimationFrame(loop);
const fontsP = Promise.all([document.fonts.load("400 40px Anton"), document.fonts.load("500 20px Inter")]).catch(() => 0);
Promise.all([fetch("data/countries-110m.json").then(r => r.json()), fontsP]).then(([topo]) => {
  world110 = topojson.feature(topo, topo.objects.countries); borders110 = topojson.mesh(topo, topo.objects.countries, (a, b) => a !== b);
  build(); if (view === "viewer") viewerPoster(); else if (tl.seg.length) startPlay();
  return fetch("data/countries.json").then(r => r.json()).then(t => { world50 = topojson.feature(t, t.objects.countries); borders50 = topojson.mesh(t, t.objects.countries, (a, b) => a !== b); featCache.clear(); build(); if (view === "viewer" && !playing && !exporting) viewerPoster() });
}).catch(() => $("status").textContent = "Couldn't load the map. Please reload the page.");
(window.requestIdleCallback || setTimeout)(() => loadCities());
}
