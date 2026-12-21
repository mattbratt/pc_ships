"""Data models for the Port Canaveral Ships integration."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime
import re
from typing import Any

from .const import (
    CLASS_CARGO,
    CLASS_PASSENGER,
    CRUISE_BERTHS,
    PORT_TZ,
    STATUS_CONFIRMED,
    STATUS_DEPARTED,
    STATUS_IN_PORT,
    STATUS_SCHEDULED,
)
from .flags import flag_code

STATUS_RANK = {
    STATUS_IN_PORT: 1,
    STATUS_CONFIRMED: 2,
    STATUS_SCHEDULED: 3,
    STATUS_DEPARTED: 4,
}


def parse_port_date(value: str) -> date | None:
    """Parse the port's M/D/YYYY date."""
    value = (value or "").strip()
    if not value:
        return None
    try:
        return datetime.strptime(value, "%m/%d/%Y").date()
    except ValueError:
        return None


def parse_port_datetime(date_str: str, time_str: str) -> datetime | None:
    """Combine the port's M/D/YYYY date and HH:MM time into an aware datetime.

    The port publishes local (Eastern) wall-clock times, so the result is
    anchored to America/New_York. Home Assistant converts it to each user's
    own time zone when it is displayed.
    """
    day = parse_port_date(date_str)
    time_str = (time_str or "").strip()
    if day is None or not time_str:
        return None
    try:
        clock = datetime.strptime(time_str, "%H:%M").time()
    except ValueError:
        return None
    return datetime.combine(day, clock, tzinfo=PORT_TZ)


def parse_float(value: str) -> float | None:
    """Parse a number such as a draft or a length, tolerating junk."""
    match = re.search(r"-?\d+(?:\.\d+)?", value or "")
    return float(match.group()) if match else None


def vessel_slug(name: str) -> str:
    """Return a stable id for a vessel name: 'Disney Wish' -> 'disney_wish'."""
    return re.sub(r"[^a-z0-9]+", "_", name.strip().lower()).strip("_")


def image_key(name: str) -> str:
    """Return the ship image file stem: 'Disney Wish' -> 'DISNEYWISH'."""
    return re.sub(r"[^A-Z0-9]", "", name.upper())


# Kept in step with titleCase() in www/frontend/pcs-core.js, so names read the
# same in the panel, the calendar and device names.
_KEEP_UPPER = frozenset(
    {
        "MSC",
        "NCL",
        "TG",
        "BG",
        "LNG",
        "II",
        "III",
        "IV",
        "USA",
        "US",
        "MV",
        "ATB",
        "ITB",
        "NCB",
        "SCB",
        "CT",
    }
)
_SMALL = frozenset({"of", "the", "and", "a", "an", "de", "la", "del", "di", "da", "on", "at"})


def display_name(name: str) -> str:
    """Title-case a schedule name, e.g. "STAR OF THE SEAS" -> "Star of the Seas"."""
    parts = re.split(r"(\s+|/|-)", (name or "").lower())
    out = []
    for i, word in enumerate(parts):
        if not word.strip() or word in ("/", "-"):
            out.append(word)
        elif word.upper() in _KEEP_UPPER:
            out.append(word.upper())
        elif i > 0 and word in _SMALL:
            out.append(word)
        else:
            out.append(word[:1].upper() + word[1:])
    return "".join(out)


def normalize_ship_name(name: str) -> str:
    """Normalise user-typed ship names so they match the schedule."""
    return re.sub(r"\s+", " ", name.strip()).upper()


