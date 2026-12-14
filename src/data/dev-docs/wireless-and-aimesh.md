Wireless bring-up starts in `rc/lan.c`. On Broadcom `CONFIG_BCMWL5` builds, `start_wl()` reads `lan_ifname` and `lan_ifnames`. For each interface, it gets the unit from the name with `get_ifname_unit()` when the name starts with `wl`, or probes the driver with `wl_probe()` or `wl_ioctl(..., WLC_GET_INSTANCE, ...)` for other names. It starts active interfaces with `wlconf <ifname> start`. When `wl%d_radio` is `0`, it runs `wlconf <ifname> down` and `wl -i <ifname> radio off`. `restart_wireless()` in the same file rebuilds and restarts the wireless interfaces.

## Wireless daemons

`start_services()` in `rc/services.c` starts the wireless helper daemons under the build flags. On Broadcom builds, the calls include `start_eapd()`, `start_acsd()`, `start_nas()`, `start_wps()`, `start_wpsaide()`, `start_wlc_nt()`, `start_wlc_monitor()`, `start_wlceventd()` and `start_hapdevent()`. `start_asd()` runs when `RTCONFIG_ASD` is set, and `start_bsd()` runs for Broadcom band steering builds.

The helper directories are:

| Directory | Role |
| --- | --- |
| `wpa_supplicant/` | WPA/WPA2/WPA3 supplicant and `wpa_cli` |
| `802.1x/` | 802.1X authenticator/relay code |
| `wsc_upnp/` | WPS UPnP helpers |
| `wlceventd/` | Broadcom wireless event daemon |
| `wlc_nt/` | Wireless notification and monitoring |
| `bsd/` | Broadcom band steering daemon |
| `asd/`, `asd2.1/` | Model-specific ASD components |
| `dhd/` | DHD prebuilt support files |

Some of these directories ship `prebuild/` or `prebuilt/` artifacts and contain little or no local C source. Check the directory and its `Makefile` before assuming a change can be made there.

## AiMesh and roaming

AiMesh and roaming support is split across `amas-utils/`, `cfg_mnt/`, `wlc_nt/`, `wlceventd/` and `lldpd-*`. In this tree `amas-utils/` holds `amas-utils.h`, a Makefile and `prebuild/` artifacts; `cfg_mnt/` holds headers, a Makefile and `prebuild/` binaries and libraries. `mapd/` contains source under `source/` for MediaTek builds. `start_amas_*` handlers in `rc/services.c` start the mesh services, and `start_services()` sets `amas_ready=1` when AMAS startup finishes.

## Configuration and control

Wireless settings are NVRAM keys with `wl` prefixes (`wl%d_radio`, `wl%d_mode_x`, `wl_ifnames`, `wl_unit`, `wl_subunit`) plus mesh keys with `amas_` prefixes. The `wl` command handles radio and IOVAR operations, while `wlconf` starts and stops interfaces. Both commands are invoked from `rc/lan.c` and `rc/services.c`.

`restart_wireless()` is the usual path after a wireless setting changes. `handle_notifications()` dispatches it from the `restart_wireless` `rc_service` command.

```mermaid
flowchart LR
    rc["rc handlers<br/>start_wl, restart_wireless"] --> wlconf["wlconf / wl<br/>interface and radio control"]
    rc --> daemons["wpa_supplicant, 802.1x, WPS helpers<br/>wlceventd, wlc_nt, bsd"]
    rc --> mesh["amas-utils, cfg_mnt, lldpd<br/>AiMesh and roaming"]
    wlconf --> wl["Broadcom WL driver"]
    daemons --> wl
    mesh --> wl
    wl --> kernel["Linux kernel<br/>netdev and interrupts"]
    daemons -.-> nvram[("NVRAM<br/>wl*, amas_*")]
```

## Where to look first

- Interface start and stop: `start_wl()` and `restart_wireless()` in `rc/lan.c`.
- Daemon startup switches: `start_services()` in `rc/services.c`; search for `start_wlc_nt`, `start_wlceventd`, `start_bsd` and `start_asd`.
- Configuration layout: `start_lan()` and the wireless helpers in `rc/lan.c`; search for `wl%d_` key construction.
- WPS and authentication: `start_wps()`, `start_wpsaide()` and `start_eapd()` in `rc/services.c`, plus `wsc_upnp/`, `wpa_supplicant/` and `802.1x/`.
- Mesh startup: `start_amas_*` calls in `rc/services.c` and `amas-utils/`.
