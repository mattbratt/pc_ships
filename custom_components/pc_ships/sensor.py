"""Sensors for Port Canaveral Ships."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from homeassistant.components.sensor import (
    SensorDeviceClass,
    SensorEntity,
    SensorEntityDescription,
    SensorStateClass,
)
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.util import dt as dt_util

from .const import (
    DEFAULT_SENSOR_COUNT,
    SHIP_STATE_NOT_SCHEDULED,
    STATUS_CONFIRMED,
    STATUS_IN_PORT,
    STATUS_SCHEDULED,
    STATUS_SENSOR_COUNT_KEYS,
    STATUS_SLUGS,
)
from .coordinator import PortCanaveralConfigEntry, PortCanaveralCoordinator
from .entity import PortCanaveralEntity, ShipEntity
from .models import PortSchedule, VesselVisit, image_key

PARALLEL_UPDATES = 0

VACANT = "Vacant"


def _local(dt: datetime | None) -> datetime | None:
    return dt_util.as_local(dt) if dt else None


def visit_attributes(visit: VesselVisit) -> dict[str, Any]:
    """Attributes describing one visit; times are ISO 8601 in HA's time zone."""
    arrival = _local(visit.arrival)
    departure = _local(visit.departure)
    return {
        "vessel": visit.vessel,
        "status": visit.status,
        "berth": visit.berth,
        "arrival": arrival.isoformat() if arrival else None,
        "departure": departure.isoformat() if departure else None,
        "cargo_type": visit.cargo_type,
        "vessel_class": visit.vessel_class,
        "operation": visit.operation,
        "flag": visit.flag,
        "flag_code": visit.flag_code,
        "length_ft": visit.loa_ft,
        "draft_ft": visit.departure_draft or visit.arrival_draft,
        "is_tug": visit.is_tug,
        "image_key": image_key(visit.vessel),
    }


