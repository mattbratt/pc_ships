"""Setup, entities, migration, flows and the websocket API."""

from __future__ import annotations

import pytest
from pytest_homeassistant.common import MockConfigEntry

from custom_components.pc_ships.const import CONF_TRACKED_SHIPS, DOMAIN
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import entity_registry as er, issue_registry as ir

from .conftest import NOW


@pytest.fixture(autouse=True)
def _frozen(freezer):
    freezer.move_to(NOW)


async def test_setup_creates_entities(hass: HomeAssistant, entry, mock_schedule) -> None:
    """All platforms load and the values are right."""
    await hass.config.async_set_time_zone("America/Chicago")
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert entry.state is ConfigEntryState.LOADED

    # Ranked sensors were asked for in the options.
    assert hass.states.get("sensor.port_canaveral_ships_in_port_1").state == "CARNIVAL VISTA"
    slot = hass.states.get("sensor.port_canaveral_ships_confirmed_1")
    assert slot.state == "TG ADDYSON MARIE / BG NOSAT 1219"
    # Times are shown in HA's zone (Chicago), not UTC: 04:30 EDT is 03:30 CDT.
    wish_slot = hass.states.get("sensor.port_canaveral_ships_confirmed_2")
    assert wish_slot.attributes["arrival"] == "2026-07-04T03:30:00-05:00"
    assert wish_slot.attributes["departure"] == "2026-07-04T15:00:00-05:00"
    # An empty slot is unknown, not a made-up ship name.
    assert hass.states.get("sensor.port_canaveral_ships_in_port_3") is None

    assert hass.states.get("sensor.port_canaveral_ships_ships_in_port").state == "2"
    assert (
        hass.states.get("sensor.port_canaveral_ships_next_departure").state
        == "2026-07-03T19:30:00+00:00"
    )
    assert hass.states.get("sensor.port_canaveral_ships_berth_ct06").state == "CARNIVAL VISTA"
    assert hass.states.get("sensor.port_canaveral_ships_berth_ct10").state == "Vacant"

    # Followed ship device.
    assert hass.states.get("sensor.disney_wish_status").state == "confirmed"
    assert hass.states.get("sensor.disney_wish_berth").state == "CT10"
    assert hass.states.get("sensor.disney_wish_next_arrival").state == "2026-07-04T08:30:00+00:00"
    assert hass.states.get("binary_sensor.disney_wish_in_port").state == "off"
    assert hass.states.get("calendar.port_canaveral_ships_ship_schedule") is not None


async def test_calendar_events(hass: HomeAssistant, entry, mock_schedule, hass_client) -> None:
    """Visits come back as calendar events with uids."""
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    client = await hass_client()
    resp = await client.get(
        "/api/calendars/calendar.port_canaveral_ships_ship_schedule"
        "?start=2026-07-03T00:00:00Z&end=2026-07-05T00:00:00Z"
    )
    events = await resp.json()
    summaries = {e["summary"] for e in events}
    assert "Disney Wish at CT10" in summaries
    assert "Carnival Vista at CT06" in summaries
    assert all(e["uid"] for e in events)


async def test_unreachable_site_retries(hass: HomeAssistant, entry, aioclient_mock) -> None:
    """A network failure leaves the entry in setup retry."""
    from custom_components.pc_ships.const import SCHEDULE_URL

    aioclient_mock.get(SCHEDULE_URL, exc=TimeoutError())
    await hass.config_entries.async_setup(entry.entry_id)
    assert entry.state is ConfigEntryState.SETUP_RETRY


async def test_migrate_from_v1(hass: HomeAssistant, mock_schedule) -> None:
    """0.x entries keep their options and get a repair about the old dashboard."""
    old = MockConfigEntry(
        domain=DOMAIN,
        data={},
        version=1,
        options={
            "track_statuses": ["In Port"],
            "vessel_classes": ["Passenger"],
            "sensor_count_in_port": 1,
        },
    )
    old.add_to_hass(hass)
    ent_reg = er.async_get(hass)
    ent_reg.async_get_or_create(
        "sensor",
        DOMAIN,
        f"{old.entry_id}_in_port_1",
        config_entry=old,
        suggested_object_id="port_canaveral_ships_in_port_1",
    )
    assert await hass.config_entries.async_setup(old.entry_id)
    await hass.async_block_till_done()
    assert old.version == 2
    assert old.options[CONF_TRACKED_SHIPS] == []
    assert old.options["track_statuses"] == ["In Port"]
    assert ir.async_get(hass).async_get_issue(DOMAIN, "legacy_dashboard") is not None
    assert hass.states.get("sensor.port_canaveral_ships_in_port_1").state == "CARNIVAL VISTA"
    assert ir.async_get(hass).async_get_issue(DOMAIN, "legacy_dashboard") is not None


