"""Diagnostics for Port Canaveral Ships."""

from __future__ import annotations

from collections import Counter
from typing import Any

from homeassistant.core import HomeAssistant

from .coordinator import PortCanaveralConfigEntry


async def async_get_config_entry_diagnostics(
    hass: HomeAssistant, entry: PortCanaveralConfigEntry
) -> dict[str, Any]:
    """Options, fetch health and a summary of the schedule (all public data)."""
    coordinator = entry.runtime_data.coordinator
    data = coordinator.data
    error = coordinator.last_exception
    return {
        "options": dict(entry.options),
        "last_update_success": coordinator.last_update_success,
        "last_exception": f"{type(error).__name__}: {error}" if error else None,
        "fetched_at": data.fetched_at.isoformat() if data else None,
        "visit_count": len(data.visits) if data else 0,
        "status_counts": dict(Counter(v.status for v in data.visits)) if data else {},
        "berths_seen": data.berths if data else [],
        "ship_images": len(entry.runtime_data.ship_images),
        "sample_visits": [v.as_dict() for v in data.visits[:5]] if data else [],
    }
