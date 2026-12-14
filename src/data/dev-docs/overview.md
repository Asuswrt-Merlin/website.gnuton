The 3006 firmware combines a Broadcom SDK tree with a shared userland tree. Most runtime behavior lives in `release/src/router`; the SDK supplies the kernel, drivers, bootloader and platform libraries.

## Repository layout

| Path | Contents |
| --- | --- |
| [`release/src/router/`](https://github.com/Asuswrt-Merlin/asuswrt-merlin.ng-3006.gnuton/tree/master/release/src/router) | Shared userland: `rc`, `httpd`, `www`, `nvram`, `shared`, daemons, libraries and `rom/` scripts. |
| [`release/src-rt-5.04behnd.4916/`](https://github.com/Asuswrt-Merlin/asuswrt-merlin.ng-3006.gnuton/tree/master/release/src-rt-5.04behnd.4916) | Broadcom BE SDK: Linux 4.19 kernel, Broadcom drivers, bootloaders, platform libraries and per-model build files. |
| [`release/src-rt/`](https://github.com/Asuswrt-Merlin/asuswrt-merlin.ng-3006.gnuton/tree/master/release/src-rt) | Shared build configuration: `version.conf`, `target.mak`, `platform.mak` and profile fragments. |
| `.github/workflows/github-actions.yml`, `tools/`, `updates/` | CI build matrix, helper tools, release manifest and changelog feed. |

The 3006 build enters through `release/src-rt-5.04behnd.4916/Makefile`. Model targets such as `gt-be98` and `rt-be82m` are documented in the repository README.

## Runtime model

NVRAM stores configuration as key/value pairs. `nvram/nvram_linux.c` opens `/dev/nvram` and exposes reads and writes through `libnvram`; changes are committed to flash. Keys use prefixes such as `wan0_`, `wl0_`, `usb_`, and `rc_service`.

`rc` is both the init process and a multi-call tool. `/sbin/init` is a symlink to `rc`, and `init_main()` in `rc/init.c` runs the boot sequence and waits for signals.

`httpd` serves the `www/` ASP interface. It reads and writes NVRAM, calls `notify_rc()` for service actions, and serves CGI, ASP and EJ endpoints.

## How a setting is applied

1. A browser submits an ASP form or CGI/API request to `httpd`.
2. `httpd` writes NVRAM fields and asks `rc` to run a service action, using `notify_rc()` with a command such as `restart_firewall` or `restart_wireless`.
3. `rc` reads the `rc_service` NVRAM value in `handle_notifications()` and runs the matching `start_*`, `stop_*` or `restart_*` handler.
4. `handle_notifications()` clears `rc_service` after the handler finishes. The handler writes generated config files and starts or stops daemons; daemons read their settings from NVRAM and their config files.

```mermaid
flowchart TB
    browser["Admin browser"] -->|"HTTP / HTTPS"| httpd["httpd<br/>httpd/"]
    httpd --> www["www/<br/>ASP pages, JS, CSS"]
    httpd --> nvram[("NVRAM<br/>/dev/nvram")]
    httpd --> rc["rc init<br/>handle_notifications()"]
    rc --> nvram
    rc --> daemons["Network, wireless, USB and<br/>system daemons"]
    daemons --> nvram
    daemons --> kernel["Linux 4.19 kernel<br/>Broadcom drivers"]
    rc --> kernel
```

`notify_rc()` and its wait variants are declared in `shared/notify_rc.h`. The source for `notify_rc` is not present in this tree; the build links a prebuilt object from `shared/prebuild/` when `notify_rc.c` is absent.

## Main source areas

| Area | Start here |
| --- | --- |
| Boot and service dispatch | `rc/init.c`, `rc/services.c`, `rc/rc.c` |
| Configuration and IPC helpers | `nvram/`, `shared/notify_rc.h`, `shared/` |
| Admin UI and backend | `httpd/`, `www/`, `libwebapi/` |
| Root filesystem payload | `rom/`, including `rom/webs_scripts/` |
| Kernel, drivers and per-model build | `release/src-rt-5.04behnd.4916/` |

Paths and function names on this site refer to the 3006 repository on `master`. The 3004 tree uses the same layout for most of `release/src/router`; check the file in the tree you are changing before relying on a detail.

## Next pages

- [Boot and services](../boot-and-services/) explains the init sequence and the service control bus.
- [Network and security](../network-and-security/) covers WAN, DNS/DHCP, firewall, VPN and traffic inspection.
- [Wireless and AiMesh](../wireless-and-aimesh/) covers wireless interface setup and mesh daemons.
- [USB, storage and system services](../usb-storage-and-system/) covers disks, sharing and helper daemons.
- [Web UI and control plane](../web-ui-and-control-plane/) covers the ASP pages, `httpd` handlers and NVRAM updates.
