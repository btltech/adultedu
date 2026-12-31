#!/bin/zsh
# Fetches the "Show what I said" files from the TinyASR project, checks them, and sends them to the site's storage.
#   zsh scripts/listener/upload.sh           sends to the live storage
#   zsh scripts/listener/upload.sh --local   puts them in this computer's test storage (wrangler pages dev)
# See docs/show-what-i-said.md.
set -e
cd "$(dirname "$0")/../.."
where=${1:---remote}
commit=388ffb2eb7d3ba39d9c6b39272f2d6a47b1dc454
export WRANGLER_HIDE_BANNER=true
folder=$(mktemp -d)
trap 'rm -r "$folder"' EXIT
while read -r sum from; do
    name=${from:t}
    curl -sfL "https://raw.githubusercontent.com/dkaraush/tinyasr/$commit/$from" -o "$folder/$name"
    echo "$sum  $folder/$name" | shasum -a 256 -c - >/dev/null || { echo "$name is not the file we tested"; exit 1 }
    npx wrangler r2 object put "adultedu-audio/listener/${commit:0:7}/$name" --file "$folder/$name" --content-type application/octet-stream "$where" >/dev/null
    echo "sent: $name"
done <<'FILES'
7f2dcfcf16abd076769291aff538afa48ae08697c1ec69b90c7b9896f28b2e20 models/en-es-it-pt.tzf.gz
4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13 models/silero_vad.onnx.gz
02f5b68c069a71596817992adfdfeb1657e979b39fdb9463c48ecbef7acf1e1d web/tinyasr-relaxed.wasm
feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7 web/tinyasr.wasm
cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30 LICENSE
FILES
