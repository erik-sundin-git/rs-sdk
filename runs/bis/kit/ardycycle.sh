#!/usr/bin/env bash
cd "$(dirname "$0")/../../.." && BOT="${BOT:-$1}"; [ -n "$BOT" ] || { echo "usage: BOT=name $0 (or pass name)"; exit 2; }
for i in $(seq 1 ${CYCLES:-4}); do
  out=$(timeout 160 nix develop -c bun runs/bis/kit/ardybank.ts "$BOT" 2>&1 | grep -E "BANKCOINS|Error"); echo "cycle $i $(date +%H:%M) $out"
  bc=$(echo "$out" | grep -oP 'BANKCOINS \K[0-9]+'); [ -n "$bc" ] && [ "$bc" -ge "$TARGET" ] && { echo "TARGET REACHED $bc"; break; }
  CAKES=1 MIN_HP_FRAC=0.3 NPC='^knight of ardougne$' X=2662 Z=3307 MINUTES=30 timeout 2200 nix develop -c bun bots/shared/thieve.ts "$BOT" 2>&1 | grep -E '^\{|STUCK|FAR_FROM|Error' | tail -2
done
