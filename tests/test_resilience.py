"""What happens when options shrink, the port's page breaks, or the panel calls in."""

from __future__ import annotations

import re

import pytest

from custom_components.pc_ships.api import PortScheduleParseError, parse_schedule_html
from custom_components.pc_ships.const import (
    CONF_TRACKED_BERTHS,
    CONF_TRACKED_SHIPS,
    DOMAIN,
    SCHEDULE_URL,
)
from custom_components.pc_ships.diagnostics import async_get_config_entry_diagnostics
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import device_registry as dr, entity_registry as er

from .conftest import NOW

BERTH = "sensor.port_canaveral_ships_berth_ct06"


@pytest.fixture(autouse=True)
def _frozen(freezer):
    freezer.move_to(NOW)


@pytest.fixture
async def loaded(hass: HomeAssistant, entry, mock_schedule):
    """The entry, set up from the fixture page."""
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


def _devices(hass: HomeAssistant, entry) -> set[str]:
    return {d.name for d in dr.async_entries_for_config_entry(dr.async_get(hass), entry.entry_id)}


def _entities(hass: HomeAssistant, entry) -> set[str]:
    registry = er.async_get(hass)
    return {e.entity_id for e in er.async_entries_for_config_entry(registry, entry.entry_id)}


def _without_rows(html: str) -> str:
    return re.sub(r"<tbody.*?</tbody>", "<tbody></tbody>", html, flags=re.DOTALL)


# Options that shrink -------------------------------------------------------


async def test_turned_off_items_are_removed(hass: HomeAssistant, loaded, caplog) -> None:
    """Unfollowed ships, deselected berths and surplus ranked sensors go away."""
    before = _entities(hass, loaded)
    assert _devices(hass, loaded) == {"Port Canaveral Ships", "Disney Wish"}

    hass.config_entries.async_update_entry(
        loaded,
        options={
            **loaded.options,
            CONF_TRACKED_SHIPS: ["DISNEY WISH II"],
            CONF_TRACKED_BERTHS: ["CT10"],
            "track_statuses": ["In Port"],
            "sensor_count_in_port": 1,
        },
    )
    assert await hass.config_entries.async_reload(loaded.entry_id)
    await hass.async_block_till_done()

    assert _devices(hass, loaded) == {"Port Canaveral Ships", "Disney Wish II"}
    after = _entities(hass, loaded)
    assert before - after == {
        "binary_sensor.disney_wish_in_port",
        "sensor.disney_wish_berth",
        "sensor.disney_wish_next_arrival",
        "sensor.disney_wish_next_departure",
        "sensor.disney_wish_status",
        BERTH,
        "sensor.port_canaveral_ships_confirmed_1",
        "sensor.port_canaveral_ships_confirmed_2",
        "sensor.port_canaveral_ships_in_port_2",
    }
    assert not [e for e in after if hass.states.get(e).state == "unavailable"]
    assert "This will stop working" not in caplog.text


async def test_reload_keeps_everything_in_use(hass: HomeAssistant, loaded) -> None:
    """A reload with the same options removes nothing, renamed entities included."""
    er.async_get(hass).async_update_entity(BERTH, new_entity_id="sensor.my_terminal")
    before = _entities(hass, loaded)
    assert await hass.config_entries.async_reload(loaded.entry_id)
    await hass.async_block_till_done()
    assert _entities(hass, loaded) == before
    assert hass.states.get("sensor.my_terminal").state == "CARNIVAL VISTA"


# A page that changed or came back incomplete --------------------------------


def test_unusable_pages_are_errors(schedule_html) -> None:
    """No table, missing columns and no ships are errors, never an empty port."""
    with pytest.raises(PortScheduleParseError, match="not found"):
        parse_schedule_html("<html><body>Down for maintenance</body></html>")
    with pytest.raises(PortScheduleParseError, match="no Vessel column"):
        parse_schedule_html(schedule_html.replace("<th>Vessel</th>", "<th>Ship</th>"))
    with pytest.raises(PortScheduleParseError, match="no Status column"):
        parse_schedule_html(schedule_html.replace("<th>Status</th>", "<th>State</th>"))
    with pytest.raises(PortScheduleParseError, match="no ships"):
        parse_schedule_html(_without_rows(schedule_html))


def test_header_without_thead(schedule_html) -> None:
    """A table whose header is an ordinary first row still parses."""
    plain = re.sub(r"</?(thead|tbody)[^>]*>", "", schedule_html)
    assert len(parse_schedule_html(plain)) == 8


