# Changelog

Versions use calendar numbering from 2026.12.0 on (`YEAR.MONTH.PATCH`). Releases before that
used 0.x numbering.

## 2026.12.5 (2026-12-23)

### Fixed

- Unfollowing a ship now removes its device. Before, the device and its sensors stayed behind as
  *unavailable*. The same goes for berth sensors and ranked sensors you turn off. Leftovers from
  earlier versions are cleaned up at the first start.
- If the port's page comes back without any ships, or without the columns that matter, it now counts
  as a failed update. Before, every berth showed *Vacant*. The panel keeps the last good schedule.
- **Visit** on the Port Canaveral Ships device opened a missing page. It now opens the port's ship
  schedule.
- The diagnostics file says why the last update failed.

### Changed

- The Marketplace listing no longer has a country, so people who set theirs to something other than
  the US can find it too.

### Documentation

- README sections on troubleshooting, known limits and removing the integration.

### Development

- Tests for a changed, empty or unreachable port page, for options that shrink and for the panel's
  commands. Type annotations tidied.

## 2026.12.4 (2026-12-22)

### Added

- Images of 21 cargo ships that showed a drawn silhouette before: **Algoma Integrity**,
  **Armia Krajowa**, **Bahama Spirit**, **BBC Kolding**, **BBC Ukraine**, **GO Searcher**,
  **Golden State**, **Hatteras Trader**, **Independence**, **Marlon**, **Mia Grace**,
  **Ocean Trader**, **Pacific Diva**, **Paleisgracht**, **Saga Frontier**, **The Whale Orca**,
  **Thor Future**, **TG Addyson Marie / BG Nosat 1219** (the tug only),
  **TG Baltimore / BG EMI 1850**, **TG Bluefin / BG Penn No. 80** and
  **TG Polaris / BG Clean Canaveral**.

### Fixed

- **Joker** and **Pitt Island** showed their former names and old paint. Both now show the ships
  as they are today.
- **TG Freeport / BG Chemical Transporter** no longer has sky, water and a patrol boat in its
  image.
- **TG Nancy Peterkin / BG Kirby 185-01** now shows the barge as well as the tug.
- **Ikebana**, **JNS Sea**, **Saga Fjord**, **Sunray**, **Tenro Maru** and **Torm Singapore** are
  now shown from the side, or close to it, instead of at an angle.

### Documentation

- README screenshot of a ship without a photo retaken, as Paleisgracht now has one.

## 2026.12.3 (2026-12-21)

### Fixed

- Four ships showed a photo of a different ship, and now show their own:
  - **Carnival Freedom** (was Carnival Liberty)
  - **Odyssey of the Seas** (was Anthem of the Seas)
  - **Adventure of the Seas** (was Voyager of the Seas)
  - **Berge Galdhøpiggen** (was a ship named Newchang)
- **Voyager of the Seas** has a sharper image, and the name on its hull no longer reads backwards.

### Documentation

- README screenshots retaken with the new images of Carnival Glory, Utopia of the Seas and
  Norwegian Getaway.

## 2026.12.2 (2026-12-21)

### Added

- Images of **Star of the Seas**, **Harmony of the Seas**, **MSC Grandiosa**, **Celebrity Apex**
  and **Norwegian Getaway**, which showed a drawn silhouette before.

### Fixed

- **Carnival Glory** showed a photo of its sister ship Carnival Liberty. It now shows Carnival
  Glory in its current colors.
- **Utopia of the Seas** showed a different class of ship, photographed at an angle. It now shows
  the right ship from the side.

The seven new images share one style: a straight side view, bow facing right.

## 2026.12.1 (2026-12-20)

### Added

- Photos of **Sky Princess** and **Explorer of the Seas**.

### Removed

- Four ship images nothing used (`default.png`, `layberth.png`, `lumber.png` and
  `CARNIVALFREEDOMA.png`).

### Fixed

- Nine ship images faced left (Algoma Victory, Astro Polaris, Berge Galdhøpiggen, Indiana, JNS
  Sea, Utopia of the Seas, and the tugs Crosby Trojan, Freeport and Nancy Peterkin). Every ship
  now faces right, and names and logos painted on the hulls still read the right way round. A
  stray mark beside Astro Polaris is gone.
