#!/bin/zsh
# Records lessons with several copies at low priority and keeps the Mac awake until done.
#   zsh scripts/voice/run.sh <lessons.json> <model folder> <output folder> [copies]
cd "$(dirname "$0")/../.."
for i in $(seq 1 ${4:-7}); do nice -n 12 caffeinate -i node scripts/voice/record.mjs "$1" "$2" "$3" & done
wait
node scripts/voice/answer-times.mjs "$3"
