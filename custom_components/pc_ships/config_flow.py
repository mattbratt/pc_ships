"""Config and options flows for Port Canaveral Ships."""

from __future__ import annotations

import logging
from typing import Any

import voluptuous as vol

from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    OptionsFlowWithReload,
)
from homeassistant.core import HomeAssistant, callback
from homeassistant.data_entry_flow import section
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.selector import (
    BooleanSelector,
    NumberSelector,
    NumberSelectorConfig,
    NumberSelectorMode,
    SelectSelector,
    SelectSelectorConfig,
    SelectSelectorMode,
)

from .api import PortCanaveralClient, PortScheduleError
from .const import (
    ALL_BERTHS,
    CONF_SENSOR_COUNT_CONFIRMED,
    CONF_SENSOR_COUNT_DEPARTED,
    CONF_SENSOR_COUNT_IN_PORT,
    CONF_SENSOR_COUNT_SCHEDULED,
    CONF_SHOW_PANEL,
    CONF_TRACK_STATUSES,
    CONF_TRACKED_BERTHS,
    CONF_TRACKED_SHIPS,
    CONF_UPDATE_INTERVAL_MINUTES,
    CONF_VESSEL_CLASSES,
    DEFAULT_BERTHS,
    DEFAULT_SENSOR_COUNT,
    DEFAULT_STATUSES,
    DEFAULT_UPDATE_INTERVAL,
    DEFAULT_VESSEL_CLASSES,
    DOMAIN,
    MAX_SENSOR_COUNT,
    MIN_UPDATE_INTERVAL,
    NAME,
    VALID_STATUSES,
    VALID_VESSEL_CLASSES,
)
from .models import normalize_ship_name

_LOGGER = logging.getLogger(__name__)

SECTION_SLOTS = "slot_sensors"
SLOT_KEYS = (
    CONF_SENSOR_COUNT_IN_PORT,
    CONF_SENSOR_COUNT_CONFIRMED,
    CONF_SENSOR_COUNT_SCHEDULED,
    CONF_SENSOR_COUNT_DEPARTED,
)

DEFAULT_OPTIONS: dict[str, Any] = {
    CONF_VESSEL_CLASSES: DEFAULT_VESSEL_CLASSES,
    CONF_TRACK_STATUSES: DEFAULT_STATUSES,
    CONF_TRACKED_SHIPS: [],
    CONF_TRACKED_BERTHS: DEFAULT_BERTHS,
    CONF_UPDATE_INTERVAL_MINUTES: DEFAULT_UPDATE_INTERVAL,
    CONF_SHOW_PANEL: True,
    **dict.fromkeys(SLOT_KEYS, DEFAULT_SENSOR_COUNT),
}


def build_schema(values: dict[str, Any], ship_names: list[str]) -> vol.Schema:
    """The form shared by setup and options, prefilled with values."""
    tracked = [normalize_ship_name(s) for s in values.get(CONF_TRACKED_SHIPS, [])]
    ships = sorted(set(ship_names) | set(tracked))
    slot_count = NumberSelector(
        NumberSelectorConfig(min=0, max=MAX_SENSOR_COUNT, step=1, mode=NumberSelectorMode.BOX)
    )
    return vol.Schema(
        {
            vol.Required(CONF_TRACKED_SHIPS, default=tracked): SelectSelector(
                SelectSelectorConfig(
                    options=ships,
                    multiple=True,
                    custom_value=True,
                    sort=True,
                    mode=SelectSelectorMode.DROPDOWN,
                )
            ),
            vol.Required(CONF_VESSEL_CLASSES, default=values[CONF_VESSEL_CLASSES]): SelectSelector(
                SelectSelectorConfig(
                    options=VALID_VESSEL_CLASSES,
                    multiple=True,
                    mode=SelectSelectorMode.LIST,
                )
            ),
            vol.Required(CONF_TRACKED_BERTHS, default=values[CONF_TRACKED_BERTHS]): SelectSelector(
                SelectSelectorConfig(
                    options=ALL_BERTHS, multiple=True, mode=SelectSelectorMode.DROPDOWN
                )
            ),
            vol.Required(CONF_SHOW_PANEL, default=values[CONF_SHOW_PANEL]): BooleanSelector(),
            vol.Required(
                CONF_UPDATE_INTERVAL_MINUTES, default=values[CONF_UPDATE_INTERVAL_MINUTES]
            ): NumberSelector(
                NumberSelectorConfig(
                    min=MIN_UPDATE_INTERVAL,
                    max=240,
                    step=5,
                    unit_of_measurement="min",
                    mode=NumberSelectorMode.BOX,
                )
            ),
            vol.Required(SECTION_SLOTS): section(
                vol.Schema(
                    {
                        vol.Required(
                            CONF_TRACK_STATUSES, default=values[CONF_TRACK_STATUSES]
                        ): SelectSelector(
                            SelectSelectorConfig(
                                options=VALID_STATUSES,
                                multiple=True,
                                mode=SelectSelectorMode.LIST,
                            )
                        ),
                        **{vol.Required(key, default=values[key]): slot_count for key in SLOT_KEYS},
                    }
                ),
                {"collapsed": True},
            ),
        }
    )


