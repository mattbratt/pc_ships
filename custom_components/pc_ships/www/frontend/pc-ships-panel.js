// Port Canaveral Ships – sidebar panel.
// Views: Now · Berths · Timeline · Schedule, plus a ship sheet.
import {
  TOKENS_CSS, BASE_CSS, esc, titleCase, imageKey, ftToM, fmtInt, Clock, countdown, relative, duration,
  statusKey, statusLabel, glyph, statusPill, stage, shipImg, wireImages, flagImg, hydrate,
  nextDeparture, nextArrival, inPort, departingSoon, sailAwayCluster, stats, nights, isNightSailing,
  isPassenger, isUpcoming, JETTY_OFFSET_MIN, WATCH_MS,
} from "./pcs-core.js";

const TABS = [
  { id: "now", label: "Now", icon: "mdi:radar" },
  { id: "berths", label: "Berths", icon: "mdi:dock-window" },
  { id: "timeline", label: "Timeline", icon: "mdi:chart-timeline" },
  { id: "schedule", label: "Schedule", icon: "mdi:format-list-bulleted" },
];
const ZOOMS = { "24h": { hours: 24, pph: 56 }, "72h": { hours: 72, pph: 22 }, "7d": { hours: 168, pph: 9 } };
const STORE = "pc-ships-panel";
const LIVE_MIN = 25;
const STALE_MIN = 45;

