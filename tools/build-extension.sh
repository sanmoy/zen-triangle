#!/bin/sh
# Builds the Chrome extension from the same game code as the website.
# Output: build/chrome-extension/ (load it unpacked from chrome://extensions to test)
#         build/zentriangle-<version>.zip (upload this to the Chrome Web Store)
# The version comes from extension/manifest.json. Web-only files are left out:
# the service worker, the web app manifest, the iOS install helper and iOS launch images.
set -e
cd "$(dirname "$0")/.."
VERSION=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' extension/manifest.json)
OUT=build/chrome-extension
rm -rf "$OUT" "build/zentriangle-$VERSION.zip"
mkdir -p "$OUT/js" "$OUT/img"
cp index.html favicon.ico "$OUT/"
cp -R css res "$OUT/"
cp js/main.js js/game.js js/geometry.js js/levels.js js/storage.js js/analytics.js js/track.js "$OUT/js/"
for f in img/*; do
  case "$(basename "$f")" in
    launch-*|icon_wide.png|icon_narrow.webp|icon_192.png|icon_512.png) ;;
    350-stages.jpg|food-for-mind.jpg|page_bg.jpg|sand-glass.png|star.png|tough.jpg|easy.jpg|easy.png|medium.png|hard.png) ;;  # not used by the game
    *) cp "$f" "$OUT/img/" ;;
  esac
done
cp extension/manifest.json extension/background.js "$OUT/"
(cd "$OUT" && zip -qr -X "../zentriangle-$VERSION.zip" .)
echo "Built $OUT and build/zentriangle-$VERSION.zip ($(du -h "build/zentriangle-$VERSION.zip" | cut -f1))"