async def test_config_flow(hass: HomeAssistant, mock_schedule) -> None:
    """Setup fetches ships for the picker and stores options."""
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": "user"})
    assert result["type"] is FlowResultType.FORM
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"],
        {
            "tracked_ships": ["disney wish", "  "],
            "vessel_classes": ["Passenger"],
            "tracked_berths": ["CT10"],
            "show_panel": False,
            "update_interval_minutes": 30,
            "slot_sensors": {
                "track_statuses": ["In Port"],
                "sensor_count_in_port": 3,
                "sensor_count_confirmed": 0,
                "sensor_count_scheduled": 0,
                "sensor_count_departed": 0,
            },
        },
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["options"]["tracked_ships"] == ["DISNEY WISH"]
    assert result["options"]["sensor_count_in_port"] == 3


async def test_options_flow_saves(hass: HomeAssistant, entry, mock_schedule) -> None:
    """Saving options works on current HA (0.x crashed here) and reloads."""
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    result = await hass.config_entries.options.async_init(entry.entry_id)
    assert result["type"] is FlowResultType.FORM
    user_input = {
        "tracked_ships": ["DISNEY WISH", "HARMONY OF THE SEAS"],
        "vessel_classes": ["Passenger"],
        "tracked_berths": ["CT01"],
        "show_panel": True,
        "update_interval_minutes": 25,
        "slot_sensors": {
            "track_statuses": ["Confirmed"],
            "sensor_count_in_port": 1,
            "sensor_count_confirmed": 4,
            "sensor_count_scheduled": 1,
            "sensor_count_departed": 1,
        },
    }
    result = await hass.config_entries.options.async_configure(result["flow_id"], user_input)
    await hass.async_block_till_done()
    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert entry.options["update_interval_minutes"] == 25
    assert entry.options["tracked_ships"] == ["DISNEY WISH", "HARMONY OF THE SEAS"]
    assert entry.options["sensor_count_confirmed"] == 4
    assert hass.states.get("sensor.harmony_of_the_seas_status").state == "scheduled"


async def test_websocket_schedule_and_track(
    hass: HomeAssistant, entry, mock_schedule, hass_ws_client
) -> None:
    """The panel API returns visits and can follow a ship."""
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    ws = await hass_ws_client(hass)
    await ws.send_json({"id": 1, "type": "pc_ships/schedule"})
    msg = await ws.receive_json()
    assert msg["success"]
    payload = msg["result"]
    assert payload["loaded"] and len(payload["visits"]) == 8
    assert payload["tracked_ships"] == ["DISNEY WISH"]
    assert "DISNEYWISH" in payload["ship_images"]
    wish = next(v for v in payload["visits"] if v["vessel"] == "DISNEY WISH")
    assert wish["arrival"] == "2026-07-04T04:30:00-04:00"

    await ws.send_json(
        {"id": 2, "type": "pc_ships/set_tracked", "ship": "Saga Frontier", "tracked": True}
    )
    msg = await ws.receive_json()
    assert msg["success"]
    assert msg["result"]["tracked_ships"] == ["DISNEY WISH", "SAGA FRONTIER"]
    await hass.async_block_till_done()
    assert hass.states.get("sensor.saga_frontier_status") is not None


async def test_unload_keeps_panel_until_removed(hass: HomeAssistant, entry, mock_schedule) -> None:
    """Reloads keep the panel; removing the entry takes it away."""
    from homeassistant.components.frontend import DATA_PANELS

    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert "port-canaveral" in hass.data[DATA_PANELS]
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert "port-canaveral" in hass.data[DATA_PANELS]
    await hass.config_entries.async_remove(entry.entry_id)
    await hass.async_block_till_done()
    assert "port-canaveral" not in hass.data[DATA_PANELS]


async def test_ranked_sensors_off_by_default(hass: HomeAssistant, mock_schedule) -> None:
    """A fresh setup makes no ranked sensors unless asked."""
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": "user"})
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"slot_sensors": {}})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert result["options"]["track_statuses"] == []
    assert not [s for s in hass.states.async_entity_ids("sensor") if s.endswith("_1")]
    assert hass.states.get("sensor.port_canaveral_ships_ships_in_port").state == "2"
