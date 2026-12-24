"""Client for the Port Canaveral public ship schedule."""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Callable
from datetime import UTC, datetime
import logging

import aiohttp
from bs4 import BeautifulSoup, Tag

from .const import REQUEST_TIMEOUT, SCHEDULE_URL
from .models import PortSchedule, VesselVisit

_LOGGER = logging.getLogger(__name__)

# The port's site rejects requests without a browser-like agent now and then.
_HEADERS = {
    "User-Agent": "Mozilla/5.0 (HomeAssistant; pc_ships) AppleWebKit/537.36",
    "Accept": "text/html,application/xhtml+xml",
}

_REQUIRED_COLUMNS = ("Status", "Vessel")


class PortScheduleError(Exception):
    """The schedule could not be fetched or read."""


class PortScheduleConnectionError(PortScheduleError):
    """The port's site could not be reached."""


class PortScheduleParseError(PortScheduleError):
    """The page was fetched but no usable schedule was found in it."""


def parse_schedule_html(html: str) -> list[VesselVisit]:
    """Parse the schedule table into visits. Runs in an executor (CPU bound).

    The port lists weeks of past and future visits, so a table without the
    expected columns or without any ship means the page changed or was served
    incomplete. That is an error: reading it as "no ships" would show every
    berth as vacant.
    """
    soup = BeautifulSoup(html, "html.parser")
    table = soup.find("table", id="ship-schedule")
    if not isinstance(table, Tag):
        raise PortScheduleParseError("Schedule table not found in the page")

    header: list[str] = []
    thead = table.find("thead")
    if isinstance(thead, Tag):
        header = [th.get_text(strip=True) for th in thead.find_all("th")]
    tbody = table.find("tbody")
    rows = tbody if isinstance(tbody, Tag) else table
    visits: list[VesselVisit] = []
    for row in rows.find_all("tr"):
        cells = [c.get_text(" ", strip=True) for c in row.find_all(["td", "th"])]
        if not cells:
            continue
        if not header:
            header = cells
            continue
        if cells == header or cells[0].startswith("Legend"):
            continue
        record = dict(zip(header, cells, strict=False))
        if not record.get("Vessel"):
            continue
        visits.append(VesselVisit.from_row(record))

    if missing := [name for name in _REQUIRED_COLUMNS if name not in header]:
        raise PortScheduleParseError(f"Schedule table has no {' or '.join(missing)} column")
    if not visits:
        raise PortScheduleParseError("Schedule table lists no ships")
    return visits


class PortCanaveralClient:
    """Fetches and parses the published schedule."""

    def __init__(self, session: aiohttp.ClientSession) -> None:
        """Use Home Assistant's shared aiohttp session."""
        self._session = session

    async def async_fetch_html(self) -> str:
        """Download the schedule page."""
        try:
            async with asyncio.timeout(REQUEST_TIMEOUT):
                async with self._session.get(SCHEDULE_URL, headers=_HEADERS) as resp:
                    resp.raise_for_status()
                    return await resp.text()
        except (TimeoutError, aiohttp.ClientError) as err:
            raise PortScheduleConnectionError(
                f"Could not reach the Port Canaveral schedule: {err}"
            ) from err

    async def async_get_schedule(
        self, hass_executor: Callable[..., Awaitable[list[VesselVisit]]]
    ) -> PortSchedule:
        """Fetch and parse the schedule.

        hass_executor is hass.async_add_executor_job, so the HTML parsing runs
        off the event loop.
        """
        html = await self.async_fetch_html()
        visits = await hass_executor(parse_schedule_html, html)
        _LOGGER.debug("Parsed %d visits from the port schedule", len(visits))
        return PortSchedule(visits=visits, fetched_at=datetime.now(UTC))