- Timeline: a ship's name no longer slides out of view when its bar starts before the visible
  window, and the first day label is no longer cut off.
- Calendar events and followed-ship device names are capitalized the same way as in the panel
  ("Star of the Seas", "MSC Seashore" instead of "Star Of The Seas", "Msc Seashore").
- The options dialog called ranked sensors by their old name, "slot sensors".

### Documentation

- README rebuilt around screenshots of every part of the integration: the panel's views, ship
  details with photo and silhouette, light and dark themes, phone layout, a followed ship's
  device, the calendar, the card, the ready-made dashboard and the options.
- Guidance for adding your own ship photos (size, crop, bow facing right).
- A Support section with GitHub Sponsors and Buy Me a Coffee links.

### Development

- Tests pin `habluetooth` to the version Home Assistant 2026.12.2 uses; a newer release broke
  its test fixtures.

## 2026.12.0 (2026-12-17)

A rewrite of the whole integration for current Home Assistant (2025.8 or later; tested on
2026.12). It is a clean break from the 0.x dashboard; see [Upgrading](#upgrading-from-0x) below.

### Fixed

- **Wrong times.** The port publishes Eastern time, but 0.x read it as if it were in Home
  Assistant's own time zone, so anyone outside Eastern time saw arrivals and departures shifted
  by hours (in Central time a 04:00 arrival showed as 10:00). Times are now read as
  America/New_York, with daylight saving, and shown in the time zone set in your Home Assistant
  profile.
- **Options could not be saved.** On current Home Assistant the Configure dialog failed with a
  server error, because 0.x set `config_entry` on the options flow, which Home Assistant no longer
  allows. Options now save and apply immediately.
- **Blocking network calls.** 0.x fetched the schedule with `requests` through
  `asyncio.get_event_loop()`, which blocks a worker thread and is deprecated. The schedule is now
  read with Home Assistant's own web client, with a timeout, and parsed off the event loop.
- **Setup needed a silent restart.** The 0.x dashboard was written straight into Home Assistant's
  storage and appeared only after an unprompted restart. Nothing needs a restart now.
- Network failures now show as an unreachable service and retry, instead of leaving sensors with
  stale values.
- Options saved as empty by earlier versions fall back to defaults instead of breaking setup.

### Added

- **Port Canaveral panel** in the sidebar, designed for desktop, tablet and phone, in light and
  dark themes:
  - *Now*: countdown to the next sailing, the next arrival, the afternoon sail-away window with a
    Jetty Park viewing estimate, a night-sailing badge, today's counts, a 14 day activity chart and
    your followed ships.
  - *Berths*: each cruise terminal and cargo berth with the ship alongside, time in port and who
    is next.
  - *Timeline*: berth use over 24 hours, 72 hours or 7 days, with night shading and a "now" line.
  - *Schedule*: search, Passenger, Cargo, Tug and Followed filters, and Upcoming, In port and
    Departed views grouped by day.
  - Ship details: photo, flag, length, draft, countdown, every visit in the schedule window and
    port services (pilot, tug, agent).
  - Follow or unfollow a ship from the panel with the ☆ (admins).
  - Live updates, a refresh button, keyboard shortcuts (1–4, `/`, Esc) and reduced-motion
    support.
- **Drawn silhouettes for ships without a photo.** Cruise ships, cargo ships and tugs each get a
  silhouette scaled to the ship's length, with its initials and length, instead of a generic
  picture.
- **Followed ships.** Pick ships in the options (the list is filled from the schedule) and each
  becomes a device with status, berth, next arrival and next departure sensors, an in-port binary
  sensor and the ship's photo as its picture.
- **Berth sensors** for chosen cruise terminals and cargo berths: the ship alongside or *Vacant*,
  with the next ship in the attributes.
- **Port summary sensors**: ships in port, arrivals today, departures today, next arrival and
  next departure (timestamps).
- **Calendar** of every visit, from arrival to departure.
- **Dashboard card** (`custom:pc-ships-card`) with next departure, in port and followed ship modes
  and a visual editor. It is loaded automatically; there is no resource to add.
- **Dashboard strategy** (`custom:pc-ships`) that builds a complete dashboard from your entities.
- **Your own ship photos** in `www/images/user/`, which are kept when the integration updates.
- Diagnostics download, entity icons and translations.
- Repair notice after upgrading, explaining that the old *PC Ships* dashboard can be deleted.
- Tests (pytest with Home Assistant's test framework) and linting in CI.

### Changed

- **Ranked sensors** (*In port 1*, *Confirmed 2*, ...) are optional and off for new setups. An
  empty one is *unknown* instead of `No Data`.
- Visit attributes: `arrival_date`, `arrival_time`, `departure_date` and `departure_time` are
  replaced by ISO 8601 `arrival` and `departure`; `is_tug_boat` is now `is_tug`; `length_ft`,
  `draft_ft` and `image_key` are new; `last_updated` and the slot bookkeeping attributes are gone.
- Options are grouped: followed ships, vessel classes, berth sensors, panel and refresh interval
  first, ranked sensors in a collapsed section. The refresh interval is 15 to 240 minutes.
- Entities use Home Assistant's current naming, so names follow your language and devices are
  grouped under *Port Canaveral Ships* and each followed ship.
- Built on current Home Assistant patterns: `entry.runtime_data`, typed config entries,
  `native_value`, time zone aware timestamps, a coordinator tied to its config entry,
  `OptionsFlowWithReload`, and websocket commands for the panel.
- Only one Port Canaveral Ships entry can be set up.

### Removed

- The *PC Ships* storage dashboard and its Button Card and Card Mod requirements.
- `requests` as a dependency. `beautifulsoup4` is no longer pinned to one version.
- `info.json`, the `quality_scale` manifest key and the old example dashboard YAML.

### Marketplace and packaging

- Ready for the Home Assistant Marketplace: each GitHub release gets a `pc_ships.zip`, which is
  what the Marketplace installs and counts downloads of. A workflow builds and attaches the zip
  and checks the tag matches the manifest version.
- Brand images (`icon`, `logo`, and dark variants at 1x and 2x) are served from
  `custom_components/pc_ships/brand/`.
- The manifest declares `integration_type: service`, `categories`, `connectivity`, and the
  frontend, panel and websocket dependencies.
- hassfest and Marketplace validation, ruff and pytest run on every push.

### Upgrading from 0.x

Your options carry over and the entry is migrated automatically. Then:

1. Delete the old *PC Ships* dashboard under **Settings > Dashboards** (a repair reminds you).
2. Remove Button Card and Card Mod if nothing else uses them.
3. Update any automations or templates that read `arrival_time`, `departure_time`,
   `arrival_date`, `departure_date`, `is_tug_boat` or the `No Data` state.

## 0.2.6 (2026-07-28)

- Brand icon and logo served locally from `custom_components/pc_ships/brand/` (Home Assistant
  2026.3 and later).
- Reactivated the HACS and hassfest workflows, which GitHub had turned off after months without
  activity.
- Fixed manifest and `hacs.json` problems the workflows found: declared the `http` dependency,
  removed an invalid `homeassistant` key and the `domains` key, and sorted manifest keys.

## 0.2.0 to 0.2.5 (2026-06-07)

- Added the *PC Ships* dashboard, installed automatically and shown in the sidebar after a
  restart, with ships grouped by status, ship pictures and flags (needs Button Card and Card Mod).
- Served ship pictures and country flags from the integration, and added the `flag_code`
  (ISO 3166-1 alpha-2) attribute.
- 0.2.1 to 0.2.4: fixes for registering static files and creating the dashboard on Home Assistant
  2025.x.
- 0.2.5: README rewritten for the dashboard.

## 0.1.8 (2025-06-05)

- Fixed an invalid `info.json`.
- Removed an unused coordinator import.

## 0.1.6 to 0.1.7b (2025-05-27 to 2025-06-05)

- Added `country: US` to `hacs.json`.
- README clarifications.

## 0.1.3 to 0.1.5 (2025-03-17 to 2025-03-18)

- Corrected the domain to `pc_ships` (it was `port_canaveral_ships` in places) and the version
  references.

## 0.1.0 to 0.1.2 (2025-02-15 to 2025-03-17)

- First release: sensors for ships by status (In Port, Confirmed, Scheduled, Departed) read from
  the Port Canaveral vessel schedule, with a configurable number of sensors per status, vessel
  class filter and refresh interval.
- Set up through the UI and installable from HACS.
- README with attribute tables and a map of the port.
