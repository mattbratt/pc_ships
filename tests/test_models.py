"""Parsing and time handling."""

from __future__ import annotations

from datetime import UTC, datetime

from custom_components.pc_ships.api import parse_schedule_html
from custom_components.pc_ships.models import PortSchedule, parse_port_datetime


def test_port_times_are_eastern_with_dst() -> None:
    """Summer is UTC-4, winter UTC-5, whatever the host time zone."""
    summer = parse_port_datetime("7/4/2026", "04:30")
    winter = parse_port_datetime("1/9/2027", "06:00")
    assert summer.astimezone(UTC) == datetime(2026, 7, 4, 8, 30, tzinfo=UTC)
    assert winter.astimezone(UTC) == datetime(2027, 1, 9, 11, 0, tzinfo=UTC)


def test_unparseable_times_are_none() -> None:
    """Blank or TBD times give None instead of a wrong time."""
    assert parse_port_datetime("7/6/2026", "") is None
    assert parse_port_datetime("7/6/2026", "TBD") is None
    assert parse_port_datetime("", "10:00") is None


def test_parse_fixture(schedule_html) -> None:
    """Rows, classes, tugs, flags and numbers come out right."""
    visits = parse_schedule_html(schedule_html)
    assert len(visits) == 8
    by_name = {v.vessel: v for v in visits}
    wish = by_name["DISNEY WISH"]
    assert wish.vessel_class == "Passenger"
    assert wish.flag_code == "bs"
    assert wish.loa_ft == 1119
    assert not wish.is_tug
    tug = by_name["TG ADDYSON MARIE / BG NOSAT 1219"]
    assert tug.is_tug and tug.vessel_class == "Cargo"
    saga = by_name["SAGA FRONTIER"]
    assert saga.arrival is None and saga.arrival_day is not None


def test_schedule_ordering(schedule_html) -> None:
    """In port: first to leave first. Departed: most recent first."""
    schedule = PortSchedule(visits=parse_schedule_html(schedule_html), fetched_at=datetime.now(UTC))
    in_port = schedule.by_status("In Port")
    assert [v.vessel for v in in_port] == ["CARNIVAL VISTA", "PACIFIC DIVA"]
    assert [v.vessel for v in schedule.for_vessel("Disney Wish")] == ["DISNEY WISH", "DISNEY WISH"]
    assert schedule.at_berth("CT06").vessel == "CARNIVAL VISTA"
    assert schedule.at_berth("CT01") is None


def test_display_name_matches_panel() -> None:
    """Names read the same as in the panel."""
    from custom_components.pc_ships.models import display_name

    assert display_name("STAR OF THE SEAS") == "Star of the Seas"
    assert display_name("MSC SEASHORE") == "MSC Seashore"
    assert display_name("TG ADDYSON MARIE / BG NOSAT 1219") == "TG Addyson Marie / BG Nosat 1219"
    assert display_name("THE CALYPSO") == "The Calypso"
