#!/usr/bin/env bash
# Keep sandbox sessions on the Coolify host away from the host and its neighbours.
#
# The Coolify stack's `workbench` and `desktop` runtimes run on Docker's default
# bridge (`docker0`) so they can reach the internet - clone, pip, npm. Nothing
# else stops them reaching what the host can: Coolify's dashboard and every
# published port through the bridge gateway, other applications' containers by
# address, and the cloud metadata service at 169.254.169.254. This drops, for
# traffic that enters from that bridge only:
#
#   - anything addressed to the host itself (INPUT), and
#   - anything forwarded to private, shared, link-local or metadata ranges
#     (DOCKER-USER), except DNS to the private resolvers containers are given.
#
# Containers on Coolify's own networks are not on `docker0` and are untouched.
#
# Usage (as root on the Coolify host):
#   ./coolify-sandbox-firewall.sh check             what it would do, changes nothing
#   ./coolify-sandbox-firewall.sh apply             add the rules
#   ./coolify-sandbox-firewall.sh apply --persist   add them and re-add them after
#                                                   every Docker start (systemd unit)
#   ./coolify-sandbox-firewall.sh verify            probe from a throwaway container
#   ./coolify-sandbox-firewall.sh remove            take the rules (and the unit) out
#
# Environment: SANDBOX_BRIDGE (default docker0), PROBE_IMAGE (default
# curlimages/curl:8.11.1), PROBE_PORT (default 22: sshd, which listens on any
# Coolify host).
set -euo pipefail

BRIDGE="${SANDBOX_BRIDGE:-docker0}"
PROBE_IMAGE="${PROBE_IMAGE:-curlimages/curl:8.11.1}"
PROBE_PORT="${PROBE_PORT:-22}"
FWD_CHAIN="NEXA-SANDBOX-FWD"
IN_CHAIN="NEXA-SANDBOX-IN"
BLOCKED_RANGES=(169.254.0.0/16 10.0.0.0/8 172.16.0.0/12 192.168.0.0/16 100.64.0.0/10)
UNIT=/etc/systemd/system/nexa-sandbox-firewall.service
INSTALLED=/usr/local/sbin/nexa-sandbox-firewall

die() { echo "error: $*" >&2; exit 1; }

preflight() {
  [[ $EUID -eq 0 ]] || die "run as root"
  command -v iptables >/dev/null || die "iptables is not installed"
  command -v docker >/dev/null || die "docker is not installed"
  iptables -nL DOCKER-USER >/dev/null 2>&1 \
    || die "no DOCKER-USER chain: Docker is not using iptables (nftables backend?). See https://docs.docker.com/engine/network/firewall-nftables/"
  ip link show "$BRIDGE" >/dev/null 2>&1 || die "no interface $BRIDGE"
}

in_range() {  # in_range <ipv4> <cidr>
  python3 - "$1" "$2" <<'PY'
import ipaddress, sys
sys.exit(0 if ipaddress.ip_address(sys.argv[1]) in ipaddress.ip_network(sys.argv[2]) else 1)
PY
}

# The resolvers Docker hands containers on the default bridge: the host's, or
# systemd-resolved's upstreams when the host points at 127.0.0.53.
private_resolvers() {
  local file=/etc/resolv.conf
  if grep -qE '^nameserver 127\.' "$file" && [[ -f /run/systemd/resolve/resolv.conf ]]; then
    file=/run/systemd/resolve/resolv.conf
  fi
  local ns range
  awk '/^nameserver/ {print $2}' "$file" | grep -E '^[0-9.]+$' | while read -r ns; do
    for range in "${BLOCKED_RANGES[@]}"; do
      if in_range "$ns" "$range"; then echo "$ns"; break; fi
    done
  done
}

bridge_gateway() {
  ip -4 -o addr show "$BRIDGE" | awk '{print $4}' | cut -d/ -f1 | head -n1
}

check() {
  preflight
  echo "Bridge:            $BRIDGE (gateway $(bridge_gateway))"
  echo "Containers on it now (they lose the host and private ranges too):"
  docker ps --filter network=bridge --format '  {{.Names}}  {{.Image}}' || true
  local resolvers
  resolvers="$(private_resolvers | tr '\n' ' ')"
  echo "Private resolvers kept reachable on port 53: ${resolvers:-none}"
  if ip -6 -o addr show "$BRIDGE" scope global 2>/dev/null | grep -q inet6; then
    echo "warning: $BRIDGE has a global IPv6 address; this script only covers IPv4"
  fi
  echo
  echo "Would add:"
  echo "  DOCKER-USER -i $BRIDGE -j $FWD_CHAIN"
  echo "    $FWD_CHAIN: established/related return; DNS to resolvers above return;"
  echo "    drop ${BLOCKED_RANGES[*]}"
  echo "  INPUT -i $BRIDGE -j $IN_CHAIN"
  echo "    $IN_CHAIN: established/related return; drop everything else"
  if iptables -C DOCKER-USER -i "$BRIDGE" -j "$FWD_CHAIN" 2>/dev/null; then
    echo
    echo "The rules are already in place."
  fi
}