def flatten(user_input: dict[str, Any]) -> dict[str, Any]:
    """Turn form input into stored options."""
    data = {k: v for k, v in user_input.items() if k != SECTION_SLOTS}
    data.update(user_input.get(SECTION_SLOTS, {}))
    data[CONF_TRACKED_SHIPS] = sorted(
        {normalize_ship_name(s) for s in data.get(CONF_TRACKED_SHIPS, []) if s.strip()}
    )
    data[CONF_UPDATE_INTERVAL_MINUTES] = int(data[CONF_UPDATE_INTERVAL_MINUTES])
    for key in SLOT_KEYS:
        data[key] = int(data[key])
    return data


def with_defaults(options: dict[str, Any]) -> dict[str, Any]:
    """Options merged over defaults, ignoring keys set to None by 0.x bugs."""
    return {**DEFAULT_OPTIONS, **{k: v for k, v in options.items() if v is not None}}


async def _fetch_ship_names(hass: HomeAssistant) -> list[str]:
    client = PortCanaveralClient(async_get_clientsession(hass))
    schedule = await client.async_get_schedule(hass.async_add_executor_job)
    return schedule.vessel_names()


class PortCanaveralConfigFlow(ConfigFlow, domain=DOMAIN):
    """Set up the integration."""

    VERSION = 2
    MINOR_VERSION = 1

    def __init__(self) -> None:
        """Start with no known ships."""
        self._ship_names: list[str] | None = None

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Check the port's site is reachable, then ask for preferences."""
        if user_input is not None and self._ship_names is not None:
            return self.async_create_entry(title=NAME, data={}, options=flatten(user_input))

        # First visit, or "Submit" on the error form: (re)try the port's site.
        try:
            self._ship_names = await _fetch_ship_names(self.hass)
        except PortScheduleError as err:
            _LOGGER.warning("Port schedule unavailable during setup: %s", err)
            return self.async_show_form(
                step_id="user", data_schema=vol.Schema({}), errors={"base": "cannot_connect"}
            )

        return self.async_show_form(
            step_id="user",
            data_schema=build_schema(DEFAULT_OPTIONS, self._ship_names or []),
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> PortCanaveralOptionsFlow:
        """Options are edited with the same form."""
        return PortCanaveralOptionsFlow()


class PortCanaveralOptionsFlow(OptionsFlowWithReload):
    """Change preferences; the entry reloads when saved."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        """Show the form prefilled with the current options."""
        if user_input is not None:
            # For options flows, `data` becomes the entry's new options.
            return self.async_create_entry(data=flatten(user_input))

        ship_names: list[str] = []
        runtime = getattr(self.config_entry, "runtime_data", None)
        if runtime is not None and runtime.coordinator.data is not None:
            ship_names = runtime.coordinator.data.vessel_names()
        return self.async_show_form(
            step_id="init",
            data_schema=build_schema(with_defaults(dict(self.config_entry.options)), ship_names),
        )
