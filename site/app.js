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
    page: path => { const utm = utmQ; utmQ = ""; send(u => u.track(p => ({ ...p, url: path + utm, referrer: (p.referrer || "").split("#")[0], title: "Trip Wrapped" }))) },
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
  citiesP = fetch("data/cities.txt?v=202612182350").then(r => r.text()).then(txt => {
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
let S = { title: "2026 Trip Wrapped", fmt: "h", len: 0, speed: 1.4, unit: "km", music: "chill", hl: { city: "", food: "", foodCity: "", exp: "", expCity: "" }, legs: [{ from: null, to: null, mode: "plane" }] };
const KM_MI = 0.621371;
const unitOf = () => view === "home" ? "km" : S.unit;
const dist = km => unitOf() === "mi" ? km * KM_MI : km;
const unitLong = () => unitOf() === "mi" ? "miles" : "kilometers";
let view = "home";

function encodeTrip() {
  const o = { t: S.title, f: S.fmt, n: S.len, s: S.speed, u: S.unit, mu: S.music, h: S.hl, l: S.legs.map(l => [l.from && [l.from.n, l.from.c, l.from.lat, l.from.lon], l.to && [l.to.n, l.to.c, l.to.lat, l.to.lon], MODES.indexOf(l.mode)]) };
  const b = new TextEncoder().encode(JSON.stringify(o)); let s = ""; b.forEach(x => s += String.fromCharCode(x));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function decodeTrip(str) {
  try {
    const s = atob(str.replace(/-/g, "+").replace(/_/g, "/")), b = Uint8Array.from(s, c => c.charCodeAt(0)), o = JSON.parse(new TextDecoder().decode(b));
    const C = a => Array.isArray(a) && a.length === 4 && isFinite(a[2]) && isFinite(a[3]) && Math.abs(+a[2]) <= 90 && Math.abs(+a[3]) <= 180 ? { n: cleanTxt(a[0], 60) || "?", c: /^[A-Z]{2}$/.test(a[1]) ? a[1] : "", lat: +a[2], lon: +a[3] } : null;
    const legs = (o.l || []).slice(0, 80).map(x => ({ from: C(x[0]), to: C(x[1]), mode: MODES[x[2]] || "plane" }));
    if (!legs.length) return null;
    return { title: cleanTxt(o.t, 40) || "Trip Wrapped", fmt: ["h", "v", "s"].includes(o.f) ? o.f : "h", len: [0, 15, 30, 60].includes(+o.n) ? +o.n : 0, speed: clamp(+o.s || 1.4, .6, 3), unit: o.u === "mi" ? "mi" : "km", music: ["chill", "upbeat", "off"].includes(o.mu) ? o.mu : "chill", hl: cleanHl(o.h), legs };
  } catch (e) { return null }
}
function cleanTxt(v, n) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "").trim().slice(0, n) }
function cleanHl(h) { h = h && typeof h === "object" ? h : {}; const t = v => cleanTxt(v, 40), k = v => /^-?[\d.]+,-?[\d.]+$/.test(String(v || "")) ? String(v) : ""; return { city: k(h.city), food: t(h.food), foodCity: k(h.foodCity), exp: t(h.exp), expCity: k(h.expCity) } }
function save() { if (view === "viewer") return; try { localStorage.setItem("trip-wrapped", JSON.stringify(S)) } catch (e) {} }
function restore() {
  try { const t = JSON.parse(localStorage.getItem("trip-wrapped") || "null"); if (t && !t.sample && Array.isArray(t.legs) && t.legs.length) { delete t.pace; S = Object.assign(S, t); S.title = cleanTxt(S.title, 40) || "2026 Trip Wrapped"; S.fmt = ["h", "v", "s"].includes(S.fmt) ? S.fmt : "h"; S.len = [0, 15, 30, 60].includes(+S.len) ? +S.len : 0; const cc = o => o && isFinite(o.lat) && isFinite(o.lon) && Math.abs(o.lat) <= 90 && Math.abs(o.lon) <= 180 ? { n: cleanTxt(o.n, 60) || "?", c: /^[A-Z]{2}$/.test(o.c) ? o.c : "", lat: +o.lat, lon: +o.lon } : null; S.legs = S.legs.slice(0, 80).map(l => ({ from: cc(l && l.from), to: cc(l && l.to), mode: MODES.includes(l && l.mode) ? l.mode : "plane" })); S.speed = clamp(+S.speed || 1.4, .6, 3); if (!["km", "mi"].includes(S.unit)) S.unit = "km"; if (!["chill", "upbeat", "off"].includes(S.music)) S.music = "chill"; S.hl = cleanHl(S.hl) } } catch (e) {}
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
  for (const g of ["fmt", "unit", "music", "len"]) for (const b of $(g).children) b.setAttribute("aria-pressed", String(b.dataset.v == S[g]));
  $("speedBox").hidden = S.len > 0;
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
for (const g of ["fmt", "unit", "music", "len"]) $(g).addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  S[g] = g === "len" ? +b.dataset.v : b.dataset.v; if (g === "unit") renderLegs(); if (g === "len") $("speedBox").hidden = S.len > 0;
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
    const mn = (d, min) => Math.max(min, d * sp); // keep a floor so fast speeds stay smooth
    const last = stops[stops.length - 1], byKey = k => stops.find(x => x.lat + "," + x.lon === k), hls = [];
    if (view !== "home") {
      const h = S.hl, c = byKey(h.city); if (c) hls.push({ k: "city", text: c.n, sub: regionName(c.c), city: c });
      if (h.food.trim()) { const fc = byKey(h.foodCity); hls.push({ k: "food", text: h.food.trim(), sub: fc ? fc.n : "", city: fc }) }
      if (h.exp.trim()) { const ec = byKey(h.expCity); hls.push({ k: "exp", text: h.exp.trim(), sub: ec ? ec.n : "", city: ec }) }
    }
    const hlFull = hls.length ? 0.9 + (hls.length - 1) * 1.6 + 0.6 + 2.2 + 0.5 : 0, LEN = view === "home" ? 0 : (+S.len || 0);
    if (LEN) {
      const S0v = S0x(), hlD = hls.length ? hlFull * .7 : 0, fixed = 2 + 1.5 + 1.3 + 1.8 + hlD + 4.8 + 2.4;
      const w = legs.map(g => g.jump ? .7 : .8 + 1.1 * Math.sqrt(g.d / Math.PI));
      let tourT = Math.max(LEN - fixed, legs.length * .55);
      // every city gets at least ~0.8s on screen when the length allows it (0.55s when it doesn't)
      const floor = clamp(tourT / legs.length * .8, .55, .8);
      let tau = w.map(() => floor), free = tourT - floor * legs.length;
      if (free > 0) { const ex = w.map(x => x - .7), es = ex.reduce((a, b) => a + b, 0) || 1; tau = tau.map((x, i) => x + free * ex[i] / es) } else tourT = floor * legs.length;
      const A = []; tau.reduce((acc, x) => (A.push(acc + x), acc + x), 0);
      const TR = { tau, A, T: tourT, S: legs.map(g => clamp(m * .27 / Math.max(Math.sin(Math.min(g.d || .01, 2.6) / 2), .012), S0v * .95, m * 3.6)) };
      TR.cam0 = tourCam(TR, 0); TR.camE = tourCam(TR, tourT);
      add("intro", 2, {}, true); add("zoomin", 1.5, { tour: TR }, true); add("tour", tourT, { tour: TR }, true); add("zoomout", 1.3, { tour: TR }, true);
      tlSpin = last.lon; add("spin", 1.8, { rot: 90 }, true);
      if (hls.length) add("hls", hlD, { hls, full: hlFull }, true);
      add("end", 4.8, {}, true); add("outro", 2.4, {}, true);
    } else {
    add("intro", mn(3.2, 2.2), {}, true); add("zoomin", mn(1.8, 1.7), {}, true); add("hold", mn(1.7, 1), { i: 0 }, true);
    legs.forEach((g, k) => { add("fly", mn(g.jump ? 2 : 2.3 + 2.7 * Math.sqrt(g.d / Math.PI), 1.15 + 1.7 * Math.sqrt(g.d / Math.PI)), { i: k + 1, g }, true); add("hold", mn(1.7, .95), { i: k + 1 }, true) });
    add("zoomout", mn(2.2, 2), {}, true);
    tlSpin = last.lon; add("spin", mn(5, 4), { rot: 200 }, true);
    if (hls.length) add("hls", hlFull, { hls }, true);
    add("end", 7, {}, true); add("outro", 3.2, {}, true);
    }
  }
  tl = { seg, T };
  const n = valid.length, miss = S.legs.length - n;
  $("export").disabled = stops.length < 2;
  $("replay").hidden = stops.length < 2;
  if (world110 && view === "create") { const st = $("status"); st.textContent = ""; const parts = stops.length < 2 ? ["Add at least one trip with a start and an end"] : [(k => k + (k === 1 ? " trip" : " trips"))(legs.filter(l => !l.jump).length), fmtN(dist(totalKm)) + " " + unitOf(), Math.round(T) + " s video" + (S.len && T > S.len + .5 ? ` (too many trips for ${S.len}s)` : ""), ...(miss ? [miss + " unfinished"] : [])]; for (const t of parts) { const e = document.createElement("span"); e.textContent = t; st.append(e) } }
}
/* Quick style: one continuous flight through every stop, fitted to a target length */
function tourLeg(TR, t) { t = clamp(t, 0, TR.T - 1e-6); let k = 0; while (k < TR.A.length - 1 && t >= TR.A[k]) k++; const t0 = k ? TR.A[k - 1] : 0; return { k, u: clamp((t - t0) / TR.tau[k], 0, 1) } }
function tourPos(TR, t) { const { k, u } = tourLeg(TR, t), e = lerp(u, e3(u), .45); return { k, e, p: legs[k].ip(e) } }
const toV = ([lo, la]) => { const a = lo * Math.PI / 180, b = la * Math.PI / 180; return [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)] };
const fromV = ([x, y, z]) => { const r = Math.hypot(x, y, z) || 1; return [Math.atan2(y, x) * 180 / Math.PI, Math.asin(z / r) * 180 / Math.PI] };
function tourCam(TR, t) {
  const offs = [-.4, -.25, -.12, 0, .12, .25, .4], wts = [1, 2, 3, 4, 3, 2, 1]; let v = [0, 0, 0], ls = 0, lw = 0;
  offs.forEach((o, i) => { const q = toV(tourPos(TR, t + o).p); v = v.map((c, j) => c + q[j] * wts[i]) });
  // samples sit on a fixed time grid and only their weights move with t, so the zoom changes continuously
  const step = .05, j0 = Math.ceil((t - 1) / step), j1 = Math.floor((t + 1) / step);
  for (let j = j0; j <= j1; j++) { const g = j * step, x = g - t, w = Math.max(0, 1 - (x * x)) ** 3; if (!w) continue; ls += Math.log(TR.S[tourLeg(TR, g).k]) * w; lw += w }
  const c = fromV(v); return { lon: c[0], lat: c[1], scale: Math.exp(ls / lw) };
}
function state(t) {
  const { S0 } = sz();
  if (!tl || !tl.seg.length) return { lon: -(t * 7) % 360 + 20, lat: -10, scale: S0, done: -1, idle: 1 };
  t = clamp(t, 0, tl.T - 1e-6);
  const g = tl.seg.find(s => t >= s.t && t < s.t + s.d) || tl.seg[tl.seg.length - 1], u = clamp((t - g.t) / g.d, 0, 1), s0 = stops[0];
  if (g.type === "intro") { const e = e3(u); return { lon: s0.lon + lerp(110, 0, e), lat: lerp(0, s0.lat * .7, e), scale: S0, done: -1, title: Math.min(1, u * 4, (1 - u) * 5) } }
  if (g.type === "zoomin" && g.tour) { const e = e3(u), c = g.tour.cam0, ip = d3.geoInterpolate([s0.lon, s0.lat * .7], [c.lon, c.lat])(e); return { lon: ip[0], lat: ip[1], scale: lg(S0, c.scale, e), done: -1, km: 0, kmA: u } }
  if (g.type === "tour") {
    const TR = g.tour, tt = u * g.d, { k, e, p } = tourPos(TR, tt), L = legs[k], c = tourCam(TR, tt);
    // the city card stays on screen; at each arrival the new one slides in over the old one
    let card = 0; for (let j = 1; j <= legs.length; j++) if (tt >= TR.A[j - 1] - .12) card = j;
    const at = card ? TR.A[card - 1] - .12 : 0, sp = card ? clamp((tt - at) / .32, 0, 1) : clamp(tt / .3, 0, 1);
    return { lon: c.lon, lat: c.lat, scale: c.scale, done: k, fly: L.jump ? null : { i: k + 1, e, p, p2: L.ip(Math.min(1, e + .003)) }, km: (L.cum - L.km) + L.km * e, card, cardA: 1, swap: { prev: card ? card - 1 : null, p: sp } };
  }
  if (g.type === "zoomout" && g.tour) { const e = e3(u), c = g.tour.camE, last = stops[stops.length - 1], ip = d3.geoInterpolate([c.lon, c.lat], [last.lon, 10])(e); return { lon: ip[0], lat: ip[1], scale: lg(c.scale, S0 * .86, e), done: stops.length - 1, km: totalKm, card: stops.length - 1, cardA: 1 - e3(clamp((u - .55) / .45, 0, 1)) } }
  if (g.type === "zoomin") { const e = e3(u); return { lon: s0.lon, lat: lerp(s0.lat * .7, s0.lat, e), scale: lg(S0, s0.z, e), done: -1, km: 0, kmA: u } }
  if (g.type === "hold") { const s = stops[g.i], tt = u * g.d, fin = Math.min(.35, g.d * .3), fout = Math.min(.3, g.d * .22), ca = e3(clamp(Math.min(tt / fin, (g.d - tt) / fout), 0, 1)); return { lon: s.lon, lat: s.lat, scale: s.z * (1 + .06 * u), done: g.i, card: g.i, cardA: ca, km: g.i ? legs[g.i - 1].cum : 0 } }
  if (g.type === "fly") {
    const a = stops[g.i - 1], b = stops[g.i], L = g.g, pe = e3(u), ce = e5(u) * .35 + pe * .65, c = L.ip(ce), p = L.ip(pe), p2 = L.ip(Math.min(1, pe + .003));
    const k = L.mode === "plane" || L.mode === "jump" ? 9 : 5, out = clamp(Math.min(a.z, b.z) / (1 + L.d * k), S0 * .95, Math.min(a.z, b.z)), bump = Math.sin(Math.PI * u);
    const sc = lg(lg(a.z * 1.06, b.z, e3(u)), out, bump ** 1.6);
    return { lon: c[0], lat: c[1], scale: sc, done: g.i - 1, fly: { i: g.i, e: pe, p, p2 }, km: (L.cum - L.km) + L.km * pe }
  }
  const last = stops[stops.length - 1];
  if (g.type === "zoomout") { const e = e3(u); return { lon: last.lon, lat: lerp(last.lat, 10, e), scale: lg(last.z * 1.06, S0 * .86, e), done: stops.length - 1, km: totalKm } }
  const spinSeg = tl.seg.find(x => x.type === "spin"), rot = spinSeg ? spinSeg.rot : 280, hSeg = tl.seg.find(x => x.type === "hls");
  if (g.type === "spin") return { lon: tlSpin - e3(u) * rot, lat: 10, scale: S0 * .86, done: stops.length - 1, spin: 1 };
  if (g.type === "hls") { const e = e3(Math.min(1, u * g.d / .45)); return { lon: tlSpin - rot - u * 30, lat: 10, scale: S0 * lerp(.86, .62, e), done: stops.length - 1, spin: 1, fade: e, hls: { list: g.hls, u, dur: g.full || g.d } } }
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
const P = { paper: "#f5edd9", paper2: "#fbf6ea", navy: "#1b2a4a", red: "#e5482e", mustard: "#f4b63c", ocean: "#2f6f9f", land: "#f7efdc", visit: "#f4b63c", white: "#fffdf7" };
const SLAB = "'Alfa Slab One', Rockwell, Georgia, serif";
function plane(x, y, ang, s, shadow) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(s / 24, s / 24); ctx.beginPath();
  ctx.moveTo(0, -12); ctx.bezierCurveTo(1.6, -12, 1.8, -9, 1.8, -6); ctx.lineTo(1.8, -2.5); ctx.lineTo(11, 3); ctx.lineTo(11, 5.5); ctx.lineTo(1.8, 2.8); ctx.lineTo(1.6, 8); ctx.lineTo(4.5, 10.5); ctx.lineTo(4.5, 12.3); ctx.lineTo(0, 11);
  ctx.lineTo(-4.5, 12.3); ctx.lineTo(-4.5, 10.5); ctx.lineTo(-1.6, 8); ctx.lineTo(-1.8, 2.8); ctx.lineTo(-11, 5.5); ctx.lineTo(-11, 3); ctx.lineTo(-1.8, -2.5); ctx.lineTo(-1.8, -6); ctx.bezierCurveTo(-1.8, -9, -1.6, -12, 0, -12); ctx.closePath();
  if (shadow) { ctx.fillStyle = "rgba(27,42,74,.28)"; ctx.fill() } else { ctx.lineJoin = "round"; ctx.lineWidth = 2.2; ctx.strokeStyle = P.navy; ctx.stroke(); ctx.fillStyle = P.white; ctx.fill(); ctx.fillStyle = P.red; ctx.fillRect(-.8, -9, 1.6, 4) }
  ctx.restore();
}
function badge(x, y, mode, r, flip) {
  ctx.save(); ctx.fillStyle = P.navy; ctx.beginPath(); ctx.arc(x + r * .12, y + r * .16, r, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = P.mustard; ctx.fill(); ctx.lineWidth = r * .13; ctx.strokeStyle = P.navy; ctx.stroke();
  ctx.translate(x, y); if (flip) ctx.scale(-1, 1); const s = r * 1.2 / 24; ctx.scale(s, s); ctx.translate(-12, -12); ctx.fillStyle = P.navy; ctx.fill(PATHS[mode], "evenodd"); ctx.restore();
}
const fnt = (size, f) => f === "D" ? `400 ${size}px ${SLAB}` : `600 ${size}px ${C.B}`;
function txt(s, x, y, size, f, col, al = "left", a = 1, halo) { ctx.globalAlpha = a; ctx.font = fnt(size, f); ctx.textAlign = al; ctx.textBaseline = "alphabetic"; if (halo) { ctx.lineJoin = "round"; ctx.lineWidth = size / 3.2; ctx.strokeStyle = halo; ctx.strokeText(s, x, y) } ctx.fillStyle = col; ctx.fillText(s, x, y); ctx.globalAlpha = 1 }
function fit(s, size, f, maxW) { ctx.font = fnt(size, f); const w = ctx.measureText(s).width; return w > maxW ? size * maxW / w : size }
function rr(x, y, w, h, r) { r = Math.min(r, h / 2, w / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath() }
function setSp(px) { if ("letterSpacing" in ctx) ctx.letterSpacing = px + "px" }
/* small spaced label (ticket style) */
function tag(str, x, y, size, col, al = "left", a = 1) { ctx.save(); ctx.globalAlpha = a; ctx.font = `600 ${size}px ${C.B}`; setSp(size * .16); const t = str.toUpperCase(); let w = ctx.measureText(t).width - ("letterSpacing" in ctx ? size * .16 : 0); ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = col; ctx.fillText(t, al === "center" ? x - w / 2 : al === "right" ? x - w : x, y); ctx.restore(); return w }
/* slab headline with a hard offset shadow */
function slab(str, x, y, size, al = "left", a = 1, fill = P.navy, shadow = P.mustard, maxW = 1e9) {
  size = fit(str, size, "D", maxW); ctx.save(); ctx.globalAlpha = a; ctx.font = fnt(size, "D"); ctx.textAlign = al; ctx.textBaseline = "alphabetic";
  const o = size * .06; if (shadow) { ctx.fillStyle = shadow; ctx.fillText(str, x + o, y + o) } ctx.fillStyle = fill; ctx.fillText(str, x, y); ctx.restore(); return size;
}
/* paper card: cream, navy border, hard shadow */
function card(x, y, w, h, o = {}) {
  const r = o.r ?? Math.min(w, h) * .08, sh = o.sh ?? Math.min(w, h) * .05, lw = o.lw ?? Math.max(2, Math.min(w, h) * .022);
  ctx.fillStyle = o.shadow || P.navy; rr(x + sh, y + sh, w, h, r); ctx.fill();
  ctx.fillStyle = o.bg || P.white; rr(x, y, w, h, r); ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = P.navy; ctx.stroke();
}
/* airmail stripes band */
function airmail(x, y, w, h, a = 1) {
  ctx.save(); ctx.globalAlpha = a; ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.fillStyle = P.white; ctx.fillRect(x, y, w, h);
  const st = h * 2.2; let k = 0; for (let xx = x - h * 2; xx < x + w + h; xx += st, k++) { ctx.fillStyle = k % 2 ? P.ocean : P.red; ctx.beginPath(); ctx.moveTo(xx, y + h); ctx.lineTo(xx + h, y); ctx.lineTo(xx + h + st / 2, y); ctx.lineTo(xx + st / 2, y + h); ctx.closePath(); ctx.fill() }
  ctx.restore();
}
/* passport stamp: double border, rotated, ink colour */
function stamp(lines, cx, cy, size, col, rot, a = 1) {
  ctx.save(); ctx.globalAlpha = a * .92; ctx.translate(cx, cy); ctx.rotate(rot * Math.PI / 180);
  ctx.font = `400 ${size}px ${SLAB}`; const w0 = Math.max(...lines.map((l, i) => { ctx.font = i ? `600 ${size * .5}px ${C.B}` : `400 ${size}px ${SLAB}`; setSp(i ? size * .08 : 0); const mw = ctx.measureText(l.toUpperCase()).width; setSp(0); return mw }));
  const w = w0 + size * 1.2, h = size * 1.2 + (lines.length - 1) * size * .85 + size * .5;
  ctx.strokeStyle = col; ctx.lineWidth = size * .09; rr(-w / 2, -h / 2, w, h, size * .25); ctx.stroke(); ctx.lineWidth = size * .04; rr(-w / 2 + size * .16, -h / 2 + size * .16, w - size * .32, h - size * .32, size * .15); ctx.stroke();
  ctx.fillStyle = col; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  lines.forEach((l, i) => { if (i) { ctx.font = `600 ${size * .5}px ${C.B}`; setSp(size * .08) } else ctx.font = `400 ${size}px ${SLAB}`; ctx.fillText(l.toUpperCase(), 0, -h / 2 + size * .25 + size * .62 + i * size * .85) });
  ctx.restore();
}
function stampSize(lines, size) { ctx.save(); const w0 = Math.max(...lines.map((l, i) => { ctx.font = i ? `600 ${size * .5}px ${C.B}` : `400 ${size}px ${SLAB}`; setSp(i ? size * .08 : 0); const mw = ctx.measureText(l.toUpperCase()).width; setSp(0); return mw })); ctx.restore(); return { w: w0 + size * 1.2, h: size * 1.2 + (lines.length - 1) * size * .85 + size * .5 } }
let grainPat = null;
function paper(W, H, m, a = 1) {
  if (!grainPat) { const n = 200, c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d"), im = g.createImageData(n, n); let x = 7; for (let i = 0; i < im.data.length; i += 4) { x = (x * 1103515245 + 12345) >>> 0; const v = x / 4294967296; const dark = v < .5; im.data[i] = dark ? 27 : 255; im.data[i + 1] = dark ? 42 : 250; im.data[i + 2] = dark ? 74 : 235; im.data[i + 3] = Math.round(Math.abs(v - .5) * 2 * 22) } g.putImageData(im, 0, 0); grainPat = ctx.createPattern(c, "repeat") }
  ctx.globalAlpha = a; ctx.fillStyle = P.paper; ctx.fillRect(0, 0, W, H); ctx.fillStyle = grainPat; ctx.fillRect(0, 0, W, H);
  const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.hypot(W, H) * .62); vg.addColorStop(0, "rgba(160,120,60,0)"); vg.addColorStop(1, "rgba(160,120,60,.10)"); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
}
function frame(W, H, m) { const h = Math.max(6, m * .016); airmail(0, 0, W, h); airmail(0, H - h, W, h) }

function draw(t) {
  const { W, H, m, S0 } = sz(), st = state(t), vert = H > W, cen = [st.lon, st.lat];
  const cy = H / 2 + (vert ? -H * .03 : 0);
  proj.translate([W / 2, cy]).scale(st.scale).rotate([-st.lon, -st.lat]);
  const R = st.scale, hi = R > S0 * 1.12, world = hi ? world50 || world110 : world110, borders = hi ? borders50 || borders110 : borders110;
  paper(W, H, m);
  const full = R < Math.hypot(W, H) / 2;
  if (full) { ctx.fillStyle = P.navy; ctx.beginPath(); ctx.arc(W / 2 + m * .016, cy + m * .02, R, 0, 7); ctx.fill() }
  ctx.beginPath(); path({ type: "Sphere" }); ctx.fillStyle = P.ocean; ctx.fill();
  ctx.beginPath(); path(grat); ctx.strokeStyle = "rgba(255,253,247,.18)"; ctx.lineWidth = Math.max(1, m / 900); ctx.stroke();
  if (world) {
    const feats = visibleFeats(world, R, W, H, cen); ctx.beginPath(); for (const f of feats) path(f); ctx.fillStyle = P.land; ctx.fill();
    const upto = st.done + (st.fly && st.fly.e > .97 ? 1 : 0), vis = new Set(); for (let i = 0; i <= upto && i < stops.length; i++) if (stops[i].f) vis.add(stops[i].f);
    if (vis.size) { ctx.beginPath(); for (const f of vis) path(f); ctx.fillStyle = P.visit; ctx.fill() }
    ctx.beginPath(); if (hi) { for (const f of feats) path(f) } else path(borders); ctx.strokeStyle = "rgba(27,42,74,.5)"; ctx.lineWidth = Math.max(1, m / 750); ctx.stroke();
  }
  if (full) { ctx.beginPath(); path({ type: "Sphere" }); ctx.strokeStyle = P.navy; ctx.lineWidth = m / 110; ctx.stroke() }
  const lw = m / 240; ctx.lineCap = "round"; ctx.lineJoin = "round";
  const line2 = (w, dash, col) => { ctx.setLineDash([]); ctx.strokeStyle = P.white; ctx.lineWidth = w * 2.4; ctx.stroke(); ctx.setLineDash(dash); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); ctx.setLineDash([]) };
  for (let k = 0; k < st.done && k < legs.length; k++) { const L = legs[k]; if (L.jump) continue; arc(L, 0, 1, hOf(L), cen); line2(lw * .8, dashFor(L.mode, lw * .8), P.navy) }
  if (st.fly) { const L = legs[st.fly.i - 1]; if (!L.jump) { arc(L, 0, st.fly.e, hOf(L), cen); line2(lw * 1.25, dashFor(L.mode, lw * 1.25), P.red) } }
  const drawn = new Set(), shown = Math.max(st.done, st.fly ? st.fly.i - 1 : -1), wide = st.scale < S0 * 1.3, labels = st.spin && !st.end;
  for (let i = Math.min(shown, stops.length - 1); i >= 0; i--) {
    const s = stops[i], key = s.lat + "," + s.lon; if (drawn.has(key)) continue; drawn.add(key);
    if (!front(LL(s), cen)) continue; const p = proj(LL(s)), cur = st.card === i, r = m / (cur ? 64 : 110);
    if (cur) { const pulse = (t * 1.2) % 1; ctx.beginPath(); ctx.arc(p[0], p[1], r + pulse * m / 20, 0, 7); ctx.strokeStyle = `rgba(229,72,46,${.7 * (1 - pulse)})`; ctx.lineWidth = m / 300; ctx.stroke() }
    ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fillStyle = cur ? P.red : P.white; ctx.fill(); ctx.lineWidth = m / 280; ctx.strokeStyle = P.navy; ctx.stroke();
    if (!cur && (!wide || labels)) txt(s.n, p[0] + m / 70, p[1] - m / 80, m / (labels ? 56 : 42), "B", P.navy, "left", 1, "rgba(255,253,247,.95)");
  }
  if (st.fly && !legs[st.fly.i - 1].jump) {
    const f = st.fly, L = legs[f.i - 1], hm = hOf(L), alt = Math.sin(Math.PI * f.e);
    const p = lift(f.p, hm * alt), q = lift(f.p2, hm * Math.sin(Math.PI * Math.min(1, f.e + .003))), g = proj(f.p);
    if (L.mode === "plane") { const ang = Math.atan2(q[1] - p[1], q[0] - p[0]) + Math.PI / 2, ps = m * .075 * (1 + alt * .35); plane(g[0] + alt * m * .035, g[1] + alt * m * .05, ang, ps * .9, true); plane(p[0], p[1], ang, ps, false) }
    else badge(p[0], p[1], L.mode, m * .045, q[0] < p[0]);
  }
  const pad = m * .07, ttl = view === "home" ? "2026 Trip Wrapped" : (S.title || "").trim() || "Trip Wrapped";
  const tripsN = legs.filter(l => !l.jump).length, cities = new Set(stops.map(s => s.lat + "," + s.lon)).size;
  const allPlane = legs.every(l => l.jump || l.mode === "plane"), tripWord = allPlane ? (tripsN === 1 ? "flight" : "flights") : (tripsN === 1 ? "trip" : "trips");
  if (st.idle && view === "create") { const w = Math.min(W - pad * 2, m * .9), h = m * .11, x = W / 2 - w / 2, y = H - pad - h - m * .03; card(x, y, w, h); txt("Add your first trip to see it fly", W / 2, y + h * .62, fit("Add your first trip to see it fly", m / 30, "D", w * .9), "D", P.navy, "center") }
  if (st.title > 0) {
    const a = st.title, up = (1 - a) * m * .04, w = Math.min(W - pad * 2, m * 1.05), h = m * .2, x = W / 2 - w / 2, y = H - pad - h - m * .02 + up;
    ctx.save(); ctx.globalAlpha = a; card(x, y, w, h); airmail(x + m * .006, y + m * .006, w - m * .012, h * .13); ctx.restore();
    slab(ttl, W / 2, y + h * .64, m / 13, "center", a, P.navy, P.mustard, w * .9);
    const s1 = `${tripsN} ${tripWord}`, s2 = `${cities} ${cities === 1 ? "city" : "cities"}`, ls = m / 50; ctx.font = `600 ${ls}px ${C.B}`;
    const w1 = tag(s1, -1e4, -1e4, ls, P.red), w2 = tag(s2, -1e4, -1e4, ls, P.red), g = ls * 2.2, x0 = W / 2 - (w1 + w2 + g) / 2, yy = y + h * .87;
    tag(s1, x0, yy, ls, P.red, "left", a); { const is = ls * 1.3; ctx.save(); ctx.globalAlpha = a; ctx.translate(x0 + w1 + g / 2, yy - ls * .38); ctx.rotate(Math.PI / 2); ctx.scale(is / 24, is / 24); ctx.translate(-12, -12); ctx.fillStyle = P.red; ctx.fill(PATHS.plane); ctx.restore() } tag(s2, x0 + w1 + g, yy, ls, P.red, "left", a);
  }
  const story = st.km != null && !st.spin;
  if (story && legs.length) {
    const n = legs.length, gap = m * .008, bw = (W - pad * 2 - gap * (n - 1)) / n, bh = Math.max(3, m * .008), by = m * .045, a = st.kmA ?? 1;
    for (let k = 0; k < n; k++) {
      const x = pad + k * (bw + gap), f = k < st.done ? 1 : st.fly && k === st.fly.i - 1 ? st.fly.e : 0;
      ctx.globalAlpha = a; ctx.fillStyle = "rgba(27,42,74,.25)"; rr(x, by, bw, bh, bh / 2); ctx.fill();
      if (f > 0) { ctx.fillStyle = P.red; rr(x, by, Math.max(bh, bw * f), bh, bh / 2); ctx.fill() } ctx.globalAlpha = 1;
    }
  }
  if (story) {
    const a = st.kmA ?? 1, ns = m / 20, ls = m / 64, val = fmtN(dist(st.km)), unit = unitOf().toUpperCase();
    ctx.font = fnt(ns, "D"); const vw = ctx.measureText(fmtN(dist(totalKm)).replace(/\d/g, "8") + " " + unit).width, w = vw + m * .07, h = m * .12;
    const x = W - pad - w, y = m * .075;
    ctx.save(); ctx.globalAlpha = a; card(x, y, w, h, { r: m * .015, sh: m * .008, bg: P.white });
    ctx.setLineDash([m * .006, m * .006]); ctx.strokeStyle = "rgba(27,42,74,.35)"; ctx.lineWidth = Math.max(1, m / 900); ctx.beginPath(); ctx.moveTo(x + m * .02, y + h * .38); ctx.lineTo(x + w - m * .02, y + h * .38); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    tag("Distance", x + m * .035, y + h * .27, ls, P.red, "left", a);
    slab(val + " " + unit, x + m * .035, y + h * .82, ns, "left", a, P.navy, null);
  }
  if (st.card != null) {
    if (st.swap && st.swap.p < 1) { const p = e3(st.swap.p); if (st.swap.prev != null) cityCard(st.swap.prev, 1 - p, p * m * .06, W, H, m, vert, pad); cityCard(st.card, p, (1 - p) * m * .06, W, H, m, vert, pad) }
    else cityCard(st.card, st.cardA, (1 - Math.min(1, st.cardA * 1.4)) * m * .05, W, H, m, vert, pad);
  }
  if (st.fade) { paper(W, H, m, (st.hls || st.end != null ? 1 : .94) * st.fade) }
  if (st.hls) hlScreen(st.hls.list, st.hls.u * st.hls.dur, st.hls.dur, W, H, m, vert, pad);
  if (st.end != null) endCard(st.end, W, H, m, vert, pad, ttl, tripsN, tripWord, cities);
  if (st.outro != null) outro(st.outro, W, H, m, pad, ttl, tripsN, tripWord, cities, vert);
  else if (!st.hls && st.end == null) watermark(W, H, m);
  frame(W, H, m);
}
function cityCard(idx, a, dy, W, H, m, vert, pad) {
    const s = stops[idx], rise = dy;
    const prev = idx ? stops[idx - 1] : null, leg = idx ? legs[idx - 1] : null;
    const ns = m / 9, sub = leg && !leg.jump ? `+${fmtN(dist(leg.km))} ${unitOf()} from ${prev.n}` : idx ? "Next adventure" : "Where it all began", ss = m / 34;
    const cn = regionName(s.c), stL = cn && cn !== s.n ? [cn, "2026"] : null, stS = m / 36, stD = stL ? stampSize(stL, stS) : { w: 0, h: 0 }, stGap = stL ? m * .05 : 0;
    const nsz = fit(s.n, ns, "D", Math.min(W - pad * 2, m * 1.1) - m * .1 - stD.w - stGap); ctx.font = fnt(nsz, "D"); const nw = ctx.measureText(s.n).width; ctx.font = `600 ${ss}px ${C.B}`; const sw = ctx.measureText(sub).width + (leg && !leg.jump ? ss * 1.5 : 0);
    const w = Math.max(nw + stD.w + stGap, sw, m * .5) + m * .1, h = Math.max(nsz * 1.05 + ss * 4.7, stD.h + m * .09), x = vert ? W / 2 - w / 2 : pad, y = H - pad - h - m * .01 + rise;
    ctx.save(); ctx.globalAlpha = a; card(x, y, w, h, { r: m * .02, sh: m * .012 });
    ctx.fillStyle = P.paper; ctx.beginPath(); ctx.arc(x + m * .04, y + m * .04, m * .011, 0, 7); ctx.fill(); ctx.lineWidth = Math.max(1, m / 500); ctx.strokeStyle = P.navy; ctx.stroke(); ctx.restore();
    tag(idx ? `Stop ${idx + 1} of ${stops.length}` : "Departure", x + m * .075, y + m * .05, m / 52, P.red, "left", a);
    slab(s.n, x + m * .05, y + m * .055 + nsz * .95, nsz, "left", a, P.navy, P.mustard);
    const ry = y + h - ss * 1.05; let rx = x + m * .05;
    if (leg && !leg.jump) { const is = ss * 1.2; ctx.save(); ctx.globalAlpha = a; ctx.translate(rx, ry - is * .78); ctx.scale(is / 24, is / 24); ctx.fillStyle = P.red; ctx.fill(PATHS[leg.mode], "evenodd"); ctx.restore(); rx += ss * 1.5 }
    ctx.save(); ctx.globalAlpha = a; ctx.font = `600 ${ss}px ${C.B}`; ctx.textAlign = "left"; ctx.fillStyle = P.navy; ctx.fillText(sub, rx, ry); ctx.restore();
    if (stL) stamp(stL, x + w - m * .045 - stD.w / 2, y + h / 2, stS, P.red, -8, a);
  }
const LOGO = { sea: new Path2D("M30 16a14 14 0 1 1-28 0 14 14 0 0 1 28 0z"), land: new Path2D("M6 13c4-3 7 1 10-1s3-6 8-4c2 1 3 4 2 7-2 0-4 2-6 1s-4 1-5 3-4 4-6 2-4-4-3-8z"), arc: new Path2D("M4 24C10 10 22 6 29 9") };
function logo(x, y, s, a = 1) {
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(s / 32, s / 32);
  ctx.save(); ctx.translate(1.2, 1.6); ctx.fillStyle = P.navy; ctx.fill(LOGO.sea); ctx.restore();
  ctx.fillStyle = P.ocean; ctx.fill(LOGO.sea); ctx.fillStyle = P.land; ctx.fill(LOGO.land); ctx.lineWidth = 1.6; ctx.strokeStyle = P.navy; ctx.stroke(LOGO.sea);
  ctx.lineCap = "round"; ctx.strokeStyle = P.white; ctx.lineWidth = 4; ctx.stroke(LOGO.arc); ctx.strokeStyle = P.red; ctx.lineWidth = 2; ctx.stroke(LOGO.arc); ctx.restore();
}
const domainStr = () => String((window.SITE && window.SITE.domain) || "").replace(/^https?:\/\//, "").replace(/\/$/, "");
function watermark(W, H, m) {
  const dom = domainStr() || "Trip Wrapped", s = m * .042, x = m * .07, y = m * .085;
  logo(x, y, s); ctx.save(); ctx.font = `600 ${m / 46}px ${C.B}`; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.lineWidth = m / 120; ctx.strokeStyle = "rgba(245,237,217,.9)"; ctx.strokeText(dom, x + s + m * .014, y + s / 2); ctx.fillStyle = P.navy; ctx.fillText(dom, x + s + m * .014, y + s / 2); ctx.restore();
}
function outro(u, W, H, m, pad, ttl, tripsN, tripWord, cities, vert) {
  endCard(1, W, H, m, vert, pad, ttl, tripsN, tripWord, cities);
  paper(W, H, m, e3(clamp(u / .22, 0, 1)));
  const a = e3(clamp((u - .2) / .18, 0, 1)), ls = m * .17 * (.85 + .15 * a), cy = H / 2 - m * .12;
  logo(W / 2 - ls / 2, cy - ls / 2, ls, a);
  const b = e3(clamp((u - .3) / .18, 0, 1));
  slab("Trip Wrapped", W / 2, cy + ls * .5 + m * .14 + (1 - b) * m * .02, m / 10, "center", b, P.navy, P.mustard, W - pad * 2);
  const c = e3(clamp((u - .42) / .18, 0, 1)), dom = domainStr();
  if (dom) { tag("Make yours at", W / 2, cy + ls * .5 + m * .22, m / 44, P.red, "center", c); ctx.save(); ctx.globalAlpha = c; ctx.font = `600 ${m / 28}px ${C.B}`; ctx.textAlign = "center"; ctx.fillStyle = P.navy; ctx.fillText(dom, W / 2, cy + ls * .5 + m * .28); ctx.restore() }
  if (c > 0) stamp(["Bon voyage", "2026"], W / 2 + Math.min(W * .3, m * .45), cy - ls * .2, m / 26, P.red, 12, c);
}
function perfRect(x, y, w, h, r, hole) { // postage stamp paper with a perforated edge (holes painted in the card colour)
  const step = r * 2.7; ctx.fillRect(x, y, w, h); ctx.fillStyle = hole;
  for (let xx = x + step / 2; xx < x + w; xx += step) { ctx.beginPath(); ctx.arc(xx, y, r, 0, 7); ctx.arc(xx, y + h, r, 0, 7); ctx.fill() }
  for (let yy = y + step / 2; yy < y + h; yy += step) { ctx.beginPath(); ctx.arc(x, yy, r, 0, 7); ctx.arc(x + w, yy, r, 0, 7); ctx.fill() }
}
function postmarkWaves(x, y, w, h, col, a) { ctx.save(); ctx.globalAlpha = a * .55; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, h * .045); for (let k = 0; k < 4; k++) { const yy = y + h * (.2 + k * .2); ctx.beginPath(); for (let xx = 0; xx <= w; xx += w / 40) { const py = yy + Math.sin(xx / w * Math.PI * 3) * h * .05; xx ? ctx.lineTo(x + xx, py) : ctx.moveTo(x + xx, py) } ctx.stroke() } ctx.restore() }
function hlScreen(list, t, dur, W, H, m, vert, pad) {
  const ap = k => clamp((t - k) / .55, 0, 1), out = clamp((dur - t) / .5, 0, 1), up = k => (1 - e3(ap(k))) * m * .04;
  const n = list.length, gap = m * .04, colW = Math.min(W - pad * 2, m * (vert ? .94 : 1.25));
  const avail = H - m * .23 - m * .08, ch = Math.min(m * (vert ? .27 : .2), (avail - gap * (n - 1)) / Math.max(n, 1));
  const blockH = n * ch + (n - 1) * gap, top = vert ? Math.max(m * .23, H * .52 - blockH / 2) : m * .23 + Math.max(0, (avail - blockH) / 2), ty = top - m * .055;
  slab("Your highlights", W / 2, ty + up(.2), m / (vert ? 9 : 12), "center", ap(.2) * out, P.navy, P.mustard, W - pad * 2);
  const x0 = W / 2 - colW / 2, y0 = ty + m * .055, inks = [P.red, P.ocean, P.mustard], rots = [-2.2, 1.6, -1.2];
  list.forEach((h, i) => {
    const k = .9 + i * 1.6, a = e3(ap(k)) * out, y = y0 + i * (ch + gap); if (a <= 0) return;
    const fromX = (i % 2 ? 1 : -1) * W * .55 * (1 - e3(ap(k))), rot = rots[i % 3] + (i % 2 ? 9 : -9) * (1 - e3(ap(k)));
    ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2 + fromX, y + ch / 2); ctx.rotate(rot * Math.PI / 180); ctx.translate(-W / 2, -(y + ch / 2));
    card(x0, y, colW, ch, { r: m * .016, sh: m * .014, bg: P.white });
    // postage stamp on the right
    const sw = ch * .62, sh = ch * .72, sx = x0 + colW - sw - ch * .14, sy = y + (ch - sh) / 2, ink = inks[i % 3];
    ctx.fillStyle = "#efe2c2"; perfRect(sx - ch * .04, sy - ch * .04, sw + ch * .08, sh + ch * .08, ch * .02, P.white);
    ctx.fillStyle = ink; ctx.fillRect(sx, sy, sw, sh); ctx.strokeStyle = "rgba(255,253,247,.7)"; ctx.lineWidth = Math.max(1, ch * .012); ctx.strokeRect(sx + ch * .03, sy + ch * .03, sw - ch * .06, sh - ch * .06);
    const is = sw * .48; ctx.save(); ctx.translate(sx + sw / 2 - is / 2, sy + sh * .42 - is / 2); ctx.scale(is / 24, is / 24); ctx.fillStyle = ink === P.mustard ? P.navy : P.white; ctx.fill(HL_ICON[h.k], "evenodd"); ctx.restore();
    ctx.font = `600 ${sh * .11}px ${C.B}`; ctx.textAlign = "center"; ctx.fillStyle = ink === P.mustard ? P.navy : P.white; ctx.fillText("2026", sx + sw / 2, sy + sh * .86);
    // divider like a real postcard
    const dx = sx - ch * .22; ctx.strokeStyle = "rgba(27,42,74,.25)"; ctx.lineWidth = Math.max(1, m / 900); ctx.beginPath(); ctx.moveTo(dx, y + ch * .16); ctx.lineTo(dx, y + ch * .84); ctx.stroke();
    // text
    const tx = x0 + ch * .2, maxT = dx - tx - ch * .16;
    tag(HL_LABEL[h.k], tx, y + ch * .28, ch * .1, P.red, "left", a);
    const vs = fit(h.text, ch * .3, "D", maxT); ctx.font = fnt(vs, "D"); ctx.textAlign = "left"; ctx.fillStyle = P.mustard; ctx.fillText(h.text, tx + vs * .05, y + ch * .62 + vs * .05); ctx.fillStyle = P.navy; ctx.fillText(h.text, tx, y + ch * .62);
    const sub = h.sub ? (h.k === "city" ? h.sub : "in " + h.sub) : ""; if (sub) { ctx.font = `600 ${ch * .11}px ${C.B}`; ctx.fillStyle = "rgba(27,42,74,.75)"; ctx.fillText(sub, tx, y + ch * .84) }
    ctx.restore();
  });
}
function endCard(u, W, H, m, vert, pad, ttl, tripsN, tripWord, cities) {
  const ap = k => clamp((u - k) / .1, 0, 1), up = k => (1 - e3(ap(k))) * m * .04, cnt = (n, k) => n * e3(clamp((u - k) / .28, 0, 1));
  const w = Math.min(W - pad * 2, m * (vert ? .92 : 1.3)), h = Math.min(H - m * .2, m * (vert ? 1.25 : .8)), x = W / 2 - w / 2, y = H / 2 - h / 2 - m * .01 + up(.04), a0 = ap(.04);
  ctx.save(); ctx.globalAlpha = a0; card(x, y, w, h, { r: m * .03, sh: m * .016 });
  const bandH = h * .1; ctx.save(); rr(x, y, w, h, m * .03); ctx.clip(); ctx.fillStyle = P.navy; ctx.fillRect(x, y, w, bandH); ctx.restore();
  ctx.font = `600 ${bandH * .32}px ${C.B}`; setSp(bandH * .06); ctx.fillStyle = P.white; ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.fillText("BOARDING PASS", x + m * .04, y + bandH / 2); { const lw = ctx.measureText("BOARDING PASS").width, rt = "ROUND TRIP", rw = ctx.measureText(rt).width; if (lw + rw + m * .14 < w) { ctx.textAlign = "right"; ctx.fillText(rt, x + w - m * .04, y + bandH / 2) } } ctx.restore();
  ctx.save(); ctx.globalAlpha = a0; const py = y + h * .66; ctx.fillStyle = P.paper; for (const sx of [x, x + w]) { ctx.beginPath(); ctx.arc(sx, py, m * .025, 0, 7); ctx.fill() }
  ctx.setLineDash([m * .01, m * .009]); ctx.strokeStyle = "rgba(27,42,74,.45)"; ctx.lineWidth = Math.max(1, m / 500); ctx.beginPath(); ctx.moveTo(x + m * .045, py); ctx.lineTo(x + w - m * .045, py); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
  slab(ttl, W / 2, y + bandH + h * .13 + up(.1), m / (vert ? 13 : 15), "center", ap(.1), P.navy, P.mustard, w * .88);
  const D = dist(totalKm);
  slab(fmtN(cnt(D, .16)), W / 2, y + h * .48 + up(.16), m / (vert ? 5 : 6.5), "center", ap(.16), P.red, P.navy, w * .85);
  tag(unitLong() + " traveled", W / 2, y + h * .555 + up(.22), m / 46, P.navy, "center", ap(.22));
  const laps = totalKm / 40075, lapTxt = laps >= 1 ? `${laps.toFixed(1)}× around the Earth` : laps >= .05 ? `${Math.round(laps * 100)}% of the way around the Earth` : "";
  if (lapTxt) { ctx.save(); ctx.globalAlpha = ap(.3); ctx.font = `600 ${m / 40}px ${C.B}`; ctx.textAlign = "center"; ctx.fillStyle = "rgba(27,42,74,.75)"; ctx.fillText(lapTxt, W / 2, y + h * .61 + up(.3)); ctx.restore() }
  const stats = [[countries.size, countries.size === 1 ? "Country" : "Countries"], [cities, cities === 1 ? "City" : "Cities"], [tripsN, tripWord]], cw = (w - m * .08) / 3;
  stats.forEach(([n, l], i) => { const k = .36 + i * .05, cx = x + m * .04 + cw * (i + .5), yy = y + h * .8 + up(k); tag(l, cx, yy - m * .065, m / 52, P.red, "center", ap(k)); slab(fmtN(cnt(n, k)), cx, yy, m / 14, "center", ap(k), P.navy, null) });
  const modes = Object.keys(byMode).sort((a, b) => byMode[b] - byMode[a]);
  if (modes.length > 1) {
    const cs = m / 46, its = modes.map(k => fmtN(dist(byMode[k])) + " " + unitOf()); ctx.font = `600 ${cs}px ${C.B}`; const ws = its.map(t => ctx.measureText(t).width + cs * 1.6), g = m * .035, tw = ws.reduce((p, q) => p + q, 0) + g * (its.length - 1);
    let xx = W / 2 - tw / 2; const yy = y + h * .93 + up(.55), a = ap(.55);
    modes.forEach((k, i) => { const is = cs * 1.25; ctx.save(); ctx.globalAlpha = a; ctx.translate(xx, yy - is * .8); ctx.scale(is / 24, is / 24); ctx.fillStyle = P.red; ctx.fill(PATHS[k], "evenodd"); ctx.restore(); ctx.save(); ctx.globalAlpha = a; ctx.font = `600 ${cs}px ${C.B}`; ctx.textAlign = "left"; ctx.fillStyle = P.navy; ctx.fillText(its[i], xx + cs * 1.6, yy); ctx.restore(); xx += ws[i] + g });
  }
  if (ap(.45) > 0) stamp(["Visited", fmtN(countries.size) + (countries.size === 1 ? " country" : " countries")], x + w - m * .06, y + h * .3, m / 34, P.red, 14, ap(.45));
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
  if (exporting) sc = 1;
  else { const el = cv.parentNode, w = (el && el.clientWidth) || 800, disp = view === "home" ? w : Math.min(w, innerHeight * .78 * bw / bh); sc = clamp(disp * Math.min(devicePixelRatio || 1, 2) / bw, .4, 1) }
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
const DEBUG = /[?&]debug=1/.test(location.search), T0 = performance.now();
function dbg(...a) {
  if (!DEBUG) return; let el = document.getElementById("dbg");
  if (!el) { el = document.createElement("pre"); el.id = "dbg"; el.style.cssText = "position:fixed;left:8px;right:8px;bottom:8px;max-height:45vh;overflow:auto;z-index:99;background:#111;color:#9f9;font:12px/1.4 monospace;padding:10px;border-radius:8px;white-space:pre-wrap;margin:0"; document.body.append(el) }
  el.textContent += ((performance.now() - T0) / 1000).toFixed(1) + "s " + a.map(x => typeof x === "string" ? x : JSON.stringify(x)).join(" ") + "\n"; el.scrollTop = 1e9;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const UA = navigator.userAgent, IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
const WEBKIT = IOS || (/Safari/.test(UA) && /AppleWebKit/.test(UA) && !/Chrome|Chromium|Edg|OPR|Android/.test(UA));
const MOBILE = IOS || /Android|Mobi/.test(UA);
const timeout = (pr, ms, val) => Promise.race([pr, sleep(ms).then(() => val)]);
const yieldTask = (() => { const ch = new MessageChannel(), q = []; ch.port1.onmessage = () => { const f = q.shift(); if (f) f() }; return () => new Promise(r => { q.push(r); ch.port2.postMessage(0) }) })();
function fileName() { return "my2026tripwrapped" }
async function pickCodec(W, H, fps = 30) {
  if (!window.VideoEncoder || !window.Mp4Muxer) return null;
  for (const latencyMode of ["realtime", undefined]) for (const codec of fps > 30 ? ["avc1.64002a", "avc1.4d002a", "avc1.640033", "avc1.42e02a"] : ["avc1.640028", "avc1.4d0028", "avc1.42e028", "avc1.640033"]) {
    const cfg = { codec, width: W, height: H, bitrate: fps > 30 ? 14e6 : 10e6, framerate: fps, avc: { format: "avc" }, ...(latencyMode ? { latencyMode } : {}) };
    try { const r = await VideoEncoder.isConfigSupported(cfg); if (r.supported) { dbg("codec ok", codec, latencyMode || "default"); return cfg } } catch (e) { dbg("codec check error", String(e)) }
  }
  return null;
}
async function encodeFast(cfg, acfg, W, H, fps, N, onProg) {
  dbg("fast path", W + "x" + H, "frames", N, "audio", acfg ? acfg.mux : "none");
  const target = new Mp4Muxer.ArrayBufferTarget();
  let abuf = null;
  if (acfg) { onProg(0, "Mixing music…"); dbg("render music start"); abuf = await timeout(renderMusic(tl.T), 30000, null); dbg("render music done", abuf && abuf.length); if (!abuf) throw new Error("music timeout") }
  const muxer = new Mp4Muxer.Muxer({ target, video: { codec: "avc", width: W, height: H, frameRate: fps }, ...(abuf ? { audio: { codec: acfg.mux, numberOfChannels: 2, sampleRate: 48000 } } : {}), fastStart: "in-memory" });
  let err = null, lastOut = performance.now(), outs = 0;
  const STALL = new Error("stall");
  const withTimeout = (pr, ms) => Promise.race([pr, sleep(ms).then(() => { throw STALL })]);
  if (abuf) {
    const aenc = new AudioEncoder({ output: (c, meta) => muxer.addAudioChunk(c, meta), error: e => err = e }); aenc.configure(acfg.cfg);
    const L0 = abuf.getChannelData(0), L1 = abuf.getChannelData(1), step = 4800;
    for (let off = 0; off < abuf.length; off += step) {
      if (err) throw err;
      const n = Math.min(step, abuf.length - off), d = new Float32Array(n * 2); d.set(L0.subarray(off, off + n), 0); d.set(L1.subarray(off, off + n), n);
      const ad = new AudioData({ format: "f32-planar", sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(off / 48000 * 1e6), data: d });
      aenc.encode(ad); ad.close(); if (aenc.encodeQueueSize > 20) await yieldTask();
    }
    await withTimeout(aenc.flush(), 15000); aenc.close(); if (err) throw err; dbg("audio encoded");
  }
  const enc = new VideoEncoder({ output: (c, meta) => { outs++; lastOut = performance.now(); muxer.addVideoChunk(c, meta) }, error: e => err = e });
  enc.configure(cfg); lastOut = performance.now(); dbg("video encoder configured", enc.state);
  try {
    for (let i = 0; i < N; i++) {
      if (err) throw err;
      draw(i / fps);
      const vf = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
      enc.encode(vf, { keyFrame: i % (fps * 2) === 0 }); vf.close();
      while (enc.encodeQueueSize > 6) { if (err) throw err; if (!document.hidden && performance.now() - lastOut > 4000) throw STALL; await yieldTask() }
      if (i === 20 && outs === 0) { const t0 = performance.now(); while (outs === 0 && performance.now() - t0 < 1500) await yieldTask(); if (outs === 0) throw STALL }
      if (i % 10 === 0) { onProg(i / N, `Creating video… ${Math.round(i / N * 100)}%`); if (i % 60 === 0) dbg("frame", i, "queue", enc.encodeQueueSize, "outs", outs, "hidden", document.hidden); await yieldTask() }
    }
    dbg("flushing"); await withTimeout(enc.flush(), 20000); if (err) throw err; dbg("flushed, outs", outs);
  } finally { try { enc.close() } catch (e) {} }
  muxer.finalize();
  return new Blob([target.buffer], { type: "video/mp4" });
}
async function recordRealtime(fps, onProg, gac) {
  dbg("recorder path", "captureStream", !!cv.captureStream, "MediaRecorder", !!window.MediaRecorder);
  if (!cv.captureStream || !window.MediaRecorder) throw new Error("unsupported");
  const type = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find(x => MediaRecorder.isTypeSupported(x)) || "";
  const ext = /mp4/.test(type) ? "mp4" : "webm"; dbg("recorder type", type || "(default)");
  const stream = cv.captureStream(fps); let rac = null;
  if (S.music !== "off" && gac) { rac = gac; try { rac.resume() } catch (e) {} const dst = rac.createMediaStreamDestination(); music(rac, dst, tl.T, S.music, rac.currentTime + .05); dst.stream.getAudioTracks().forEach(t => stream.addTrack(t)) }
  onProg(0, "Recording… 0%"); msg(MOBILE ? "Recording your video in real time. Keep this page open and the screen on." : "Recording your video in real time. Keep this tab in front.");
  const chunks = [], r = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 16e6, audioBitsPerSecond: 192e3 } : { videoBitsPerSecond: 16e6, audioBitsPerSecond: 192e3 });
  r.ondataavailable = e => e.data.size && chunks.push(e.data);
  const done = new Promise(res => r.onstop = res);
  r.onerror = e => dbg("recorder error", String(e && e.error || e)); r.start(500); dbg("recorder started", r.state, "audio tracks", stream.getAudioTracks().length, "ac", rac && rac.state);
  const start = performance.now(); let ticks = 0;
  await new Promise(res => { const step = () => { const t = (performance.now() - start) / 1000; draw(t); if (++ticks % 60 === 0) dbg("rec t", t.toFixed(1), "chunks", chunks.length); onProg(Math.min(1, t / tl.T), `Recording… ${Math.round(Math.min(1, t / tl.T) * 100)}% · ${Math.max(0, Math.ceil(tl.T - t))}s left`); if (t >= tl.T) res(); else requestAnimationFrame(step) }; requestAnimationFrame(step) });
  r.stop(); await Promise.race([done, sleep(4000)]); dbg("recorder stopped", "chunks", chunks.length, "bytes", chunks.reduce((p, c) => p + c.size, 0));
  return { blob: new Blob(chunks, { type: (type || "video/webm").split(";")[0] }), ext };
}
async function exportVideo() {
  if (exporting) return; build(); if (!tl.seg.length) return;
  // Safari only lets audio start inside the click itself, so the recorder's AudioContext is made right now.
  let gac = null; try { if (S.music !== "off" && window.AudioContext) { gac = new AudioContext(); gac.resume() } } catch (e) { gac = null }
  const vw = view === "viewer", btn = $(vw ? "vExport" : "export"), bar = $(vw ? "vBar" : "bar"), fill = bar.firstElementChild, btnText = btn.textContent;
  exporting = true; playing = false; stopMusic(); msg(""); $(vw ? "vResult" : "result").textContent = ""; if (vw) $("vPlay").hidden = true;
  btn.disabled = true; bar.hidden = false; fill.style.width = "0";
  const onProg = (f, label) => { fill.style.width = (f * 100).toFixed(1) + "%"; if (label) btn.textContent = label };
  const warn = () => { dbg("visibility", document.hidden ? "hidden" : "visible"); if (document.hidden) hiddenWhile = true; else if (hiddenWhile) msg("Keep this tab in front while the video is being made: browsers pause it in the background.") };
  let hiddenWhile = false; document.addEventListener("visibilitychange", warn);
  onProg(0, "Preparing…");
  try { await timeout(document.fonts.ready, 2500) } catch (e) {}
  let wake = null; try { if (navigator.wakeLock) wake = await timeout(navigator.wakeLock.request("screen"), 1500, null) } catch (e) { wake = null }
  dbg("export start", "webkit", WEBKIT, "mobile", MOBILE, "wakeLock", !!wake, navigator.userAgent, "VideoEncoder", !!window.VideoEncoder, "AudioEncoder", !!window.AudioEncoder, "music", S.music, "ac", gac && gac.state);
  setFmt();
  const { W, H } = sz(), fps = WEBKIT ? 30 : 60, N = Math.ceil(tl.T * fps);
  let blob = null, ext = "mp4", path = "fast";
  try {
    const wantMusic = S.music !== "off";
    // Safari and every iPhone browser use the real-time recorder: it's the path WebKit supports reliably.
    const cfg = WEBKIT ? null : await timeout(pickCodec(W, H, fps), 3000, null), acfg = !cfg || !wantMusic ? null : await timeout(pickAudio(48000), 3000, null);
    if (cfg && (!wantMusic || acfg)) {
      try { blob = await encodeFast(cfg, acfg, W, H, fps, N, onProg) }
      catch (e) { dbg("fast path failed", String(e && e.message || e)); console.warn("fast export failed, using recorder", e); blob = null; msg("Switching to the backup recorder: keep this tab open until it finishes."); setFmt() }
    }
    if (!blob) { path = "record"; const r = await recordRealtime(fps, onProg, gac); blob = r.blob; ext = r.ext }
    if (!blob || !blob.size) throw new Error("empty"); dbg("done", path, blob.size, "bytes");
    msg(""); fill.style.width = "100%"; showResult(blob, `${fileName()}.${ext}`);
    { const n = legs.filter(l => !l.jump).length; AN.event(vw ? "shared_video_created" : "video_created", { format: S.fmt, music: S.music, unit: S.unit, speed: S.speed < 1.2 ? "slow" : S.speed < 2 ? "normal" : "fast", trips: n <= 3 ? "1-3" : n <= 10 ? "4-10" : n <= 25 ? "11-25" : "26+", highlights: [S.hl.city, S.hl.food, S.hl.exp].filter(Boolean).length, codec: ext, path }) }
  } catch (e) {
    dbg("FAILED", String(e && e.stack || e).slice(0, 300)); console.error(e); msg("This browser couldn't create the video (" + String(e && e.message || e).slice(0, 40) + "). Try Chrome or Edge on a computer.");
    AN.event("export_failed", { path, reason: String(e && e.message || e).slice(0, 40) });
  } finally { try { if (wake) wake.release() } catch (e) {} document.removeEventListener("visibilitychange", warn); try { if (gac) gac.close() } catch (e) {} exporting = false; setFmt(); draw(Math.max(0, tl.T - .01)); btn.disabled = false; btn.textContent = btnText; setTimeout(() => bar.hidden = true, 800); if (vw) $("vPlay").hidden = false }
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
    const b = document.createElement("button"); b.type = "button"; b.textContent = IOS ? "Save to Photos / Share" : "Share…";
    if (IOS) b.className = "primary";
    b.onclick = () => { AN.event(vw ? "shared_download" : "download", { format: S.fmt, via: "share" }); navigator.share({ files: [file], title: S.title }).catch(() => {}) };
    if (IOS) box.insertBefore(b, a); else box.append(b);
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
$("export").onclick = exportVideo;
{ const ua = navigator.userAgent, isSafariDesk = /Safari/.test(ua) && !/Chrome|Chromium|CriOS|Edg|FxiOS|Firefox|Android/.test(ua) && !/iPhone|iPad|iPod/.test(ua) && !(navigator.maxTouchPoints > 1);
  if (WEBKIT) { const t = document.createElement("small"); t.className = "hint"; t.id = "rtHint"; $("export").after(t); const upd = () => { t.textContent = tl && tl.seg.length ? `Your video is recorded in real time: about ${Math.round(tl.T)} seconds. Keep this page open.` : "" }; upd(); setInterval(upd, 1500) } } $("vExport").onclick = exportVideo;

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
if (DEBUG) window.__tw = { state: t => state(t), T: () => tl.T, size: () => sz(), seg: t => { const g = tl.seg.find(s => t >= s.t && t < s.t + s.d); return g ? g.type + ":" + (g.i ?? "") + ":" + ((t - g.t) / g.d).toFixed(2) : "" } };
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
  $("vTitle").textContent = S.title || "Trip Wrapped"; $("vResult").textContent = ""; $("vMsg").textContent = ""; $("vPlay").hidden = false; $("vPlay").setAttribute("aria-label", "Play video");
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
const fontsP = Promise.all([document.fonts.load("400 40px 'Alfa Slab One'"), document.fonts.load("500 20px Inter")]).catch(() => 0);
Promise.all([fetch("data/countries-110m.json").then(r => r.json()), fontsP]).then(([topo]) => {
  world110 = topojson.feature(topo, topo.objects.countries); borders110 = topojson.mesh(topo, topo.objects.countries, (a, b) => a !== b);
  build(); if (view === "viewer") viewerPoster(); else if (tl.seg.length) startPlay();
  return fetch("data/countries.json").then(r => r.json()).then(t => { world50 = topojson.feature(t, t.objects.countries); borders50 = topojson.mesh(t, t.objects.countries, (a, b) => a !== b); featCache.clear(); build(); if (view === "viewer" && !playing && !exporting) viewerPoster() });
}).catch(() => $("status").textContent = "Couldn't load the map. Please reload the page.");
(window.requestIdleCallback || setTimeout)(() => loadCities());
}
