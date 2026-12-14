Boot starts in `rc/init.c`. The `/sbin/init` symlink points to `rc`, and `rc/rc.c` maps the `init` and `preinit` applet names to `init_main()`. Early code runs `sysinit()`, mounts persistent storage with `start_jffs2()` (UBIFS support is in `rc/ubifs.c`), sets up signals and password data, and enters the bring-up sequence.

The boot order is visible in `init_main()`: the main calls are `start_lan()`, `start_wl()`, `start_services()`, `start_wan()`, and `start_usb()`. Many of the calls sit behind model or feature `#ifdef`s, so the exact set differs by build.

## Boot path

- `start_lan()` in `rc/lan.c` sets up LAN interfaces and hostname data and initializes VLAN/wireless interface state.
- `start_services()` in `rc/services.c` starts the long-running daemons and feature services.
- `start_wan()` and `start_wan_if()` in `rc/wan.c` establish WAN links and protocol clients.
- `start_usb()` in `rc/usb.c` enables USB and discovers storage devices.

`start_services()` is large because it starts the full daemon set under feature flags. The groups include DNS/DHCP (`start_dnsmasq()`), the admin server (`start_httpd()`), wireless daemons (`start_eapd()`, `start_nas()`, `start_wps()`, `start_wlc_nt()`, `start_wlceventd()` and related handlers), network helpers (`start_networkmap()`, `start_mdns()`, `start_lltd()`), and system services (`start_watchdog()`, `start_cron()`, `start_sysstate()`). Discovery handlers such as `start_upnp()` also live in `rc/services.c` but are called through service actions rather than the initial boot call.

## Service control

Service actions go through one NVRAM slot and one dispatcher. Callers set `rc_service`, directly or through `notify_rc()` and `notify_rc_and_wait()` (declared in `shared/notify_rc.h`). `init_main()` handles `SIGUSR1` by calling `handle_notifications()` in `rc/services.c`.

`handle_notifications()` does the following:

1. Reads the `rc_service` value and copies it to `last_rc_service`.
2. Splits multiple commands on `;`.
3. Recognizes `start_`, `stop_` and `restart_` prefixes as the action and the rest as the service name.
4. Runs the `service-event` custom script hook, then dispatches the command.
5. Clears `rc_service` when processing finishes.

Callers that need to wait for completion use the `notify_rc_and_wait*()` helpers. Some handlers also wait for `rc_service` to become empty before continuing, for example in `rc/wan.c`.

## Main entry points

| Function | File | Role |
| --- | --- | --- |
| `init_main()` | `rc/init.c` | Boot sequence and signal loop; calls `handle_notifications()` on `SIGUSR1`. |
| `start_services()` | `rc/services.c` | Starts long-running daemons and feature services during boot. |
| `handle_notifications()` | `rc/services.c` | Parses and dispatches `rc_service` commands. |
| `start_lan()`, `start_wl()`, `restart_wireless()` | `rc/lan.c` | LAN setup, wireless interface bring-up and wireless restart path. |
| `start_wan()`, `start_wan_if()`, `start_wan6()` | `rc/wan.c` | WAN protocol setup and IPv6 bring-up. |
| `start_usb()`, `start_nas_services()` | `rc/usb.c` | USB storage detection and NAS/media service startup. |
| `start_firewall()` | `rc/firewall.c` | Builds firewall and NAT rules. |

```mermaid
flowchart TD
    kernel["Kernel starts /sbin/init<br/>(rc symlink)"] --> init["init_main()<br/>rc/init.c"]
    init --> storage["start_jffs2()<br/>persistent storage"]
    storage --> lan["start_lan()<br/>rc/lan.c"]
    lan --> wl["start_wl()<br/>rc/lan.c"]
    wl --> services["start_services()<br/>rc/services.c"]
    services --> wan["start_wan()<br/>rc/wan.c"]
    wan --> usb["start_usb()<br/>rc/usb.c"]
    init -.->|"SIGUSR1"| notify["handle_notifications()<br/>reads rc_service"]
    notify -.-> cmd["start_*, stop_*, restart_*"]
    cmd -.-> services
    cmd -.-> lan
    cmd -.-> wan
```

## Trace a service request

1. Find the command string in the caller. It is usually passed to `notify_rc()` from `httpd/web.c`, another daemon, or the web UI through `rc_service`.
2. Search `rc/services.c` for the handler name after the prefix. Some actions are applets in `rc/rc.c` or handlers in other `rc/*.c` files.
3. Read the handler's NVRAM reads and its `_eval()` or `system()` calls to see which binary and config files it touches.
4. If the command is called from boot, find the matching call in `start_services()` or `init_main()` and note its `#ifdef` guard.
