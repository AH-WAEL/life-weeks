// Life in Weeks widget for Scriptable (free on the App Store).
// Setup: paste your connection code (Settings > Sync in the app) between the quotes,
// or leave it empty and paste the code into the widget's "Parameter" field instead.
// Sizes: small, medium, and Lock Screen (rectangular, circular, inline).

const CODE = "";
const APP_URL = "https://ah-wael.github.io/life-weeks/";

// ---------- helpers ----------
const pad = n => String(n).padStart(2, "0");
const iso = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const parse = s => { const a = s.split("-").map(Number); return new Date(a[0], a[1] - 1, a[2]); };
const addD = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const diffD = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const leap = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const pct = f => Math.round((f || 0) * 100) + "%";
const fmtN = n => Number(n).toLocaleString("en-US");

function bday(birth, y) { const b = parse(birth), yr = b.getFullYear() + y; let m = b.getMonth(), d = b.getDate(); if (m === 1 && d === 29 && !leap(yr)) d = 28; return iso(new Date(yr, m, d)); }
function wkOf(birth, date) { let y = parse(date).getFullYear() - parse(birth).getFullYear(); if (date < bday(birth, y)) y--; return { y, w: Math.min(51, Math.floor(diffD(bday(birth, y), date) / 7)) }; }
function weekOf(sum, d) {
  if (sum.birth && d >= sum.birth) {
    const k = wkOf(sum.birth, d), s = addD(bday(sum.birth, k.y), 7 * k.w);
    return { s, e: k.w < 51 ? addD(s, 6) : addD(bday(sum.birth, k.y + 1), -1), k };
  }
  const s = addD(d, -((parse(d).getDay() + 1) % 7));
  return { s, e: addD(s, 6), k: null };
}

const C = {
  bg: Color.dynamic(new Color("#ffffff"), new Color("#111315")),
  ink: Color.dynamic(new Color("#16181b"), new Color("#eceef0")),
  mute: Color.dynamic(new Color("#5d636b"), new Color("#9ca3ab")),
  line: Color.dynamic(new Color("#e1e3e6"), new Color("#2c3035")),
  lv: Color.dynamic(new Color("#c3c7cd"), new Color("#434950")),
  now: new Color("#ff5a36"),
  g: [
    Color.dynamic(new Color("#e3eee6"), new Color("#1d2a21")),
    Color.dynamic(new Color("#bde2c7"), new Color("#22492f")),
    Color.dynamic(new Color("#7cc591"), new Color("#2e7445")),
    Color.dynamic(new Color("#36a05a"), new Color("#46a666")),
    Color.dynamic(new Color("#1b6a35"), new Color("#7bd697")),
  ],
};
const bucket = s => s < .2 ? 0 : s < .45 ? 1 : s < .7 ? 2 : s < .9 ? 3 : 4;

// ---------- data ----------
async function getSummary() {
  const fm = FileManager.local();
  const cache = fm.joinPath(fm.documentsDirectory(), "life-weeks-summary.json");
  const code = String((args.widgetParameter || CODE || "")).trim();
  const p = code.split("|");
  if (p[0] !== "LW1" || !p[1] || !p[2]) return { error: "Add your connection code" };
  try {
    const r = new Request(p[1] + "?action=summary&key=" + encodeURIComponent(p.slice(2).join("|")));
    r.timeoutInterval = 20;
    const j = await r.loadJSON();
    if (!j || !j.ok) return { error: (j && j.error) === "bad key" ? "Wrong key in code" : "Sheet did not answer" };
    if (!j.summary) return { error: "Log something in the app first" };
    fm.writeString(cache, JSON.stringify(j.summary));
    return j.summary;
  } catch (e) {
    if (fm.fileExists(cache)) { const s = JSON.parse(fm.readString(cache)); s.offline = true; return s; }
    return { error: "Offline" };
  }
}

function square(stack, size, color, radius, border) {
  const sq = stack.addStack();
  sq.size = new Size(size, size);
  sq.cornerRadius = radius;
  if (color) sq.backgroundColor = color;
  if (border) { sq.borderWidth = 1.5; sq.borderColor = border; }
  return sq;
}
function text(stack, str, size, color, bold) {
  const t = stack.addText(str);
  t.font = bold ? Font.boldSystemFont(size) : Font.mediumSystemFont(size);
  t.textColor = color || C.ink;
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.6;
  return t;
}

