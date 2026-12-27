#!/bin/zsh
# Sends finished recordings to the site's storage, four at a time, and notes each one sent.
#   zsh scripts/voice/upload.sh <recordings folder>
folder="${1:A}"
cd "$(dirname "$0")/../.."
touch "$folder/uploaded.txt"
(cd "$folder" && find -L . -name '*.mp3' | sed 's|^\./||' | sort) | grep -vxFf "$folder/uploaded.txt" | xargs -P 4 -I {} sh -c '
    npx wrangler r2 object put "adultedu-audio/$2" --file "$1/$2" --content-type audio/mpeg --remote >/dev/null 2>&1 \
        && echo "$2" >> "$1/uploaded.txt" || echo "not sent: $2"' _ "$folder" {}
echo "sent in total: $(wc -l < "$folder/uploaded.txt")"
