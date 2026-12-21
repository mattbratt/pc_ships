"""Data update coordinator for Port Canaveral Ships."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import timedelta
import logging

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers import update_coordinator
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .api import PortCanaveralClient, PortScheduleConnectionError, PortScheduleError
from .const import (
    CONF_TRACK_STATUSES,
    CONF_TRACKED_BERTHS,
    CONF_TRACKED_SHIPS,
    CONF_UPDATE_INTERVAL_MINUTES,
    CONF_VESSEL_CLASSES,
    DEFAULT_BERTHS,
    DEFAULT_STATUSES,
    DEFAULT_UPDATE_INTERVAL,
    DEFAULT_VESSEL_CLASSES,
    DOMAIN,
)
from .models import PortSchedule

_LOGGER = logging.getLogger(__name__)

# HA 2026.12+ logs an unreachable source once at info level instead of as an
# error on every poll. Fall back to UpdateFailed on older versions.
UpdateFailedUnreachable: type[UpdateFailed] = getattr(
    update_coordinator, "UpdateFailedUnreachable", UpdateFailed
)

type PortCanaveralConfigEntry = ConfigEntry[PortCanaveralRuntimeData]


@dataclass(slots=True)
class PortCanaveralRuntimeData:
    """Objects that live as long as the config entry is loaded."""

    coordinator: PortCanaveralCoordinator
    ship_images: dict[str, str] = field(default_factory=dict)


class PortCanaveralCoordinator(DataUpdateCoordinator[PortSchedule]):
    """Fetches the whole port schedule on an interval.

    The coordinator keeps every visit; entities and the panel filter what they
    need, so changing options never needs a different fetch.
    """

    config_entry: PortCanaveralConfigEntry

    def __init__(self, hass: HomeAssistant, entry: PortCanaveralConfigEntry) -> None:
        """Initialise the coordinator from the entry's options."""
        minutes = entry.options.get(CONF_UPDATE_INTERVAL_MINUTES, DEFAULT_UPDATE_INTERVAL)
        super().__init__(
            hass,
            _LOGGER,
            config_entry=entry,
            name=DOMAIN,
            update_interval=timedelta(minutes=minutes),
        )
        self.client = PortCanaveralClient(async_get_clientsession(hass))

    # Option accessors -----------------------------------------------------
    @property
    def vessel_classes(self) -> list[str]:
        """Vessel classes the user wants entities for."""
        return list(self.config_entry.options.get(CONF_VESSEL_CLASSES, DEFAULT_VESSEL_CLASSES))

    @property
    def track_statuses(self) -> list[str]:
        """Statuses the user wants ranked sensors for."""
        return list(self.config_entry.options.get(CONF_TRACK_STATUSES, DEFAULT_STATUSES))

    @property
    def tracked_ships(self) -> list[str]:
        """Ship names the user follows."""
        return list(self.config_entry.options.get(CONF_TRACKED_SHIPS, []))

    @property
    def tracked_berths(self) -> list[str]:
        """Berths the user wants sensors for."""
        return list(self.config_entry.options.get(CONF_TRACKED_BERTHS, DEFAULT_BERTHS))

    async def _async_update_data(self) -> PortSchedule:
        """Fetch the latest schedule."""
        try:
            return await self.client.async_get_schedule(self.hass.async_add_executor_job)
        except PortScheduleConnectionError as err:
            raise UpdateFailedUnreachable(
                translation_domain=DOMAIN,
                translation_key="update_failed",
                translation_placeholders={"error": str(err)},
            ) from err
        except PortScheduleError as err:
            raise UpdateFailed(
                translation_domain=DOMAIN,
                translation_key="update_failed",
                translation_placeholders={"error": str(err)},
            ) from err
