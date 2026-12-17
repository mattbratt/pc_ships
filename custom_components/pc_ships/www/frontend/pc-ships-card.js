// Port Canaveral Ships – Lovelace card, card picker entry and dashboard strategy.
// Loaded on every dashboard by the integration (frontend.add_extra_js_url), so
// users never add a resource by hand.
import {
  TOKENS_CSS, BASE_CSS, esc, titleCase, Clock, countdown, relative, statusPill, glyph, stage, wireImages,
  flagImg, hydrate, nextDeparture, inPort, isPassenger, isUpcoming, PANEL_PATH, VERSION,
} from "./pcs-core.js";

const MODES = ["next-departure", "in-port", "tracked-ship"];

const CARD_CSS = `
:host { display: block; height: 100%; }
ha-card { height: 100%; min-height: 100%; background: var(--pcs-surface); color: var(--pcs-text); border-radius: var(--ha-card-border-radius, 12px); overflow: hidden; container-type: inline-size; cursor: pointer; border: 1px solid var(--pcs-line); }
.in { padding: 16px 20px; display: flex; flex-direction: column; gap: 6px; height: 100%; }
.top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
h2 { margin: 0; font-size: 18px; line-height: 24px; font-weight: 500; }
.cd { font-size: 34px; line-height: 1; font-weight: 300; letter-spacing: -.02em; font-variant-numeric: tabular-nums; white-space: nowrap; }
.cd.watch { color: var(--pcs-watch); }
.foot { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; color: var(--pcs-text-2); font-size: 13px; }
.stage { margin: 0 -20px; display: none; max-height: 150px; }
.split { display: block; }
@container (max-width: 220px) { .cd { font-size: 26px; } .foot { flex-direction: column; gap: 0; } h2 { font-size: 15px; } }
@container (min-width: 300px) { .stage { display: flex; } .cd { font-size: 48px; } }
@container (min-width: 500px) {
  .split { display: grid; grid-template-columns: 55% 1fr; gap: 16px; align-items: center; }
  .split .stage { margin: 0 0 0 -20px; aspect-ratio: 16/7 !important; }
}
ul { list-style: none; margin: 4px 0 0; padding: 0; }
li { display: grid; grid-template-columns: 14px minmax(0,1fr) auto auto; gap: 10px; align-items: center; min-height: 36px; border-top: 1px solid var(--pcs-line); font-size: 14px; }
li:first-child { border-top: 0; }
li .n { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 500; }
li .b, li .t { color: var(--pcs-text-2); font-variant-numeric: tabular-nums; font-size: 13px; white-space: nowrap; }
.empty { color: var(--pcs-text-2); padding: 8px 0; }
.warn { color: var(--pcs-danger); font-size: 13px; }
`;

class PcShipsCard extends HTMLElement {
  static getStubConfig() { return { mode: "next-departure" }; }

  static getConfigForm() {
    return {
      schema: [
        { name: "mode", required: true, selector: { select: { mode: "dropdown", options: [
          { value: "next-departure", label: "Next departure" },
          { value: "in-port", label: "Ships in port" },
          { value: "tracked-ship", label: "One ship" },
        ] } } },
        { name: "ship", selector: { text: {} } },
        { name: "passenger_only", selector: { boolean: {} } },
        { name: "show_photo", selector: { boolean: {} } },
        { name: "max_rows", selector: { number: { min: 1, max: 12, mode: "box" } } },
      ],
      computeLabel: (s) => ({ mode: "Show", ship: "Ship name (for One ship)", passenger_only: "Cruise ships only", show_photo: "Show ship photo", max_rows: "Rows (Ships in port)" }[s.name]),
    };
  }

  setConfig(config) {
    if (config.mode && !MODES.includes(config.mode)) throw new Error(`mode must be one of ${MODES.join(", ")}`);
    if (config.mode === "tracked-ship" && !config.ship) throw new Error("Set 'ship' for mode tracked-ship");
    this._config = { mode: "next-departure", show_photo: true, max_rows: 5, passenger_only: false, ...config };
    this._render();
  }

  getCardSize() { return this._config?.mode === "in-port" ? 5 : 4; }
  getGridOptions() {
    // "auto": the card sizes itself, so the countdown is never clipped.
    return { columns: 6, rows: "auto", min_columns: 3 };
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    this.dataset.theme = hass?.themes?.darkMode ? "dark" : "light";
    const sig = [hass.locale?.language, hass.locale?.time_zone, hass.locale?.time_format, hass.config?.time_zone].join("|");
    if (sig !== this._localeSig) { this._localeSig = sig; this._clock = new Clock(hass); if (this._data) this._render(); }
    if (first) this._subscribe();
  }

