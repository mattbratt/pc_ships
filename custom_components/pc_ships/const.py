"""Constants for the Port Canaveral Ships integration."""

from __future__ import annotations

from typing import Final
from zoneinfo import ZoneInfo

DOMAIN: Final = "pc_ships"
NAME: Final = "Port Canaveral Ships"
MANUFACTURER: Final = "Canaveral Port Authority"

# The port publishes every time in its own local time.
PORT_TZ: Final = ZoneInfo("America/New_York")

SCHEDULE_URL: Final = (
    "https://3867087.extforms.netsuite.com/app/site/hosting/scriptlet.nl?"
    "script=1183&deploy=1&compid=3867087&ns-at=AAEJ7tMQo3zDG9o8drR5sYhZx-"
    "SzIrCmA26Jo-BI8lM707JC8Hc&type=All"
)
REQUEST_TIMEOUT: Final = 45  # seconds

# Option keys. The string values are stored in existing config entries and must
# not change.
CONF_TRACK_STATUSES: Final = "track_statuses"
CONF_UPDATE_INTERVAL_MINUTES: Final = "update_interval_minutes"
CONF_VESSEL_CLASSES: Final = "vessel_classes"
CONF_SENSOR_COUNT_IN_PORT: Final = "sensor_count_in_port"
CONF_SENSOR_COUNT_CONFIRMED: Final = "sensor_count_confirmed"
CONF_SENSOR_COUNT_SCHEDULED: Final = "sensor_count_scheduled"
CONF_SENSOR_COUNT_DEPARTED: Final = "sensor_count_departed"
CONF_TRACKED_SHIPS: Final = "tracked_ships"
CONF_TRACKED_BERTHS: Final = "tracked_berths"
CONF_SHOW_PANEL: Final = "show_panel"

STATUS_IN_PORT: Final = "In Port"
STATUS_CONFIRMED: Final = "Confirmed"
STATUS_SCHEDULED: Final = "Scheduled"
STATUS_DEPARTED: Final = "Departed"
VALID_STATUSES: Final = [
    STATUS_IN_PORT,
    STATUS_CONFIRMED,
    STATUS_SCHEDULED,
    STATUS_DEPARTED,
]
# Ranked sensors are optional; the summary, berth and followed-ship entities
# cover most uses.
DEFAULT_STATUSES: Final[list[str]] = []

# Slugs used for translation keys and enum sensor states.
STATUS_SLUGS: Final = {
    STATUS_IN_PORT: "in_port",
    STATUS_CONFIRMED: "confirmed",
    STATUS_SCHEDULED: "scheduled",
    STATUS_DEPARTED: "departed",
}
SHIP_STATE_NOT_SCHEDULED: Final = "not_scheduled"

STATUS_SENSOR_COUNT_KEYS: Final = {
    STATUS_IN_PORT: CONF_SENSOR_COUNT_IN_PORT,
    STATUS_CONFIRMED: CONF_SENSOR_COUNT_CONFIRMED,
    STATUS_SCHEDULED: CONF_SENSOR_COUNT_SCHEDULED,
    STATUS_DEPARTED: CONF_SENSOR_COUNT_DEPARTED,
}

CLASS_PASSENGER: Final = "Passenger"
CLASS_CARGO: Final = "Cargo"
VALID_VESSEL_CLASSES: Final = [CLASS_PASSENGER, CLASS_CARGO]
DEFAULT_VESSEL_CLASSES: Final = [CLASS_PASSENGER, CLASS_CARGO]

DEFAULT_UPDATE_INTERVAL: Final = 20  # minutes
MIN_UPDATE_INTERVAL: Final = 15  # minutes
DEFAULT_SENSOR_COUNT: Final = 3
MAX_SENSOR_COUNT: Final = 30

# Cruise terminals, in the order the port numbers them. Cargo berths are
# discovered from the schedule.
CRUISE_BERTHS: Final = ["CT01", "CT03", "CT05", "CT06", "CT08", "CT10"]
CARGO_BERTHS: Final = [
    "NCB1A",
    "NCB1B",
    "NCB2",
    "NCB3",
    "NCB4",
    "NCB5",
    "NCB6",
    "NCB7",
    "NCB8",
    "SCB1",
    "SCB2",
    "SCB3",
    "SCB4",
]
ALL_BERTHS: Final = CRUISE_BERTHS + CARGO_BERTHS
DEFAULT_BERTHS: Final = list(CRUISE_BERTHS)

# Frontend
URL_BASE: Final = "/pc_ships"
PANEL_URL_PATH: Final = "port-canaveral"
PANEL_COMPONENT: Final = "pc-ships-panel"
PANEL_TITLE: Final = "Port Canaveral"
PANEL_ICON: Final = "mdi:ferry"
CARD_FILENAME: Final = "pc-ships-card.js"
PANEL_FILENAME: Final = "pc-ships-panel.js"

# Dispatcher signal fired after every coordinator refresh, used by the
# websocket subscription.
SIGNAL_DATA_UPDATED: Final = f"{DOMAIN}_data_updated"
