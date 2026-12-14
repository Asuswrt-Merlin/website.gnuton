Network bring-up is orchestrated by `rc`. `rc/wan.c` establishes the WAN link, `rc/lan.c` configures LAN interfaces, `rc/services.c` starts DNS/DHCP and discovery daemons, and `rc/firewall.c` installs filtering and NAT rules. The daemons themselves live in their own top-level directories under `release/src/router/`.

## WAN and IPv6

`start_wan()` walks the WAN units and calls `start_wan_if(unit)`. The protocol comes from the `wan%d_proto` NVRAM key, read with `get_wan_proto(prefix)`. The main branches in `rc/wan.c` are:

- `dhcp`, using `start_udhcpc()`;
- `static`;
- `pppoe`, `pptp` and `l2tp`, which use `/usr/sbin/pppd`. `rc/pppd.c` writes the PPP configuration. PPTP adds `plugin pptp.so` and loads the `pptp` kernel module in `rc/wan.c`. L2TP runs `/usr/sbin/l2tpd` and `/usr/sbin/l2tp-control` from `rp-l2tp/`. `pptpd/` is the PPTP server, started by `rc/vpn.c`.

IPv6 service handling is in `start_wan6()` in `rc/wan.c`. `start_rdisc6()` is in `rc/services.c`; `start_dhcp6c()` and `start_6relayd()` are in `rc/udhcpc.c`. The client and relay daemons live in `odhcp6c/` and `6relayd/`.

## DNS and DHCP

`start_dnsmasq()` in `rc/services.c` generates the dnsmasq configuration and manages the process. The `dnsmasq/` directory provides DNS forwarding and caching, DHCPv4/DHCPv6 and router advertisements. LAN-side DHCP and DNS settings come from NVRAM keys such as `dhcp*`, `lan_*` and `dns*`.

## Firewall, NAT and QoS

`start_firewall(wanunit, lanunit)` in `rc/firewall.c` builds the rule set for the active WAN/LAN units. It takes the `firewall` file lock and returns early when routing is disabled or the WAN is bridged. The rule commands use `iptables`, `ipset` and `ebtables` from the matching directories in `release/src/router/`.

QoS logic is split between `rc/qos.c`, `rc/qos_multiwan.c` and `rc/qos_multi_wan_if.c`, selected by build flags. Traffic accounting is handled by `rstats/`. DPI and filtering components are split across `bwdpi_source/`, `urlfilterd/` and `protect_srv/`; `bwdpi_source/` and `protect_srv/` include prebuilt artifacts, so check those directories before planning source changes. Firewall integration for those services is in `rc/firewall.c` and the feature handlers in `rc/services.c`.

## VPN and security services

| Service | Source | Service code |
| --- | --- | --- |
| OpenVPN | `openvpn/` | `rc/openvpn.c` (helpers in `rc/ovpn.c`) |
| IPsec / IKE | `strongswan/` | `rc/rc_ipsec.c` |
| WireGuard | `wireguard-tools/` | `rc/wireguard.c` |
| PPTP server | `pptpd/`, `accel-pptpd/` | `rc/vpn.c` |
| Certificates and crypto | `openssl-1.1/`, `openssl-3.5/`, `acme.sh/` | `rc/services.c`, web handlers |
| SNMP | `net-snmp*` | `rc/snmpd.c` |
| Tor | `tor/` | service handler in `rc/` |

## Discovery and diagnostics

`miniupnpd/` and `miniupnpd-igdv2/` provide UPnP IGD/NAT-PMP/PCP; `avahi/` provides mDNS/DNS-SD (the `mDNSResponder/` tree is also present); `lldpd-0.9.8/` and `lldpd-1.0.11/` provide LLDP discovery. `start_upnp()` and `start_mdns()` are in `rc/services.c`.

Diagnostic tools in the tree include `tcpdump-4.4.0/`, `traceroute-2.1.0/`, `ethtool-6.2/`, `dns_ping/`, `conntrack/`, and the `iproute2-3.x/` and `iproute2-5.11.0/` suites (`ip`, `tc`, `bridge`, `ss`).

## Main source areas

| Area | Key files and directories |
| --- | --- |
| WAN protocols | `rc/wan.c`, `rc/pppd.c`, `rc/udhcpc.c`, `pppd/`, `rp-pppoe/`, `rp-l2tp/` |
| LAN and interfaces | `rc/lan.c`, `rc/interface.c`, `bridge/`, `bridge-utils/`, `vlan/`, `iproute2-*` |
| DHCP and DNS | `rc/services.c`, `dnsmasq/`, `odhcp6c/`, `6relayd/` |
| Firewall and QoS | `rc/firewall.c`, `rc/qos.c`, `iptables-*`, `ipset-*`, `ebtables*`, `rstats/` |
| VPN and inspection | `openvpn/`, `strongswan/`, `wireguard-tools/`, `bwdpi_source/`, `urlfilterd/`, `protect_srv/` |
| Discovery | `miniupnpd*`, `avahi/`, `mDNSResponder/`, `lldpd-*`, `networkmap/` |

```mermaid
flowchart TB
    rc["rc handlers<br/>start_wan, start_dnsmasq, start_firewall"] --> wan["WAN clients<br/>udhcpc, pppd, DHCPv6"]
    rc --> dns["dnsmasq<br/>DNS and DHCP"]
    rc --> fw["iptables, ipset, ebtables<br/>NAT and filtering"]
    rc --> vpn["OpenVPN, strongSwan,<br/>WireGuard"]
    wan --> kernel["Linux networking<br/>netfilter, routes, qdiscs"]
    dns --> kernel
    fw --> kernel
    vpn --> kernel
    rc -.-> nvram[("NVRAM<br/>wan%d_*, dhcp*, fw_*, vpn_*")]
    dns -.-> nvram
    fw -.-> nvram
```

## Debugging pointers

- For a WAN fault, start at `start_wan_if()` and `start_wan6()` in `rc/wan.c`, then inspect the matching `wan%d_*` and IPv6 NVRAM keys.
- For a DNS or DHCP fault, read `start_dnsmasq()` and `restart_dnsmasq()` in `rc/services.c` and check the generated dnsmasq configuration.
- For firewall or NAT changes, read `start_firewall()` in `rc/firewall.c` and the `restart_firewall` handler. Check both the rule-building code and the NVRAM keys it reads.
- For tunnels, find the matching handler in `rc/openvpn.c`, `rc/rc_ipsec.c` or `rc/wireguard.c`. `rc_service` only delivers the request; the handlers generate the configuration and invoke the daemon directly with `_eval()` or `system()`.