async def async_setup_entry(
    hass: HomeAssistant,
    entry: PortCanaveralConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Create the sensors the options ask for."""
    coordinator = entry.runtime_data.coordinator
    entities: list[SensorEntity] = [
        PortSummarySensor(coordinator, description) for description in SUMMARY_SENSORS
    ]

    for status in coordinator.track_statuses:
        count_key = STATUS_SENSOR_COUNT_KEYS.get(status)
        if count_key is None:
            continue
        count = int(entry.options.get(count_key, DEFAULT_SENSOR_COUNT))
        entities.extend(StatusSlotSensor(coordinator, status, slot) for slot in range(1, count + 1))

    entities.extend(BerthSensor(coordinator, berth) for berth in coordinator.tracked_berths)

    for ship in coordinator.tracked_ships:
        entities.extend(
            [
                ShipStatusSensor(coordinator, ship),
                ShipBerthSensor(coordinator, ship),
                ShipTimeSensor(coordinator, ship, "next_arrival"),
                ShipTimeSensor(coordinator, ship, "next_departure"),
            ]
        )

    async_add_entities(entities)


# --------------------------------------------------------------------------
# Port-wide summary sensors


def _filtered(coordinator: PortCanaveralCoordinator) -> list[VesselVisit]:
    data: PortSchedule | None = coordinator.data
    if data is None:
        return []
    classes = coordinator.vessel_classes
    return [v for v in data.visits if v.vessel_class in classes]


def _today(visits: list[VesselVisit], attr: str) -> list[VesselVisit]:
    today = dt_util.now().date()
    return [
        v
        for v in visits
        if (when := getattr(v, attr)) is not None and dt_util.as_local(when).date() == today
    ]


def _next(visits: list[VesselVisit], attr: str, statuses: tuple[str, ...]) -> VesselVisit | None:
    now = dt_util.utcnow()
    candidates = [
        v
        for v in visits
        if v.status in statuses and (when := getattr(v, attr)) is not None and when >= now
    ]
    return min(candidates, key=lambda v: getattr(v, attr), default=None)


def _names(visits: list[VesselVisit]) -> dict[str, Any]:
    return {"vessels": [v.vessel for v in visits]}


def _visit_or_none(visit: VesselVisit | None) -> dict[str, Any]:
    if visit is None:
        return {}
    return {"vessel": visit.vessel, "berth": visit.berth, "flag": visit.flag}


@dataclass(frozen=True, kw_only=True)
class PortSensorDescription(SensorEntityDescription):
    """Describes a port-wide sensor."""

    value_fn: Callable[[list[VesselVisit]], Any]
    attrs_fn: Callable[[list[VesselVisit]], dict[str, Any]]


def _in_port(visits: list[VesselVisit]) -> list[VesselVisit]:
    return [v for v in visits if v.status == STATUS_IN_PORT]


def _arrivals_today(visits: list[VesselVisit]) -> list[VesselVisit]:
    return _today(visits, "arrival")


def _departures_today(visits: list[VesselVisit]) -> list[VesselVisit]:
    return _today(visits, "departure")


def _next_arrival(visits: list[VesselVisit]) -> VesselVisit | None:
    return _next(visits, "arrival", (STATUS_CONFIRMED, STATUS_SCHEDULED))


def _next_departure(visits: list[VesselVisit]) -> VesselVisit | None:
    return _next(visits, "departure", (STATUS_IN_PORT, STATUS_CONFIRMED, STATUS_SCHEDULED))


SUMMARY_SENSORS: tuple[PortSensorDescription, ...] = (
    PortSensorDescription(
        key="in_port",
        translation_key="ships_in_port",
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda v: len(_in_port(v)),
        attrs_fn=lambda v: _names(_in_port(v)),
    ),
    PortSensorDescription(
        key="arrivals_today",
        translation_key="arrivals_today",
        value_fn=lambda v: len(_arrivals_today(v)),
        attrs_fn=lambda v: _names(_arrivals_today(v)),
    ),
    PortSensorDescription(
        key="departures_today",
        translation_key="departures_today",
        value_fn=lambda v: len(_departures_today(v)),
        attrs_fn=lambda v: _names(_departures_today(v)),
    ),
    PortSensorDescription(
        key="next_arrival",
        translation_key="next_arrival",
        device_class=SensorDeviceClass.TIMESTAMP,
        value_fn=lambda v: n.arrival if (n := _next_arrival(v)) else None,
        attrs_fn=lambda v: _visit_or_none(_next_arrival(v)),
    ),
    PortSensorDescription(
        key="next_departure",
        translation_key="next_departure",
        device_class=SensorDeviceClass.TIMESTAMP,
        value_fn=lambda v: n.departure if (n := _next_departure(v)) else None,
        attrs_fn=lambda v: _visit_or_none(_next_departure(v)),
    ),
)


class PortSummarySensor(PortCanaveralEntity, SensorEntity):
    """A port-wide count or next event."""

    entity_description: PortSensorDescription

    def __init__(
        self, coordinator: PortCanaveralCoordinator, description: PortSensorDescription
    ) -> None:
        """Set up the sensor from its description."""
        super().__init__(coordinator)
        self.entity_description = description
        self._attr_unique_id = f"{self._entry_id}_{description.key}"

    @property
    def native_value(self) -> Any:
        """Computed from the filtered schedule."""
        return self.entity_description.value_fn(_filtered(self.coordinator))

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Which vessels the value is made of."""
        return self.entity_description.attrs_fn(_filtered(self.coordinator))


# --------------------------------------------------------------------------
# Ranked sensors ("In port 1", "Confirmed 2", ...): optional, off by default


class StatusSlotSensor(PortCanaveralEntity, SensorEntity):
    """The Nth vessel with a given status, for simple dashboards and templates."""

    def __init__(self, coordinator: PortCanaveralCoordinator, status: str, slot: int) -> None:
        """Set up one slot."""
        super().__init__(coordinator)
        self.status_type = status
        self.slot = slot
        self._attr_unique_id = f"{self._entry_id}_{status.replace(' ', '_').lower()}_{slot}"
        self._attr_translation_key = f"slot_{STATUS_SLUGS[status]}"
        self._attr_translation_placeholders = {"slot": str(slot)}

    def _visit(self) -> VesselVisit | None:
        data = self.coordinator.data
        if data is None:
            return None
        visits = data.by_status(self.status_type, self.coordinator.vessel_classes)
        return visits[self.slot - 1] if len(visits) >= self.slot else None

    @property
    def native_value(self) -> str | None:
        """The vessel's name; unknown while the slot is empty."""
        visit = self._visit()
        return visit.vessel if visit else None

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Details of the vessel in this slot."""
        visit = self._visit()
        return visit_attributes(visit) if visit else {}


# --------------------------------------------------------------------------
# Berth sensors


class BerthSensor(PortCanaveralEntity, SensorEntity):
    """Which vessel is at a berth, and who is next."""

    _attr_translation_key = "berth"

    def __init__(self, coordinator: PortCanaveralCoordinator, berth: str) -> None:
        """Set up one berth."""
        super().__init__(coordinator)
        self.berth = berth
        self._attr_unique_id = f"{self._entry_id}_berth_{berth.lower()}"
        self._attr_translation_placeholders = {"berth": berth}

    @property
    def native_value(self) -> str | None:
        """The vessel alongside, or 'Vacant'."""
        if self.coordinator.data is None:
            return None
        visit = self.coordinator.data.at_berth(self.berth)
        return visit.vessel if visit else VACANT

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Current and next occupant."""
        data = self.coordinator.data
        if data is None:
            return {}
        attrs: dict[str, Any] = {"berth": self.berth}
        if current := data.at_berth(self.berth):
            attrs["arrived"] = _iso(current.arrival)
            attrs["departs"] = _iso(current.departure)
            attrs["flag"] = current.flag
            attrs["cargo_type"] = current.cargo_type
        if upcoming := data.next_at_berth(self.berth, dt_util.utcnow()):
            attrs["next_vessel"] = upcoming.vessel
            attrs["next_arrival"] = _iso(upcoming.arrival)
        return attrs


def _iso(dt: datetime | None) -> str | None:
    local = _local(dt)
    return local.isoformat() if local else None


# --------------------------------------------------------------------------
# Followed ship sensors

SHIP_STATES = [*STATUS_SLUGS.values(), SHIP_STATE_NOT_SCHEDULED]


class ShipStatusSensor(ShipEntity, SensorEntity):
    """Where a followed ship stands: in port, expected, departed or absent."""

    _attr_device_class = SensorDeviceClass.ENUM
    _attr_options = SHIP_STATES

    def __init__(self, coordinator: PortCanaveralCoordinator, ship: str) -> None:
        """Set up the status sensor."""
        super().__init__(coordinator, ship, "status")

    @property
    def native_value(self) -> str:
        """Status slug of the ship's current visit."""
        visit = self.current_visit
        if visit is None:
            return SHIP_STATE_NOT_SCHEDULED
        return STATUS_SLUGS.get(visit.status, SHIP_STATE_NOT_SCHEDULED)

    @property
    def entity_picture(self) -> str | None:
        """The ship's photo, when the integration ships one."""
        images = self.coordinator.config_entry.runtime_data.ship_images
        return images.get(image_key(self.ship))

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Current visit details and the upcoming calls."""
        attrs: dict[str, Any] = {"vessel": self.ship.upper()}
        if visit := self.current_visit:
            attrs.update(visit_attributes(visit))
        attrs["upcoming_visits"] = [
            {"berth": v.berth, "arrival": _iso(v.arrival), "departure": _iso(v.departure)}
            for v in self.upcoming_visits[:5]
        ]
        return attrs


class ShipBerthSensor(ShipEntity, SensorEntity):
    """The berth of a followed ship's current or next call."""

    def __init__(self, coordinator: PortCanaveralCoordinator, ship: str) -> None:
        """Set up the berth sensor."""
        super().__init__(coordinator, ship, "berth")

    @property
    def native_value(self) -> str | None:
        """Berth code, or unknown when the ship is not due."""
        visit = self.current_visit
        if visit is None or visit.status not in (
            STATUS_IN_PORT,
            STATUS_CONFIRMED,
            STATUS_SCHEDULED,
        ):
            return None
        return visit.berth or None


class ShipTimeSensor(ShipEntity, SensorEntity):
    """Next arrival or next departure of a followed ship."""

    _attr_device_class = SensorDeviceClass.TIMESTAMP

    def __init__(self, coordinator: PortCanaveralCoordinator, ship: str, key: str) -> None:
        """key is next_arrival or next_departure."""
        super().__init__(coordinator, ship, key)
        self._key = key

    @property
    def native_value(self) -> datetime | None:
        """An aware datetime; the frontend shows it in the user's time zone."""
        return self.next_arrival() if self._key == "next_arrival" else self.next_departure()
