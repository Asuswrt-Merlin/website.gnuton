The admin UI is served by `httpd` in `httpd/` and the assets in `www/`. `www/` holds the ASP pages, JavaScript, CSS, translations and helper pages. The source path is `release/src/router/www`; there is no top-level `www` directory. `httpd/` contains the server, authentication and session handling, CGI/ASP/EJ engines and NVRAM field handling.

## Request path

1. The browser sends an HTTP or HTTPS request to `httpd`. `main()` in `httpd/httpd.c` parses `-s`, `-p` and `-i` options; `-s` enables SSL when `RTCONFIG_HTTPS` is set. Static files are served from `www/`, and `.asp`, `.cgi` and API paths are routed to handlers.
2. UI pages submit settings through CGI and API handlers in `httpd/web.c`, `httpd/apps.c`, `httpd/aspbw.c`, `httpd/cgi.c`, `httpd/ej.c` and `libwebapi/webapi.c`. Validation happens in `httpd/web.c` (`validate_apply()`, `validate_instance()`, `validate_apply_input_value()`). The handlers write NVRAM through the `httpd/nvram_f.c` wrappers and the shared NVRAM helpers.
3. When a setting requires a service change, the handler calls `notify_rc()` (declared in `shared/notify_rc.h`) with a command such as `restart_firewall`, `restart_wireless` or `restart_dnsmasq`. `rc` then runs the matching handler in `rc/services.c` or another `rc/*.c` file.
4. `libwebapi/` provides the JSON API helpers used by newer pages. `www/` JavaScript calls CGI/API endpoints such as `applyapp.cgi` and `appGet.cgi`. The route entries are in `mime_handlers[]` in `httpd/web.c` and use `do_apply_cgi()` and `do_appGet_cgi()`; the string macros are in `httpd/httpd.c`.

## Where UI behavior lives

| Path | Responsibility |
| --- | --- |
| `www/` | ASP pages, JavaScript, CSS, translations and static assets |
| `httpd/httpd.c` | Server main loop, listeners, authentication hooks and request routing |
| `httpd/web.c` | Main CGI/ASP form handlers, validation and NVRAM action handling |
| `httpd/ej.c`, `httpd/aspbw.c`, `httpd/apps.c`, `httpd/cgi.c` | ASP/EJ helpers and application handlers |
| `httpd/nvram_f.c` | Thin wrappers around NVRAM get/set calls |
| `libwebapi/webapi.c` | JSON web API helpers |
| `rom/webs_scripts/` | Firmware update, upgrade and certificate helper scripts |
| `rom/` | Default files, certificates, root filesystem scripts and payload |

## Changing a setting

1. Find the input field or JavaScript call in `www/` that submits the value. Searching for the NVRAM key name is usually the shortest path.
2. Follow the submitted action to its handler in `httpd/web.c` or another handler file. If the value is rejected or normalized, check `validate_apply()`, `validate_instance()` and `validate_apply_input_value()` in `httpd/web.c`; `httpd/nvram_f.c` only wraps NVRAM get/set calls.
3. Search `rc/` for the NVRAM key to find the service handler that consumes it.
4. If the service must restart, call `notify_rc("restart_<service>")` and update the matching handler in `rc/`. Do not start the daemon directly from `httpd`; let `rc` own the lifecycle.
5. If the setting needs a new API endpoint, check whether `libwebapi/webapi.c` already provides a handler pattern before adding code to `httpd/web.c`.

```mermaid
flowchart LR
    browser["Browser"] -->|"HTTP / HTTPS"| httpd["httpd<br/>httpd/httpd.c"]
    httpd --> www["www/<br/>ASP, JS, CSS, translations"]
    httpd --> handlers["CGI / ASP / EJ handlers<br/>httpd/web.c, apps.c, ej.c, libwebapi"]
    handlers --> nvram[("NVRAM<br/>/dev/nvram")]
    handlers -->|"notify_rc()"| rc["rc init<br/>handle_notifications()"]
    rc --> daemons["Network, wireless, USB and<br/>system service handlers"]
    daemons --> nvram
```

## Notes for UI changes

- `start_httpd()` in `rc/services.c` launches `httpd` and `httpds -s` as separate processes. `http_enable` selects the listeners: `0` starts HTTP only, `1` starts HTTPS only, and `2` starts both. `http_lanport` and `https_lanport` set the IPv4 ports; IPv6 HTTPS uses `misc_httpsport_x`, default `8443`.
- Authentication and login redirects live in `httpd/httpd.c`; check that code before changing a page's URL or redirect behavior.
- `rom/webs_scripts/` contains update and upgrade scripts that share the web server's file layout; changing `rom/` contents can affect firmware update paths as well as the UI.