// ---------- build ----------
async function build() {
  const fam = config.widgetFamily || "medium";
  const w = new ListWidget();
  w.url = APP_URL;
  w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);
  const sum = await getSummary();
  const lock = fam.startsWith("accessory");
  if (!lock) { w.backgroundColor = C.bg; w.setPadding(14, 14, 14, 14); }

  if (sum.error) {
    text(w, "Life in Weeks", lock ? 12 : 14, lock ? Color.white() : C.ink, true);
    text(w, sum.error, lock ? 11 : 13, lock ? Color.white() : C.mute);
    return w;
  }

  const t = iso(new Date());
  const wk = weekOf(sum, t);
  const wEntry = (sum.weeks || []).find(x => x.s === wk.s);
  const weekScore = wEntry && wEntry.f != null ? wEntry.f : 0;
  const todayScore = (sum.days || {})[t] || 0;
  const pr = sum.prayer && sum.today === t ? sum.prayer : (sum.prayer ? { slots: sum.prayer.slots, v: [] } : null);
  const prDone = pr ? pr.v.filter(x => x > 0).length : 0;
  let left = null;
  if (wk.k) { const tot = (sum.life || 90) * 52; left = Math.max(0, tot - (wk.k.y * 52 + wk.k.w + 1)); }

  if (fam === "accessoryCircular") {
    const s = w.addStack(); s.layoutVertically(); s.centerAlignContent();
    text(s, pct(weekScore), 16, Color.white(), true);
    text(s, "week", 10, Color.white());
    return w;
  }
  if (fam === "accessoryInline") { text(w, "Week " + pct(weekScore) + " · Today " + pct(todayScore), 12, Color.white()); return w; }
  if (fam === "accessoryRectangular") {
    text(w, "Week " + pct(weekScore) + " · Today " + pct(todayScore), 13, Color.white(), true);
    if (pr) text(w, pr.name ? pr.name + " " + prDone + "/" + pr.slots.length : "", 12, Color.white());
    if (left != null) text(w, fmtN(left) + " weeks left", 12, Color.white());
    return w;
  }

  // header
  const head = w.addStack(); head.layoutHorizontally(); head.centerAlignContent();
  const hl = head.addStack(); hl.layoutVertically();
  text(hl, "This week", 12, C.mute);
  text(hl, pct(weekScore), fam === "small" ? 30 : 28, C.now, true);
  head.addSpacer();
  if (fam !== "small") {
    const hr = head.addStack(); hr.layoutVertically();
    text(hr, "Today " + pct(todayScore), 14, C.ink, true);
    if (left != null) text(hr, fmtN(left) + " weeks left", 12, C.mute);
    if (sum.offline) text(hr, "offline", 11, C.mute);
  }
  w.addSpacer(fam === "small" ? 6 : 8);

  // days of this week
  const size = fam === "small" ? 15 : 30;
  const days = w.addStack(); days.layoutHorizontally(); days.spacing = fam === "small" ? 3 : 6;
  for (let d = wk.s; d <= wk.e; d = addD(d, 1)) {
    const col = days.addStack(); col.layoutVertically(); col.centerAlignContent(); col.spacing = 2;
    const s = (sum.days || {})[d];
    let c = null, border = null;
    if (d > t) border = C.line;
    else if (s != null) c = C.g[bucket(s)];
    else if (d === t) border = C.now;
    else c = C.lv;
    const sq = square(col, size, c, fam === "small" ? 4 : 7, border);
    if (d === t && s != null) { sq.borderWidth = 2; sq.borderColor = C.now; }
    if (fam !== "small") text(col, parse(d).toLocaleDateString("en-GB", { weekday: "narrow" }), 11, d === t ? C.now : C.mute, d === t);
  }

  // prayers (small) or recent weeks (medium)
  if (fam === "small") {
    w.addSpacer(8);
    if (pr) {
      const row = w.addStack(); row.layoutHorizontally(); row.spacing = 4; row.centerAlignContent();
      pr.slots.forEach((_, i) => { const v = pr.v[i] || 0; square(row, 10, v === 2 ? C.g[3] : v === 1 ? C.g[1] : null, 5, v ? null : C.lv); });
      row.addSpacer(4);
      text(row, prDone + "/" + pr.slots.length, 11, C.mute);
    } else text(w, "Today " + pct(todayScore), 12, C.mute);
  } else {
    w.addSpacer(8);
    const row = w.addStack(); row.layoutHorizontally(); row.spacing = 3; row.centerAlignContent();
    const weeks = (sum.weeks || []).slice(0, 12).reverse();
    weeks.forEach(x => square(row, 11, x.f == null ? C.lv : (x.s === wk.s ? C.now : C.g[bucket(x.f)]), 3, null));
    row.addSpacer(6);
    if (pr) text(row, (pr.name || "Prayers") + " " + prDone + "/" + pr.slots.length, 11, C.mute);
    else text(row, "last 12 weeks", 11, C.mute);
  }
  return w;
}

const widget = await build();
if (config.runsInWidget) Script.setWidget(widget);
else await widget.presentMedium();
Script.complete();
