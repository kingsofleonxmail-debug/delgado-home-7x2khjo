#!/bin/sh
# Installs the Wi-Fi presence service on the Flint 3.
# Usage (one line, over SSH):
#   wget -qO- https://raw.githubusercontent.com/kingsofleonxmail-debug/delgado-home-7x2khjo/main/router/install.sh | sh -s -- 'FAMILY-CODE' 'Dad=aa:bb:.. Mom=.. Julien=.. Vinny=..'
# Remove:  /etc/init.d/delgado-presence disable; /etc/init.d/delgado-presence stop
set -e
KEY="$1"; PEOPLE="$2"
URL_DEFAULT="https://script.google.com/macros/s/AKfycby118t5CTyEQ6ycZvP72iZ0ashKqUJBekYhaJO0GrWB-53WgSK0Gj4n6MSppyMe3fGs3Q/exec"
[ -n "$KEY" ] && [ -n "$PEOPLE" ] || { echo "Usage: sh install.sh 'FAMILY-CODE' 'Dad=mac Mom=mac ...'"; exit 1; }
BASE=https://raw.githubusercontent.com/kingsofleonxmail-debug/delgado-home-7x2khjo/main/router

wget -qO /usr/bin/delgado-presence "$BASE/delgado-presence.sh"
chmod +x /usr/bin/delgado-presence

umask 077
cat > /etc/delgado-presence.conf <<CONF
URL="$URL_DEFAULT"
KEY="$KEY"
PEOPLE="$PEOPLE"
CONF

cat > /etc/init.d/delgado-presence <<'INIT'
#!/bin/sh /etc/rc.common
START=99
USE_PROCD=1
start_service() {
	procd_open_instance
	procd_set_param command /usr/bin/delgado-presence
	procd_set_param respawn 3600 10 0
	procd_close_instance
}
INIT
chmod +x /etc/init.d/delgado-presence

# keep it through firmware updates
for f in /usr/bin/delgado-presence /etc/delgado-presence.conf /etc/init.d/delgado-presence; do
	grep -qx "$f" /etc/sysupgrade.conf 2>/dev/null || echo "$f" >> /etc/sysupgrade.conf
done

/etc/init.d/delgado-presence enable
/etc/init.d/delgado-presence restart 2>/dev/null || /etc/init.d/delgado-presence start
sleep 25
echo "---- phones on the Wi-Fi right now ----"
for i in $(ls /sys/class/net | grep -E '^(wlan|ath)'); do wlanconfig "$i" list sta 2>/dev/null | awk 'tolower($1) ~ /^([0-9a-f][0-9a-f]:){5}[0-9a-f][0-9a-f]$/ {print tolower($1)}'; iw dev "$i" station dump 2>/dev/null | awk '/^Station/{print tolower($2)}'; done | sort -u
echo "---- what it told the family script ----"
logread -e delgado-presence | tail -n 8
echo "Installed. Check later with:  logread -e delgado-presence"
