#!/usr/bin/env bash
set -euo pipefail

dmg="${1:?Pass the path to the Aurum DMG}"
scratch=$(mktemp -d)
volume="$scratch/volume"
mkdir "$volume"
trap 'rm -rf "$scratch"' EXIT
hdiutil verify "$dmg"
hdiutil attach -nobrowse -readonly -mountpoint "$volume" "$dmg"
trap 'hdiutil detach "$volume" -quiet; rm -rf "$scratch"' EXIT
test "$(readlink "$volume/Applications")" = /Applications
ditto "$volume/Aurum.app" "$scratch/Aurum.app"
hdiutil detach "$volume"
trap 'rm -rf "$scratch"' EXIT

bundle="$scratch/Aurum.app"
lipo "$bundle/Contents/MacOS/Aurum" -verify_arch arm64 x86_64
codesign --verify --deep --strict --verbose=2 "$bundle"
test "$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$bundle/Contents/Info.plist")" = ru.aurum.planner
/usr/libexec/PlistBuddy -c 'Print LSMinimumSystemVersion' "$bundle/Contents/Info.plist"
node scripts/native/check-installed.mjs "$bundle/Contents/MacOS/Aurum"
