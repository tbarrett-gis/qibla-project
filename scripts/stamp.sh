#!/bin/sh
# Stamp index.html's script/style links with a new version so browsers don't serve stale copies after a deploy.
cd "$(dirname "$0")/.." && v=$(date +%Y%m%d%H%M) && sed -i '' -E "s/\?v=[A-Za-z0-9]+\"/?v=$v\"/g" index.html && echo "stamped $v"
