// Port Canaveral Ships – shared core for the panel and the card.
// Tokens, formatters, status map, image resolver and data selectors.
// No dependencies; loaded as an ES module by Home Assistant.

export const VERSION = "2026.12.4";
export const PANEL_PATH = "/port-canaveral";
export const IMG = "/pc_ships/images";

/* ------------------------------------------------------------------ tokens */

export const TOKENS_CSS = `
:host {
  --pcs-font: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, Roboto, system-ui, -apple-system, "Segoe UI", sans-serif));
  --pcs-s1: 4px; --pcs-s2: 8px; --pcs-s3: 12px; --pcs-s4: 16px;
  --pcs-s5: 24px; --pcs-s6: 32px; --pcs-s7: 48px; --pcs-s8: 64px;
  --pcs-r-chip: 6px; --pcs-r-tile: 12px; --pcs-r-hero: 20px; --pcs-r-pill: 999px;
  --pcs-ease: cubic-bezier(.2,0,0,1); --pcs-ease-io: cubic-bezier(.4,0,.2,1);
  --pcs-t1: 120ms; --pcs-t2: 200ms; --pcs-t3: 320ms; --pcs-t4: 560ms;
  font-family: var(--pcs-font);
  -webkit-font-smoothing: antialiased;
}
:host, :host([data-theme=dark]) {
  --pcs-bg: #0A0B0D; --pcs-surface: #121418; --pcs-surface-2: #1A1D23; --pcs-line: #262A31;
  --pcs-text: #F2F4F7; --pcs-text-2: #A3AAB5; --pcs-text-3: #858D9A;
  --pcs-accent: #3E9BFF; --pcs-accent-soft: rgba(62,155,255,.14);
  --pcs-inport: #2BD4A4; --pcs-watch: #FFB020; --pcs-departed: #5A616C; --pcs-danger: #FF6B6B;
  --pcs-stage: radial-gradient(60% 40% at 50% 70%, #1E232B 0%, transparent 70%);
  --pcs-shadow: drop-shadow(0 14px 18px rgba(0,0,0,.55));
  --pcs-reflect: .10; --pcs-night: rgba(242,244,247,.04); --pcs-scrim: rgba(0,0,0,.55);
  color-scheme: dark;
}
:host([data-theme=light]) {
  --pcs-bg: #F6F7F9; --pcs-surface: #FFFFFF; --pcs-surface-2: #EEF0F3; --pcs-line: #DDE1E6;
  --pcs-text: #0B0D10; --pcs-text-2: #4A515C; --pcs-text-3: #5F6773;
  --pcs-accent: #0A62D0; --pcs-accent-soft: rgba(10,98,208,.10);
  --pcs-inport: #08795B; --pcs-watch: #A15C00; --pcs-departed: #A3AAB5; --pcs-danger: #C62828;
  --pcs-stage: radial-gradient(60% 40% at 50% 70%, #E4E8ED 0%, transparent 70%);
  --pcs-shadow: drop-shadow(0 14px 18px rgba(20,30,45,.18));
  --pcs-reflect: .06; --pcs-night: rgba(11,13,16,.04); --pcs-scrim: rgba(11,13,16,.40);
  color-scheme: light;
}
@media (prefers-reduced-motion: reduce) {
  :host { --pcs-t1: .01ms; --pcs-t2: .01ms; --pcs-t3: .01ms; --pcs-t4: .01ms; }
}
`;

