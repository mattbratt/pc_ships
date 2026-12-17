<div align="center">
  <img src="custom_components/pc_ships/brand/icon.png" alt="" width="96">
  <h1>Port Canaveral Ships</h1>
  <p>Live cruise and cargo traffic at Port Canaveral, Florida, in Home Assistant.</p>
</div>

![GitHub release (latest by date)](https://img.shields.io/github/v/release/mattbratt/pc_ships?style=flat-square)
![Downloads](https://img.shields.io/github/downloads/mattbratt/pc_ships/total?style=flat-square)
![Home Assistant](https://img.shields.io/badge/Home%20Assistant-2025.8%2B-blue?style=flat-square)

Port Canaveral is one of the busiest cruise ports in the world. This integration reads the port's
public vessel schedule and gives you:

- **A Port Canaveral panel** in the sidebar, with no extra cards to install:
  - **Now**: a live countdown to the next sailing, the next arrival, the afternoon sail-away
    window with a Jetty Park viewing estimate, today's numbers and your followed ships.
  - **Berths**: every cruise terminal and cargo berth, who is alongside and for how long.
  - **Timeline**: a 24 hour, 72 hour or 7 day Gantt of berth use, with night shading.
  - **Schedule**: searchable, filterable arrivals, ships in port and departures.
  - A detail sheet for every ship: photo, flag, length, draft, countdown, every visit in the
    schedule window and port services. Ships without a photo get a drawn silhouette of the right
    type and length.
- **Followed ships**: pick any ship (from the options or with the ☆ in the panel) and it becomes a
  device with status, berth, next arrival, next departure and an in-port binary sensor.
- **Berth sensors** that show which ship is at a terminal and who is next.
- **Port summary sensors**: ships in port, arrivals and departures today, next arrival and next
  departure.
- **A calendar** of every visit, from arrival to departure.
- **A dashboard card** and **a ready-made dashboard** for your own dashboards.

All times are correct for your time zone. The port publishes Eastern time; Home Assistant shows
it in the zone set in your profile (server or browser time).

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

Everything can be changed later under **Settings > Devices & services > Port Canaveral Ships >
Configure**. Changes apply without a restart.

| Option | What it does |
| --- | --- |
| Ships to follow | Each ship becomes a device with its own entities. The list is filled from the current schedule, and you can type any name. |
| Vessel classes | Passenger, cargo or both, for the sensors and the calendar. The panel always shows everything, with filters. |
| Berth sensors | Cruise terminals and cargo berths to make berth sensors for. |
| Show the Port Canaveral panel | Adds **Port Canaveral** to the sidebar. |
| Refresh interval | How often to read the schedule (15 to 240 minutes, default 20). |
| Ranked sensors (optional) | Sensors such as *In port 1* that hold the Nth ship with a status. Off by default. |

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
put a PNG with a transparent background in `config/custom_components/pc_ships/www/images/user/`,
named after the ship in capitals with no spaces or punctuation, for example
`HARMONYOFTHESEAS.png`. Photos there survive updates. They are picked up when the integration
reloads.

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

## Data source

Data comes from the [Port Canaveral vessel schedule](https://www.portcanaveral.com/). It is
published by the port and may change at short notice; don't use this integration for navigation
or anything safety related. This project isn't affiliated with Canaveral Port Authority.

## Development

```bash
uv venv && uv pip install -r requirements_test.txt
pytest
ruff check custom_components tests
```

To release, set `version` in `custom_components/pc_ships/manifest.json`, then publish a GitHub
release tagged with the same version (for example `v1.0.0`). The release workflow attaches
`pc_ships.zip`, which the Marketplace installs and counts downloads of.
