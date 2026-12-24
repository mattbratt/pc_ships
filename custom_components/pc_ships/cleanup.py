"""Removes devices and entities the options no longer ask for."""

from __future__ import annotations

import re

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import device_registry as dr, entity_registry as er

from .const import DEFAULT_SENSOR_COUNT, DOMAIN, STATUS_SENSOR_COUNT_KEYS, STATUS_SLUGS
from .coordinator import PortCanaveralConfigEntry
from .models import vessel_slug


@callback
def async_remove_unused(hass: HomeAssistant, entry: PortCanaveralConfigEntry) -> None:
    """Drop unfollowed ships, deselected berths and surplus ranked sensors.

    Home Assistant keeps anything an integration stops providing and shows it
    as unavailable, so whatever the user turned off has to be removed here.
    """
    coordinator = entry.runtime_data.coordinator

    # A ship's entities go with its device.
    ship_prefix = f"{entry.entry_id}_ship_"
    followed = {f"{ship_prefix}{vessel_slug(ship)}" for ship in coordinator.tracked_ships}
    device_registry = dr.async_get(hass)
    for device in dr.async_entries_for_config_entry(device_registry, entry.entry_id):
        ids = {identifier[1] for identifier in device.identifiers if identifier[0] == DOMAIN}
        if any(i.startswith(ship_prefix) for i in ids) and not ids & followed:
            device_registry.async_remove_device(device.id)

    # Berth and ranked sensors sit on the port's device, which stays.
    wanted = {f"{entry.entry_id}_berth_{berth.lower()}" for berth in coordinator.tracked_berths}
    for status in coordinator.track_statuses:
        if (count_key := STATUS_SENSOR_COUNT_KEYS.get(status)) is None:
            continue
        count = int(entry.options.get(count_key, DEFAULT_SENSOR_COUNT))
        slug = STATUS_SLUGS[status]
        wanted.update(f"{entry.entry_id}_{slug}_{slot}" for slot in range(1, count + 1))

    optional = re.compile(
        rf"{re.escape(entry.entry_id)}_(berth_.+|({'|'.join(STATUS_SLUGS.values())})_\d+)"
    )
    entity_registry = er.async_get(hass)
    for entity in er.async_entries_for_config_entry(entity_registry, entry.entry_id):
        if optional.fullmatch(entity.unique_id) and entity.unique_id not in wanted:
            entity_registry.async_remove(entity.entity_id)
