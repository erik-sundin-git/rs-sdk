#!/usr/bin/env bash
# Watchdog for a bot: polls the server status every 15s and prints a line ONLY when something is wrong:
#  - STALL: position unchanged for >= 60s (re-alerts every 2 min while stuck)
#  - DOWN: status not active / not in game / status fetch failing
#  - STALE: server-side stateAge > 10s
#  - MOVING again after a stall
bot="${1:-yaboi}"
last_pos=""; same=0; alerted=0; fails=0
while true; do
  j=$(curl -s -m 8 "https://rs-sdk.maxbittker.com/status/$bot" || true)
  if [ -z "$j" ]; then
    fails=$((fails+1)); [ $fails -ge 3 ] && { echo "DOWN: status endpoint unreachable ($fails tries)"; fails=0; }
    sleep 15; continue
  fi
  fails=0
  st=$(echo "$j" | jq -r '.status'); ig=$(echo "$j" | jq -r '.inGame'); age=$(echo "$j" | jq -r '.stateAge // 0')
  pos=$(echo "$j" | jq -r '"\(.player.worldX),\(.player.worldZ)"')
  ctl=$(echo "$j" | jq -r '.controllers | length')
  [ "$st" != "active" ] || [ "$ig" != "true" ] && echo "DOWN: status=$st inGame=$ig"
  [ "${age%.*}" -gt 10000 ] 2>/dev/null && echo "STALE: server stateAge=${age}ms"
  if [ "$pos" = "$last_pos" ]; then
    same=$((same+1))
    if [ $same -ge 4 ] && [ $(( (same-4) % 8 )) -eq 0 ]; then
      echo "STALL: $bot hasn't moved from $pos for $((same*15))s (controllers=$ctl)"; alerted=1
    fi
  else
    [ $alerted -eq 1 ] && echo "MOVING again: $bot now at $pos"
    same=0; alerted=0
  fi
  last_pos="$pos"
  sleep 15
done