  connectedCallback() {
    this._timer = setInterval(() => this._tick(), 1000);
    if (this._hass && !this._unsub) this._subscribe();
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    if (this._unsub) { this._unsub.then((u) => u()).catch(() => {}); this._unsub = null; }
  }

  _subscribe() {
    if (!this._hass?.connection || this._unsub || !this.isConnected) return;
    this._unsub = this._hass.connection.subscribeMessage((p) => {
      if (!p?.loaded) { if (!this._data) { this._error = "Waiting for Port Canaveral Ships…"; this._render(); } return; }
      this._error = null;
      this._data = hydrate(p);
      this._render();
    }, { type: "pc_ships/subscribe" });
    this._unsub.catch((e) => { this._unsub = null; this._error = e?.message || "Port Canaveral Ships is not set up"; this._render(); });
  }

  _render() {
    if (!this._config) return;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("click", () => this._open());
    }
    const body = this._error && !this._data ? `<div class="in"><div class="warn">${esc(this._error)}</div></div>`
      : !this._data ? `<div class="in"><div class="skeleton" style="height:18px;width:50%"></div><div class="skeleton" style="height:40px;width:70%;margin-top:8px"></div></div>`
      : this._config.mode === "in-port" ? this._inPort()
      : this._config.mode === "tracked-ship" ? this._ship()
      : this._next();
    this.shadowRoot.innerHTML = `<style>${TOKENS_CSS}${BASE_CSS}${CARD_CSS}</style><ha-card>${body}</ha-card>`;
    wireImages(this.shadowRoot);
    this._tick();
  }

  _filter() {
    return this._config.passenger_only ? (v) => isPassenger(v) : () => true;
  }

  _next() {
    const now = Date.now();
    const c = this._clock;
    const v = nextDeparture(this._data.visits, now, this._filter());
    if (!v) return `<div class="in"><div class="label">Next departure</div><div class="empty">No departures in the published schedule.</div></div>`;
    return this._hero(v, "Next departure", now, c);
  }

  _hero(v, label, now, c) {
    const showPhoto = this._config.show_photo;
    const leaving = v.status !== "Departed" && v.departure;
    return `<div class="in">
      <div class="top"><span class="label">${esc(label)}</span>${statusPill(v, now)}</div>
      <div class="split">
        ${showPhoto ? stage(v, this._data.images, "16/5") : ""}
        <div>
          <h2>${esc(v.name)}</h2>
          <div class="meta">${flagImg(v)} ${esc(v.berth)}${v.operation ? ` · ${esc(v.operation)}` : ""}</div>
          ${leaving ? `<div class="cd" data-cd="${v.departure.getTime()}" data-status="${esc(v.status)}" style="margin-top:8px">${countdown(v.departure - now)}</div>
          <div class="foot"><span>Departs ${esc(c.when(v.departure))}</span><span>${esc(c.abbr())}</span></div>`
          : isUpcoming(v) && v.arrival ? `<div class="foot" style="margin-top:8px"><span>Arrives ${esc(c.when(v.arrival))}</span><span>${relative(v.arrival - now)}</span></div>`
          : v.departure ? `<div class="foot" style="margin-top:8px"><span>Left ${esc(c.when(v.departure))}</span></div>` : ""}
        </div>
      </div>
    </div>`;
  }

  _inPort() {
    const now = Date.now();
    const c = this._clock;
    const f = this._filter();
    const ships = inPort(this._data.visits).filter((v) => f(v) && !v.is_tug).slice(0, this._config.max_rows);
    const rows = ships.map((v) => `<li>${glyph(v, now)}<span class="n">${esc(v.name)}</span><span class="b">${esc(v.berth)}</span>
      <span class="t" ${v.departure && v.departure - now < 86400000 ? `data-cd="${v.departure.getTime()}" data-status="In Port"` : ""}>${v.departure ? (v.departure - now < 86400000 ? countdown(v.departure - now) : esc(c.when(v.departure))) : ""}</span></li>`).join("");
    return `<div class="in"><div class="top"><span class="label">In port</span><span class="meta">${ships.length} ship${ships.length === 1 ? "" : "s"}</span></div>
      ${rows ? `<ul>${rows}</ul>` : `<div class="empty">No ships alongside.</div>`}</div>`;
  }

  _ship() {
    const now = Date.now();
    const name = String(this._config.ship).trim().toUpperCase().replace(/\s+/g, " ");
    const mine = this._data.visits.filter((v) => v.vessel.toUpperCase() === name);
    const v = mine.find((x) => x.status === "In Port")
      || mine.filter(isUpcoming).sort((a, b) => (a.arrival || 0) - (b.arrival || 0))[0]
      || mine.sort((a, b) => (b.departure || 0) - (a.departure || 0))[0];
    if (!v) return `<div class="in"><div class="label">${esc(titleCase(name))}</div><div class="empty">Not in the published schedule.</div></div>`;
    const label = v.status === "In Port" ? "In port now" : isUpcoming(v) ? "Next visit" : "Last visit";
    return this._hero(v, label, now, this._clock);
  }

  _tick() {
    if (!this.shadowRoot || document.hidden) return;
    const now = Date.now();
    this.shadowRoot.querySelectorAll("[data-cd]").forEach((el) => {
      const ms = Number(el.dataset.cd) - now;
      el.textContent = countdown(ms);
      if (el.classList.contains("cd")) el.classList.toggle("watch", ms <= 600000);
    });
  }

  _open() {
    if (this._editMode()) return;
    history.pushState(null, "", PANEL_PATH);
    window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
  }

  _editMode() {
    // Do not navigate away while the dashboard is being edited.
    return Boolean(this.closest?.("hui-card-options") || this.parentElement?.closest?.("[edit-mode]"));
  }
}

