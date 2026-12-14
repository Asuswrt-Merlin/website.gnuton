`rc/usb.c` is the USB and NAS entry point. `start_usb()` checks `usb_enable` and handles USB initialization and device detection. `start_nas_services()` starts the sharing and media services for mounted disks. `restart_nas_services()` wraps stop/start with the `usbnas` file lock, and `start_usb()` plus the hotplug handlers update `usb_path*` NVRAM keys used by the web UI and services.

## Storage and filesystems

Hotplug events come from `hotplug2/` and `udev/` or `udev-173/`, depending on the build. `libdisk/` contains disk, mount and share helpers used by `rc/usb.c` and the web UI. Filesystem support is split by format:

| Directory | Format or purpose |
| --- | --- |
| `ntfs-3g/` | NTFS userspace driver and tools |
| `tuxera/` | Proprietary filesystem stack and modules |
| `e2fsprogs/` | ext2/ext3/ext4 tools |
| `dosfstools/` | FAT filesystem tools |
| `mtd-utils/`, `mtd/` | Flash and UBI tools |

USB modem and client helpers live in `usb-modeswitch/`, `usbmode/`, `usbclient/` and `usb-gobi/`. `LPRng/` contains the printer sharing code.

## Sharing and media services

`start_nas_services()` starts Samba, FTP, NFS, DLNA and Time Machine for mounted disks. The table lists those and related sharing services; each switch is checked inside the matching `start_*` helper:

| Service | Source | NVRAM switch |
| --- | --- | --- |
| Samba / SMB | `samba-3.6.x_opwrt/`, `samba-3.5.8/`, `sambaclient/` | `enable_samba` |
| FTP | `vsftpd/`, `vsftpd-3.x/` | `enable_ftp` |
| NFS | `nfs-utils-1.3.4/` | `nfsd_enable` |
| DLNA | `minidlna/` | `dms_enable` |
| WebDAV | `lighttpd-1.4.39/`, `webdav_client/` | `enable_webdav` |
| Time Machine | `netatalk-3.0.5/` | `timemachine_enable` |
| Cloud helpers | `asuswebstorage/`, `dropbox_client/` | cloud service settings |

`start_webdav()` runs from the early `if (!check_if_dir_empty("/mnt"))` branch in `start_nas_services()`; the later call in that function is commented out. `restart_sambaftp()` handles the Samba, FTP, NFS and WebDAV subset without restarting every NAS service. `start_dms()` and `start_webdav()` are in `rc/usb.c`; `start_timemachine()` and `stop_timemachine()` are in `rc/timemachine.c`; `start_nfsd()` is in `rc/usb.c`.

## Discovery and system daemons

Discovery handlers live in `rc/services.c`: `start_upnp()` for `miniupnpd`/`miniupnpd-igdv2`, `start_mdns()` for Avahi, and `start_networkmap()` for client topology. The `mDNSResponder/` tree is also present, and `lldpd-0.9.8/` and `lldpd-1.0.11/` provide LLDP.

Other system components under `release/src/router/` include `infosvr/`, `nt_center/`, `sysstate/`, `eventd/`, `cfg_mnt/`, `ntpclient/`, `aura_rgb_nt/`, `aura_sw/` and the `busybox/` userland. Some of these, such as `eventd/` and `sysstate/`, do not include full source in this tree; check the directory before planning a source change. `rom/` contains the root filesystem payload, certificates and helper scripts.

```mermaid
flowchart TB
    rc["rc/usb.c<br/>start_usb(), start_nas_services()"] --> disk["hotplug2 / udev<br/>libdisk mounts"]
    disk --> fs["Filesystems<br/>ntfs-3g, e2fsprogs, tuxera, dosfstools"]
    rc --> shares["Samba, FTP, NFS, DLNA,<br/>WebDAV, Time Machine"]
    shares --> clients["LAN clients"]
    rc --> services["Discovery and system daemons<br/>miniupnpd, avahi/mDNS, lldpd, networkmap"]
    disk -.-> nvram[("NVRAM<br/>usb_enable, usb_path*, enable_*, dms_*")]
    shares -.-> nvram
```

## Debugging pointers

- USB stack disabled: check `usb_enable` in `rc/usb.c` and `rc/init.c`.
- Disk not mounted: inspect the hotplug path through `hotplug2/`/`udev/`, then the mount logic in `rc/usb.c` and `libdisk/`.
- One share does not start: check its NVRAM switch inside the matching `start_*` helper (`start_samba()`, `start_ftpd()`, `start_webdav()`, `start_nfsd()`, `start_dms()`, `start_timemachine()`), not only `start_nas_services()`.
- Discovery issue: check `start_upnp()`, `start_mdns()` and `start_networkmap()` in `rc/services.c` and the matching daemon directory.