// Building blocks shared by panel and card.
export const BASE_CSS = `
* { box-sizing: border-box; }
.num { font-variant-numeric: tabular-nums; }
.label { font-size: 11px; line-height: 16px; font-weight: 500; letter-spacing: .08em; text-transform: uppercase; color: var(--pcs-text-3); }
.meta { font-size: 13px; line-height: 18px; color: var(--pcs-text-2); }
.muted { color: var(--pcs-text-3); }
button { font: inherit; color: inherit; }
:focus-visible { outline: 2px solid var(--pcs-accent); outline-offset: 2px; }

/* status glyphs: colour + shape + word */
.glyph { display: inline-block; width: 10px; height: 10px; flex: none; border-radius: 50%; position: relative; vertical-align: middle; }
.glyph.in_port { background: var(--pcs-inport); }
.glyph.confirmed { border: 1.5px solid var(--pcs-accent); }
.glyph.confirmed::after { content: ""; position: absolute; inset: 1.5px; border-radius: 50%; background: var(--pcs-accent); }
.glyph.scheduled { border: 1.5px solid var(--pcs-text-3); }
.glyph.departed { border-radius: 1px; height: 2px; width: 10px; background: var(--pcs-departed); margin: 4px 0; }
.glyph.watch { box-shadow: 0 0 0 2px var(--pcs-bg), 0 0 0 4px var(--pcs-watch); }
.status { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 500; letter-spacing: .08em; text-transform: uppercase; color: var(--pcs-text-2); white-space: nowrap; }
.status.in_port { color: var(--pcs-inport); }
.status.confirmed { color: var(--pcs-accent); }

.flag { height: 12px; width: auto; border-radius: 2px; vertical-align: -1px; box-shadow: 0 0 0 1px var(--pcs-line); }

/* ship photo on a stage */
.stage { position: relative; background: var(--pcs-stage); overflow: hidden; display: flex; align-items: flex-end; justify-content: center; }
.stage .ship { position: absolute; left: 50%; bottom: 28%; transform: translateX(-50%); max-width: 92%; max-height: 66%; width: auto; filter: var(--pcs-shadow); opacity: 0; transition: opacity var(--pcs-t3) var(--pcs-ease); }
.stage .ship.loaded { opacity: 1; }
/* Reflection: a copy below the waterline, flipped in place, fading out. */
.stage .reflect { position: absolute; left: 50%; top: 72%; transform: translateX(-50%) scaleY(-1); max-width: 92%; max-height: 66%; opacity: 0; pointer-events: none;
  -webkit-mask-image: linear-gradient(to top, #000, transparent 40%); mask-image: linear-gradient(to top, #000, transparent 40%); transition: opacity var(--pcs-t3) var(--pcs-ease); }
.stage .reflect.loaded { opacity: var(--pcs-reflect); }
.stage .waterline { position: absolute; left: 0; right: 0; top: 72%; height: 1px; background: linear-gradient(90deg, transparent, var(--pcs-line), transparent); }
.thumb { width: 120px; height: 40px; object-fit: contain; filter: var(--pcs-shadow); }
.silhouette { color: var(--pcs-text-3); display: block; }
.stage .silhouette.ship { position: absolute; inset: 0; left: 0; bottom: auto; width: 100%; height: 100%; max-width: none; max-height: none; transform: none; filter: none; opacity: 1; animation: pcs-fadein var(--pcs-t3) var(--pcs-ease) both; }
.silhouette.thumb { width: 120px; height: 40px; filter: none; }
.sil-ini { font: 300 22px var(--pcs-font); letter-spacing: .12em; fill: var(--pcs-text-2); }
.sil-len { font: 500 9px var(--pcs-font); letter-spacing: .14em; fill: var(--pcs-text-3); }
@keyframes pcs-fadein { from { opacity: 0; } }

.skeleton { background: var(--pcs-surface-2); border-radius: 6px; position: relative; overflow: hidden; }
.skeleton::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, rgba(255,255,255,.05), transparent); animation: pcs-shimmer 1.6s infinite; }
@keyframes pcs-shimmer { from { transform: translateX(-100%); } to { transform: translateX(100%); } }
@media (prefers-reduced-motion: reduce) { .skeleton::after { animation: none; } }
`;

/* ----------------------------------------------------------------- strings */

const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ESC[c]);

const KEEP_UPPER = new Set(["MSC", "NCL", "TG", "BG", "LNG", "II", "III", "IV", "USA", "US", "MV", "ATB", "ITB", "NCB", "SCB", "CT"]);
const SMALL = new Set(["of", "the", "and", "a", "an", "de", "la", "del", "di", "da", "on", "at"]);

