"""Binary sensors for Port Canaveral Ships."""

from __future__ import annotations

from homeassistant.components.binary_sensor import BinarySensorEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from .const import STATUS_IN_PORT
from .coordinator import PortCanaveralConfigEntry, PortCanaveralCoordinator
from .entity import ShipEntity

PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant,
    entry: PortCanaveralConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """One 'in port' binary sensor per followed ship."""
    coordinator = entry.runtime_data.coordinator
    async_add_entities(ShipInPortSensor(coordinator, ship) for ship in coordinator.tracked_ships)


class ShipInPortSensor(ShipEntity, BinarySensorEntity):
    """On while the port lists the ship as in port."""

    def __init__(self, coordinator: PortCanaveralCoordinator, ship: str) -> None:
        """Set up the sensor."""
        super().__init__(coordinator, ship, "in_port")

    @property
    def is_on(self) -> bool:
        """True while the ship is alongside."""
        return any(v.status == STATUS_IN_PORT for v in self.visits)
