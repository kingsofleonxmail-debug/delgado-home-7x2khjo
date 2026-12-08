#!/bin/sh
# Delgado home: who used the internet, and pausing devices.
# Runs on the GL.iNet Flint 3 next to delgado-presence.
#  - Every 30 seconds it asks the family script which devices should be paused right now
#    (a pause from the Network tab, or bedtime) and blocks their internet.
#    Paused devices stay on the Wi-Fi, so presence and the alarm still see them.
#  - Every 30 minutes it sends today's per-device totals (from nlbwmon).
#    Just after midnight it sends yesterday's final totals, which sets off the nightly Telegram.
# Settings live in /etc/delgado-net.conf (written by install-net.sh): URL, KEY.

CONF=/etc/delgado-net.conf
[ -f "$CONF" ] || { echo "missing $CONF"; exit 1; }
. "$CONF"
VER=1
POLL=${POLL:-30}            # seconds between "who's paused?" checks
PUSH=${PUSH:-1800}          # seconds between usage reports
STATE=/tmp/delgado-net
mkdir -p "$STATE"

log() { logger -t delgado-net "$*"; }

post() {   # post <json body> -> prints the reply
	curl -sL -m 25 -H 'Content-Type: application/json' -d "$1" "$URL" 2>/dev/null
}

# ---------- what the router can see ----------
wan_dev() {
	d=$(ubus call network.interface.wan status 2>/dev/null | jsonfilter -e '@.l3_device' 2>/dev/null)
	[ -n "$d" ] || d=$(ubus call network.interface.wan status 2>/dev/null | jsonfilter -e '@.device' 2>/dev/null)
	echo "${d:-eth0}"
}
wan_bytes() {   # "rx tx" since the router started
	d=$(wan_dev)
	echo "$(cat /sys/class/net/$d/statistics/rx_bytes 2>/dev/null || echo 0) $(cat /sys/class/net/$d/statistics/tx_bytes 2>/dev/null || echo 0)"
}
online() {   # MACs on the Wi-Fi, plus wired devices the router has talked to recently
	for i in $(ls /sys/class/net | grep -E '^(wlan|ath)'); do
		if command -v wlanconfig >/dev/null 2>&1; then
			wlanconfig "$i" list sta 2>/dev/null | awk 'length($1) == 17 && $1 ~ /^[0-9a-fA-F:]+$/ {print tolower($1)}'
		fi
		iw dev "$i" station dump 2>/dev/null | awk '/^Station/{print tolower($2)}'
	done
	ip neigh show 2>/dev/null | awk '/REACHABLE|DELAY|PROBE/ {for(i=1;i<=NF;i++) if($i=="lladdr") print tolower($(i+1))}'
}
leases() {   # "mac ip name" per line, names cleaned so they are safe inside JSON
	awk '{print tolower($2), $3, $4}' /tmp/dhcp.leases 2>/dev/null | tr -cd 'a-z0-9A-Z.:_ \n-' | head -n 150
}
ips_of() {   # every address the router knows for a MAC
	ip neigh show 2>/dev/null | awk -v m="$1" 'tolower($0) ~ m {print $1}'
	awk -v m="$1" 'tolower($2) == m {print $3}' /tmp/dhcp.leases 2>/dev/null
}

# ---------- daily totals ----------
# nlbwmon keeps one period per day (install-net.sh sets that up). -t picks an older day.
usage_json() {   # usage_json [YYYY-MM-DD]
	if [ -n "$1" ]; then nlbw -c json -g mac -t "$1" 2>/dev/null; else nlbw -c json -g mac 2>/dev/null; fi
}

lines_json() {   # turn lines into a JSON array of strings
	awk 'BEGIN{printf "["} NF{gsub(/"/,""); printf "%s\"%s\"", (n++ ? "," : ""), $0} END{printf "]"}'
}

send_usage() {   # send_usage <date> <final 0|1> <wanRx> <wanTx>
	D="$1"; FINAL=false; [ "$2" = 1 ] && FINAL=true
	if [ "$2" = 1 ]; then U=$(usage_json "$D"); else U=$(usage_json); fi
	case "$U" in '{'*) ;; *) log "nlbw gave nothing for $D (is nlbwmon running?)"; U='{}' ;; esac
	PEOPLE_FROM_PRESENCE=$( (. /etc/delgado-presence.conf 2>/dev/null; echo "$PEOPLE") | tr -cd 'A-Za-z0-9:,= ')
	BODY="{\"key\":\"$KEY\",\"action\":\"net\",\"op\":\"usage\",\"v\":$VER,\"date\":\"$D\",\"final\":$FINAL,\"wan\":[$3,$4],\"people\":\"$PEOPLE_FROM_PRESENCE\",\"leases\":$(leases | lines_json),\"online\":$(online | sort -u | lines_json),\"data\":$U}"
	r=$(post "$BODY")
	case "$r" in
		*'"ok":true'*) log "usage $D final=$FINAL sent"; return 0 ;;
		*) log "usage $D failed: $(echo "$r" | head -c 160)"; return 1 ;;
	esac
}

# ---------- pausing ----------
HAVE_NFT=""; command -v nft >/dev/null 2>&1 && HAVE_NFT=1

