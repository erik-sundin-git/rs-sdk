#!/usr/bin/env bash
# Repeat: bank coins at Falador W -> thieve guards 40 min, until bank coins >= TARGET.
cd "$(dirname "$0")/../../.." && BOT="${BOT:-$1}"; [ -n "$BOT" ] || { echo "usage: BOT=name $0 (or pass name)"; exit 2; }
for i in $(seq 1 ${CYCLES:-6}); do
  out=$(timeout 160 nix develop -c bun runs/bis/kit/falbank.ts "$BOT" 2>&1 | grep -E "BANKCOINS|Error"); echo "cycle $i $(date +%H:%M) $out"
  bc=$(echo "$out" | grep -oP 'BANKCOINS \K[0-9]+'); [ -n "$bc" ] && [ "$bc" -ge "$TARGET" ] && { echo "TARGET REACHED $bc"; break; }
  MIN_HP_FRAC=0.2 NPC='^guard$' X=2965 Z=3385 MINUTES=40 timeout 2700 nix develop -c bun bots/shared/thieve.ts "$BOT" 2>&1 | grep -E '^\{|STUCK|FAR_FROM|Error' | tail -2
done
