#!/bin/sh
# Installs the Network service (daily usage + pausing devices) on the Flint 3.
# Usage (one line, over SSH):
#   wget -qO- https://raw.githubusercontent.com/kingsofleonxmail-debug/delgado-home-7x2khjo/main/router/install-net.sh | sh
# It reuses the family code already saved for delgado-presence. Give it as the first argument if that's missing:
#   ... | sh -s -- 'FAMILY-CODE'
# Remove:  /etc/init.d/delgado-net disable; /etc/init.d/delgado-net stop; nft delete table inet delgado_net
set -e
BRANCH=${BRANCH:-main}
BASE=https://raw.githubusercontent.com/kingsofleonxmail-debug/delgado-home-7x2khjo/$BRANCH/router

KEY="$1"; URL=""
if [ -f /etc/delgado-presence.conf ]; then . /etc/delgado-presence.conf; [ -n "$1" ] && KEY="$1"; fi
[ -n "$URL" ] || URL="https://script.google.com/macros/s/AKfycby118t5CTyEQ6ycZvP72iZ0ashKqUJBekYhaJO0GrWB-53WgSK0Gj4n6MSppyMe3fGs3Q/exec"
[ -n "$KEY" ] || { echo "No family code found. Run it as:  ... | sh -s -- 'FAMILY-CODE'"; exit 1; }

echo "---- 1/4 getting the traffic counter (nlbwmon) ----"
opkg update >/dev/null 2>&1 || echo "(opkg update had a problem; trying anyway)"
command -v nlbw >/dev/null 2>&1 || opkg install nlbwmon || { echo "Couldn't install nlbwmon. Send Claude a photo of this."; exit 1; }
command -v conntrack >/dev/null 2>&1 || opkg install conntrack >/dev/null 2>&1 || echo "(conntrack not installed: pausing still works, but a game already running may take a minute to drop)"

echo "---- 2/4 one counting period per day ----"
uci -q get nlbwmon.@nlbwmon[0] >/dev/null || uci add nlbwmon nlbwmon >/dev/null
uci set nlbwmon.@nlbwmon[0].database_interval='2026-01-01/1'   # a new period every day at midnight
uci set nlbwmon.@nlbwmon[0].database_generations='14'          # keep two weeks on the router
uci set nlbwmon.@nlbwmon[0].database_directory='/root/nlbwmon' # survives a restart
uci set nlbwmon.@nlbwmon[0].commit_interval='1h'
uci set nlbwmon.@nlbwmon[0].refresh_interval='30s'
uci commit nlbwmon
mkdir -p /root/nlbwmon
echo 'net.netfilter.nf_conntrack_acct=1' > /etc/sysctl.d/90-delgado-net.conf
sysctl -w net.netfilter.nf_conntrack_acct=1 >/dev/null 2>&1 || true
/etc/init.d/nlbwmon enable
/etc/init.d/nlbwmon restart

echo "---- 3/4 the Delgado network service ----"
wget -qO /usr/bin/delgado-net "$BASE/delgado-net.sh"
chmod +x /usr/bin/delgado-net
umask 077
cat > /etc/delgado-net.conf <<CONF
URL="$URL"
KEY="$KEY"
CONF
cat > /etc/init.d/delgado-net <<'INIT'
#!/bin/sh /etc/rc.common
START=99
USE_PROCD=1
start_service() {
	procd_open_instance
	procd_set_param command /usr/bin/delgado-net
	procd_set_param respawn 3600 10 0
	procd_close_instance
}
INIT
chmod +x /etc/init.d/delgado-net
for f in /usr/bin/delgado-net /etc/delgado-net.conf /etc/init.d/delgado-net /etc/sysctl.d/90-delgado-net.conf /root/nlbwmon/; do
	grep -qx "$f" /etc/sysupgrade.conf 2>/dev/null || echo "$f" >> /etc/sysupgrade.conf
done
/etc/init.d/delgado-net enable
/etc/init.d/delgado-net restart 2>/dev/null || /etc/init.d/delgado-net start

echo "---- 4/4 checking ----"
echo "Router time: $(date)   (should be your local time)"
sleep 40
echo "Devices counted so far: $(nlbw -c json -g mac 2>/dev/null | jsonfilter -e '@.data[*]' 2>/dev/null | wc -l)"
echo "Pausing uses: $(command -v nft >/dev/null 2>&1 && echo nftables || echo iptables)"
logread -e delgado-net | tail -n 6
echo "Installed. Check later with:  logread -e delgado-net"
