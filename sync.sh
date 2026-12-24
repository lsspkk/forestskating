#!/usr/bin/env bash
# Run after changing the game: copies the shared files to the phone version and stamps both pages with a
# version, so browsers never mix old and new files.
set -e
cd "$(dirname "$0")"
mkdir -p forestskating-phone/audio
cp forestskating/js/*.js forestskating-phone/js/
cp forestskating/audio/* forestskating-phone/audio/
cp forestskating/style.css forestskating-phone/
V=$(cat forestskating/js/*.js forestskating/audio/* forestskating/style.css forestskating-phone/phone.css | md5sum | cut -c1-8)
sed -i -E 's/((src|href)="[a-z\/]+\.(js|css))(\?v=[0-9a-f]+)?"/\1?v='"$V"'"/' forestskating/index.html forestskating-phone/index.html
echo "version $V"
