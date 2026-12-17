"""Shared fixtures for Port Canaveral Ships tests."""

from __future__ import annotations

from pathlib import Path

import pytest
from pytest_homeassistant.common import MockConfigEntry

from custom_components.pc_ships.const import (
    CONF_SHOW_PANEL,
    CONF_TRACK_STATUSES,
    CONF_TRACKED_BERTHS,
    CONF_TRACKED_SHIPS,
    CONF_VESSEL_CLASSES,
    DOMAIN,
    SCHEDULE_URL,
)

FIXTURE = Path(__file__).parent / "fixtures" / "schedule.html"

# 12:00 Eastern daylight time on 3 July 2026.
NOW = "2026-07-03T16:00:00+00:00"


@pytest.fixture
def schedule_html() -> str:
    """The trimmed schedule page."""
    return FIXTURE.read_text(encoding="utf-8")


@pytest.fixture
def mock_schedule(aioclient_mock, schedule_html):
    """Serve the fixture at the port's URL."""
    aioclient_mock.get(SCHEDULE_URL, text=schedule_html)
    return aioclient_mock


@pytest.fixture
def options() -> dict:
    """Options for a typical entry."""
    return {
        CONF_VESSEL_CLASSES: ["Passenger", "Cargo"],
        CONF_TRACK_STATUSES: ["In Port", "Confirmed"],
        CONF_TRACKED_SHIPS: ["DISNEY WISH"],
        CONF_TRACKED_BERTHS: ["CT06", "CT10"],
        CONF_SHOW_PANEL: True,
        "sensor_count_in_port": 2,
        "sensor_count_confirmed": 2,
        "sensor_count_scheduled": 2,
        "sensor_count_departed": 2,
        "update_interval_minutes": 20,
    }


@pytest.fixture
def entry(hass, options) -> MockConfigEntry:
    """A version 2 entry added to hass."""
    e = MockConfigEntry(
        domain=DOMAIN, title="Port Canaveral Ships", data={}, options=options, version=2
    )
    e.add_to_hass(hass)
    return e
