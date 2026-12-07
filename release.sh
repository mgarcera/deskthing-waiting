#!/bin/sh
# Build the app and publish it as a GitHub release. DeskThing reads latest.json
# from the newest release to offer the update. Bump "version" in
# deskthing/manifest.json and package.json first: DeskThing only offers a
# higher version than the one installed.
set -e
cd "$(dirname "$0")"
V=$(node -p "require('./deskthing/manifest.json').version")
rm -rf dist
npm run build
git push
gh release create "v$V" "dist/deskthing-waiting-v$V.zip" dist/latest.json \
  --repo mgarcera/deskthing-waiting --title "v$V" --notes "Waiting on You v$V"
