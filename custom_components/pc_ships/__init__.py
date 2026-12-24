"""The Port Canaveral Ships integration."""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import config_validation as cv, issue_registry as ir
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.typing import ConfigType

from .cleanup import async_remove_unused
from .const import (
    CARD_FILENAME,
    CONF_SHOW_PANEL,
    CONF_TRACKED_BERTHS,
    CONF_TRACKED_SHIPS,
    DEFAULT_BERTHS,
    DOMAIN,
    PANEL_COMPONENT,
    PANEL_FILENAME,
    PANEL_ICON,
    PANEL_TITLE,
    PANEL_URL_PATH,
    SIGNAL_DATA_UPDATED,
    URL_BASE,
)
from .coordinator import (
    PortCanaveralConfigEntry,
    PortCanaveralCoordinator,
    PortCanaveralRuntimeData,
)
from .websocket import async_register_websocket

_LOGGER = logging.getLogger(__name__)

PLATFORMS: list[Platform] = [Platform.BINARY_SENSOR, Platform.CALENDAR, Platform.SENSOR]
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

_WWW = Path(__file__).parent / "www"
_FRONTEND_KEY = f"{DOMAIN}_frontend"


def _read_version() -> str:
    manifest = Path(__file__).parent / "manifest.json"
    return str(json.loads(manifest.read_text(encoding="utf-8"))["version"])


def _list_ship_images() -> dict[str, str]:
    """Ship photo names, bundled ones plus any the user added.

    User photos live in www/images/user/ (kept across updates by the
    Marketplace's persistent_directory) and win over bundled ones.
    """
    images: dict[str, str] = {}
    for folder in ("ships", "user"):
        for path in (_WWW / "images" / folder).glob("*.png"):
            images[path.stem] = f"{URL_BASE}/images/{folder}/{path.name}"
    return images


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Register the static files and websocket API once per run."""
    async_register_websocket(hass)
    return True


async def _async_register_frontend(hass: HomeAssistant, entry: PortCanaveralConfigEntry) -> None:
    """Serve images and scripts; register the card and the sidebar panel.

    These stay registered across entry reloads, so following a ship from the
    panel (which reloads the entry) never pulls the panel out from under the
    user. They are removed when the entry is deleted or the panel switched off.
    """
    state: dict[str, Any] = hass.data.setdefault(_FRONTEND_KEY, {})
    version = await hass.async_add_executor_job(_read_version)

    if not state.get("static"):
        await hass.http.async_register_static_paths(
            [StaticPathConfig(URL_BASE, str(_WWW), cache_headers=False)]
        )
        state["static"] = True

    if not state.get("card"):
        card_url = f"{URL_BASE}/frontend/{CARD_FILENAME}?v={version}"
        frontend.add_extra_js_url(hass, card_url)
        state["card"] = card_url

    want_panel = entry.options.get(CONF_SHOW_PANEL, True)
    if want_panel and not state.get("panel"):
        await panel_custom.async_register_panel(
            hass,
            frontend_url_path=PANEL_URL_PATH,
            webcomponent_name=PANEL_COMPONENT,
            sidebar_title=PANEL_TITLE,
            sidebar_icon=PANEL_ICON,
            module_url=f"{URL_BASE}/frontend/{PANEL_FILENAME}?v={version}",
            embed_iframe=False,
            require_admin=False,
        )
        state["panel"] = True
    elif not want_panel and state.get("panel"):
        _remove_panel(hass)


@callback
def _remove_panel(hass: HomeAssistant) -> None:
    state: dict[str, Any] = hass.data.setdefault(_FRONTEND_KEY, {})
    if state.pop("panel", False):
        frontend.async_remove_panel(hass, PANEL_URL_PATH, warn_if_unknown=False)


async def async_remove_entry(hass: HomeAssistant, entry: PortCanaveralConfigEntry) -> None:
    """The integration was deleted: take the panel and card away."""
    _remove_panel(hass)
    state: dict[str, Any] = hass.data.setdefault(_FRONTEND_KEY, {})
    if card_url := state.pop("card", None):
        frontend.remove_extra_js_url(hass, card_url)


async def async_setup_entry(hass: HomeAssistant, entry: PortCanaveralConfigEntry) -> bool:
    """Set up Port Canaveral Ships from a config entry."""
    coordinator = PortCanaveralCoordinator(hass, entry)
    await coordinator.async_config_entry_first_refresh()

    images = await hass.async_add_executor_job(_list_ship_images)
    entry.runtime_data = PortCanaveralRuntimeData(coordinator=coordinator, ship_images=images)

    @callback
    def _notify() -> None:
        async_dispatcher_send(hass, SIGNAL_DATA_UPDATED)

    entry.async_on_unload(coordinator.async_add_listener(_notify))

    async_remove_unused(hass, entry)
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    await _async_register_frontend(hass, entry)
    _notify()
    return True


async def async_unload_entry(hass: HomeAssistant, entry: PortCanaveralConfigEntry) -> bool:
    """Unload a config entry."""
    unloaded = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if unloaded:
        async_dispatcher_send(hass, SIGNAL_DATA_UPDATED)
    return unloaded


async def async_migrate_entry(hass: HomeAssistant, entry: PortCanaveralConfigEntry) -> bool:
    """Upgrade entries made by 0.x (version 1) to version 2.

    Options carry over; 2026.12 adds followed ships, berth sensors and the panel.
    0.x also wrote a "PC Ships" dashboard into Home Assistant's storage; 2026.12
    replaces it with the panel, so a repair tells the user it can be deleted.
    """
    if entry.version > 2:
        return False
    if entry.version == 1:
        options = {
            CONF_TRACKED_SHIPS: [],
            CONF_TRACKED_BERTHS: list(DEFAULT_BERTHS),
            CONF_SHOW_PANEL: True,
            **entry.options,
        }
        hass.config_entries.async_update_entry(entry, options=options, version=2, minor_version=1)
        ir.async_create_issue(
            hass,
            DOMAIN,
            "legacy_dashboard",
            is_fixable=False,
            is_persistent=True,
            severity=ir.IssueSeverity.WARNING,
            translation_key="legacy_dashboard",
            learn_more_url="https://github.com/mattbratt/pc_ships#upgrading-from-0x",
        )
        _LOGGER.info("Migrated Port Canaveral Ships entry to version 2")
    return True