/** "UTOPIA OF THE SEAS" -> "Utopia of the Seas" (raw value is kept elsewhere). */
export function titleCase(name) {
  return String(name ?? "")
    .toLowerCase()
    .split(/(\s+|\/|-)/)
    .map((w, i) => {
      if (!w.trim() || w === "/" || w === "-") return w;
      if (KEEP_UPPER.has(w.toUpperCase())) return w.toUpperCase();
      if (i > 0 && SMALL.has(w)) return w;
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join("");
}

export const imageKey = (name) => String(name ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
export const ftToM = (ft) => Math.round(ft * 0.3048);
export const fmtInt = (n, lang) => new Intl.NumberFormat(lang).format(Math.round(n));

/* -------------------------------------------------------------------- time */

/** The zone Home Assistant's profile setting asks us to display. */
export function displayZone(hass) {
  if (hass?.locale?.time_zone === "server" && hass?.config?.time_zone) return hass.config.time_zone;
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

function hour12(hass) {
  const f = hass?.locale?.time_format;
  if (f === "12") return true;
  if (f === "24") return false;
  return undefined; // language / system default
}

export class Clock {
  constructor(hass) {
    this.lang = hass?.locale?.language || hass?.language || navigator.language || "en";
    this.zone = displayZone(hass);
    this.h12 = hour12(hass);
    const base = { timeZone: this.zone };
    try {
      this._time = new Intl.DateTimeFormat(this.lang, { ...base, hour: "numeric", minute: "2-digit", hour12: this.h12 });
      this._day = new Intl.DateTimeFormat(this.lang, { ...base, weekday: "short", day: "numeric", month: "short" });
      this._wd = new Intl.DateTimeFormat(this.lang, { ...base, weekday: "short" });
      this._dayLong = new Intl.DateTimeFormat(this.lang, { ...base, weekday: "short", day: "numeric", month: "short" });
      this._key = new Intl.DateTimeFormat("en-CA", { ...base, year: "numeric", month: "2-digit", day: "2-digit" });
      this._hm = new Intl.DateTimeFormat("en-GB", { ...base, hour: "2-digit", minute: "2-digit", hour12: false });
      this._abbr = new Intl.DateTimeFormat(this.lang, { ...base, timeZoneName: "short" });
    } catch (e) {
      this.zone = "UTC";
      return new Clock({ ...hass, locale: { ...(hass?.locale || {}), time_zone: "server" }, config: { time_zone: "UTC" } });
    }
  }
  time(d) { return d ? this._time.format(d) : "—"; }
  day(d) { return d ? this._day.format(d) : "—"; }
  weekday(d) { return d ? this._wd.format(d) : ""; }
  dayKey(d) { return this._key.format(d); }
  /** minutes since local midnight in the display zone */
  minutesOfDay(d) { const [h, m] = this._hm.format(d).split(":").map(Number); return (h % 24) * 60 + m; }
  abbr(d = new Date()) {
    const p = this._abbr.formatToParts(d).find((x) => x.type === "timeZoneName");
    return p ? p.value : this.zone;
  }
  isToday(d) { return d && this.dayKey(d) === this.dayKey(new Date()); }
  /** "14:05" today, "Fri 19 Dec 06:00" otherwise */
  when(d) { return !d ? "—" : this.isToday(d) ? this.time(d) : `${this.day(d)} ${this.time(d)}`; }
  /** Date at local midnight (display zone) for the day containing d. */
  startOfDay(d) { return new Date(d.getTime() - this.minutesOfDay(d) * 60000 - d.getSeconds() * 1000 - d.getMilliseconds()); }
}

const pad = (n) => String(n).padStart(2, "0");
const MINUS = "−";

/** T−02:14:37, T−1D 04:12, or T+00:06 once the time has passed. */
export function countdown(ms) {
  const past = ms < 0;
  let s = Math.floor(Math.abs(ms) / 1000);
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60); s -= m * 60;
  const sign = past ? "+" : MINUS;
  if (past) return `T${sign}${pad(h + d * 24)}:${pad(m)}`;
  if (d > 0) return `T${sign}${d}D ${pad(h)}:${pad(m)}`;
  return `T${sign}${pad(h)}:${pad(m)}:${pad(s)}`;
}

/** "in 3h 10m", "4m ago", "now" */
export function relative(ms) {
  const past = ms < 0;
  let m = Math.round(Math.abs(ms) / 60000);
  if (m < 1) return "now";
  const d = Math.floor(m / 1440); m -= d * 1440;
  const h = Math.floor(m / 60); m -= h * 60;
  const txt = d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
  return past ? `${txt} ago` : `in ${txt}`;
}

export function duration(ms) {
  let m = Math.max(0, Math.round(ms / 60000));
  const d = Math.floor(m / 1440); m -= d * 1440;
  const h = Math.floor(m / 60); m -= h * 60;
  return d ? `${d}d ${h}h` : h ? `${h}h ${pad(m)}m` : `${m}m`;
}

/* ------------------------------------------------------------------ status */

export const STATUS = {
  "In Port": { key: "in_port", label: "In port" },
  Confirmed: { key: "confirmed", label: "Confirmed" },
  Scheduled: { key: "scheduled", label: "Scheduled" },
  Departed: { key: "departed", label: "Departed" },
};
export const statusKey = (s) => STATUS[s]?.key || "scheduled";
export const statusLabel = (s) => STATUS[s]?.label || s || "Unknown";

export const WATCH_MS = 2 * 3600 * 1000;

export function glyph(v, now = Date.now()) {
  const watch = v.departure && v.status !== "Departed" && v.departure - now <= WATCH_MS && v.departure - now > -3600000;
  return `<span class="glyph ${statusKey(v.status)}${watch ? " watch" : ""}" aria-hidden="true"></span>`;
}
export function statusPill(v, now) {
  return `<span class="status ${statusKey(v.status)}">${glyph(v, now)}${esc(statusLabel(v.status))}</span>`;
}

/* ------------------------------------------------------------------ images */

export const hasOwnImage = (v, images = {}) => Boolean(images[imageKey(v.vessel)]);

/** Kind of silhouette to draw when the integration has no photo. */
export function vesselKind(v) {
  if (v.is_tug) return "tug";
  return v.vessel_class === "Passenger" ? "cruise" : "cargo";
}

function initials(name) {
  const words = String(name || "").replace(/[^A-Za-z0-9 ]/g, " ").split(/\s+/)
    .filter((w) => w && !SMALL.has(w.toLowerCase()) && !["TG", "BG", "MV"].includes(w.toUpperCase()));
  return (words.slice(0, 2).map((w) => w[0]).join("") || "?").toUpperCase();
}

/**
 * A drawn profile for ships without a photo: hull and superstructure for the
 * vessel type, scaled by length overall, with the ship's initials and length.
 * Drawn on the same 400x125 frame as the photo stage, waterline at 72%.
 */
let silSeq = 0;
export function silhouette(v, opts = {}) {
  const gid = `pcs-sg-${++silSeq}`;
  const kind = vesselKind(v);
  const loa = Number(v.loa_ft) || (kind === "cruise" ? 1000 : kind === "tug" ? 120 : 600);
  const W = 400, WL = 90;
  const len = Math.max(kind === "tug" ? 70 : 150, Math.min(340, (loa / 1200) * 340));
  const x0 = (W - len) / 2, x1 = x0 + len;
  const f = (n) => n.toFixed(1);
  let hull, top = "", deck;
  if (kind === "cruise") {
    const h = 15;
    hull = `M${f(x0 + 6)},${WL - h} L${f(x1 - 2)},${WL - h} L${f(x1 + 10)},${WL - h - 4} L${f(x1 - 12)},${WL + 6} L${f(x0 + 10)},${WL + 6} L${f(x0)},${WL - 2} Z`;
    const tiers = [[0.06, 0.86, 12], [0.10, 0.80, 11], [0.16, 0.72, 10], [0.24, 0.60, 9]];
    let y = WL - h;
    for (const [a, b, th] of tiers) {
      top += `<rect x="${f(x0 + len * a)}" y="${f(y - th)}" width="${f(len * (b - a))}" height="${th}" rx="2"/>`;
      y -= th;
    }
    top += `<path d="M${f(x0 + len * 0.30)},${f(y)} l6,-14 h14 l-2,14 Z"/>`; // funnel
    deck = y;
  } else if (kind === "tug") {
    hull = `M${f(x0)},${WL - 10} L${f(x1)},${WL - 12} L${f(x1 - 8)},${WL + 5} L${f(x0 + 6)},${WL + 5} Z`;
    top = `<rect x="${f(x0 + len * 0.25)}" y="${WL - 30}" width="${f(len * 0.35)}" height="20" rx="2"/><rect x="${f(x0 + len * 0.33)}" y="${WL - 40}" width="${f(len * 0.2)}" height="10" rx="2"/>`;
    deck = WL - 40;
  } else {
    hull = `M${f(x0)},${WL - 20} L${f(x1 - 6)},${WL - 20} L${f(x1 + 8)},${WL - 26} L${f(x1 - 10)},${WL + 6} L${f(x0 + 4)},${WL + 6} Z`;
    top = `<rect x="${f(x0 + len * 0.05)}" y="${WL - 50}" width="${f(len * 0.12)}" height="30" rx="2"/>`; // bridge aft
    for (let i = 0; i < 4; i++) {
      const cx = x0 + len * (0.28 + i * 0.17);
      top += `<rect x="${f(cx)}" y="${WL - 30}" width="${f(len * 0.13)}" height="10" rx="1.5" opacity=".7"/>`;
      top += `<path d="M${f(cx + len * 0.06)},${WL - 20} v-26 l${f(len * 0.08)},12" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".7"/>`;
    }
    deck = WL - 50;
  }
  const label = opts.label !== false;
  const ini = initials(v.vessel);
  const lenTxt = v.loa_ft ? `${Math.round(v.loa_ft).toLocaleString()} FT` : "";
  return `<svg class="silhouette ${opts.cls || ""}" viewBox="0 0 ${W} 125" preserveAspectRatio="xMidYMid meet" role="img"
      aria-label="${esc(titleCase(v.vessel))}: no photo, ${kind} vessel${v.loa_ft ? `, ${Math.round(v.loa_ft)} feet long` : ""}">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".30"/><stop offset="1" stop-color="currentColor" stop-opacity=".12"/></linearGradient></defs>
    <g fill="url(#${gid})" stroke="currentColor" stroke-opacity=".35" stroke-width=".8">${top}<path d="${hull}"/></g>
    <line x1="${f(x0 - 30)}" x2="${f(x1 + 30)}" y1="${WL + 0.5}" y2="${WL + 0.5}" stroke="currentColor" stroke-opacity=".25"/>
    ${label ? `<text x="200" y="${f(Math.max(20, deck - 10))}" text-anchor="middle" class="sil-ini">${esc(ini)}</text>
    ${lenTxt ? `<text x="200" y="${WL + 22}" text-anchor="middle" class="sil-len">${esc(lenTxt)}</text>` : ""}` : ""}
  </svg>`;
}

/** Photo <img>, or the drawn silhouette when there is no photo. */
export function shipImg(v, images, cls = "ship", extra = "") {
  const url = images?.[imageKey(v.vessel)];
  if (!url) {
    if (cls === "reflect") return "";
    return silhouette(v, { cls, label: cls === "ship" });
  }
  return `<img class="${cls}" src="${esc(url)}" data-fallback="1" data-vessel="${esc(v.vessel)}" data-class="${esc(v.vessel_class || "")}"
    data-tug="${v.is_tug ? 1 : ""}" data-loa="${esc(v.loa_ft ?? "")}" alt="${esc(titleCase(v.vessel))} profile" loading="lazy" decoding="async" ${extra}>`;
}

export function stage(v, images, ratio = "16/5") {
  if (!v) return `<div class="stage" style="aspect-ratio:${ratio}"><div class="waterline"></div></div>`;
  const own = hasOwnImage(v, images);
  return `<div class="stage${own ? "" : " drawn"}" style="aspect-ratio:${ratio}">
    ${own ? shipImg(v, images, "reflect", 'aria-hidden="true" alt=""') : ""}
    ${own ? '<div class="waterline"></div>' : ""}
    ${shipImg(v, images, "ship")}
  </div>`;
}

/** Fade photos in; if one fails to load, swap in the silhouette. */
export function wireImages(root) {
  root.querySelectorAll("img[data-fallback]:not([data-wired])").forEach((img) => {
    img.dataset.wired = "1";
    const done = () => img.classList.add("loaded");
    img.addEventListener("load", done);
    img.addEventListener("error", () => {
      if (img.classList.contains("reflect")) { img.remove(); return; }
      const v = { vessel: img.dataset.vessel, vessel_class: img.dataset.class, is_tug: Boolean(img.dataset.tug), loa_ft: Number(img.dataset.loa) || null };
      const tpl = document.createElement("template");
      const cls = [...img.classList].filter((c) => c !== "loaded").join(" ");
      tpl.innerHTML = silhouette(v, { cls, label: img.classList.contains("ship") });
      img.closest(".stage")?.classList.add("drawn");
      img.closest(".stage")?.querySelector(".waterline")?.remove();
      img.replaceWith(tpl.content.firstElementChild);
    });
    if (img.complete) { if (img.naturalWidth) done(); else img.dispatchEvent(new Event("error")); }
  });
}

export const flagImg = (v) =>
  v.flag_code ? `<img class="flag" src="${IMG}/flags/${esc(v.flag_code)}.png" alt="" loading="lazy" onerror="this.remove()">` : "";

/* ------------------------------------------------------------------- data */

/** Turn the websocket payload into Date-based visits. */
export function hydrate(payload) {
  const visits = (payload?.visits || []).map((v) => ({
    ...v,
    arrival: v.arrival ? new Date(v.arrival) : null,
    departure: v.departure ? new Date(v.departure) : null,
    name: titleCase(v.vessel),
  }));
  return {
    ...payload,
    visits,
    fetchedAt: payload?.fetched_at ? new Date(payload.fetched_at) : null,
    tracked: new Set(payload?.tracked_ships || []),
    images: payload?.ship_images || {},
  };
}

export const isPassenger = (v) => v.vessel_class === "Passenger";
export const isUpcoming = (v) => v.status === "Confirmed" || v.status === "Scheduled";

export function nextDeparture(visits, now = Date.now(), filter = () => true) {
  return visits
    .filter((v) => filter(v) && !v.is_tug && v.departure && v.status !== "Departed" && v.departure.getTime() > now - 3600000)
    .sort((a, b) => a.departure - b.departure)[0] || null;
}

export function nextArrival(visits, now = Date.now(), filter = () => true) {
  return visits
    .filter((v) => filter(v) && !v.is_tug && isUpcoming(v) && v.arrival && v.arrival.getTime() >= now)
    .sort((a, b) => a.arrival - b.arrival)[0] || null;
}

export function inPort(visits) {
  return visits.filter((v) => v.status === "In Port").sort((a, b) => (a.departure || Infinity) - (b.departure || Infinity));
}

export function departingSoon(visits, now = Date.now()) {
  return visits
    .filter((v) => !v.is_tug && v.status !== "Departed" && v.departure && v.departure - now <= WATCH_MS && v.departure - now > -3600000)
    .sort((a, b) => a.departure - b.departure);
}

/** ≥2 passenger departures within any 60 minutes in the next 24 h. */
export function sailAwayCluster(visits, now = Date.now()) {
  const deps = visits
    .filter((v) => isPassenger(v) && v.status !== "Departed" && v.departure && v.departure > now && v.departure - now < 86400000)
    .sort((a, b) => a.departure - b.departure);
  let best = [];
  for (let i = 0; i < deps.length; i++) {
    const group = deps.filter((d) => d.departure >= deps[i].departure && d.departure - deps[i].departure <= 3600000);
    if (group.length > best.length) best = group;
  }
  return best.length >= 2 ? best : null;
}

export function stats(visits, clock, now = new Date()) {
  const today = clock.dayKey(now);
  const counts = new Map();
  for (const v of visits) {
    for (const t of [v.arrival, v.departure]) {
      if (!t) continue;
      const k = clock.dayKey(t);
      counts.set(k, (counts.get(k) || 0) + 1);
    }
  }
  const series = [];
  const start = clock.startOfDay(now).getTime() - 6 * 86400000;
  for (let i = 0; i < 14; i++) {
    const d = new Date(start + i * 86400000 + 12 * 3600000);
    const k = clock.dayKey(d);
    series.push({ key: k, date: d, count: counts.get(k) || 0, today: k === today, past: k < today });
  }
  const week = series.filter((s) => !s.past).slice(0, 7);
  const busiest = week.reduce((a, b) => (b.count > (a?.count ?? -1) ? b : a), null);
  return {
    inPort: visits.filter((v) => v.status === "In Port").length,
    arrivalsToday: visits.filter((v) => v.arrival && clock.dayKey(v.arrival) === today).length,
    departuresToday: visits.filter((v) => v.departure && clock.dayKey(v.departure) === today).length,
    busiest,
    series,
  };
}

/** Night intervals [start, end] covering a window, from sun.sun if present. */
export function nights(hass, clock, from, to) {
  const sun = hass?.states?.["sun.sun"]?.attributes;
  let setMin = 19 * 60, riseMin = 7 * 60;
  if (sun?.next_setting && sun?.next_rising) {
    setMin = clock.minutesOfDay(new Date(sun.next_setting));
    riseMin = clock.minutesOfDay(new Date(sun.next_rising));
  }
  const out = [];
  let day = clock.startOfDay(new Date(from - 86400000)).getTime();
  while (day < to) {
    const s = day + setMin * 60000;
    const e = day + 86400000 + riseMin * 60000;
    if (e > from && s < to) out.push([Math.max(s, from), Math.min(e, to)]);
    day += 86400000;
  }
  return out;
}

export function isNightSailing(hass, clock, when) {
  if (!when || !hass?.states?.["sun.sun"]) return false;
  const n = nights(hass, clock, when.getTime() - 1, when.getTime() + 1);
  return n.length > 0;
}

export const JETTY_OFFSET_MIN = 25;
