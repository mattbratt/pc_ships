"""Client for the Port Canaveral public ship schedule."""

from __future__ import annotations

import asyncio
from datetime import UTC, datetime
import logging

import aiohttp
from bs4 import BeautifulSoup

from .const import REQUEST_TIMEOUT, SCHEDULE_URL
from .models import PortSchedule, VesselVisit

_LOGGER = logging.getLogger(__name__)

# The port's site rejects requests without a browser-like agent now and then.
_HEADERS = {
    "User-Agent": "Mozilla/5.0 (HomeAssistant; pc_ships) AppleWebKit/537.36",
    "Accept": "text/html,application/xhtml+xml",
}


class PortScheduleError(Exception):
    """The schedule could not be fetched or read."""


class PortScheduleConnectionError(PortScheduleError):
    """The port's site could not be reached."""


class PortScheduleParseError(PortScheduleError):
    """The page was fetched but no schedule table was found in it."""


def parse_schedule_html(html: str) -> list[VesselVisit]:
    """Parse the schedule table into visits. Runs in an executor (CPU bound)."""
    soup = BeautifulSoup(html, "html.parser")
    table = soup.find("table", id="ship-schedule")
    if table is None:
        raise PortScheduleParseError("Schedule table not found in the page")

    header: list[str] = []
    thead = table.find("thead")
    if thead is not None:
        header = [th.get_text(strip=True) for th in thead.find_all("th")]
    rows = table.find("tbody") or table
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

    if not header or "Vessel" not in header:
        raise PortScheduleParseError("Schedule table has no Vessel column")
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

    async def async_get_schedule(self, hass_executor) -> PortSchedule:
        """Fetch and parse the schedule.

        hass_executor is hass.async_add_executor_job, so the HTML parsing runs
        off the event loop.
        """
        html = await self.async_fetch_html()
        visits = await hass_executor(parse_schedule_html, html)
        _LOGGER.debug("Parsed %d visits from the port schedule", len(visits))
        return PortSchedule(visits=visits, fetched_at=datetime.now(UTC))