ensure_rules() {
	if [ -n "$HAVE_NFT" ]; then
		nft list table inet delgado_net >/dev/null 2>&1 && return 0
		nft -f - <<-'NFT'
		table inet delgado_net {
			set macs { type ether_addr; }
			set ip4 { type ipv4_addr; }
			set ip6 { type ipv6_addr; }
			chain fwd {
				type filter hook forward priority -5; policy accept;
				ether saddr @macs counter drop
				ip daddr @ip4 counter drop
				ip6 daddr @ip6 counter drop
			}
		}
		NFT
		rm -f "$STATE/applied"   # rules were (re)made: apply the list again
	else
		iptables -L delgado_net -n >/dev/null 2>&1 || { iptables -N delgado_net; iptables -I FORWARD 1 -j delgado_net; rm -f "$STATE/applied"; }
		ip6tables -L delgado_net -n >/dev/null 2>&1 || { ip6tables -N delgado_net; ip6tables -I FORWARD 1 -j delgado_net; }
	fi
}

cut_off() {   # end the connections a just-paused device already has (also stops the hardware fast path)
	for ip in $(ips_of "$1" | sort -u); do
		if command -v conntrack >/dev/null 2>&1; then
			conntrack -D -s "$ip" >/dev/null 2>&1; conntrack -D -d "$ip" >/dev/null 2>&1
		fi
	done
}

apply_block() {   # apply_block "<mac> <mac> ..."  (the devices that should be paused right now)
	WANT=$(echo "$1" | tr ' ' '\n' | grep -E '^[0-9a-f:]{17}$' | sort -u | tr '\n' ' ')
	HAVE=$(cat "$STATE/applied" 2>/dev/null)
	[ "$WANT" = "$HAVE" ] && [ -f "$STATE/applied" ] && return 0
	if [ -n "$HAVE_NFT" ]; then
		nft flush set inet delgado_net macs; nft flush set inet delgado_net ip4; nft flush set inet delgado_net ip6
		for m in $WANT; do
			nft add element inet delgado_net macs "{ $m }"
			for ip in $(ips_of "$m" | sort -u); do
				case "$ip" in *:*) nft add element inet delgado_net ip6 "{ $ip }" 2>/dev/null ;; *) nft add element inet delgado_net ip4 "{ $ip }" 2>/dev/null ;; esac
			done
		done
	else
		iptables -F delgado_net; ip6tables -F delgado_net
		for m in $WANT; do
			iptables -A delgado_net -m mac --mac-source "$m" -j DROP
			ip6tables -A delgado_net -m mac --mac-source "$m" -j DROP
			for ip in $(ips_of "$m" | sort -u); do
				case "$ip" in *:*) ip6tables -A delgado_net -d "$ip" -j DROP ;; *) iptables -A delgado_net -d "$ip" -j DROP ;; esac
			done
		done
	fi
	for m in $WANT; do echo " $HAVE " | grep -q " $m " || cut_off "$m"; done
	echo "$WANT" > "$STATE/applied"
	log "paused now: ${WANT:-nobody}"
}

# The reply lists "mac:untilSeconds" pairs (0 = until someone resumes it).
# The last list is kept, so a timed pause still ends on time if the internet or Google is down.
blocked_now() {
	NOW=$(date +%s)
	for p in $(cat "$STATE/list" 2>/dev/null); do
		m=${p%-*}; u=${p##*-}
		[ "$u" = 0 ] || [ "$NOW" -lt "$u" ] && echo "$m"
	done | tr '\n' ' '
}

poll() {
	r=$(post "{\"key\":\"$KEY\",\"action\":\"net\",\"op\":\"poll\",\"v\":$VER}")
	case "$r" in
		*'"ok":true'*)
			echo "$r" | jsonfilter -e '@.block[*]' 2>/dev/null | tr -cd '0-9a-f:\n-' > "$STATE/list.new" && mv "$STATE/list.new" "$STATE/list"
			date +%s > "$STATE/polled" ;;
		*) [ -n "$r" ] && log "poll failed: $(echo "$r" | head -c 120)" ;;
	esac
}

# ---------- main loop ----------
log "started (nft=${HAVE_NFT:-no})"
LASTPUSH=0
DAY=$(cat "$STATE/day" 2>/dev/null || date +%F)
[ -f "$STATE/wanstart" ] || wan_bytes > "$STATE/wanstart"
while true; do
	ensure_rules
	poll
	apply_block "$(blocked_now)"

	NOW=$(date +%s); TODAY=$(date +%F)
	set -- $(wan_bytes); RX=$1; TX=$2
	set -- $(cat "$STATE/wanstart"); SRX=${1:-0}; STX=${2:-0}
	# counters start over when the router restarts
	if [ "$RX" -lt "$SRX" ] || [ "$TX" -lt "$STX" ]; then SRX=0; STX=0; echo "0 0" > "$STATE/wanstart"; fi
	if [ "$TODAY" != "$DAY" ]; then
		# a new day: hand in yesterday's final numbers (this is what sends the nightly Telegram)
		send_usage "$DAY" 1 $((RX - SRX)) $((TX - STX)) || echo "$DAY $((RX - SRX)) $((TX - STX))" >> "$STATE/retry"
		echo "$RX $TX" > "$STATE/wanstart"; SRX=$RX; STX=$TX
		DAY=$TODAY; echo "$DAY" > "$STATE/day"; LASTPUSH=0
	fi
	if [ $((NOW - LASTPUSH)) -ge "$PUSH" ]; then
		# a final day that didn't go through earlier gets another try
		if [ -s "$STATE/retry" ]; then
			: > "$STATE/retry.new"
			while read -r d a b; do send_usage "$d" 1 "$a" "$b" || echo "$d $a $b" >> "$STATE/retry.new"; done < "$STATE/retry"
			mv "$STATE/retry.new" "$STATE/retry"
		fi
		send_usage "$TODAY" 0 $((RX - SRX)) $((TX - STX)) && LASTPUSH=$NOW
		[ "$LASTPUSH" = 0 ] && LASTPUSH=$((NOW - PUSH + 300))   # failed: try again in 5 minutes
	fi
	sleep "$POLL"
done
