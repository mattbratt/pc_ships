<div align="center">
  <img src="custom_components/pc_ships/brand/icon.png" alt="" width="96">
  <h1>Port Canaveral Ships</h1>
  <p><strong>Live cruise and cargo traffic at Port Canaveral, Florida, in Home Assistant.</strong></p>

  <a href="https://github.com/mattbratt/pc_ships/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/mattbratt/pc_ships?style=flat-square"></a>
  <img alt="Downloads" src="https://img.shields.io/github/downloads/mattbratt/pc_ships/total?style=flat-square">
  <img alt="Home Assistant 2025.8 or later" src="https://img.shields.io/badge/Home%20Assistant-2025.8%2B-blue?style=flat-square">
</div>

<br>

<p align="center">
  <img src="images/screenshots/hero.png" alt="The Port Canaveral panel in Home Assistant on desktop and phone: Sky Princess departs in 24 minutes, the next arrival is Norwegian Getaway, and four cruise ships leave between 3:30 and 4:15 PM.">
</p>

Port Canaveral is one of the busiest cruise ports in the world. This integration reads the port's
public vessel schedule and brings it into Home Assistant:

- 🛳️ **A Port Canaveral panel** in the sidebar: live countdowns, a berth board, a timeline and the
  full schedule. Nothing extra to install.
- ⭐ **Follow any ship.** Each one becomes a device with its status, berth, arrival and departure
  times, ready for automations.
- ⚓ **Berth and port sensors**: who is at each terminal, how many ships are in, what's next.
- 📅 **A calendar** of every visit.
- 🧩 **A dashboard card** and **a ready-made dashboard** for your own dashboards.
- 🕒 **Correct times in your time zone.** The port publishes Eastern time; you see your own.

## A tour

### Now

The next sailing, counted down to the second, with the ship's photo, flag and berth. Beside it are
the next arrival and the ones after. The **sail-away** card groups the afternoon departures and
estimates the best viewing window from Jetty Park. A ring marks a ship that leaves within two
hours, and a *Night sailing* badge marks a departure after dark.

### Berths

Every cruise terminal and cargo berth at a glance: who is alongside, since when, how long until
they sail, and who is next at an empty berth.

<p align="center"><img src="images/screenshots/berths.png" alt="The Berths view: five of six cruise terminals occupied by Utopia of the Seas, Carnival Glory, Explorer of the Seas, Sky Princess and Disney Wish, each with a progress bar from arrival to departure, and the cargo berths below."></p>

### Timeline

Berth use over 24 hours, 72 hours or 7 days, with night shading and a "now" line. Cargo berths fold
away until you want them.

<p align="center"><img src="images/screenshots/timeline.png" alt="The Timeline view: bars for each ship at each cruise terminal across three days, with a blue line at 11:20 AM."></p>

### Schedule

Every upcoming arrival, ship in port and departure, grouped by day. Search by ship, berth, flag or
cargo, and filter to passenger ships, cargo, tugs or the ships you follow. Tap ☆ to follow a ship.

<p align="center"><img src="images/screenshots/schedule.png" alt="The Schedule view listing upcoming visits by day with status, times, ship, berth, cargo type and length, and stars to follow ships."></p>

### Every ship, photo or not

Tap any ship for its details: flag, length, draft, a countdown, every visit in the schedule and
the port services. Photos are included for the ships that call most often. A ship without one gets
a drawn silhouette of the right type (cruise, cargo or tug), scaled to its length, with its
initials.

<p align="center"><img src="images/screenshots/photo-or-silhouette.png" alt="Two ship detail sheets side by side: Sky Princess with its photo, and the cargo ship Josco Jiangzhou with a drawn silhouette, initials and length." width="760"></p>

### Light or dark, desktop or phone

The panel follows your Home Assistant theme and fits any screen. On a phone the tabs move to the
bottom, and ship details open as a sheet you can swipe away.

<table>
  <tr>
    <td width="60%"><img src="images/screenshots/now-light.png" alt="The Now view in the light theme."></td>
    <td width="40%"><img src="images/screenshots/phones.png" alt="The panel on a phone: the Now view in dark mode and the Berths view in light mode."></td>
  </tr>
</table>

### Follow a ship

Pick ships in the options or tap ☆ in the panel. Each one becomes a device with status, berth,
next arrival and next departure sensors and an in-port binary sensor, so you can be told when your
ship comes in.

<p align="center"><img src="images/screenshots/device.png" alt="The Sky Princess device page in Home Assistant with berth, in port, next arrival, next departure and status sensors."></p>

