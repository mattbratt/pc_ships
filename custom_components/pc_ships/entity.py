"""Base entities for Port Canaveral Ships."""

from __future__ import annotations

from datetime import datetime

from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.update_coordinator import CoordinatorEntity
from homeassistant.util import dt as dt_util

from .const import (
    DOMAIN,
    MANUFACTURER,
    NAME,
    STATUS_CONFIRMED,
    STATUS_DEPARTED,
    STATUS_IN_PORT,
    STATUS_SCHEDULED,
)
from .coordinator import PortCanaveralCoordinator
from .models import VesselVisit, display_name, vessel_slug


def port_device_info(entry_id: str) -> DeviceInfo:
    """The service device that port-wide entities belong to."""
    return DeviceInfo(
        identifiers={(DOMAIN, entry_id)},
        name=NAME,
        manufacturer=MANUFACTURER,
        model="Ship schedule",
        entry_type=DeviceEntryType.SERVICE,
        configuration_url="https://www.portcanaveral.com/port-operations/ship-schedule",
    )


def ship_device_info(entry_id: str, ship: str) -> DeviceInfo:
    """A device per followed ship (a standalone service device)."""
    return DeviceInfo(
        identifiers={(DOMAIN, f"{entry_id}_ship_{vessel_slug(ship)}")},
        name=display_name(ship),
        manufacturer=MANUFACTURER,
        model="Followed ship",
        entry_type=DeviceEntryType.SERVICE,
    )


class PortCanaveralEntity(CoordinatorEntity[PortCanaveralCoordinator]):
    """Common base: names come from translations and the device."""

    _attr_has_entity_name = True

    def __init__(self, coordinator: PortCanaveralCoordinator) -> None:
        """Attach to the port device by default."""
        super().__init__(coordinator)
        self._entry_id = coordinator.config_entry.entry_id
        self._attr_device_info = port_device_info(self._entry_id)


class ShipEntity(PortCanaveralEntity):
    """Base for the entities of one followed ship."""

    def __init__(self, coordinator: PortCanaveralCoordinator, ship: str, key: str) -> None:
        """Attach to the ship's own device."""
        super().__init__(coordinator)
        self.ship = ship
        self._attr_device_info = ship_device_info(self._entry_id, ship)
        self._attr_unique_id = f"{self._entry_id}_ship_{vessel_slug(ship)}_{key}"
        self._attr_translation_key = f"ship_{key}"

    @property
    def visits(self) -> list[VesselVisit]:
        """All published visits for this ship, oldest first."""
        if self.coordinator.data is None:
            return []
        return self.coordinator.data.for_vessel(self.ship)

    @property
    def current_visit(self) -> VesselVisit | None:
        """The visit that best describes the ship right now.

        In port beats an upcoming visit, which beats the latest departure.
        """
        visits = self.visits
        for visit in visits:
            if visit.status == STATUS_IN_PORT:
                return visit
        upcoming = self.upcoming_visits
        if upcoming:
            return upcoming[0]
        departed = [v for v in visits if v.status == STATUS_DEPARTED]
        return departed[-1] if departed else None

    @property
    def upcoming_visits(self) -> list[VesselVisit]:
        """Confirmed or scheduled visits, soonest first."""
        return [v for v in self.visits if v.status in (STATUS_CONFIRMED, STATUS_SCHEDULED)]

    def next_arrival(self) -> datetime | None:
        """When the ship next arrives."""
        now = dt_util.utcnow()
        times = [v.arrival for v in self.upcoming_visits if v.arrival and v.arrival >= now]
        return min(times, default=None)

    def next_departure(self) -> datetime | None:
        """When the ship next leaves: this call if in port, else the next call."""
        visit = self.current_visit
        if visit is None or visit.status == STATUS_DEPARTED:
            return None
        return visit.departure
