#!/usr/bin/env bash
# Repeat slay.ts (same env) until the task is done, the bot dies, or MAX_RUNS runs. Prints one summary line per run.
cd "$(dirname "$0")/../../.." && BOT="${BOT:-$1}"; [ -n "$BOT" ] || { echo "usage: BOT=name $0 (or pass name)"; exit 2; }
for i in $(seq 1 "${MAX_RUNS:-6}"); do
  [ -f bots/$BOT/STOP ] && { echo "STOP file"; break; }
  out=$(timeout $(( ${MINUTES:-10} * 60 + 420 )) nix develop -c bun runs/bis/kit/slay.ts "$BOT" 2>&1 | grep -E '^\{|retreat|Error')
  echo "run $i $(date +%T): $(echo "$out" | grep -oE '"kills":[0-9]+|"ate":[0-9]+|"combat":[0-9]+|"hp":[0-9]+|"taskDone":[a-z]+|"slayer":[0-9]+|"died":[a-z]+|Error.*|retreat.*' | tr '\n' ' ')"
  echo "$out" | grep -q '"taskDone":true' && { echo "TASK DONE"; [ "${AUTO_NEXT:-1}" = 1 ] && timeout 450 nix develop -c bun runs/bis/kit/toch.ts "$BOT" 2>&1 | grep -E 'TASK|Error' | tail -2; break; }
  echo "$out" | grep -qE '"died":true|Error' && { echo "STOPPED (death/error)"; break; }
  echo "$out" | grep -q '"stop":' && { echo "STOPPED ($(echo "$out" | grep -oP '"stop":"\K[^"]+' | head -1))"; break; }
done