ensure_chain() {
  iptables -N "$1" 2>/dev/null || true
  iptables -F "$1"
}

apply_rules() {
  preflight
  ensure_chain "$FWD_CHAIN"
  iptables -A "$FWD_CHAIN" -m conntrack --ctstate RELATED,ESTABLISHED -j RETURN
  local ns range
  for ns in $(private_resolvers); do
    iptables -A "$FWD_CHAIN" -d "$ns" -p udp --dport 53 -j RETURN
    iptables -A "$FWD_CHAIN" -d "$ns" -p tcp --dport 53 -j RETURN
  done
  for range in "${BLOCKED_RANGES[@]}"; do
    iptables -A "$FWD_CHAIN" -d "$range" -j DROP
  done
  iptables -A "$FWD_CHAIN" -j RETURN

  ensure_chain "$IN_CHAIN"
  iptables -A "$IN_CHAIN" -m conntrack --ctstate RELATED,ESTABLISHED -j RETURN
  iptables -A "$IN_CHAIN" -j DROP

  iptables -C DOCKER-USER -i "$BRIDGE" -j "$FWD_CHAIN" 2>/dev/null \
    || iptables -I DOCKER-USER 1 -i "$BRIDGE" -j "$FWD_CHAIN"
  iptables -C INPUT -i "$BRIDGE" -j "$IN_CHAIN" 2>/dev/null \
    || iptables -I INPUT 1 -i "$BRIDGE" -j "$IN_CHAIN"
  echo "Applied. Run '$0 verify' next."
}

persist() {
  install -m 0755 "$(readlink -f "$0")" "$INSTALLED"
  cat > "$UNIT" <<EOF
[Unit]
Description=Keep Nexa sandbox sessions on $BRIDGE away from the host and private ranges
After=docker.service
PartOf=docker.service

[Service]
Type=oneshot
Environment=SANDBOX_BRIDGE=$BRIDGE
ExecStart=$INSTALLED apply
RemainAfterExit=yes

[Install]
WantedBy=docker.service
EOF
  systemctl daemon-reload
  systemctl enable nexa-sandbox-firewall.service >/dev/null
  echo "Installed $UNIT: the rules are re-added whenever Docker starts."
}

remove_rules() {
  [[ $EUID -eq 0 ]] || die "run as root"
  while iptables -D DOCKER-USER -i "$BRIDGE" -j "$FWD_CHAIN" 2>/dev/null; do :; done
  while iptables -D INPUT -i "$BRIDGE" -j "$IN_CHAIN" 2>/dev/null; do :; done
  for chain in "$FWD_CHAIN" "$IN_CHAIN"; do
    iptables -F "$chain" 2>/dev/null || true
    iptables -X "$chain" 2>/dev/null || true
  done
  if [[ -f "$UNIT" ]]; then
    systemctl disable nexa-sandbox-firewall.service >/dev/null 2>&1 || true
    rm -f "$UNIT" "$INSTALLED"
    systemctl daemon-reload
  fi
  echo "Removed."
}

# Reachable means a connection was made, whatever the protocol said after it:
# curl exits 7 (refused) or 28 (timed out, as a DROP does) only when it was not.
probe() {  # probe <label> <expect: open|closed> <url>
  local label=$1 expect=$2 url=$3 code=0 got
  docker run --rm --network bridge "$PROBE_IMAGE" -s -o /dev/null \
    --connect-timeout 5 -m 10 "$url" >/dev/null 2>&1 || code=$?
  if [[ $code -eq 7 || $code -eq 28 ]]; then got=closed; else got=open; fi
  if [[ $got == "$expect" ]]; then
    echo "  ok    $label: $got"
  else
    echo "  FAIL  $label: $got, expected $expect"
    failed=1
  fi
}

verify() {
  preflight
  local gateway failed=0
  gateway="$(bridge_gateway)"
  echo "Probing from a container on the default bridge ($PROBE_IMAGE):"
  probe "internet (https://pypi.org)" open https://pypi.org/simple/
  probe "cloud metadata (169.254.169.254)" closed http://169.254.169.254/
  probe "host via bridge gateway ($gateway:$PROBE_PORT)" closed "http://$gateway:$PROBE_PORT/"
  if [[ $failed -ne 0 ]]; then
    echo "Some probes did not answer as expected."
    exit 1
  fi
  echo "All probes answered as expected."
}

case "${1:-}" in
  check) check ;;
  apply)
    apply_rules
    [[ "${2:-}" == "--persist" ]] && persist
    ;;
  verify) verify ;;
  remove) remove_rules ;;
  *) sed -n '2,27p' "$0"; exit 2 ;;
esac