const PANEL_CSS = `
:host { display: block; min-height: 100vh; background: var(--pcs-bg); color: var(--pcs-text); font-size: 15px; line-height: 22px; }
.wrap { max-width: 1440px; margin: 0 auto; padding: 0 var(--gut) var(--pcs-s8); }
:host { --gut: 32px; }
:host([data-size=tablet]) { --gut: 24px; }
:host([data-size=phone]) { --gut: 16px; }

/* header */
header { position: sticky; top: 0; z-index: 5; background: color-mix(in srgb, var(--pcs-bg) 88%, transparent); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); border-bottom: 1px solid var(--pcs-line); }
.bar { max-width: 1440px; margin: 0 auto; padding: 0 var(--gut); height: 72px; display: flex; align-items: center; gap: var(--pcs-s5); }
.brand { display: flex; align-items: center; gap: var(--pcs-s3); min-width: 0; }
.brand h1 { margin: 0; font-size: 18px; line-height: 24px; font-weight: 500; white-space: nowrap; }
ha-menu-button { margin-left: -8px; color: var(--pcs-text); --mdc-icon-button-size: 40px; }
nav[role=tablist] { display: flex; gap: var(--pcs-s1); margin: 0 auto; position: relative; }
nav .tab { background: none; border: 0; cursor: pointer; height: 72px; padding: 0 var(--pcs-s4); color: var(--pcs-text-2); font-size: 15px; font-weight: 500; position: relative; transition: color var(--pcs-t1) var(--pcs-ease); }
nav .tab:hover { color: var(--pcs-text); }
nav .tab[aria-selected=true] { color: var(--pcs-text); }
nav .ink { position: absolute; bottom: -1px; height: 2px; background: var(--pcs-accent); border-radius: 2px; transition: transform var(--pcs-t2) var(--pcs-ease), width var(--pcs-t2) var(--pcs-ease); left: 0; }
nav .tab ha-icon { display: none; }
.live { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; margin-left: auto; }
.live .row { display: flex; align-items: center; gap: var(--pcs-s2); }
.ind { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 500; letter-spacing: .08em; text-transform: uppercase; white-space: nowrap; }
.ind .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--pcs-inport); }
.ind.live-on .dot { animation: pcs-pulse 2s var(--pcs-ease-io) infinite; }
.ind.live-on { color: var(--pcs-inport); }
.ind.stale { color: var(--pcs-watch); } .ind.stale .dot { background: none; border: 2px solid var(--pcs-watch); width: 8px; height: 8px; }
.ind.offline { color: var(--pcs-danger); } .ind.offline .dot { background: none; border: 1.5px solid var(--pcs-danger); }
.ind.idle { color: var(--pcs-text-2); } .ind.idle .dot { background: var(--pcs-text-3); }
@keyframes pcs-pulse { 0%,100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--pcs-inport) 55%, transparent); } 50% { box-shadow: 0 0 0 5px transparent; } }
.zone { font-size: 11px; line-height: 16px; color: var(--pcs-text-3); white-space: nowrap; }
.iconbtn { width: 40px; height: 40px; border-radius: var(--pcs-r-pill); border: 0; background: none; color: var(--pcs-text-2); cursor: pointer; display: inline-grid; place-items: center; transition: background var(--pcs-t1) var(--pcs-ease), color var(--pcs-t1); }
.iconbtn:hover { background: var(--pcs-surface-2); color: var(--pcs-text); }
.iconbtn.busy ha-icon { animation: pcs-spin 800ms linear infinite; }
@keyframes pcs-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .ind.live-on .dot, .iconbtn.busy ha-icon { animation: none; } }

/* phone: tabs move to a bottom bar */
:host([data-size=phone]) .bar { height: 60px; gap: var(--pcs-s3); }
/* backdrop-filter would make the header the containing block of the fixed tab bar */
:host([data-size=phone]) header { backdrop-filter: none; -webkit-backdrop-filter: none; background: var(--pcs-bg); }
:host([data-size=phone]) nav[role=tablist] { position: fixed; left: 0; right: 0; bottom: 0; z-index: 6; margin: 0; gap: 0; background: color-mix(in srgb, var(--pcs-surface) 94%, transparent); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); border-top: 1px solid var(--pcs-line); padding-bottom: env(safe-area-inset-bottom); }
:host([data-size=phone]) nav .tab { flex: 1; height: 56px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; font-size: 11px; padding: 0; }
:host([data-size=phone]) nav .tab ha-icon { display: block; --mdc-icon-size: 22px; }
:host([data-size=phone]) nav .tab[aria-selected=true] { color: var(--pcs-accent); }
:host([data-size=phone]) nav .ink { display: none; }
:host([data-size=phone]) .wrap { padding-bottom: calc(56px + var(--pcs-s7) + env(safe-area-inset-bottom)); }
:host([data-size=phone]) .brand .eyebrow { display: none; }

main { padding-top: var(--pcs-s5); }
section { margin-top: var(--pcs-s5); }
.section-h { display: flex; align-items: baseline; justify-content: space-between; gap: var(--pcs-s3); margin: var(--pcs-s6) 0 var(--pcs-s3); }
.section-h h2 { margin: 0; }
.tile { background: var(--pcs-surface); border: 1px solid var(--pcs-line); border-radius: var(--pcs-r-tile); transition: border-color var(--pcs-t1) var(--pcs-ease); }
button.tile, a.tile { text-align: left; cursor: pointer; width: 100%; }
button.tile:hover { border-color: var(--pcs-text-3); }
.fade-in { animation: pcs-fade var(--pcs-t3) var(--pcs-ease) both; }
@keyframes pcs-fade { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }

/* banners */
.banner { display: flex; align-items: center; gap: var(--pcs-s3); padding: var(--pcs-s3) var(--pcs-s4); border-radius: var(--pcs-r-tile); border: 1px solid var(--pcs-danger); background: color-mix(in srgb, var(--pcs-danger) 12%, transparent); color: var(--pcs-text); margin-top: var(--pcs-s4); }
.banner button { margin-left: auto; }
.btn { height: 40px; padding: 0 var(--pcs-s4); border-radius: var(--pcs-r-pill); border: 1px solid var(--pcs-line); background: var(--pcs-surface); color: var(--pcs-text); cursor: pointer; font-weight: 500; font-size: 14px; display: inline-flex; align-items: center; gap: var(--pcs-s2); transition: border-color var(--pcs-t1), background var(--pcs-t1), transform var(--pcs-t1); }
.btn:hover { border-color: var(--pcs-text-3); }
.btn:active { transform: scale(.96); }
.btn.primary { background: var(--pcs-accent); border-color: var(--pcs-accent); color: #fff; }
.btn ha-icon { --mdc-icon-size: 18px; }

/* NOW ------------------------------------------------------------------ */
.now-grid { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: var(--pcs-s4); }
.hero { border-radius: var(--pcs-r-hero); padding: var(--pcs-s6) var(--pcs-s6) var(--pcs-s5); position: relative; overflow: hidden; cursor: pointer; }
.hero-top { display: flex; justify-content: space-between; align-items: flex-start; gap: var(--pcs-s4); }
.hero h2 { margin: var(--pcs-s2) 0 0; font-size: 34px; line-height: 40px; font-weight: 300; letter-spacing: -.01em; }
.hero-meta { text-align: right; }
:host([data-size=phone]) .hero-meta { text-align: left; }
.hero .where { display: flex; align-items: center; gap: var(--pcs-s2); color: var(--pcs-text-2); font-size: 15px; justify-content: flex-end; white-space: nowrap; }
.cd { font-size: 96px; line-height: 1; font-weight: 300; letter-spacing: -.02em; margin: var(--pcs-s5) 0 var(--pcs-s3); font-variant-numeric: tabular-nums; white-space: nowrap; }
.cd.watch { color: var(--pcs-watch); }
.cd-label { font-size: 11px; font-weight: 500; letter-spacing: .08em; text-transform: uppercase; color: var(--pcs-watch); margin-left: var(--pcs-s3); vertical-align: middle; }
:host([data-size=tablet]) .cd { font-size: 72px; }
:host([data-size=phone]) .cd { font-size: 56px; }
.hero .stage { margin: 0 calc(-1 * var(--pcs-s6)); max-height: 300px; }
.hero-foot { display: flex; flex-wrap: wrap; gap: var(--pcs-s2) var(--pcs-s5); align-items: center; }
.pill { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 var(--pcs-s3); border-radius: var(--pcs-r-pill); background: var(--pcs-surface-2); color: var(--pcs-text-2); font-size: 13px; white-space: nowrap; }
.pill ha-icon { --mdc-icon-size: 16px; }
.side { display: flex; flex-direction: column; gap: var(--pcs-s4); }
.side .tile { padding: var(--pcs-s5); }
.side h3 { margin: var(--pcs-s2) 0 var(--pcs-s1); font-size: 18px; line-height: 24px; font-weight: 500; }
.side .big { font-size: 24px; line-height: 30px; font-variant-numeric: tabular-nums; }
.side .stage { margin: var(--pcs-s3) calc(-1 * var(--pcs-s5)) 0; }
.later { list-style: none; margin: var(--pcs-s3) 0 0; padding: 0; }
.later li button { display: flex; width: 100%; align-items: center; gap: var(--pcs-s3); padding: var(--pcs-s2) 0; background: none; border: 0; border-top: 1px solid var(--pcs-line); cursor: pointer; text-align: left; }
.later li .t { margin-left: auto; color: var(--pcs-text-2); font-variant-numeric: tabular-nums; font-size: 13px; white-space: nowrap; }

.cluster { margin-top: var(--pcs-s4); padding: var(--pcs-s5); display: grid; grid-template-columns: auto 1fr; gap: var(--pcs-s5); align-items: center; }
.cluster .sil { display: flex; }
.cluster .sil > * { width: 96px; height: 40px; object-fit: contain; margin-left: -24px; filter: var(--pcs-shadow); }
.cluster .sil > *:first-child { margin-left: 0; }
.cluster h3 { margin: 2px 0; font-size: 18px; font-weight: 500; }
.cluster .names { display: flex; flex-wrap: wrap; gap: var(--pcs-s1) var(--pcs-s4); }
.cluster .names button { background: none; border: 0; padding: 0; cursor: pointer; color: var(--pcs-text-2); font-size: 13px; }
.cluster .names button:hover { color: var(--pcs-text); }

.stats { display: grid; grid-template-columns: repeat(4, minmax(0,1fr)) 1.4fr; gap: var(--pcs-s4); margin-top: var(--pcs-s4); }
.stat { padding: var(--pcs-s4) var(--pcs-s5); }
.stat .v { font-size: 24px; line-height: 30px; margin-top: var(--pcs-s1); font-variant-numeric: tabular-nums; }
.stat .v small { font-size: 13px; color: var(--pcs-text-2); margin-left: 4px; }
.spark { display: block; width: 100%; height: 36px; margin-top: var(--pcs-s2); overflow: visible; }

.fleet { display: flex; gap: var(--pcs-s3); overflow-x: auto; scroll-snap-type: x mandatory; padding-bottom: var(--pcs-s2); }
.fleet .tile { flex: 0 0 260px; padding: var(--pcs-s4); scroll-snap-align: start; }
.fleet .tile h4 { margin: var(--pcs-s2) 0 2px; font-size: 15px; font-weight: 500; }
.fleet .thumb { width: 100%; height: 56px; margin-top: var(--pcs-s2); }
.empty-hint { padding: var(--pcs-s5); color: var(--pcs-text-2); display: flex; align-items: center; gap: var(--pcs-s4); }

.rows { display: flex; flex-direction: column; }
.row-btn { display: grid; grid-template-columns: 16px minmax(0,1.6fr) 80px minmax(0,1fr) auto; align-items: center; gap: var(--pcs-s3); min-height: 52px; padding: 0 var(--pcs-s4); border: 0; border-top: 1px solid var(--pcs-line); background: none; cursor: pointer; text-align: left; transition: background var(--pcs-t1); }
.row-btn:first-child { border-top: 0; }
.row-btn:hover { background: var(--pcs-surface-2); }
.row-btn .name { font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.row-btn .t { font-variant-numeric: tabular-nums; text-align: right; white-space: nowrap; }

@media (max-width: 1100px) { .stats { grid-template-columns: repeat(2, minmax(0,1fr)); } .stats .stat.wide { grid-column: 1 / -1; } }
:host([data-size=tablet]) .now-grid, :host([data-size=phone]) .now-grid { grid-template-columns: 1fr; }
:host([data-size=phone]) .hero { padding: var(--pcs-s5) var(--pcs-s4) var(--pcs-s4); }
:host([data-size=phone]) .hero .stage { margin: 0 calc(-1 * var(--pcs-s4)); }
:host([data-size=phone]) .hero h2 { font-size: 26px; line-height: 32px; }
:host([data-size=phone]) .hero-top { flex-direction: column; gap: var(--pcs-s2); }
:host([data-size=phone]) .hero-meta { text-align: right; }
:host([data-size=phone]) .hero-meta { text-align: left; }
.hero .where { justify-content: flex-start; }
:host([data-size=phone]) .cluster { grid-template-columns: 1fr; }
:host([data-size=phone]) .row-btn { grid-template-columns: 16px minmax(0,1fr) auto; }
:host([data-size=phone]) .row-btn .hide-phone { display: none; }

/* BERTHS --------------------------------------------------------------- */
.berths-cruise { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: var(--pcs-s4); }
.berths-cargo { display: grid; grid-template-columns: repeat(6, minmax(0,1fr)); gap: var(--pcs-s3); }
:host([data-size=tablet]) .berths-cruise { grid-template-columns: repeat(2, minmax(0,1fr)); }
:host([data-size=tablet]) .berths-cargo { grid-template-columns: repeat(4, minmax(0,1fr)); }
:host([data-size=phone]) .berths-cruise { grid-template-columns: 1fr; }
:host([data-size=phone]) .berths-cargo { grid-template-columns: repeat(2, minmax(0,1fr)); }
.berth { padding: var(--pcs-s5); display: flex; flex-direction: column; gap: var(--pcs-s3); min-height: 220px; }
.berth.vacant { background: transparent; border-style: dashed; }
:host([data-size=phone]) .berth { min-height: 0; }
:host([data-size=phone]) .berth .stage { flex: none; height: 110px; }
:host([data-size=phone]) .berth.vacant .stage { display: none; }
.berth .top { display: flex; justify-content: space-between; align-items: center; }
.berth .code { font-size: 24px; line-height: 30px; font-weight: 300; font-variant-numeric: tabular-nums; letter-spacing: .02em; }
.berth h3 { margin: 0; font-size: 18px; line-height: 24px; font-weight: 500; display: flex; align-items: center; gap: var(--pcs-s2); }
.berth .stage { margin: 0 calc(-1 * var(--pcs-s5)); flex: 1; min-height: 70px; }
.berth.small { min-height: 0; padding: var(--pcs-s3) var(--pcs-s4); gap: 6px; }
.berth.small .code { font-size: 15px; line-height: 20px; font-weight: 500; }
.berth.small h3 { font-size: 13px; line-height: 18px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: block; }
.track { height: 3px; border-radius: 3px; background: var(--pcs-surface-2); overflow: hidden; }
.track > i { display: block; height: 100%; background: var(--pcs-inport); border-radius: 3px; transform-origin: left; animation: pcs-grow var(--pcs-t4) var(--pcs-ease) both; }
@keyframes pcs-grow { from { transform: scaleX(0); } }
.prog { display: grid; grid-template-columns: auto 1fr auto; gap: var(--pcs-s3); align-items: center; font-size: 13px; color: var(--pcs-text-2); font-variant-numeric: tabular-nums; }

/* TIMELINE ------------------------------------------------------------- */
.tl-tools { display: flex; align-items: center; gap: var(--pcs-s3); flex-wrap: wrap; }
.seg { display: inline-flex; padding: 3px; border-radius: var(--pcs-r-pill); background: var(--pcs-surface-2); }
.seg button { height: 32px; padding: 0 var(--pcs-s4); border-radius: var(--pcs-r-pill); border: 0; background: none; cursor: pointer; color: var(--pcs-text-2); font-size: 13px; font-weight: 500; transition: background var(--pcs-t2), color var(--pcs-t2); }
.seg button[aria-pressed=true] { background: var(--pcs-surface); color: var(--pcs-text); box-shadow: 0 0 0 1px var(--pcs-line); }
.tl { margin-top: var(--pcs-s4); border: 1px solid var(--pcs-line); border-radius: var(--pcs-r-tile); background: var(--pcs-surface); overflow: hidden; position: relative; }
.tl-scroll { overflow-x: auto; overflow-y: hidden; position: relative; }
.tl-inner { position: relative; }
.tl-row { display: flex; height: 40px; border-top: 1px solid var(--pcs-line); position: relative; }
.tl-row.head { height: 44px; border-top: 0; }
.tl-row .lab { position: sticky; left: 0; z-index: 3; width: var(--tl-lab); flex: none; display: flex; align-items: center; padding-left: var(--pcs-s4); background: var(--pcs-surface); border-right: 1px solid var(--pcs-line); font-size: 13px; font-weight: 500; font-variant-numeric: tabular-nums; }
.tl-row .lab button { background: none; border: 0; padding: 0; cursor: pointer; font: inherit; color: var(--pcs-text-2); display: inline-flex; align-items: center; gap: 4px; }
.tl-row .lane { position: relative; flex: none; }
.tl .night { position: absolute; top: 0; bottom: 0; background: var(--pcs-night); pointer-events: none; }
.tl .daysep { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--pcs-line); pointer-events: none; }
.tl .tick { position: absolute; bottom: 6px; font-size: 11px; color: var(--pcs-text-3); transform: translateX(-50%); font-variant-numeric: tabular-nums; }
.tl .day { position: absolute; top: 6px; font-size: 11px; font-weight: 500; letter-spacing: .08em; text-transform: uppercase; color: var(--pcs-text-2); padding-left: 6px; white-space: nowrap; }
.tl .nowline { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--pcs-accent); z-index: 2; pointer-events: none; }
.tl .nowtag { position: absolute; top: 4px; transform: translateX(-50%); background: var(--pcs-accent); color: #fff; font-size: 11px; font-weight: 600; padding: 1px 8px; border-radius: var(--pcs-r-pill); z-index: 4; white-space: nowrap; font-variant-numeric: tabular-nums; }
.bar-v { position: absolute; top: 9px; height: 22px; border-radius: 4px; border: 0; padding: 0 8px; font-size: 12px; font-weight: 500; line-height: 22px; white-space: nowrap; overflow: visible; cursor: pointer; text-align: left; color: var(--pcs-bg); }
.bar-v span { display: inline-block; }
/* Keep a bar's name in view when its start is scrolled under the berth column. */
.bar-v > span:not(.out) { position: sticky; left: calc(var(--tl-lab) + 8px); }
.bar-v.in_port { background: var(--pcs-inport); }
.bar-v.confirmed { background: color-mix(in srgb, var(--pcs-accent) 70%, transparent); color: var(--pcs-text); }
.bar-v.scheduled { background: transparent; box-shadow: inset 0 0 0 1.5px var(--pcs-text-3); color: var(--pcs-text-2); }
.bar-v.departed { background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--pcs-departed) 35%, transparent) 0 6px, transparent 6px 10px); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--pcs-departed) 60%, transparent); color: var(--pcs-text-2); }
.bar-v.watch { box-shadow: inset -2px 0 0 var(--pcs-watch); }
.bar-v .out { position: absolute; left: calc(100% + 6px); color: var(--pcs-text-2); }
.bar-v.tiny span { display: none; }
.bar-v.tiny:hover span, .bar-v.tiny:focus-visible span { display: inline-block; position: absolute; left: calc(100% + 6px); color: var(--pcs-text); background: var(--pcs-surface); padding: 0 6px; border-radius: 4px; box-shadow: 0 0 0 1px var(--pcs-line); z-index: 5; }
.legend { display: flex; flex-wrap: wrap; gap: var(--pcs-s4); margin-top: var(--pcs-s3); }

/* SCHEDULE ------------------------------------------------------------- */
.controls { display: flex; flex-wrap: wrap; gap: var(--pcs-s3); align-items: center; }
.search { flex: 1 1 240px; min-width: 200px; position: relative; }
.search input { width: 100%; height: 40px; border-radius: var(--pcs-r-pill); border: 1px solid var(--pcs-line); background: var(--pcs-surface); color: var(--pcs-text); padding: 0 var(--pcs-s4) 0 40px; font: inherit; font-size: 14px; }
.search input:focus { outline: none; border-color: var(--pcs-accent); }
.search ha-icon { position: absolute; left: 12px; top: 8px; --mdc-icon-size: 20px; color: var(--pcs-text-3); }
.chips { display: flex; gap: var(--pcs-s2); flex-wrap: wrap; }
.chip { height: 32px; padding: 0 var(--pcs-s3); border-radius: var(--pcs-r-chip); border: 1px solid var(--pcs-line); background: none; cursor: pointer; font-size: 13px; color: var(--pcs-text-2); display: inline-flex; align-items: center; gap: 6px; transition: background var(--pcs-t2), color var(--pcs-t2), border-color var(--pcs-t2); }
.chip[aria-pressed=true] { background: var(--pcs-accent-soft); color: var(--pcs-text); border-color: transparent; }
.chip ha-icon { --mdc-icon-size: 16px; }
.list { margin-top: var(--pcs-s4); }
.dayhead { position: sticky; top: 72px; z-index: 1; background: var(--pcs-bg); padding: var(--pcs-s4) 0 var(--pcs-s2); }
:host([data-size=phone]) .dayhead { top: 60px; }
.sched { display: grid; grid-template-columns: 124px 72px 72px minmax(0,2fr) 64px minmax(0,1fr) 72px 40px; align-items: center; gap: var(--pcs-s3); min-height: 52px; padding: 0 var(--pcs-s4); border-top: 1px solid var(--pcs-line); cursor: pointer; background: none; border-left: 0; border-right: 0; border-bottom: 0; width: 100%; text-align: left; transition: background var(--pcs-t1); }
.group .sched:first-of-type { border-top: 0; }
.sched:hover { background: var(--pcs-surface-2); }
.sched .name { display: flex; align-items: center; gap: var(--pcs-s2); font-weight: 500; min-width: 0; }
.sched .name span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sched .t { font-variant-numeric: tabular-nums; }
.sched .c { color: var(--pcs-text-2); font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.group { background: var(--pcs-surface); border: 1px solid var(--pcs-line); border-radius: var(--pcs-r-tile); overflow: hidden; }
.star { width: 40px; height: 40px; border: 0; background: none; cursor: pointer; color: var(--pcs-text-3); display: grid; place-items: center; border-radius: 50%; }
.star:hover { color: var(--pcs-text); background: var(--pcs-surface-2); }
.star[aria-pressed=true] { color: var(--pcs-watch); }
.star.pop ha-icon { animation: pcs-pop var(--pcs-t2) var(--pcs-ease); }
@keyframes pcs-pop { 50% { transform: scale(1.2); } }
.sched-head { display: grid; grid-template-columns: 124px 72px 72px minmax(0,2fr) 64px minmax(0,1fr) 72px 40px; gap: var(--pcs-s3); padding: 0 var(--pcs-s4) var(--pcs-s2); }
:host([data-size=phone]) .sched, :host([data-size=tablet]) .sched { grid-template-columns: minmax(0,1fr) auto; grid-template-areas: "name star" "meta star"; padding: var(--pcs-s3) var(--pcs-s4); row-gap: 2px; }
:host([data-size=phone]) .sched > .wide, :host([data-size=tablet]) .sched > .wide, :host([data-size=phone]) .sched-head, :host([data-size=tablet]) .sched-head { display: none; }
:host([data-size=phone]) .sched .name, :host([data-size=tablet]) .sched .name { grid-area: name; }
:host([data-size=phone]) .sched .star, :host([data-size=tablet]) .sched .star { grid-area: star; }
.sched .narrow-meta { display: none; grid-area: meta; }
:host([data-size=phone]) .sched .narrow-meta, :host([data-size=tablet]) .sched .narrow-meta { display: flex; gap: var(--pcs-s2); align-items: center; }
.empty { text-align: center; padding: var(--pcs-s8) var(--pcs-s5); color: var(--pcs-text-2); }
.empty h3 { color: var(--pcs-text); font-weight: 400; font-size: 18px; margin: var(--pcs-s3) 0 var(--pcs-s2); }
.horizon { height: 1px; background: linear-gradient(90deg, transparent, var(--pcs-line), transparent); margin: var(--pcs-s5) auto; max-width: 480px; }

/* SHEET ---------------------------------------------------------------- */
.scrim { position: fixed; inset: 0; background: var(--pcs-scrim); z-index: 20; opacity: 0; transition: opacity var(--pcs-t3) var(--pcs-ease); }
.scrim.open { opacity: 1; }
.sheet { position: fixed; top: 0; right: 0; bottom: 0; width: min(480px, 100vw); z-index: 21; background: var(--pcs-surface); border-left: 1px solid var(--pcs-line); overflow-y: auto; transform: translateX(100%); transition: transform var(--pcs-t3) var(--pcs-ease); overscroll-behavior: contain; }
.sheet.open { transform: none; }
:host([data-size=phone]) .sheet { top: auto; left: 0; width: 100vw; height: 92vh; border-left: 0; border-top: 1px solid var(--pcs-line); border-radius: var(--pcs-r-hero) var(--pcs-r-hero) 0 0; transform: translateY(100%); }
:host([data-size=phone]) .sheet.open { transform: translateY(var(--drag, 0px)); }
.handle { display: none; width: 40px; height: 4px; border-radius: 2px; background: var(--pcs-line); margin: 10px auto 0; }
:host([data-size=phone]) .handle { display: block; }
.sheet .stage { aspect-ratio: 16/6; }
.sheet .stage img.ship { max-height: 58%; }
.sheet .body { padding: var(--pcs-s5); }
.sheet .close { position: absolute; top: var(--pcs-s3); right: var(--pcs-s3); z-index: 2; background: color-mix(in srgb, var(--pcs-surface) 70%, transparent); }
.sheet h2 { margin: 0; font-size: 34px; line-height: 40px; font-weight: 300; letter-spacing: -.01em; }
.sheet .sub { display: flex; flex-wrap: wrap; align-items: center; gap: var(--pcs-s2) var(--pcs-s3); margin-top: var(--pcs-s2); color: var(--pcs-text-2); }
.sheet .titlebar { display: flex; justify-content: space-between; align-items: flex-start; gap: var(--pcs-s4); }
.kpis { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: var(--pcs-s3); margin-top: var(--pcs-s5); }
.kpi { padding: var(--pcs-s3) var(--pcs-s4); border-radius: var(--pcs-r-tile); background: var(--pcs-surface-2); }
.kpi .v { font-size: 20px; line-height: 28px; font-variant-numeric: tabular-nums; margin-top: 2px; }
.specs { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: var(--pcs-s4); margin-top: var(--pcs-s5); }
.specs .v { margin-top: 2px; font-variant-numeric: tabular-nums; }
.visits { list-style: none; margin: var(--pcs-s2) 0 0; padding: 0; }
.visits li { display: flex; align-items: center; gap: var(--pcs-s3); padding: var(--pcs-s2) 0; border-top: 1px solid var(--pcs-line); font-size: 14px; }
.visits li .t { margin-left: auto; color: var(--pcs-text-2); font-variant-numeric: tabular-nums; font-size: 13px; }
details { margin-top: var(--pcs-s5); border-top: 1px solid var(--pcs-line); padding-top: var(--pcs-s3); }
summary { cursor: pointer; list-style: none; display: flex; align-items: center; gap: var(--pcs-s2); min-height: 40px; }
summary::-webkit-details-marker { display: none; }
summary ha-icon { --mdc-icon-size: 18px; color: var(--pcs-text-3); transition: transform var(--pcs-t2) var(--pcs-ease); }
details[open] summary ha-icon { transform: rotate(90deg); }
dl { display: grid; grid-template-columns: 140px 1fr; gap: var(--pcs-s2) var(--pcs-s3); margin: var(--pcs-s2) 0 0; font-size: 14px; }
dt { color: var(--pcs-text-3); } dd { margin: 0; }
.track-btn[aria-pressed=true] { background: var(--pcs-accent); border-color: var(--pcs-accent); color: #fff; }
.foot-note { margin-top: var(--pcs-s5); font-size: 13px; color: var(--pcs-text-3); }
.foot-note code { font-size: 12px; background: var(--pcs-surface-2); padding: 1px 6px; border-radius: 4px; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
`;

