"""Websocket API used by the Port Canaveral panel and card."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect

from .const import (
    CARGO_BERTHS,
    CONF_TRACKED_SHIPS,
    CRUISE_BERTHS,
    DOMAIN,
    PORT_TZ,
    SIGNAL_DATA_UPDATED,
)
from .coordinator import PortCanaveralConfigEntry
from .models import normalize_ship_name


def _loaded_entry(hass: HomeAssistant) -> PortCanaveralConfigEntry | None:
    for entry in hass.config_entries.async_entries(DOMAIN):
        if entry.state is ConfigEntryState.LOADED:
            return entry
    return None


def build_payload(hass: HomeAssistant) -> dict[str, Any]:
    """Everything the panel needs, in one message."""
    entry = _loaded_entry(hass)
    if entry is None:
        return {"loaded": False}
    runtime = entry.runtime_data
    coordinator = runtime.coordinator
    data = coordinator.data
    return {
        "loaded": True,
        "last_update_success": coordinator.last_update_success,
        "fetched_at": data.fetched_at.isoformat() if data else None,
        "update_interval_s": (
            coordinator.update_interval.total_seconds() if coordinator.update_interval else None
        ),
        "port_time_zone": str(PORT_TZ),
        "vessel_classes": coordinator.vessel_classes,
        "tracked_ships": [normalize_ship_name(s) for s in coordinator.tracked_ships],
        "ship_images": runtime.ship_images,
        "berths": {"cruise": CRUISE_BERTHS, "cargo": CARGO_BERTHS},
        "visits": [v.as_dict() for v in data.visits] if data else [],
    }


@callback
def async_register_websocket(hass: HomeAssistant) -> None:
    """Register the commands once per Home Assistant run."""
    if hass.data.get(f"{DOMAIN}_ws_registered"):
        return
    hass.data[f"{DOMAIN}_ws_registered"] = True
    websocket_api.async_register_command(hass, ws_schedule)
    websocket_api.async_register_command(hass, ws_subscribe)
    websocket_api.async_register_command(hass, ws_refresh)
    websocket_api.async_register_command(hass, ws_set_tracked)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/schedule"})
@callback
def ws_schedule(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Return the schedule once."""
    connection.send_result(msg["id"], build_payload(hass))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/subscribe"})
@callback
def ws_subscribe(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Push the schedule now and after every refresh, across reloads."""

    @callback
    def _forward() -> None:
        connection.send_message(websocket_api.event_message(msg["id"], build_payload(hass)))

    connection.subscriptions[msg["id"]] = async_dispatcher_connect(
        hass, SIGNAL_DATA_UPDATED, _forward
    )
    connection.send_result(msg["id"])
    _forward()


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/refresh"})
@websocket_api.async_response
async def ws_refresh(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Fetch the schedule now."""
    entry = _loaded_entry(hass)
    if entry is None:
        connection.send_error(msg["id"], "not_loaded", "Port Canaveral Ships is not loaded")
        return
    await entry.runtime_data.coordinator.async_refresh()
    connection.send_result(
        msg["id"], {"success": entry.runtime_data.coordinator.last_update_success}
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/set_tracked",
        vol.Required("ship"): vol.All(str, vol.Length(min=1, max=80)),
        vol.Required("tracked"): bool,
    }
)
@websocket_api.require_admin
@callback
def ws_set_tracked(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Follow or unfollow a ship from the panel. Changes options, so admin only."""
    entry = _loaded_entry(hass)
    if entry is None:
        connection.send_error(msg["id"], "not_loaded", "Port Canaveral Ships is not loaded")
        return
    ship = normalize_ship_name(msg["ship"])
    current = [normalize_ship_name(s) for s in entry.options.get(CONF_TRACKED_SHIPS, [])]
    if msg["tracked"] and ship not in current:
        current.append(ship)
    elif not msg["tracked"] and ship in current:
        current.remove(ship)
    else:
        connection.send_result(msg["id"], {"tracked_ships": current})
        return
    hass.config_entries.async_update_entry(
        entry, options={**entry.options, CONF_TRACKED_SHIPS: sorted(current)}
    )
    hass.config_entries.async_schedule_reload(entry.entry_id)
    connection.send_result(msg["id"], {"tracked_ships": sorted(current)})
