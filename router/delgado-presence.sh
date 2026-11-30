#!/bin/sh
# Delgado home: who's home, from the Wi-Fi.
# Runs on the GL.iNet Flint 3. Every 20 seconds it lists the phones connected to the Wi-Fi.
# A family phone that joins = that person is home (told to the family script right away).
# A phone that has been gone for 15 minutes = that person left (phones nap, so it waits).
# Settings live in /etc/delgado-presence.conf (written by install.sh): URL, KEY, PEOPLE.

CONF=/etc/delgado-presence.conf
[ -f "$CONF" ] || { echo "missing $CONF"; exit 1; }
. "$CONF"
AWAY_AFTER=${AWAY_AFTER:-900}       # seconds a phone must be gone before "left"
REFRESH=${REFRESH:-21600}           # re-send the current state every 6 hours
STATE=/tmp/delgado-presence
mkdir -p "$STATE"

log() { logger -t delgado-presence "$*"; }

send() {   # send <who> <true|false> [back]
	BACK=""; [ -n "$3" ] && BACK=',"back":true'
	r=$(curl -sL -m 25 -H 'Content-Type: application/json' \
		-d "{\"key\":\"$KEY\",\"action\":\"alarm\",\"op\":\"presence\",\"who\":\"$1\",\"home\":$2,\"src\":\"wifi\"$BACK}" \
		"$URL" 2>/dev/null)
	case "$r" in
		*'"ok":true'*) log "$1 home=$2: $r"; return 0 ;;
		*) log "$1 home=$2 failed: $r"; return 1 ;;
	esac
}

# Phones connected to the Wi-Fi right now (Qualcomm routers like the Flint 3 answer to wlanconfig;
# others to iw station dump)
stations() {
	for i in $(ls /sys/class/net | grep -E '^(wlan|ath)'); do
		if command -v wlanconfig >/dev/null 2>&1; then
			wlanconfig "$i" list sta 2>/dev/null | awk 'length($1) == 17 && $1 ~ /^[0-9a-fA-F:]+$/ {print tolower($1)}'
		fi
		iw dev "$i" station dump 2>/dev/null | awk '/^Station/{print tolower($2)}'
	done | sort -u
}

START=$(date +%s)
log "started"
while true; do
	NOW=$(date +%s)
	SEEN=$(stations)
	# No one at all on the Wi-Fi means the radios are restarting: don't call everybody gone
	if [ -n "$SEEN" ]; then
		for pair in $PEOPLE; do
			WHO=${pair%%=*}
			MACS=$(echo "${pair#*=}" | tr 'A-F,' 'a-f ')   # one or more, comma-separated (Fatboy and Fatboy-5G can differ)
			[ -n "$WHO" ] && [ -n "$MACS" ] || continue
			CUR=$(cat "$STATE/$WHO.state" 2>/dev/null)
			SENT=$(cat "$STATE/$WHO.sent" 2>/dev/null || echo 0)
			HERE=""
			for MAC in $MACS; do echo "$SEEN" | grep -qx "$MAC" && HERE=1; done
			if [ -n "$HERE" ]; then
				LAST=$(cat "$STATE/$WHO.last" 2>/dev/null || echo "$NOW")
				echo "$NOW" > "$STATE/$WHO.last"
				if [ "$CUR" = "home" ] && [ $((NOW - LAST)) -ge "${BACK_AFTER:-120}" ]; then
					# gone a couple of minutes but not long enough to count as "left": tell it they're back
					send "$WHO" true back && echo "$NOW" > "$STATE/$WHO.sent"
				elif [ "$CUR" != "home" ] || [ $((NOW - SENT)) -ge "$REFRESH" ]; then
					send "$WHO" true && { echo home > "$STATE/$WHO.state"; echo "$NOW" > "$STATE/$WHO.sent"; }
				fi
			else
				LAST=$(cat "$STATE/$WHO.last" 2>/dev/null || echo "$START")
				if [ $((NOW - LAST)) -ge "$AWAY_AFTER" ]; then
					if [ "$CUR" != "away" ] || [ $((NOW - SENT)) -ge "$REFRESH" ]; then
						send "$WHO" false && { echo away > "$STATE/$WHO.state"; echo "$NOW" > "$STATE/$WHO.sent"; }
					fi
				fi
			fi
		done
	fi
	sleep 20
done