function load() {
  try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; }
}

class PcShipsPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    const saved = load();
    this._state = {
      tab: saved.tab || "now",
      seg: saved.seg || "upcoming",
      filters: { passenger: true, cargo: true, tugs: false, tracked: false, ...(saved.filters || {}) },
      zoom: saved.zoom || null,
      cargoOpen: saved.cargoOpen ?? false,
      search: "",
    };
    this._data = null;
    this._error = null;
    this._sheet = null; // vessel name (raw) or null
    this._busy = false;
    this._pending = new Set();
    this._announced = new Set();
  }

  /* ---------------------------------------------------------- HA wiring */
  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    this.dataset.theme = hass?.themes?.darkMode ? "dark" : "light";
    if (first) {
      this._renderShell();
      this._subscribe();
    }
    // Compare by value: HA hands us a new hass (and locale) object on every state change.
    const sig = [hass.locale?.language, hass.locale?.time_zone, hass.locale?.time_format, hass.config?.time_zone].join("|");
    const zoneChanged = sig !== this._localeSig;
    this._localeSig = sig;
    if (zoneChanged) this._clock = new Clock(hass);
    const menu = this.shadowRoot.querySelector("ha-menu-button");
    if (menu) { menu.hass = hass; menu.narrow = this._narrow; }
    if (zoneChanged && !first) this._renderAll();
  }
  get hass() { return this._hass; }
  set narrow(v) { this._narrow = v; const m = this.shadowRoot.querySelector("ha-menu-button"); if (m) m.narrow = v; this._renderHeaderMenu(); }
  set panel(v) { this._panel = v; }
  set route(v) { this._route = v; }

  connectedCallback() {
    this._tick1 = setInterval(() => this._tick(), 1000);
    this._tick60 = setInterval(() => this._minute(), 60000);
    this._onKey = (e) => this._key(e);
    window.addEventListener("keydown", this._onKey);
    this._ro = new ResizeObserver(([e]) => {
      const w = e.contentRect.width;
      const size = w <= 600 ? "phone" : w < 1024 ? "tablet" : "desktop";
      if (size !== this.dataset.size) {
        this.dataset.size = size;
        this._moveInk();
        if (this._state.tab === "timeline") this._renderView();
      }
    });
    this._ro.observe(this);
    this._onVis = () => { if (!document.hidden) this._tick(); };
    document.addEventListener("visibilitychange", this._onVis);
    if (this._hass && !this._unsub) this._subscribe();
  }

  disconnectedCallback() {
    clearInterval(this._tick1); clearInterval(this._tick60);
    window.removeEventListener("keydown", this._onKey);
    document.removeEventListener("visibilitychange", this._onVis);
    this._ro?.disconnect();
    if (this._unsub) { this._unsub.then?.((u) => u()).catch(() => {}); this._unsub = null; }
  }

  _subscribe() {
    if (!this._hass?.connection || this._unsub) return;
    this._unsub = this._hass.connection.subscribeMessage(
      (payload) => this._onData(payload),
      { type: "pc_ships/subscribe" },
    );
    this._unsub.catch((err) => {
      this._unsub = null;
      this._error = err?.message || "The Port Canaveral Ships integration is not loaded.";
      this._renderAll();
    });
  }

  _onData(payload) {
    if (!payload?.loaded) {
      // Entry reloading (e.g. after following a ship): keep showing the last data.
      if (!this._data) { this._notLoaded = true; this._renderAll(); }
      return;
    }
    this._notLoaded = false;
    this._error = null;
    const changed = !this._data || this._data.fetched_at !== payload.fetched_at || JSON.stringify(this._data.tracked_ships) !== JSON.stringify(payload.tracked_ships);
    this._data = hydrate(payload);
    this._pending.clear();
    this._busy = false;
    if (changed) this._renderAll();
    else this._renderHeader();
  }

  _save() {
    const { tab, seg, filters, zoom, cargoOpen } = this._state;
    try { localStorage.setItem(STORE, JSON.stringify({ tab, seg, filters, zoom, cargoOpen })); } catch { /* private mode */ }
  }

  /* -------------------------------------------------------------- shell */
  _renderShell() {
    const tabs = TABS.map((t, i) => `
      <button class="tab" role="tab" id="tab-${t.id}" data-tab="${t.id}" aria-controls="view" tabindex="-1" title="${t.label} (${i + 1})">
        <ha-icon icon="${t.icon}"></ha-icon><span>${t.label}</span>
      </button>`).join("");
    this.shadowRoot.innerHTML = `
      <style>${TOKENS_CSS}${BASE_CSS}${PANEL_CSS}</style>
      <header>
        <div class="bar">
          <div class="brand">
            <span id="menu"></span>
            <div>
              <div class="label eyebrow">Port Canaveral</div>
              <h1>Ship traffic</h1>
            </div>
          </div>
          <nav role="tablist" aria-label="Views">${tabs}<span class="ink" aria-hidden="true"></span></nav>
          <div class="live" id="live"></div>
        </div>
      </header>
      <div class="wrap"><main id="view" role="tabpanel" tabindex="-1"></main></div>
      <div id="sheet-host"></div>
      <div class="sr" aria-live="polite" id="announce"></div>`;
    this.shadowRoot.addEventListener("click", (e) => this._click(e));
    this.shadowRoot.addEventListener("input", (e) => this._input(e));
    this._renderHeaderMenu();
    this._renderAll();
  }

  _renderHeaderMenu() {
    const host = this.shadowRoot?.getElementById("menu");
    if (!host) return;
    if (this._narrow && !host.firstChild) {
      const btn = document.createElement("ha-menu-button");
      btn.hass = this._hass; btn.narrow = true;
      host.appendChild(btn);
    } else if (!this._narrow && host.firstChild) {
      host.innerHTML = "";
    }
  }

  _renderAll() {
    if (!this.shadowRoot.getElementById("view")) return;
    this._renderTabs();
    this._renderHeader();
    this._renderView();
    this._renderSheet();
  }

  _renderTabs() {
    this.shadowRoot.querySelectorAll("nav .tab").forEach((b) => {
      const on = b.dataset.tab === this._state.tab;
      b.setAttribute("aria-selected", String(on));
      b.tabIndex = on ? 0 : -1;
    });
    this.shadowRoot.getElementById("view").setAttribute("aria-labelledby", `tab-${this._state.tab}`);
    requestAnimationFrame(() => this._moveInk());
  }

  _moveInk() {
    const ink = this.shadowRoot?.querySelector("nav .ink");
    const tab = this.shadowRoot?.querySelector(`nav .tab[data-tab="${this._state.tab}"]`);
    if (!ink || !tab) return;
    ink.style.width = `${tab.offsetWidth - 24}px`;
    ink.style.transform = `translateX(${tab.offsetLeft + 12}px)`;
  }

  _renderHeader() {
    const live = this.shadowRoot.getElementById("live");
    if (!live) return;
    const d = this._data;
    const c = this._clock || new Clock(this._hass);
    let ind;
    if (this._error || (d && !d.last_update_success)) {
      ind = `<span class="ind offline"><span class="dot"></span>Offline</span>`;
    } else if (!d?.fetchedAt) {
      ind = `<span class="ind idle"><span class="dot"></span>Connecting</span>`;
    } else {
      const age = (Date.now() - d.fetchedAt) / 60000;
      const ago = relative(d.fetchedAt - Date.now());
      if (age < LIVE_MIN) ind = `<span class="ind live-on"><span class="dot"></span>Live · ${ago}</span>`;
      else if (age < STALE_MIN) ind = `<span class="ind idle"><span class="dot"></span>Updated ${ago}</span>`;
      else ind = `<span class="ind stale"><span class="dot"></span>Stale · ${ago}</span>`;
    }
    live.innerHTML = `
      <div class="row">${ind}
        <button class="iconbtn${this._busy ? " busy" : ""}" data-action="refresh" aria-label="Refresh schedule" title="Refresh">
          <ha-icon icon="mdi:refresh"></ha-icon>
        </button>
      </div>
      <div class="zone">Times in ${esc(c.abbr())} · ${esc(c.zone)}</div>`;
  }

  /* -------------------------------------------------------------- views */
  _renderView() {
    const view = this.shadowRoot.getElementById("view");
    if (!view) return;
    const now = Date.now();
    let html;
    if (this._error && !this._data) html = this._viewError();
    else if (this._notLoaded && !this._data) html = this._viewNotLoaded();
    else if (!this._data) html = this._viewSkeleton();
    else {
      const banner = this._data.last_update_success ? "" : this._banner();
      html = banner + ({
        now: () => this._viewNow(now),
        berths: () => this._viewBerths(now),
        timeline: () => this._viewTimeline(now),
        schedule: () => this._viewSchedule(now),
      }[this._state.tab] || (() => ""))();
    }
    view.innerHTML = html;
    wireImages(view);
    if (this._state.tab === "timeline" && this._data) this._scrollTimeline(false);
    if (this._state.tab === "schedule" && this._data) this._renderList();
    this._tick();
  }

  _banner() {
    const c = this._clock;
    const from = this._data?.fetchedAt ? ` · showing data from ${esc(c.when(this._data.fetchedAt))}` : "";
    return `<div class="banner" role="alert"><ha-icon icon="mdi:alert-circle-outline"></ha-icon>
      <span>Schedule unavailable${from}</span>
      <button class="btn" data-action="refresh">Retry</button></div>`;
  }

  _viewSkeleton() {
    return `<div class="now-grid">
      <div class="tile hero" aria-busy="true">
        <div class="skeleton" style="width:140px;height:14px"></div>
        <div class="skeleton" style="width:60%;height:36px;margin-top:12px"></div>
        <div class="cd muted">T−--:--:--</div>
        <div class="skeleton" style="aspect-ratio:16/5;border-radius:12px"></div>
      </div>
      <div class="side">${'<div class="tile" style="padding:24px"><div class="skeleton" style="height:120px"></div></div>'.repeat(2)}</div>
    </div>`;
  }

  _viewError() {
    return `<div class="empty"><ha-icon icon="mdi:lan-disconnect"></ha-icon>
      <h3>Port Canaveral Ships is not available</h3>
      <p>${esc(this._error)}</p>
      <a class="btn" href="/config/integrations/integration/pc_ships">Open the integration</a></div>`;
  }

  _viewNotLoaded() {
    return `<div class="empty"><ha-icon icon="mdi:ferry"></ha-icon>
      <h3>Waiting for the port schedule</h3>
      <p>The integration is starting or reloading.</p>
      <a class="btn" href="/config/integrations/integration/pc_ships">Integration settings</a></div>`;
  }

  /* NOW */
  _viewNow(now) {
    const { visits, images } = this._data;
    const c = this._clock;
    const dep = nextDeparture(visits, now, (v) => isPassenger(v) && v.departure - now < 36 * 3600000)
      || nextDeparture(visits, now);
    const arrivals = visits
      .filter((v) => !v.is_tug && isUpcoming(v) && v.arrival && v.arrival >= now)
      .sort((a, b) => a.arrival - b.arrival);
    const arr = arrivals[0];
    const cluster = sailAwayCluster(visits, now);
    const st = stats(visits, c, new Date(now));
    const soon = departingSoon(visits, now);

    const hero = dep ? `
      <div class="tile hero fade-in" role="button" tabindex="0" data-open="${esc(dep.vessel)}" aria-label="${esc(this._aria(dep))}">
        <div class="hero-top">
          <div>
            <div class="label">Next departure</div>
            <h2>${esc(dep.name)}</h2>
          </div>
          <div class="hero-meta">
            ${statusPill(dep, now)}
            <div class="where" style="margin-top:8px">${flagImg(dep)} ${esc(dep.flag || "")} · ${esc(dep.berth)}</div>
          </div>
        </div>
        <div class="cd" data-cd="${dep.departure.getTime()}" data-status="${esc(dep.status)}" data-hero="1">${countdown(dep.departure - now)}</div>
        <div class="meta">Departs ${esc(c.when(dep.departure))}${dep.operation ? ` · ${esc(dep.operation)}` : ""}${dep.loa_ft ? ` · ${fmtInt(dep.loa_ft, c.lang)} ft` : ""}</div>
        ${stage(dep, images, "16/5")}
        <div class="hero-foot">
          ${isNightSailing(this._hass, c, dep.departure) ? `<span class="pill"><ha-icon icon="mdi:weather-night"></ha-icon>Night sailing</span>` : ""}
          ${isPassenger(dep) ? `<span class="pill" title="Estimated: departure plus ${JETTY_OFFSET_MIN} minutes"><ha-icon icon="mdi:binoculars"></ha-icon>Jetty Park ≈ ${esc(c.time(new Date(dep.departure.getTime() + JETTY_OFFSET_MIN * 60000)))} (est.)</span>` : ""}
          ${dep.status === "In Port" && dep.arrival ? `<span class="pill"><ha-icon icon="mdi:anchor"></ha-icon>Alongside since ${esc(c.when(dep.arrival))}</span>`
            : dep.arrival ? `<span class="pill"><ha-icon icon="mdi:clock-in"></ha-icon>Arrives ${esc(c.when(dep.arrival))}</span>` : ""}
        </div>
      </div>` : `
      <div class="tile hero"><div class="label">Next departure</div>
        <h2>No departures scheduled</h2>
        <p class="meta">${arr ? `Next arrival: ${esc(arr.name)} · ${esc(c.when(arr.arrival))}` : "The schedule has no upcoming visits."}</p>
        ${stage(null, images)}
      </div>`;

    const later = arrivals.slice(1, 5).map((v) => `
      <li><button data-open="${esc(v.vessel)}" aria-label="${esc(this._aria(v))}">${glyph(v, now)}<span>${esc(v.name)}</span>
        <span class="t">${esc(v.berth)} · ${esc(c.when(v.arrival))}</span></button></li>`).join("");

    const side = `
      <div class="side">
        <button class="tile fade-in" ${arr ? `data-open="${esc(arr.vessel)}" aria-label="${esc(this._aria(arr))}"` : "disabled"}>
          <div class="label">Next arrival</div>
          ${arr ? `
            <h3>${esc(arr.name)}</h3>
            <div class="meta">${statusPill(arr, now)} · ${esc(arr.berth)}</div>
            <div class="big" style="margin-top:12px">${esc(c.when(arr.arrival))}</div>
            <div class="meta">${relative(arr.arrival - now)}</div>
            ${stage(arr, images, "16/6")}` : `<p class="meta">Nothing due in the published window.</p>`}
        </button>
        ${later ? `<div class="tile"><div class="label">Then</div><ul class="later">${later}</ul></div>` : ""}
      </div>`;

    const clusterHtml = cluster ? `
      <section class="tile cluster fade-in" aria-label="Sail-away cluster">
        <div class="sil">${cluster.slice(0, 4).map((v) => shipImg(v, images, "thumb")).join("")}</div>
        <div>
          <div class="label" style="color:var(--pcs-watch)">Sail-away</div>
          <h3>${cluster.length} cruise ships leave ${esc(c.time(cluster[0].departure))}–${esc(c.time(cluster[cluster.length - 1].departure))}${c.isToday(cluster[0].departure) ? "" : ` · ${esc(c.day(cluster[0].departure))}`}</h3>
          <div class="meta">Best from Jetty Park ${esc(c.time(new Date(cluster[0].departure.getTime() + (JETTY_OFFSET_MIN - 5) * 60000)))}–${esc(c.time(new Date(cluster[cluster.length - 1].departure.getTime() + (JETTY_OFFSET_MIN + 20) * 60000)))} (est.)</div>
          <div class="names" style="margin-top:8px">${cluster.map((v) => `<button data-open="${esc(v.vessel)}">${esc(v.name)} ${esc(c.time(v.departure))}</button>`).join("")}</div>
        </div>
      </section>` : "";

    const max = Math.max(1, ...st.series.map((s) => s.count));
    const W = 160, H = 32;
    const pts = st.series.map((s, i) => [i * (W / (st.series.length - 1)), H - (s.count / max) * (H - 4) - 2]);
    const ti = st.series.findIndex((s) => s.today);
    const path = (arr2) => arr2.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("");
    const spark = `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img">
      <title>Arrivals and departures per day: ${st.series.map((s) => `${c.weekday(s.date)} ${s.count}`).join(", ")}</title>
      <path d="${path(pts.slice(0, ti + 1))}" fill="none" stroke="var(--pcs-text-3)" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
      <path d="${path(pts.slice(Math.max(ti, 0)))}" fill="none" stroke="var(--pcs-accent)" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
      ${ti >= 0 ? `<line x1="${pts[ti][0]}" x2="${pts[ti][0]}" y1="0" y2="${H}" stroke="var(--pcs-line)" vector-effect="non-scaling-stroke"/><circle cx="${pts[ti][0]}" cy="${pts[ti][1]}" r="2.5" fill="var(--pcs-accent)"/>` : ""}
    </svg>`;
    const statsHtml = `
      <section class="stats" aria-label="Port statistics">
        <div class="tile stat"><div class="label">In port</div><div class="v">${st.inPort}</div></div>
        <div class="tile stat"><div class="label">Arrivals today</div><div class="v">${st.arrivalsToday}</div></div>
        <div class="tile stat"><div class="label">Departures today</div><div class="v">${st.departuresToday}</div></div>
        <div class="tile stat"><div class="label">Busiest · ${esc(st.busiest ? c.weekday(st.busiest.date) : "—")}</div><div class="v">${st.busiest?.count ?? 0}<small>moves</small></div></div>
        <div class="tile stat wide"><div class="label">14 days · arrivals + departures</div>${spark}</div>
      </section>`;

    const fleet = this._fleetHtml(now);
    const soonHtml = soon.length ? `
      <div class="section-h"><h2 class="label">Departing within 2 hours</h2></div>
      <div class="tile rows">${soon.map((v) => this._rowHtml(v, now, "departure")).join("")}</div>` : "";

    return `<div class="now-grid">${hero}${side}</div>${clusterHtml}${statsHtml}${fleet}${soonHtml}`;
  }

  _fleetHtml(now) {
    const { visits, images, tracked } = this._data;
    const c = this._clock;
    const head = `<div class="section-h"><h2 class="label">Your fleet ★</h2>${tracked.size ? `<span class="meta">${tracked.size} followed</span>` : ""}</div>`;
    if (!tracked.size) {
      return `${head}<div class="tile empty-hint"><ha-icon icon="mdi:star-outline"></ha-icon>
        <span>Star a ship to follow it. Each followed ship gets its own device with status, berth and arrival and departure times you can use in automations.</span>
        <button class="btn" data-tab-go="schedule" style="margin-left:auto">Browse ships</button></div>`;
    }
    const cards = [...tracked].map((name) => {
      const mine = visits.filter((v) => v.vessel.toUpperCase() === name);
      const cur = mine.find((v) => v.status === "In Port")
        || mine.filter((v) => isUpcoming(v)).sort((a, b) => (a.arrival || 0) - (b.arrival || 0))[0]
        || mine.filter((v) => v.status === "Departed").sort((a, b) => (b.departure || 0) - (a.departure || 0))[0];
      const v = cur || { vessel: name, name: titleCase(name), status: null };
      let line = "Not in the published schedule";
      let cd = "";
      if (cur?.status === "In Port" && cur.departure) { line = `${cur.berth} · departs ${c.when(cur.departure)}`; cd = `<div class="num" data-cd="${cur.departure.getTime()}" data-status="In Port">${countdown(cur.departure - now)}</div>`; }
      else if (cur && isUpcoming(cur) && cur.arrival) { line = `${cur.berth} · arrives ${c.when(cur.arrival)}`; cd = `<div class="meta">${relative(cur.arrival - now)}</div>`; }
      else if (cur?.status === "Departed" && cur.departure) { line = `Last left ${c.when(cur.departure)}`; }
      return `<button class="tile" data-open="${esc(name)}">
        ${cur ? statusPill(cur, now) : `<span class="status"><span class="glyph scheduled"></span>Not scheduled</span>`}
        <h4>${esc(v.name)}</h4><div class="meta">${esc(line)}</div>${cd}
        ${shipImg(v, images, "thumb")}
      </button>`;
    }).join("");
    return `${head}<div class="fleet">${cards}</div>`;
  }

  _rowHtml(v, now, which = "departure") {
    const c = this._clock;
    const t = v[which];
    return `<button class="row-btn" data-open="${esc(v.vessel)}" aria-label="${esc(this._aria(v))}">
      ${glyph(v, now)}
      <span class="name">${flagImg(v)} ${esc(v.name)}</span>
      <span class="meta hide-phone">${esc(v.berth)}</span>
      <span class="meta hide-phone">${esc(c.when(t))}</span>
      <span class="t" data-cd="${t ? t.getTime() : ""}" data-status="${esc(v.status)}">${t ? countdown(t - now) : ""}</span>
    </button>`;
  }

  /* BERTHS */
  _viewBerths(now) {
    const { visits, images, berths } = this._data;
    const c = this._clock;
    const tile = (code, small) => {
      const here = visits.find((v) => v.berth === code && v.status === "In Port" && !v.is_tug);
      const next = visits.filter((v) => v.berth === code && isUpcoming(v) && v.arrival && v.arrival >= now && !v.is_tug)
        .sort((a, b) => a.arrival - b.arrival)[0];
      if (!here) {
        return `<button class="tile berth vacant${small ? " small" : ""}" ${next ? `data-open="${esc(next.vessel)}"` : "disabled"}
          aria-label="${esc(`${code} vacant${next ? `, next ${next.name} ${c.when(next.arrival)}` : ""}`)}">
          <div class="top"><span class="code">${esc(code)}</span><span class="label">Vacant</span></div>
          ${next ? `<div class="meta">Next: ${esc(next.name)} · ${esc(c.when(next.arrival))}</div>` : `<div class="meta muted">Nothing scheduled</div>`}
        </button>`;
      }
      const a = here.arrival?.getTime(), d = here.departure?.getTime();
      const pct = a && d && d > a ? Math.min(1, Math.max(0, (now - a) / (d - a))) : 0;
      const prog = `<div class="prog"><span>${esc(c.time(here.arrival))}</span>
        <div class="track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct * 100)}" aria-label="Time alongside"><i style="width:${(pct * 100).toFixed(1)}%"></i></div>
        <span>${esc(c.time(here.departure))}</span></div>`;
      if (small) {
        return `<button class="tile berth small" data-open="${esc(here.vessel)}" aria-label="${esc(this._aria(here))}">
          <div class="top"><span class="code">${esc(code)}</span>${glyph(here, now)}</div>
          <h3>${esc(here.name)}</h3>
          <div class="meta">${esc(here.cargo_type || "")}</div>
          <div class="track"><i style="width:${(pct * 100).toFixed(1)}%"></i></div>
        </button>`;
      }
      return `<button class="tile berth" data-open="${esc(here.vessel)}" aria-label="${esc(this._aria(here))}">
        <div class="top"><span class="code">${esc(code)}</span>${statusPill(here, now)}</div>
        <h3>${flagImg(here)} ${esc(here.name)}</h3>
        ${stage(here, images, "16/5")}
        ${prog}
        <div class="meta">Alongside ${esc(duration(now - (a || now)))} · <span class="num" data-cd="${d || ""}" data-status="In Port">${d ? countdown(d - now) : ""}</span></div>
      </button>`;
    };
    const occupiedCruise = berths.cruise.filter((b) => visits.some((v) => v.berth === b && v.status === "In Port")).length;
    const cargoSeen = berths.cargo.filter((b) => visits.some((v) => v.berth === b));
    const north = cargoSeen.filter((b) => b.startsWith("N"));
    const south = cargoSeen.filter((b) => b.startsWith("S"));
    return `
      <div class="section-h" style="margin-top:0"><h2 class="label">Cruise terminals</h2><span class="meta">${occupiedCruise} of ${berths.cruise.length} occupied</span></div>
      <div class="berths-cruise">${berths.cruise.map((b) => tile(b, false)).join("")}</div>
      ${occupiedCruise === 0 ? `<div class="empty" style="padding:24px"><div class="horizon"></div>No cruise ships alongside right now</div>` : ""}
      ${north.length ? `<div class="section-h"><h2 class="label">North cargo berths</h2></div><div class="berths-cargo">${north.map((b) => tile(b, true)).join("")}</div>` : ""}
      ${south.length ? `<div class="section-h"><h2 class="label">South cargo berths</h2></div><div class="berths-cargo">${south.map((b) => tile(b, true)).join("")}</div>` : ""}
      <p class="foot-note">Tug and barge units are left off the board. Status comes from the port; a ship stays “in port” until the port marks it departed.</p>`;
  }

  /* TIMELINE */
  _zoomKey() {
    return this._state.zoom || (this.dataset.size === "phone" ? "24h" : "72h");
  }

  _viewTimeline(now) {
    const { visits, berths } = this._data;
    const c = this._clock;
    const z = ZOOMS[this._zoomKey()];
    const hour = 3600000;
    const from = Math.floor((now - 6 * hour) / hour) * hour;
    const to = from + (z.hours + 6) * hour;
    const pph = z.pph;
    const lab = this.dataset.size === "phone" ? 64 : 96;
    const W = Math.round(((to - from) / hour) * pph);
    const x = (t) => ((t - from) / hour) * pph;

    const inWin = (v) => {
      const s = (v.arrival || v.departure)?.getTime();
      const e = (v.departure || v.arrival)?.getTime();
      return s && e && e > from && s < to;
    };
    const rowsFor = (codes) => codes.map((code) => {
      const bars = visits.filter((v) => v.berth === code && !v.is_tug && inWin(v)).map((v) => {
        const s = Math.max(from, (v.arrival || v.departure).getTime());
        const e = Math.min(to, (v.departure || new Date(v.arrival.getTime() + hour)).getTime());
        const left = x(s), width = Math.max(6, x(e) - left);
        const fits = width > v.name.length * 7.5 + 16;
        const tiny = this._zoomKey() === "7d" && !fits;
        const watch = v.departure && v.status !== "Departed" && v.departure - now <= WATCH_MS && v.departure > now;
        return `<button class="bar-v ${statusKey(v.status)}${watch ? " watch" : ""}${tiny ? " tiny" : ""}" style="left:${left.toFixed(1)}px;width:${width.toFixed(1)}px"
          data-open="${esc(v.vessel)}" aria-label="${esc(this._aria(v))}" title="${esc(`${v.name} · ${c.when(v.arrival)} → ${c.when(v.departure)}`)}">
          ${fits || tiny ? `<span>${esc(v.name)}</span>` : `<span class="out">${esc(v.name)}</span>`}</button>`;
      }).join("");
      return `<div class="tl-row"><div class="lab">${esc(code)}</div><div class="lane" style="width:${W}px">${bars}</div></div>`;
    }).join("");

    // axis
    const step = z.hours <= 24 ? 3 : z.hours <= 72 ? 6 : 12;
    let ticks = "", days = "", seps = "";
    for (let t = from; t <= to; t += hour) {
      const d = new Date(t);
      const mins = c.minutesOfDay(d);
      if (mins === 0) {
        seps += `<div class="daysep" style="left:${x(t)}px"></div>`;
        days += `<div class="day" style="left:${x(t)}px">${esc(c.day(d))}</div>`;
      } else if ((mins / 60) % step === 0) ticks += `<div class="tick" style="left:${x(t)}px">${esc(c.time(d))}</div>`;
    }
    if (c.minutesOfDay(new Date(from)) > 0) days = `<div class="day" style="left:0">${esc(c.day(new Date(from)))}</div>` + days;
    const nightBands = nights(this._hass, c, from, to).map(([s, e]) => `<div class="night" style="left:${x(s)}px;width:${x(e) - x(s)}px"></div>`).join("");
    const cargoUsed = berths.cargo.filter((b) => visits.some((v) => v.berth === b && inWin(v) && !v.is_tug));
    const open = this._state.cargoOpen;

    return `
      <div class="tl-tools">
        <div class="seg" role="group" aria-label="Zoom">${Object.keys(ZOOMS).map((k) => `<button data-zoom="${k}" aria-pressed="${k === this._zoomKey()}">${k.toUpperCase()}</button>`).join("")}</div>
        <button class="btn" data-action="now"><ha-icon icon="mdi:crosshairs-gps"></ha-icon>Now</button>
        <span class="meta" style="margin-left:auto">Shaded bands are night. Bars run from arrival to departure.</span>
      </div>
      <div class="tl" style="--tl-lab:${lab}px">
        <div class="tl-scroll" id="tl-scroll">
          <div class="tl-inner" style="width:${W + lab}px">
            <div style="position:absolute;left:${lab}px;top:0;bottom:0;width:${W}px;pointer-events:none">${nightBands}${seps}</div>
            <div class="tl-row head"><div class="lab"></div><div class="lane" style="width:${W}px">${seps}${days}${ticks}
              <div class="nowtag" style="left:${x(now)}px">${esc(c.time(new Date(now)))}</div></div></div>
            ${rowsFor(berths.cruise)}
            ${cargoUsed.length ? `<div class="tl-row"><div class="lab"><button data-action="cargo" aria-expanded="${open}"><ha-icon icon="mdi:chevron-${open ? "down" : "right"}" style="--mdc-icon-size:16px"></ha-icon>Cargo</button></div><div class="lane" style="width:${W}px"></div></div>
              ${open ? rowsFor(cargoUsed) : ""}` : ""}
            <div class="nowline" style="left:${lab + x(now)}px"></div>
          </div>
        </div>
      </div>
      <div class="legend meta">
        <span class="status in_port"><span class="glyph in_port"></span>In port</span>
        <span class="status confirmed"><span class="glyph confirmed"></span>Confirmed</span>
        <span class="status"><span class="glyph scheduled"></span>Scheduled</span>
        <span class="status"><span class="glyph departed"></span>Departed</span>
        <span class="status"><span class="glyph in_port watch"></span>Departs within 2h</span>
      </div>`;
  }

  _scrollTimeline(smooth) {
    const sc = this.shadowRoot.getElementById("tl-scroll");
    if (!sc) return;
    const z = ZOOMS[this._zoomKey()];
    let left = Math.max(0, 6 * z.pph - 120 + (Date.now() % 3600000) / 3600000 * z.pph);
    // A small offset would only clip the first day label; start at the window edge instead.
    if (left < 160) left = 0;
    sc.scrollTo({ left, behavior: smooth ? "smooth" : "auto" });
  }

  /* SCHEDULE */
  _viewSchedule() {
    const s = this._state;
    const seg = [["upcoming", "Upcoming"], ["in_port", "In port"], ["departed", "Departed"]];
    const chip = (k, label, icon) => `<button class="chip" data-filter="${k}" aria-pressed="${s.filters[k]}"><ha-icon icon="${icon}"></ha-icon>${label}</button>`;
    return `
      <div class="controls">
        <div class="seg" role="group" aria-label="Which ships">${seg.map(([k, l]) => `<button data-seg="${k}" aria-pressed="${s.seg === k}">${l}</button>`).join("")}</div>
        <label class="search"><ha-icon icon="mdi:magnify"></ha-icon><span class="sr">Search ships</span>
          <input id="search" type="search" placeholder="Search ship, berth, flag or cargo  ( / )" value="${esc(s.search)}" autocomplete="off"></label>
        <div class="chips">
          ${chip("passenger", "Passenger", "mdi:ferry")}${chip("cargo", "Cargo", "mdi:package-variant")}${chip("tugs", "Tugs", "mdi:tugboat")}${chip("tracked", "Followed", "mdi:star")}
        </div>
      </div>
      <div class="list" id="list"></div>`;
  }

  _renderList() {
    const list = this.shadowRoot.getElementById("list");
    if (!list || !this._data) return;
    const { visits, tracked } = this._data;
    const s = this._state;
    const c = this._clock;
    const now = Date.now();
    const q = s.search.trim().toLowerCase();
    const segMatch = { upcoming: isUpcoming, in_port: (v) => v.status === "In Port", departed: (v) => v.status === "Departed" }[s.seg];
    const rows = visits.filter((v) => {
      if (!segMatch(v)) return false;
      if (v.is_tug && !s.filters.tugs) return false;
      if (!v.is_tug && isPassenger(v) && !s.filters.passenger) return false;
      if (!v.is_tug && !isPassenger(v) && !s.filters.cargo) return false;
      if (s.filters.tracked && !tracked.has(v.vessel.toUpperCase())) return false;
      if (q && ![v.vessel, v.berth, v.flag, v.cargo_type, v.operation, v.agent].some((f) => String(f || "").toLowerCase().includes(q))) return false;
      return true;
    });
    const key = s.seg === "upcoming" ? "arrival" : "departure";
    rows.sort((a, b) => s.seg === "departed" ? (b[key] || 0) - (a[key] || 0) : (a[key] || Infinity) - (b[key] || Infinity));
    if (!rows.length) {
      list.innerHTML = `<div class="empty"><h3>No ships match</h3><p>Try another search or filter.</p><button class="btn" data-action="clear">Clear filters</button></div>`;
      return;
    }
    const groups = new Map();
    for (const v of rows) {
      const t = v[key];
      const k = t ? c.dayKey(t) : "—";
      if (!groups.has(k)) groups.set(k, { date: t, items: [] });
      groups.get(k).items.push(v);
    }
    const today = c.dayKey(new Date());
    const tomorrow = c.dayKey(new Date(now + 86400000));
    const yesterday = c.dayKey(new Date(now - 86400000));
    const head = `<div class="sched-head label"><span>Status</span><span>Arrive</span><span>Depart</span><span>Ship</span><span>Berth</span><span>Cargo</span><span>Length</span><span></span></div>`;
    list.innerHTML = [...groups.entries()].map(([k, g]) => {
      const rel = k === today ? "Today · " : k === tomorrow ? "Tomorrow · " : k === yesterday ? "Yesterday · " : "";
      return `<div class="dayhead label">${esc(rel)}${esc(g.date ? c.day(g.date) : "Date not published")} · ${g.items.length}</div>
        ${head}
        <div class="group">${g.items.map((v) => this._schedRow(v, now)).join("")}</div>`;
    }).join("");
  }

  _schedRow(v, now) {
    const c = this._clock;
    const isT = this._data.tracked.has(v.vessel.toUpperCase());
    const pending = this._pending.has(v.vessel.toUpperCase());
    const canTrack = this._hass?.user?.is_admin;
    return `<div class="sched" role="button" tabindex="0" data-open="${esc(v.vessel)}" aria-label="${esc(this._aria(v))}">
      <span class="wide">${statusPill(v, now)}</span>
      <span class="t wide">${esc(v.arrival ? c.time(v.arrival) : "—")}</span>
      <span class="t wide">${esc(v.departure ? c.time(v.departure) : "—")}</span>
      <span class="name">${flagImg(v)}<span>${esc(v.name)}</span></span>
      <span class="wide num">${esc(v.berth)}</span>
      <span class="c wide">${esc(v.cargo_type || "")}</span>
      <span class="c wide num">${v.loa_ft ? `${fmtInt(v.loa_ft, c.lang)} ft` : ""}</span>
      <span class="narrow-meta meta">${glyph(v, now)} ${esc(v.berth)} · ${esc(v.arrival ? c.time(v.arrival) : "—")} → ${esc(v.departure ? c.time(v.departure) : "—")} · ${esc(v.vessel_class)}</span>
      ${canTrack ? `<button class="star${pending ? " pop" : ""}" data-track="${esc(v.vessel)}" aria-pressed="${isT}" aria-label="${isT ? "Unfollow" : "Follow"} ${esc(v.name)}" title="${isT ? "Following" : "Follow"}">
        <ha-icon icon="${isT ? "mdi:star" : "mdi:star-outline"}"></ha-icon></button>` : `<span></span>`}
    </div>`;
  }

  /* SHEET */
  _renderSheet() {
    const host = this.shadowRoot.getElementById("sheet-host");
    if (!host) return;
    if (!this._sheet || !this._data) {
      if (host.firstChild) {
        host.querySelector(".sheet")?.classList.remove("open");
        host.querySelector(".scrim")?.classList.remove("open");
        setTimeout(() => { if (!this._sheet) host.innerHTML = ""; }, 320);
      }
      return;
    }
    const now = Date.now();
    const c = this._clock;
    const name = this._sheet;
    const { visits, images, tracked } = this._data;
    const mine = visits.filter((v) => v.vessel.toUpperCase() === name.toUpperCase())
      .sort((a, b) => (a.arrival || a.departure || 0) - (b.arrival || b.departure || 0));
    const cur = mine.find((v) => v.status === "In Port") || mine.find((v) => isUpcoming(v)) || mine[mine.length - 1];
    if (!cur) { this._sheet = null; this._renderSheet(); return; }
    const isT = tracked.has(cur.vessel.toUpperCase());
    const canTrack = this._hass?.user?.is_admin;
    let k1, k2, k3;
    if (cur.status === "In Port") {
      k1 = ["Arrived", c.when(cur.arrival)]; k2 = ["Departs", c.when(cur.departure)]; k3 = ["Alongside", duration(now - (cur.arrival || now))];
    } else if (isUpcoming(cur)) {
      k1 = ["Arrives", c.when(cur.arrival)]; k2 = ["Departs", c.when(cur.departure)]; k3 = ["Arrives in", relative(cur.arrival - now).replace(/^in /, "")];
    } else {
      k1 = ["Arrived", c.when(cur.arrival)]; k2 = ["Departed", c.when(cur.departure)]; k3 = ["Stayed", cur.arrival && cur.departure ? duration(cur.departure - cur.arrival) : "—"];
    }
    const draft = cur.arrival_draft_ft || cur.departure_draft_ft
      ? `${cur.arrival_draft_ft ?? "—"} → ${cur.departure_draft_ft ?? "—"} ft` : "—";
    const visitsList = mine.map((v) => `<li>${glyph(v, now)}<span>${esc(statusLabel(v.status))}</span><span class="muted">${esc(v.berth)}</span>
      <span class="t">${esc(c.when(v.arrival))} → ${esc(c.when(v.departure))}</span></li>`).join("");
    const services = [["Pilot", cur.pilot], ["Tugs", cur.tug], ["Agent", cur.agent], ["Terminal security", cur.security], ["Terminal address", cur.address]]
      .filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("");

    const wasOpen = host.querySelector(".sheet.open");
    host.innerHTML = `
      <div class="scrim${wasOpen ? " open" : ""}" data-action="close"></div>
      <div class="sheet${wasOpen ? " open" : ""}" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <div class="handle" aria-hidden="true"></div>
        <button class="iconbtn close" data-action="close" aria-label="Close"><ha-icon icon="mdi:close"></ha-icon></button>
        ${stage(cur, images, "16/6")}
        <div class="body">
          <div class="titlebar">
            <h2 id="sheet-title">${esc(cur.name)}</h2>
            ${canTrack ? `<button class="btn track-btn" data-track="${esc(cur.vessel)}" aria-pressed="${isT}"><ha-icon icon="${isT ? "mdi:star" : "mdi:star-outline"}"></ha-icon>${isT ? "Following" : "Follow"}</button>` : ""}
          </div>
          <div class="sub">${flagImg(cur)}<span>${esc(cur.flag || "Flag not published")}</span><span>·</span><span>${esc(cur.vessel_class)}</span>${cur.operation ? `<span>·</span><span>${esc(cur.operation)}</span>` : ""}</div>
          <div class="sub">${statusPill(cur, now)}<span class="num">${esc(cur.berth)}</span></div>
          <div class="kpis">
            <div class="kpi"><div class="label">${k1[0]}</div><div class="v">${esc(k1[1])}</div></div>
            <div class="kpi"><div class="label">${k2[0]}</div><div class="v">${esc(k2[1])}</div></div>
            <div class="kpi"><div class="label">${k3[0]}</div><div class="v">${esc(k3[1])}</div></div>
          </div>
          ${cur.status !== "Departed" && cur.departure ? `<div class="cd" style="font-size:48px;margin:24px 0 0" data-cd="${cur.departure.getTime()}" data-status="${esc(cur.status)}">${countdown(cur.departure - now)}</div><div class="meta">until departure</div>` : ""}
          <div class="specs">
            <div><div class="label">Length overall</div><div class="v">${cur.loa_ft ? `${fmtInt(cur.loa_ft, c.lang)} ft · ${fmtInt(ftToM(cur.loa_ft), c.lang)} m` : "—"}</div></div>
            <div><div class="label">Draft</div><div class="v">${esc(draft)}</div></div>
            <div><div class="label">Cargo</div><div class="v">${esc(cur.cargo_type || "—")}</div></div>
            <div><div class="label">Visits published</div><div class="v">${mine.length}</div></div>
          </div>
          <div class="section-h" style="margin-top:24px"><h3 class="label">Visits in the schedule window</h3></div>
          <ul class="visits">${visitsList}</ul>
          ${services ? `<details><summary><ha-icon icon="mdi:chevron-right"></ha-icon><span class="label">Port services</span></summary><dl>${services}</dl></details>` : ""}
          <p class="foot-note">${isT ? `Following: this ship has its own device in Home Assistant.` : canTrack ? `Follow this ship to get a device with its status, berth and times for automations.` : ""}
            Every visit is also on the <code>Ship schedule</code> calendar.</p>
        </div>
      </div>`;
    wireImages(host);
    this._wireDrag(host.querySelector(".sheet"));
    if (!wasOpen) {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        host.querySelector(".sheet")?.classList.add("open");
        host.querySelector(".scrim")?.classList.add("open");
        host.querySelector(".close")?.focus({ preventScroll: true });
      }));
    }
    this._tick();
  }

  _wireDrag(sheet) {
    if (!sheet) return;
    let y0 = null;
    sheet.addEventListener("touchstart", (e) => { if (sheet.scrollTop <= 0) y0 = e.touches[0].clientY; }, { passive: true });
    sheet.addEventListener("touchmove", (e) => {
      if (y0 == null) return;
      const dy = Math.max(0, e.touches[0].clientY - y0);
      sheet.style.setProperty("--drag", `${dy}px`);
      sheet.style.transition = "none";
    }, { passive: true });
    sheet.addEventListener("touchend", () => {
      if (y0 == null) return;
      const dy = parseFloat(sheet.style.getPropertyValue("--drag")) || 0;
      sheet.style.transition = ""; sheet.style.setProperty("--drag", "0px");
      y0 = null;
      if (dy > sheet.offsetHeight * 0.3) this._closeSheet();
    });
  }

  _openSheet(name, opener) {
    this._opener = opener || this.shadowRoot.activeElement;
    this._sheet = name;
    this._renderSheet();
  }

  _closeSheet() {
    this._sheet = null;
    this._renderSheet();
    this._opener?.focus?.({ preventScroll: true });
  }

  /* ------------------------------------------------------------ events */
  _click(e) {
    const t = e.target.closest("button, [data-open], [data-action], a");
    if (!t) return;
    if (t.dataset.track !== undefined && t.dataset.track) { e.stopPropagation(); this._toggleTrack(t.dataset.track, t); return; }
    if (t.dataset.tab) { this._setTab(t.dataset.tab); return; }
    if (t.dataset.tabGo) { this._setTab(t.dataset.tabGo); return; }
    if (t.dataset.zoom) { this._state.zoom = t.dataset.zoom; this._save(); this._renderView(); return; }
    if (t.dataset.seg) { this._state.seg = t.dataset.seg; this._save(); this._renderView(); return; }
    if (t.dataset.filter) { const k = t.dataset.filter; this._state.filters[k] = !this._state.filters[k]; t.setAttribute("aria-pressed", String(this._state.filters[k])); this._save(); this._renderList(); return; }
    const action = t.dataset.action;
    if (action === "refresh") return this._refresh();
    if (action === "close") return this._closeSheet();
    if (action === "now") return this._scrollTimeline(true);
    if (action === "cargo") { this._state.cargoOpen = !this._state.cargoOpen; this._save(); const sc = this.shadowRoot.getElementById("tl-scroll")?.scrollLeft; this._renderView(); const s2 = this.shadowRoot.getElementById("tl-scroll"); if (s2 && sc != null) s2.scrollLeft = sc; return; }
    if (action === "clear") { this._state.search = ""; Object.assign(this._state.filters, { passenger: true, cargo: true, tugs: false, tracked: false }); this._save(); this._renderView(); return; }
    if (t.dataset.open) { this._openSheet(t.dataset.open, t); }
  }

  _input(e) {
    if (e.target.id === "search") { this._state.search = e.target.value; this._renderList(); }
  }

  _key(e) {
    if (!this.isConnected || !this.getClientRects().length) return;
    const path = e.composedPath();
    const typing = path.some((n) => n instanceof HTMLElement && (n.tagName === "INPUT" || n.tagName === "TEXTAREA" || n.isContentEditable));
    if (e.key === "Escape") {
      if (this._sheet) { e.preventDefault(); this._closeSheet(); return; }
      if (typing && e.target) { this._state.search = ""; const i = this.shadowRoot.getElementById("search"); if (i) { i.value = ""; this._renderList(); } }
      return;
    }
    if (this._sheet && e.key === "Tab") return this._trapFocus(e);
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "/" && !this._sheet) {
      e.preventDefault();
      if (this._state.tab !== "schedule") this._setTab("schedule");
      requestAnimationFrame(() => this.shadowRoot.getElementById("search")?.focus());
      return;
    }
    if (!this._sheet && /^[1-4]$/.test(e.key)) { this._setTab(TABS[Number(e.key) - 1].id); return; }
    const inTabs = path.some((n) => n?.getAttribute?.("role") === "tablist");
    if (inTabs && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
      const i = TABS.findIndex((x) => x.id === this._state.tab);
      const n = TABS[(i + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length];
      this._setTab(n.id);
      this.shadowRoot.querySelector(`nav .tab[data-tab="${n.id}"]`)?.focus();
      return;
    }
    if (this._state.tab === "timeline" && (e.key === "+" || e.key === "=" || e.key === "-")) {
      const keys = Object.keys(ZOOMS);
      const i = keys.indexOf(this._zoomKey());
      const j = Math.min(keys.length - 1, Math.max(0, i + (e.key === "-" ? 1 : -1)));
      this._state.zoom = keys[j]; this._save(); this._renderView();
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      const el = path.find((n) => n?.dataset?.open && n.getAttribute?.("role") === "button");
      if (el) { e.preventDefault(); this._openSheet(el.dataset.open, el); }
    }
  }

  _trapFocus(e) {
    const sheet = this.shadowRoot.querySelector(".sheet");
    if (!sheet) return;
    const f = [...sheet.querySelectorAll("button, [href], summary, [tabindex]:not([tabindex='-1'])")].filter((x) => !x.disabled);
    if (!f.length) return;
    const active = this.shadowRoot.activeElement;
    if (e.shiftKey && (active === f[0] || !sheet.contains(active))) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && (active === f[f.length - 1] || !sheet.contains(active))) { e.preventDefault(); f[0].focus(); }
  }

  _setTab(tab) {
    if (this._state.tab === tab) return;
    this._state.tab = tab;
    this._save();
    this._renderTabs();
    this._renderView();
    this.shadowRoot.getElementById("view").scrollIntoView?.({ block: "nearest" });
  }

  async _refresh() {
    if (this._busy || !this._hass) return;
    this._busy = true; this._renderHeader();
    try {
      await this._hass.callWS({ type: "pc_ships/refresh" });
    } catch (err) {
      this._toast(`Refresh failed: ${err?.message || err}`);
    } finally {
      this._busy = false; this._renderHeader();
    }
  }

  async _toggleTrack(vessel, btn) {
    const key = vessel.toUpperCase();
    const tracked = this._data.tracked;
    const want = !tracked.has(key);
    // Optimistic: flip now, roll back on error.
    if (want) tracked.add(key); else tracked.delete(key);
    this._pending.add(key);
    btn?.classList.add("pop");
    this._refreshTrackButtons(key, want);
    try {
      await this._hass.callWS({ type: "pc_ships/set_tracked", ship: vessel, tracked: want });
      this._toast(want ? `Following ${titleCase(vessel)} · 5 entities added` : `Stopped following ${titleCase(vessel)}`);
    } catch (err) {
      if (want) tracked.delete(key); else tracked.add(key);
      this._refreshTrackButtons(key, !want);
      this._toast(`Could not update: ${err?.message || err}`);
    } finally {
      this._pending.delete(key);
    }
  }

  _refreshTrackButtons(key, on) {
    this.shadowRoot.querySelectorAll("[data-track]").forEach((b) => {
      if (b.dataset.track.toUpperCase() !== key) return;
      b.setAttribute("aria-pressed", String(on));
      const icon = b.querySelector("ha-icon");
      if (icon) icon.setAttribute("icon", on ? "mdi:star" : "mdi:star-outline");
      if (b.classList.contains("track-btn")) b.lastChild.textContent = on ? "Following" : "Follow";
    });
  }

  _toast(message) {
    this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message }, bubbles: true, composed: true }));
  }

  /* ------------------------------------------------------------- timers */
  _tick() {
    if (document.hidden || !this.shadowRoot) return;
    const now = Date.now();
    this.shadowRoot.querySelectorAll("[data-cd]").forEach((el) => {
      const t = Number(el.dataset.cd);
      if (!t) return;
      const ms = t - now;
      const awaiting = ms < 0 && el.dataset.status === "In Port";
      const text = countdown(ms);
      if (el.dataset.hero) {
        el.classList.toggle("watch", ms <= 600000);
        el.innerHTML = `${text}${awaiting ? `<span class="cd-label">Awaiting sail</span>` : ""}`;
        this._announce(t, ms);
      } else if (el.textContent !== text) {
        el.textContent = text;
      }
    });
  }

  _announce(t, ms) {
    const mins = Math.round(ms / 60000);
    for (const mark of [60, 30, 10, 1]) {
      const id = `${t}:${mark}`;
      if (mins === mark && !this._announced.has(id)) {
        this._announced.add(id);
        const el = this.shadowRoot.getElementById("announce");
        if (el) el.textContent = `Next departure in ${mark} minute${mark === 1 ? "" : "s"}`;
      }
    }
  }

  _minute() {
    if (document.hidden) return;
    this._renderHeader();
    const focusedSearch = this.shadowRoot.activeElement?.id === "search";
    if (this._state.tab === "schedule") { if (!focusedSearch) this._renderList(); return; }
    const sc = this.shadowRoot.getElementById("tl-scroll")?.scrollLeft;
    const y = window.scrollY;
    this._renderView();
    const s2 = this.shadowRoot.getElementById("tl-scroll");
    if (s2 && sc != null) s2.scrollLeft = sc;
    window.scrollTo(0, y);
  }

  _aria(v) {
    const c = this._clock;
    return `${v.name}, ${statusLabel(v.status)} at ${v.berth}, ${v.arrival ? `arrival ${c.when(v.arrival)}` : ""}${v.departure ? `, departure ${c.when(v.departure)}` : ""}`;
  }
}

// A new version can load while an old page is open; the first definition wins until reload.
if (!customElements.get("pc-ships-panel")) customElements.define("pc-ships-panel", PcShipsPanel);