### Calendar

Every visit as an event from arrival to departure, in Home Assistant's calendar and any calendar
card.

<p align="center"><img src="images/screenshots/calendar.png" alt="Home Assistant's calendar in list view showing a week of ship visits, such as Sky Princess at CT06 from 5:15 AM to 3:30 PM."></p>

### Cards and a ready-made dashboard

Put the next departure, the ships in port or a ship you follow on any dashboard with the
**Port Canaveral Ships** card. Or let the integration build a whole dashboard for you.

<p align="center"><img src="images/screenshots/cards.png" alt="Dashboard cards: next departure with a photo and countdown, ships in port, and two followed-ship cards."></p>

<p align="center"><img src="images/screenshots/strategy.png" alt="The ready-made dashboard: next departure, ships in port, summary tiles, the calendar and your followed ships."></p>

## Installation

### Marketplace

1. Open **Settings > Marketplace** in Home Assistant, search for **Port Canaveral Ships** and
   download it.
2. Restart Home Assistant.
3. [Add the integration](https://my.home-assistant.io/redirect/config_flow_start/?domain=pc_ships)
   or go to **Settings > Devices & services > Add integration** and search for *Port Canaveral*.

On Home Assistant releases before the built-in Marketplace, use HACS: add this repository as a
custom repository of type *Integration*, then follow the same steps.

### Manual

Download `pc_ships.zip` from the [latest release](https://github.com/mattbratt/pc_ships/releases/latest),
unzip it into `config/custom_components/pc_ships`, restart Home Assistant and add the integration.

## Options

<img src="images/screenshots/options.png" alt="The options dialog: ships to follow, vessel classes, berth sensors, the panel switch, the refresh interval and optional ranked sensors." width="380" align="right">

Everything can be changed later under **Settings > Devices & services > Port Canaveral Ships >
Configure**. Changes apply without a restart.

| Option | What it does |
| --- | --- |
| Ships to follow | Each ship becomes a device with its own entities. The list is filled from the current schedule, and you can type any name. Unfollowing a ship removes its device. |
| Vessel classes | Passenger, cargo or both, for the sensors and the calendar. The panel always shows everything, with filters. |
| Berth sensors | Cruise terminals and cargo berths to make berth sensors for. |
| Show the Port Canaveral panel | Adds **Port Canaveral** to the sidebar. |
| Refresh interval | How often to read the schedule (15 to 240 minutes, default 20). |
| Ranked sensors (optional) | Sensors such as *In port 1* that hold the Nth ship with a status. Off by default. |

<br clear="right">

## Entities

| Entity | State |
| --- | --- |
| `sensor.port_canaveral_ships_ships_in_port` | Number of ships alongside |
| `sensor.port_canaveral_ships_arrivals_today`, `..._departures_today` | Counts for today |
| `sensor.port_canaveral_ships_next_arrival`, `..._next_departure` | Timestamp, with the ship in the attributes |
| `sensor.port_canaveral_ships_berth_ct10` (one per chosen berth) | Ship alongside, or *Vacant* |
| `calendar.port_canaveral_ships_ship_schedule` | Every visit as an event |
| `sensor.<ship>_status` | In port, confirmed, scheduled, departed or not scheduled |
| `sensor.<ship>_berth`, `sensor.<ship>_next_arrival`, `sensor.<ship>_next_departure` | Per followed ship |
| `binary_sensor.<ship>_in_port` | On while the ship is alongside |

Visit attributes are `vessel`, `status`, `berth`, `arrival`, `departure` (ISO 8601 in your time
zone), `cargo_type`, `vessel_class`, `operation`, `flag`, `flag_code`, `length_ft`, `draft_ft`,
`is_tug` and `image_key`.

### Automation ideas

```yaml
# Tell me when a ship I follow is an hour from sailing.
triggers:
  - trigger: time
    at:
      entity_id: sensor.disney_wish_next_departure
      offset: "-01:00:00"
actions:
  - action: notify.mobile_app_phone
    data:
      message: "Disney Wish sails from Port Canaveral in an hour."
```

```yaml
# Flash the porch light when Sky Princess arrives.
triggers:
  - trigger: state
    entity_id: binary_sensor.sky_princess_in_port
    to: "on"
actions:
  - action: light.turn_on
    target:
      entity_id: light.porch
    data:
      flash: short
```

## Dashboard card

The card is loaded for you. In a dashboard, choose **Add card > Port Canaveral Ships**:

```yaml
type: custom:pc-ships-card
mode: next-departure   # next-departure, in-port or tracked-ship
ship: Disney Wish      # for tracked-ship
passenger_only: true
show_photo: true
max_rows: 5
```

For a complete dashboard, create a new dashboard, open its raw configuration editor and use:

```yaml
strategy:
  type: custom:pc-ships
```

## Ship photos

Photos are included for most ships that call at Port Canaveral regularly. To add or replace one,
put a PNG with a transparent background, bow facing right, in
`config/custom_components/pc_ships/www/images/user/`. Name it after the ship in capitals with no
spaces or punctuation, for example `HARMONYOFTHESEAS.png`. Photos there survive updates and are
picked up when the integration reloads. About 1400 pixels wide, cropped close to the ship, matches
the photos that come with it.

## Troubleshooting

- **The panel says *Offline* or *Schedule unavailable*.** The port's schedule page couldn't be
  read. The panel keeps showing the last schedule it got, sensors turn *unavailable*, and both
  recover by themselves at the next successful refresh. Check that the
  [port's schedule](https://www.portcanaveral.com/port-operations/ship-schedule) opens in your browser. If
  it does and the problem lasts, the port may have changed its page: please
  [open an issue](https://github.com/mattbratt/pc_ships/issues).
- **A followed ship is *not scheduled*.** It has no visit in the schedule the port publishes right
  now, or the name is spelled differently there. Search for it in the panel's Schedule view.
- **The panel looks wrong after an update.** Restart Home Assistant, then reload the page without
  the browser's cache (Ctrl+F5, or Cmd+Shift+R on a Mac).

When you report a problem, attach the diagnostics file: **Settings > Devices & services > Port
Canaveral Ships**, then **Download diagnostics** in the menu. It holds your options and a sample of
the public schedule, nothing private.

### Known limits

- It shows what the port publishes: planned and reported times, not live ship positions.
- Changes appear at the next refresh, so up to 20 minutes later with the default interval.
- Only ships in the port's published schedule are known, usually a few weeks back and ahead.
- Port Canaveral is the only port.

### Removing it

1. Go to **Settings > Devices & services > Port Canaveral Ships** and choose **Delete** in the
   menu. This removes the panel, devices and entities.
2. Remove the ship cards from your dashboards.
3. Copy any photos you added in `www/images/user/` if you want to keep them, then remove the
   download in the Marketplace (or delete `config/custom_components/pc_ships`) and restart.

## Upgrading from 0.x

2026.12 is a clean break from the 0.x dashboard. See the [changelog](CHANGELOG.md) for everything that changed.

- The **PC Ships** dashboard is replaced by the Port Canaveral panel, which needs no Button Card
  or Card Mod. A repair under **Settings > System > Repairs** reminds you to delete the old
  dashboard under **Settings > Dashboards**.
- Ranked sensors (*In Port 1*, *Confirmed 2*, ...) are now optional, and existing ones keep their
  entity IDs. An empty one is *unknown* instead of `No Data`, and the `arrival_date`,
  `arrival_time`, `departure_date` and `departure_time` attributes are replaced by ISO 8601
  `arrival` and `departure`.
- Your options carry over. No restart is needed after setup.

## About the port and the data

<img src="images/port_canaveral_map.png" alt="Map of Florida's Space Coast with Port Canaveral circled, north of Cape Canaveral and Cocoa Beach." width="280" align="right">

Port Canaveral sits on Florida's Space Coast, between Merritt Island and Cape Canaveral. Cruise
terminals are numbered CT01 to CT10; cargo berths are on the north (NCB) and south (SCB) sides of
the harbor.

Data comes from the [Port Canaveral vessel schedule](https://www.portcanaveral.com/port-operations/ship-schedule). It is
published by the port and may change at short notice; don't use this integration for navigation
or anything safety related. This project isn't affiliated with Canaveral Port Authority.

Screenshots show the real schedule for 21 December 2026.

<sub>Map data © Google.</sub>

<br clear="right">

## Support

Port Canaveral Ships is free, and I build it in my spare time. If it makes watching the port more
fun, you can say thanks with a coffee or a sponsorship. It's appreciated, and never expected.

<p>
  <a href="https://github.com/sponsors/mattbratt"><img alt="Sponsor on GitHub" src="https://img.shields.io/badge/Sponsor-GitHub-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white"></a>
  <a href="https://buymeacoffee.com/mattbratt"><img alt="Buy me a coffee" src="https://img.shields.io/badge/Buy%20me%20a%20coffee-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black"></a>
</p>

Found a bug or have an idea? [Open an issue](https://github.com/mattbratt/pc_ships/issues).