async def test_broken_page_keeps_last_schedule(
    hass: HomeAssistant, loaded, mock_schedule, schedule_html, hass_ws_client
) -> None:
    """Sensors go unavailable, not Vacant; the panel keeps the last schedule."""
    coordinator = loaded.runtime_data.coordinator
    mock_schedule.clear_requests()
    mock_schedule.get(SCHEDULE_URL, text=_without_rows(schedule_html))
    await coordinator.async_refresh()
    await hass.async_block_till_done()
    assert hass.states.get(BERTH).state == "unavailable"

    ws = await hass_ws_client(hass)
    await ws.send_json({"id": 1, "type": "pc_ships/schedule"})
    result = (await ws.receive_json())["result"]
    assert result["last_update_success"] is False
    assert len(result["visits"]) == 8
    diagnostics = await async_get_config_entry_diagnostics(hass, loaded)
    assert "no ships" in diagnostics["last_exception"]

    mock_schedule.clear_requests()
    mock_schedule.get(SCHEDULE_URL, text=schedule_html)
    await coordinator.async_refresh()
    await hass.async_block_till_done()
    assert hass.states.get(BERTH).state == "CARNIVAL VISTA"


@pytest.mark.parametrize("response", [{"status": 503}, {"text": "<html></html>"}])
async def test_setup_form_recovers(
    hass: HomeAssistant, aioclient_mock, schedule_html, response
) -> None:
    """Setup reports a bad site, and Submit tries again."""
    aioclient_mock.get(SCHEDULE_URL, **response)
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": "user"})
    assert result["type"] is FlowResultType.FORM
    assert result["errors"] == {"base": "cannot_connect"}

    aioclient_mock.clear_requests()
    aioclient_mock.get(SCHEDULE_URL, text=schedule_html)
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {})
    assert result["type"] is FlowResultType.FORM
    assert not result["errors"]
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"slot_sensors": {}})
    assert result["type"] is FlowResultType.CREATE_ENTRY


# Panel commands and diagnostics ---------------------------------------------


async def test_panel_unfollow_removes_ship(hass: HomeAssistant, loaded, hass_ws_client) -> None:
    """The star in the panel takes the ship's device away again."""
    ws = await hass_ws_client(hass)
    command = {"type": "pc_ships/set_tracked", "ship": "disney  wish", "tracked": False}
    await ws.send_json({"id": 1, **command})
    assert (await ws.receive_json())["result"] == {"tracked_ships": []}
    await hass.async_block_till_done()
    assert _devices(hass, loaded) == {"Port Canaveral Ships"}
    assert hass.states.get("sensor.disney_wish_status") is None

    # Asking twice changes nothing.
    await ws.send_json({"id": 2, **command})
    assert (await ws.receive_json())["result"] == {"tracked_ships": []}


async def test_panel_follow_needs_admin(
    hass: HomeAssistant, loaded, hass_ws_client, hass_read_only_access_token
) -> None:
    """Following changes options, so other users can't do it."""
    ws = await hass_ws_client(hass, hass_read_only_access_token)
    await ws.send_json(
        {"id": 1, "type": "pc_ships/set_tracked", "ship": "SAGA FRONTIER", "tracked": True}
    )
    msg = await ws.receive_json()
    assert not msg["success"] and msg["error"]["code"] == "unauthorized"
    assert loaded.options[CONF_TRACKED_SHIPS] == ["DISNEY WISH"]


async def test_panel_subscribe_and_refresh(
    hass: HomeAssistant, loaded, mock_schedule, hass_ws_client
) -> None:
    """Subscribers get the schedule at once and again after a refresh."""
    ws = await hass_ws_client(hass)
    await ws.send_json({"id": 1, "type": "pc_ships/subscribe"})
    assert (await ws.receive_json())["success"]
    first = await ws.receive_json()
    assert first["type"] == "event" and len(first["event"]["visits"]) == 8

    mock_schedule.clear_requests()
    mock_schedule.get(SCHEDULE_URL, exc=TimeoutError())
    await ws.send_json({"id": 2, "type": "pc_ships/refresh"})
    messages = {m["type"]: m for m in [await ws.receive_json(), await ws.receive_json()]}
    assert messages["event"]["event"]["last_update_success"] is False
    assert messages["result"]["result"] == {"success": False}


async def test_panel_when_not_loaded(hass: HomeAssistant, loaded, hass_ws_client) -> None:
    """With the entry unloaded the panel gets a clear answer, not an exception."""
    assert await hass.config_entries.async_unload(loaded.entry_id)
    assert loaded.state is ConfigEntryState.NOT_LOADED
    ws = await hass_ws_client(hass)
    await ws.send_json({"id": 1, "type": "pc_ships/schedule"})
    assert (await ws.receive_json())["result"] == {"loaded": False}
    await ws.send_json({"id": 2, "type": "pc_ships/refresh"})
    assert (await ws.receive_json())["error"]["code"] == "not_loaded"
    await ws.send_json({"id": 3, "type": "pc_ships/set_tracked", "ship": "X", "tracked": True})
    assert (await ws.receive_json())["error"]["code"] == "not_loaded"


async def test_diagnostics(hass: HomeAssistant, loaded) -> None:
    """The download sums up the schedule and the last fetch."""
    diagnostics = await async_get_config_entry_diagnostics(hass, loaded)
    assert diagnostics["last_update_success"] is True
    assert diagnostics["last_exception"] is None
    assert diagnostics["visit_count"] == 8
    assert sum(diagnostics["status_counts"].values()) == 8
    assert len(diagnostics["sample_visits"]) == 5