if (!customElements.get("pc-ships-card")) customElements.define("pc-ships-card", PcShipsCard);

/* ------------------------------------------------- card picker + strategy */

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "pc-ships-card")) {
  window.customCards.push({
    type: "pc-ships-card",
    name: "Port Canaveral Ships",
    description: "Next departure countdown, ships in port, or one followed ship.",
    preview: true,
    documentationURL: "https://github.com/mattbratt/pc_ships",
  });
}

/** Dashboard strategy: Settings → Dashboards → Add dashboard → Port Canaveral. */
class PcShipsDashboardStrategy extends HTMLElement {
  static async generate(config, hass) {
    const ents = Object.values(hass.entities || {}).filter((e) => e.platform === "pc_ships" && !e.hidden);
    const byKey = (suffix) => ents.find((e) => e.entity_id.endsWith(suffix))?.entity_id;
    const summary = [["_ships_in_port", "In port"], ["_arrivals_today", "Arrivals today"], ["_departures_today", "Departures today"],
      ["_next_arrival", "Next arrival"], ["_next_departure", "Next departure"]]
      .map(([suffix, name]) => ({ entity: byKey(suffix), name })).filter((x) => x.entity);
    const calendar = ents.find((e) => e.entity_id.startsWith("calendar."))?.entity_id;
    // Followed ships: their status sensor is the only pc_ships enum sensor.
    const shipStatus = ents.filter((e) => e.entity_id.startsWith("sensor.") && hass.states[e.entity_id]?.attributes?.device_class === "enum");
    const shipCards = shipStatus.map((e) => {
      const name = hass.states[e.entity_id]?.attributes?.vessel;
      return name ? { type: "custom:pc-ships-card", mode: "tracked-ship", ship: name } : null;
    }).filter(Boolean);
    const sections = [
      { type: "grid", cards: [
        { type: "heading", heading: "Port Canaveral", icon: "mdi:ferry" },
        { type: "custom:pc-ships-card", mode: "next-departure", passenger_only: true, grid_options: { columns: 12 } },
        { type: "custom:pc-ships-card", mode: "in-port", grid_options: { columns: 12 } },
      ] },
      { type: "grid", cards: [
        { type: "heading", heading: "At a glance", icon: "mdi:chart-box-outline" },
        ...summary.map(({ entity, name }) => ({ type: "tile", entity, name, grid_options: { columns: 6 } })),
        ...(calendar ? [{ type: "calendar", entities: [calendar], initial_view: "listWeek", grid_options: { columns: 12, rows: 6 } }] : []),
      ] },
    ];
    if (shipCards.length) sections.push({ type: "grid", cards: [{ type: "heading", heading: "Your fleet", icon: "mdi:star" }, ...shipCards] });
    return {
      title: "Port Canaveral",
      views: [{ title: "Port", path: "port", icon: "mdi:ferry", type: "sections", max_columns: 3, sections }],
    };
  }
}
if (!customElements.get("ll-strategy-dashboard-pc-ships")) {
  customElements.define("ll-strategy-dashboard-pc-ships", PcShipsDashboardStrategy);
}
window.customStrategies = window.customStrategies || [];
if (!window.customStrategies.some((s) => s.type === "pc-ships")) {
  window.customStrategies.push({
    type: "pc-ships",
    strategyType: "dashboard",
    name: "Port Canaveral",
    description: "Countdowns, ships in port, port stats and your followed ships.",
    documentationURL: "https://github.com/mattbratt/pc_ships",
  });
}

console.info(`%c PORT CANAVERAL SHIPS %c ${VERSION} `, "background:#0A62D0;color:#fff;font-weight:600", "background:#121418;color:#fff");