@dataclass(frozen=True, slots=True)
class VesselVisit:
    """One row of the port schedule: a single call of a vessel at a berth."""

    status: str
    vessel: str
    berth: str
    arrival: datetime | None
    departure: datetime | None
    arrival_day: date | None
    departure_day: date | None
    arrival_draft: float | None
    departure_draft: float | None
    cargo_type: str
    flag: str
    loa_ft: float | None
    operation: str
    pilot: str
    tug: str
    agent: str
    security: str
    address: str

    @property
    def vessel_class(self) -> str:
        """Passenger if the port lists the cargo as passengers, else cargo."""
        return CLASS_PASSENGER if self.cargo_type.strip().lower() == "passenger" else CLASS_CARGO

    @property
    def is_tug(self) -> bool:
        """Tug and barge combinations are listed with a 'TG' prefix."""
        return self.vessel.strip().upper().startswith("TG ")

    @property
    def is_cruise_terminal(self) -> bool:
        """Return True when the visit is at one of the cruise terminals."""
        return self.berth in CRUISE_BERTHS

    @property
    def flag_code(self) -> str:
        """ISO 3166-1 alpha-2 code for the flag state, or ''."""
        return flag_code(self.flag)

    @property
    def slug(self) -> str:
        """Stable vessel id."""
        return vessel_slug(self.vessel)

    @property
    def visit_id(self) -> str:
        """Stable id for this visit, used by the calendar and the panel."""
        stamp = self.arrival.isoformat() if self.arrival else str(self.arrival_day)
        return f"{self.slug}@{self.berth}@{stamp}"

    def as_dict(self) -> dict[str, Any]:
        """Serialise for the websocket API and diagnostics."""
        return {
            "id": self.visit_id,
            "status": self.status,
            "vessel": self.vessel,
            "slug": self.slug,
            "image": image_key(self.vessel),
            "berth": self.berth,
            "arrival": self.arrival.isoformat() if self.arrival else None,
            "departure": self.departure.isoformat() if self.departure else None,
            "arrival_draft_ft": self.arrival_draft,
            "departure_draft_ft": self.departure_draft,
            "cargo_type": self.cargo_type,
            "vessel_class": self.vessel_class,
            "is_tug": self.is_tug,
            "flag": self.flag,
            "flag_code": self.flag_code,
            "loa_ft": self.loa_ft,
            "operation": self.operation,
            "pilot": self.pilot,
            "tug": self.tug,
            "agent": self.agent,
            "security": self.security,
            "address": self.address,
        }

    @classmethod
    def from_row(cls, row: dict[str, str]) -> VesselVisit:
        """Build a visit from one table row keyed by the table header."""

        def get(key: str) -> str:
            return (row.get(key) or "").strip()

        return cls(
            status=get("Status"),
            vessel=re.sub(r"\s+", " ", get("Vessel")),
            berth=get("Arrival Berth") or get("Berth"),
            arrival=parse_port_datetime(get("Arrival Date"), get("ETA Time")),
            departure=parse_port_datetime(get("Departure Date"), get("ETD Time")),
            arrival_day=parse_port_date(get("Arrival Date")),
            departure_day=parse_port_date(get("Departure Date")),
            arrival_draft=parse_float(get("Arrival Draft")),
            departure_draft=parse_float(get("Departure Draft")),
            cargo_type=get("Cargo Type"),
            flag=get("Flag"),
            loa_ft=parse_float(get("LOA")),
            operation=get("Off / Onload"),
            pilot=get("Pilot Provider"),
            tug=get("Tug Provider"),
            agent=get("Vessel Agent"),
            security=get("Facility Security Plan"),
            address=get("Address"),
        )


def _sort_key(visit: VesselVisit) -> tuple[int, float]:
    when = visit.arrival or visit.departure
    return (STATUS_RANK.get(visit.status, 99), when.timestamp() if when else 0.0)


@dataclass(slots=True)
class PortSchedule:
    """Everything the port currently publishes, plus lookup helpers."""

    visits: list[VesselVisit]
    fetched_at: datetime
    berths: list[str] = field(default_factory=list)

    def __post_init__(self) -> None:
        """Sort visits and collect the berths in use."""
        self.visits.sort(key=_sort_key)
        seen = {v.berth for v in self.visits if v.berth}
        self.berths = sorted(seen)

    def by_status(self, status: str, classes: list[str] | None = None) -> list[VesselVisit]:
        """Visits with a status, in the order that is useful for that status.

        In Port: first to depart first. Confirmed/Scheduled: first to arrive
        first. Departed: most recent departure first.
        """
        visits = [
            v
            for v in self.visits
            if v.status == status and (classes is None or v.vessel_class in classes)
        ]
        far = datetime.max.replace(tzinfo=PORT_TZ)
        early = datetime.min.replace(tzinfo=PORT_TZ)
        if status == STATUS_IN_PORT:
            visits.sort(key=lambda v: v.departure or far)
        elif status == STATUS_DEPARTED:
            visits.sort(key=lambda v: v.departure or early, reverse=True)
        else:
            visits.sort(key=lambda v: v.arrival or far)
        return visits

    def for_vessel(self, name: str) -> list[VesselVisit]:
        """All visits for a vessel, oldest first."""
        wanted = normalize_ship_name(name)
        far = datetime.max.replace(tzinfo=PORT_TZ)
        return sorted(
            (v for v in self.visits if v.vessel.upper() == wanted),
            key=lambda v: v.arrival or v.departure or far,
        )

    def at_berth(self, berth: str) -> VesselVisit | None:
        """The vessel the port lists as in port at a berth, if any."""
        for visit in self.visits:
            if visit.berth == berth and visit.status == STATUS_IN_PORT:
                return visit
        return None

    def next_at_berth(self, berth: str, now: datetime) -> VesselVisit | None:
        """The next vessel due at a berth."""
        upcoming = [
            v
            for v in self.visits
            if v.berth == berth
            and v.status in (STATUS_CONFIRMED, STATUS_SCHEDULED)
            and v.arrival is not None
            and v.arrival >= now
        ]
        return min(upcoming, key=lambda v: v.arrival, default=None)  # type: ignore[arg-type,return-value]

    def vessel_names(self) -> list[str]:
        """All distinct vessel names, alphabetically."""
        return sorted({v.vessel for v in self.visits if v.vessel})
