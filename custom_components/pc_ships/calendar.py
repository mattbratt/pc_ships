"""Calendar of ship visits at Port Canaveral."""

from __future__ import annotations

from datetime import datetime, timedelta

from homeassistant.components.calendar import CalendarEntity, CalendarEvent
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.util import dt as dt_util

from .coordinator import PortCanaveralConfigEntry, PortCanaveralCoordinator
from .entity import PortCanaveralEntity
from .models import VesselVisit, display_name

PARALLEL_UPDATES = 0

# A visit with only one known time is shown as a one hour event.
_DEFAULT_LENGTH = timedelta(hours=1)


def visit_event(visit: VesselVisit) -> CalendarEvent | None:
    """Turn a visit into a calendar event spanning arrival to departure."""
    start = visit.arrival or visit.departure
    if start is None:
        return None
    end = (
        visit.departure if visit.departure and visit.departure > start else start + _DEFAULT_LENGTH
    )
    details = [
        f"Status: {visit.status}",
        f"Cargo: {visit.cargo_type}" if visit.cargo_type else None,
        f"Operation: {visit.operation}" if visit.operation else None,
        f"Flag: {visit.flag}" if visit.flag else None,
        f"Length: {visit.loa_ft:.0f} ft" if visit.loa_ft else None,
        f"Agent: {visit.agent}" if visit.agent else None,
    ]
    return CalendarEvent(
        start=start,
        end=end,
        summary=f"{display_name(visit.vessel)} at {visit.berth}"
        if visit.berth
        else display_name(visit.vessel),
        description="\n".join(d for d in details if d),
        location=f"Port Canaveral {visit.berth}".strip(),
        uid=visit.visit_id,
    )


async def async_setup_entry(
    hass: HomeAssistant,
    entry: PortCanaveralConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add the schedule calendar."""
    async_add_entities([PortCalendar(entry.runtime_data.coordinator)])


class PortCalendar(PortCanaveralEntity, CalendarEntity):
    """Every published visit for the chosen vessel classes.

    Calendar triggers make automations easy, for example 'notify me 30
    minutes before a ship's event ends' is a departure alert.
    """

    _attr_translation_key = "schedule"

    def __init__(self, coordinator: PortCanaveralCoordinator) -> None:
        """Set up the calendar."""
        super().__init__(coordinator)
        self._attr_unique_id = f"{self._entry_id}_calendar"

    def _events(self) -> list[CalendarEvent]:
        data = self.coordinator.data
        if data is None:
            return []
        classes = self.coordinator.vessel_classes
        events = [
            event
            for visit in data.visits
            if visit.vessel_class in classes and (event := visit_event(visit)) is not None
        ]
        events.sort(key=lambda e: e.start_datetime_local)
        return events

    @property
    def event(self) -> CalendarEvent | None:
        """The current or next visit."""
        now = dt_util.now()
        for event in self._events():
            if event.end_datetime_local > now:
                return event
        return None

    async def async_get_events(
        self, hass: HomeAssistant, start_date: datetime, end_date: datetime
    ) -> list[CalendarEvent]:
        """Visits overlapping the requested window."""
        return [
            event
            for event in self._events()
            if event.start_datetime_local < end_date and event.end_datetime_local > start_date
        ]
